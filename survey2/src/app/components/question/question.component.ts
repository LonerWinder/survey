import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { block } from './../../structure/survey_structure';
import { Component, Input, Output, EventEmitter, ViewChild, ElementRef, HostListener, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonComponent } from '../../elements/button/button.component';
import { OptionService } from '../../services/option.service';
import { firstValueFrom } from 'rxjs';
import { BlockService, BlockDraft } from '../../services/block.service';
import { lockScroll } from '../../services/scroll-lock';

/** 編輯中的選項：新增的選項還沒有 id，存檔後才由後端產生 */
type DraftOption = { id?: number; text: string; answer: boolean };

@Component({
  selector: 'app-question',
  imports: [FormsModule, DragDropModule, ButtonComponent],
  templateUrl: './question.component.html',
  styleUrl: './question.component.scss'
})
export class QuestionComponent {
  /** 這個覆蓋層開著時，背景不能捲動 */
  private scrollLock = lockScroll();

  @Input() surveyId!: number;
  @Input() this_block?: block;                 // 編輯既有題目時傳入
  @Input() new_type: string = 'single_choice'; // 新增題目時的題型
  @Input() scored: boolean = false;            // 這份問卷是不是計分問卷
  @Output() saved = new EventEmitter<block>(); // 存檔成功後，把存好的題目傳回 write
  @Output() closed = new EventEmitter<void>();
  @ViewChild('scrollContent') scrollContentRef?: ElementRef<HTMLDivElement>;

  private blockService = inject(BlockService);
  private optionService = inject(OptionService);

  title: string = '';
  sub_title: string = '';
  essay: number = 0;
  required: boolean = true;
  point: number = 0;
  choices: DraftOption[] = [];
  /** 載入時的選項（id → 內容），用來判斷哪些被刪除或修改 */
  private original = new Map<number, { text: string; answer: boolean }>();
  saving = false;
  error_message = '';
  /** 這次編輯中已經存進資料庫的題目（重試時改用 update，不會重複建立） */
  private saved_block?: block;

  get type(): string {
    return this.this_block?.block_type ?? this.new_type;
  }

  // 內容超出可視範圍、且還沒滾到底時，顯示「還可以往下滑」的提示
  can_scroll_down: boolean = false;

  ngOnInit(): void {
    this.title = this.this_block?.block_title ?? '';
    this.sub_title = this.this_block?.block_subtitle ?? '';
    this.essay = this.this_block?.block_questions?.question_essay ?? 0;
    this.required = this.type === 'text' ? false : (this.this_block?.block_required ?? true);
    this.point = this.this_block?.block_questions?.question_choice?.choice_point ?? 0;

    // 編輯既有的選擇題時，從後端讀取選項（擁有者拿得到正確答案）
    if (this.this_block && this.isChoiceType()) {
      this.optionService.getByBlock(this.surveyId, this.this_block.block_id).subscribe({
        next: list => {
          this.choices = list.map(c => ({ id: c.id, text: c.text, answer: !!c.answer }));
          this.original = new Map(list.map(c => [c.id, { text: c.text, answer: !!c.answer }]));
          setTimeout(() => this.checkScrollable());
        },
        error: () => this.error_message = '讀取選項失敗，請重新整理',
      });
    }
  }

  ngAfterViewInit(): void {
    // 等畫面排版穩定後再量測一次高度，避免抓到還沒完成 layout 的數值
    setTimeout(() => this.checkScrollable());
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    this.checkScrollable();
  }

  onScrollContentScroll(): void {
    this.checkScrollable();
  }

  private checkScrollable(): void {
    const el = this.scrollContentRef?.nativeElement;
    if (!el) {
      return;
    }
    const hasOverflow = el.scrollHeight - el.clientHeight > 2;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight <= 2;
    this.can_scroll_down = hasOverflow && !nearBottom;
  }

  // 拖曳選項排序：選項的 id 和正確答案都跟著物件一起移動，不會錯位
  onChoiceDrop(event: CdkDragDrop<DraftOption[]>): void {
    if (event.previousIndex === event.currentIndex) {
      return;
    }
    moveItemInArray(this.choices, event.previousIndex, event.currentIndex);
    this.checkScrollable();
  }

  // 是否為選擇題（單選/多選），只有這類題型才能新增選項
  isChoiceType(): boolean {
    return this.type === 'single_choice' || this.type === 'multiple_choice';
  }

  /** 是否要設定分數和正確答案：計分問卷 + 必填 + 選擇題（非必填的題目不能計分） */
  get showScoring(): boolean {
    return this.scored && this.required && this.isChoiceType();
  }

  // 「新增」按鈕：為選擇題新增一個新的空白選項
  addChoice(): void {
    if (!this.isChoiceType()) return;
    this.choices.push({ text: '', answer: false });
    setTimeout(() => this.checkScrollable());
  }

