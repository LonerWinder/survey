import { block, Survey } from '../../structure/survey_structure';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { state_check } from '../../structure/state_check';
import { FormsModule } from '@angular/forms';
import { forkJoin, map, of, switchMap } from 'rxjs';
import { ButtonComponent } from '../../elements/button/button.component';
import { SharedService } from '../../services/shared.service';
import { BlockService } from '../../services/block.service';
import { OptionService } from '../../services/option.service';
import { AnswerItem, ESSAY_MAX_LENGTH, ResponseResult, ResponseService } from '../../services/response.service';
import { lockScroll } from '../../services/scroll-lock';

@Component({
  selector: 'app-book',
  imports: [ButtonComponent, FormsModule, DatePipe],
  templateUrl: './fill.component.html',
  styleUrl: './fill.component.scss'
})
export class BookComponent {
  /** 這個覆蓋層開著時，背景不能捲動 */
  private scrollLock = lockScroll();

  overlay = inject(SharedService);
  private blockService = inject(BlockService);
  private optionService = inject(OptionService);
  private responseService = inject(ResponseService);

  /** 要填寫的問卷；由外層透過 overlay.activeSurvey() 帶進來 */
  survey = input<Survey | null>(null);

  readonly essay_max = ESSAY_MAX_LENGTH;

  /** 問卷不是「進行中」時的狀態（未開始 / 已結束 / 已封存）；進行中或沒有問卷時為 null。
   *  有值就不讀題目、不能作答：填過的人看到得分，沒填過的人看到提醒 */
  not_open = computed(() => {
    const s = this.survey();
    if (!s) return null;
    const state = state_check(s.survey_time, s.survey_archive);
    return state === '進行中' ? null : state;
  });

  /** 這份問卷的題目（含選項），開啟時從後端讀取 */
  blocks = signal<block[]>([]);
  loading = signal(false);
  load_error = signal<string | null>(null);

  /** 已經填寫過（或剛送出）時的結果；有值就顯示「已填寫」畫面，不顯示題目 */
  result = signal<ResponseResult | null>(null);
  /** 是不是這次才剛送出（用來決定顯示「已送出」還是「已經填寫過」） */
  just_submitted = signal(false);

  submitting = signal(false);
  submit_error = signal<string | null>(null);

  /** 「離開將不會保存填寫進度」確認視窗 */
  confirm_leave = signal(false);

  /** 問答題的回答，key = block_id */
  essay_answers: Record<number, string> = {};
  /** 選擇題勾選的選項 id，key = block_id */
  choice_answers: Record<number, number[]> = {};

  now_page = 1;

  /** 用來忽略「已經換了另一份問卷」之後才回來的舊請求 */
  private load_token = 0;

  constructor() {
    // 問卷一換就重新讀取（填過了沒、題目、選項）
    effect(() => {
      const survey = this.survey();
      untracked(() => this.load(survey));
    });
  }

  get survey_length(): number {
    return this.blocks().length;
  }

  get current(): block | undefined {
    return this.blocks()[this.now_page - 1];
  }

  isChoice(b: block): boolean {
    return b.block_type === 'single_choice' || b.block_type === 'multiple_choice';
  }

  private load(survey: Survey | null): void {
    const token = ++this.load_token;
    this.blocks.set([]);
    this.result.set(null);
    this.just_submitted.set(false);
    this.load_error.set(null);
    this.submit_error.set(null);
    this.confirm_leave.set(false);
    this.essay_answers = {};
    this.choice_answers = {};
    this.now_page = 1;
    if (!survey) {
      return;
    }
    // 未開始 / 已結束 / 已封存：不讀題目，只問填過了沒
    //   填過 → 顯示「你已經填寫過這份問卷」和得分；沒填過（或查詢失敗）→ 顯示狀態提醒
    if (state_check(survey.survey_time, survey.survey_archive) !== '進行中') {
      this.loading.set(true);
      this.responseService.getMine(survey.survey_id).subscribe({
        next: mine => {
          if (token !== this.load_token) return;
          this.loading.set(false);
          if (mine.answered) {
            this.result.set(mine);
          }
        },
        error: () => {
          if (token !== this.load_token) return;
          this.loading.set(false);
        },
      });
      return;
    }

    const sid = survey.survey_id;
    this.loading.set(true);

    // 1. 先問填過了沒；填過就不用讀題目
    this.responseService.getMine(sid).pipe(
      switchMap(mine => mine.answered
        ? of({ mine, blocks: [] as block[] })
        // 2. 沒填過：讀題目，再把每個選擇題的選項一起讀回來
        : this.blockService.getBySurvey(sid).pipe(
          switchMap(blocks => {
            const choiceBlocks = blocks.filter(b => this.isChoice(b));
            if (choiceBlocks.length === 0) {
              return of(blocks);
            }
            return forkJoin(choiceBlocks.map(b => this.optionService.getByBlock(sid, b.block_id))).pipe(
              map(lists => {
                choiceBlocks.forEach((b, i) => b.block_questions!.question_choice!.choice_choices = lists[i]);
                return blocks;
              })
            );
          }),
          map(blocks => ({ mine, blocks }))
        )
      )
    ).subscribe({
      next: ({ mine, blocks }) => {
        if (token !== this.load_token) return;
        this.loading.set(false);
        if (mine.answered) {
          this.result.set(mine);
        } else {
          this.blocks.set(blocks);
        }
      },
      error: (err) => {
        if (token !== this.load_token) return;
        this.loading.set(false);
        this.load_error.set(
          err.status === 401 ? '登入已過期，請重新登入' :
            err.status === 0 ? '連不到伺服器，請確認後端是否已啟動' :
              err.error?.message ?? '讀取問卷失敗，請稍後再試');
      },
    });
  }

