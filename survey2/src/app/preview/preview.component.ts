import { block, Survey } from './../structure/survey_structure';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin, map, of, switchMap } from 'rxjs';
import { ButtonComponent } from '../elements/button/button.component';
import { BlockService } from '../services/block.service';
import { OptionService } from '../services/option.service';
import { ESSAY_MAX_LENGTH } from '../services/response.service';
import { ActivatedRoute, Router } from '@angular/router';
import { SurveyService } from '../services/survey.service';
import { lockScroll } from '../services/scroll-lock';

@Component({
  selector: 'app-preview',
  imports: [ButtonComponent, FormsModule],
  templateUrl: './preview.component.html',
  styleUrl: './preview.component.scss'
})
export class PreviewComponent {
  /** 這個覆蓋層開著時，背景不能捲動 */
  private scrollLock = lockScroll();

  private blockService = inject(BlockService);
  private optionService = inject(OptionService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private surveyService = inject(SurveyService);

  survey = signal<Survey | null>(null);
  surveyId = 0;

  ngOnInit() {
    this.surveyId = Number(this.route.snapshot.paramMap.get('id'));
    this.load();
  }

  readonly essay_max = ESSAY_MAX_LENGTH;

  /** 這份問卷的題目（含選項），開啟時從後端讀取 */
  blocks = signal<block[]>([]);
  loading = signal(false);
  load_error = signal<string | null>(null);

  /** 問答題的回答，key = block_id */
  essay_answers: Record<number, string> = {};
  /** 選擇題勾選的選項 id，key = block_id */
  choice_answers: Record<number, number[]> = {};

  now_page = 1;

  get survey_length(): number {
    return this.blocks().length;
  }

  get current(): block | undefined {
    return this.blocks()[this.now_page - 1];
  }

  isChoice(b: block): boolean {
    return b.block_type === 'single_choice' || b.block_type === 'multiple_choice';
  }

  private load(): void {
    const sid = this.surveyId;
    this.loading.set(true);
    this.load_error.set(null);

    forkJoin({
      // 1. 問卷基本資料（名稱、是否計分）
      survey: this.surveyService.getById(sid),
      // 2. 題目，再把每個選擇題的選項一起讀回來
      blocks: this.blockService.getBySurvey(sid).pipe(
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
        })
      ),
    }).subscribe({
      next: ({ survey, blocks }) => {
        this.loading.set(false);
        this.survey.set(survey);
        this.blocks.set(blocks);
      },
      error: (err) => {
        this.loading.set(false);
        this.load_error.set(
          err.status === 404 ? '問卷不存在' :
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

  close(): void {
    this.router.navigate(['edit', this.surveyId], { relativeTo: this.route.parent });
  }
}