  // 刪除選項：已經存過的選項會在按下「儲存」時才真的從後端刪除
  removeChoice(index: number): void {
    this.choices.splice(index, 1);
    setTimeout(() => this.checkScrollable());
  }

  // 切換正確答案：單選題只能有一個正確答案，勾選時把其他選項取消
  toggleAnswer(index: number): void {
    const next = !this.choices[index].answer;
    if (next && this.type === 'single_choice') {
      this.choices.forEach(c => c.answer = false);
    }
    this.choices[index].answer = next;
  }

  /** 存檔前的檢查，有問題就回傳錯誤訊息 */
  private validate(title: string): string | null {
    if (!title || title.length > 50) return '標題需為 1~50 字';
    if (!this.isChoiceType()) return null;

    if (this.choices.length === 0) return '選擇題至少要有 1 個選項';
    if (this.choices.some(c => !c.text.trim() || c.text.trim().length > 50)) return '每個選項需為 1~50 字';

    if (this.showScoring) {
      if (!Number.isInteger(Number(this.point)) || Number(this.point) < 0) return '分數需為 0 以上的整數';
      const correct = this.choices.filter(c => c.answer).length;
      if (Number(this.point) > 0 && correct === 0) return '計分題至少要勾選 1 個正確答案';
      if (this.type === 'single_choice' && correct > 1) return '單選題只能有 1 個正確答案';
    }
    return null;
  }

  // 「儲存」按鈕：依序存題目、刪除/新增/修改選項、排序，全部成功才關閉視窗
  async saveEdit(): Promise<void> {
    if (this.saving) return;
    const title = this.title.trim();
    const problem = this.validate(title);
    if (problem) {
      this.error_message = problem;
      return;
    }

    this.saving = true;
    this.error_message = '';
    try {
      const scoring = this.showScoring;
      const draft: BlockDraft = {
        block_type: this.type,
        block_title: title,
        block_subtitle: this.sub_title,
        block_required: this.type === 'text' ? false : this.required,
        block_questions: this.isChoiceType()
          ? {
            question_choice: {
              choice_single: this.type === 'single_choice',
              choice_choices: [],
              choice_point: scoring ? Number(this.point) : 0,
            }
          }
          : this.type === 'essay'
            ? { question_essay: Number(this.essay) || 0 }
            : undefined,   // 說明欄（text）沒有作答內容
      };

      // 1. 存題目：已經有 id（原本就有，或剛才已經建立過）就用 update，否則用 create
      const blockId = this.this_block?.block_id ?? this.saved_block?.block_id;
      const saved = blockId !== undefined
        ? await firstValueFrom(this.blockService.update(this.surveyId, blockId, draft))
        : await firstValueFrom(this.blockService.create(this.surveyId, draft));
      this.saved_block = saved;   // 立刻記下來，後面就算失敗，重試也不會重複建立

      // 2. 選擇題才同步選項
      if (this.isChoiceType()) {
        const sid = this.surveyId, bid = saved.block_id;

        // 2a. 被刪掉的選項
        const kept = new Set(this.choices.filter(c => c.id !== undefined).map(c => c.id));
        for (const id of [...this.original.keys()]) {
          if (!kept.has(id)) {
            await firstValueFrom(this.optionService.delete(sid, bid, id));
            this.original.delete(id);
          }
        }
        // 2b. 新選項用 create 拿 id，內容有改的用 update。不計分時正確答案一律存 false
        for (const c of this.choices) {
          const text = c.text.trim();
          const answer = scoring && c.answer;
          if (c.id === undefined) {
            c.id = (await firstValueFrom(this.optionService.create(sid, bid, text, answer))).id;
            this.original.set(c.id, { text, answer });
          } else {
            const before = this.original.get(c.id);
            if (!before || before.text !== text || before.answer !== answer) {
              await firstValueFrom(this.optionService.update(sid, bid, c.id, text, answer));
              this.original.set(c.id, { text, answer });
            }
          }
        }
        // 2c. 用畫面上的順序排序
        const final = await firstValueFrom(
          this.optionService.reorder(sid, bid, this.choices.map(c => c.id!)));

        saved.block_questions!.question_choice!.choice_choices = final;
        saved.block_questions!.question_choice!.choice_answer = final.map(o => !!o.answer);
      }

      this.saved.emit(saved);
      this.closed.emit();
    } catch (err: any) {
      this.error_message =
        err.status === 403 ? '只能修改自己的問卷' :
          err.status === 401 ? '登入已過期，請重新登入' :
            err.status === 0 ? '連不到伺服器，請確認後端是否已啟動' :
              err.error?.message ?? '儲存失敗，請稍後再試';
    } finally {
      this.saving = false;
    }
  }

  // 「取消」按鈕：不儲存任何變更，直接關閉視窗
  cancelEdit(): void {
    if (this.saved_block) {
      this.saved.emit(this.saved_block);   // 題目已經建立了（選項存一半失敗），讓 write 的列表和資料庫一致
    }
    this.closed.emit();
  }
}