  // ===== 作答 =====

  isPicked(b: block, optionId: number): boolean {
    return (this.choice_answers[b.block_id] ?? []).includes(optionId);
  }

  /** 單選題：選這個選項，同一題其他選項一併取消 */
  selectSingle(b: block, optionId: number): void {
    this.choice_answers[b.block_id] = [optionId];
  }

  /** 多選題：切換這個選項的勾選狀態 */
  toggleMultiple(b: block, optionId: number): void {
    const picked = this.choice_answers[b.block_id] ?? [];
    this.choice_answers[b.block_id] = picked.includes(optionId)
      ? picked.filter(id => id !== optionId)
      : [...picked, optionId];
  }

  /** 這題有沒有作答 */
  private isAnswered(b: block): boolean {
    if (b.block_type === 'essay') {
      return !!this.essay_answers[b.block_id]?.trim();
    }
    if (this.isChoice(b)) {
      return (this.choice_answers[b.block_id] ?? []).length > 0;
    }
    return true; // 說明欄不用作答
  }

  /** 有沒有填過任何東西（用來決定關閉時要不要跳確認視窗） */
  private hasInput(): boolean {
    return this.blocks().some(b => b.block_type !== 'text' && this.isAnswered(b));
  }

  // ===== 送出 / 關閉 =====

  save(): void {
    const survey = this.survey();
    if (!survey || this.submitting() || this.result()) {
      return;
    }

    // 必填檢查：跳到第一個沒填的必填題
    const blocks = this.blocks();
    const missing = blocks.findIndex(b => b.block_type !== 'text' && (b.block_required ?? true) && !this.isAnswered(b));
    if (missing !== -1) {
      this.now_page = missing + 1;
      this.submit_error.set(`第 ${missing + 1} 頁「${blocks[missing].block_title}」為必填`);
      return;
    }
    const tooLong = blocks.findIndex(b => b.block_type === 'essay' && (this.essay_answers[b.block_id] ?? '').trim().length > this.essay_max);
    if (tooLong !== -1) {
      this.now_page = tooLong + 1;
      this.submit_error.set(`第 ${tooLong + 1} 頁的回答不能超過 ${this.essay_max} 字`);
      return;
    }

    const answers: AnswerItem[] = blocks
      .filter(b => b.block_type !== 'text' && this.isAnswered(b))
      .map(b => b.block_type === 'essay'
        ? { blockId: b.block_id, text: this.essay_answers[b.block_id].trim() }
        : { blockId: b.block_id, optionIds: this.choice_answers[b.block_id] });

    this.submitting.set(true);
    this.submit_error.set(null);

    this.responseService.submit(survey.survey_id, answers).subscribe({
      next: (res) => {
        this.submitting.set(false);
        this.just_submitted.set(true);
        this.result.set(res);
      },
      error: (err) => {
        this.submitting.set(false);
        this.submit_error.set(
          err.status === 409 ? '你已經填寫過這份問卷' :
            err.status === 403 ? '不能填寫自己的問卷' :
              err.status === 401 ? '登入已過期，請重新登入' :
                err.status === 0 ? '連不到伺服器，請確認後端是否已啟動' :
                  err.error?.message ?? '送出失敗，請稍後再試');
      },
    });
  }

  /** 「取消」/「關閉」：有填東西又還沒送出，先跳確認視窗 */
  book_close(): void {
    if (!this.result() && this.hasInput()) {
      this.confirm_leave.set(true);
      return;
    }
    this.close();
  }

  close(): void {
    this.confirm_leave.set(false);
    this.overlay.close();
  }
}
