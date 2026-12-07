import { block, Survey } from './../../structure/survey_structure';
import { Component, Input, Output, EventEmitter, inject } from '@angular/core';
import { QuestionComponent } from '../question/question.component';
import { ButtonComponent } from '../../elements/button/button.component';
import { WarnComponent } from '../../elements/warn/warn.component';
import { TooltipComponent } from '../../elements/tooltip/tooltip.component';
import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { SurveyService } from '../../services/survey.service';
import { BlockService } from '../../services/block.service';
import { Router, ActivatedRoute } from '@angular/router';
import { lockScroll } from '../../services/scroll-lock';


@Component({
  selector: 'app-write',
  imports: [QuestionComponent, ButtonComponent, WarnComponent, TooltipComponent, DragDropModule],
  templateUrl: './write.component.html',
  styleUrl: './write.component.scss'
})
export class WriteComponent {
  /** 這個覆蓋層開著時，背景不能捲動 */
  private scrollLock = lockScroll();


  private route = inject(ActivatedRoute);
  private router = inject(Router);
  surveyId = 0;

  @Input() blocks: block[] = [];
  @Input() item: number = 1;
  @Input() name: string = '';
  // 完整的問卷資料（title/icon/時間/計分/封存...），由 own.component 組出目前畫面上的最新值再傳進來。
  // 「儲存變更」要打 PUT /api/surveys/:id，後端是整包覆蓋，所以除了 blocks 以外的欄位也要帶正確的值。
  // 新增問卷、還沒有 survey_id 的情況下會是 undefined，這時候不能真的存到雲端。
  @Input() survey?: Survey;
  // 儲存成功或取消時通知外層（own.component）關閉 build 頁面
  @Output() closed = new EventEmitter<void>();

  questions: block[] = this.blocks;
  edit: boolean = false;
  selected_block: block | undefined;

  // 準備要刪除的題目 index，非 null 時顯示確認視窗；使用者按「是」才會真的刪除
  pending_delete_index: number | null = null;

  // 刪除按鈕上方的「刪除」提示文字，滑鼠移到 X 按鈕上時顯示、跟著游標移動
  delete_tooltip_visible: boolean = false;
  delete_tooltip_x: number = 0;
  delete_tooltip_y: number = 0;

  saving: boolean = false;
  error_message: string = '';

  private blockService = inject(BlockService);
  private surveyService = inject(SurveyService);

  ngOnInit() {
    // write 是 edit/:id 的子路由，id 在父路由上
    this.surveyId = Number(this.route.parent!.snapshot.paramMap.get('id'));
    this.surveyService.getById(this.surveyId).subscribe(s => this.survey = s); // 拿 name / icon
    this.blockService.getBySurvey(this.surveyId).subscribe(b => this.blocks = b);  // 新增的方法，見下面
  }

  protected close() {
    this.router.navigate(['.'], { relativeTo: this.route.parent });
  }

  block_type(block_type: string): string {
    switch (block_type) {
      case 'single_choice':
        return '單選'
      case 'multiple_choice':
        return '多選'
      case 'text':
        return '說明'
      case 'essay':
        return '問答'
      default:
        return '未知'
    }
  }
  open(index: number): void {
    this.selected_block = this.blocks[index];
    this.edit = true;
  }

  // 滑鼠移到刪除按鈕上時，讓提示文字跟著游標移動（跟 own.component 的圖示提示是同一套做法）
  onDeleteButtonMouseMove(event: MouseEvent): void {
    this.delete_tooltip_x = ((event.clientX + 16) / window.innerWidth) * 100;
    this.delete_tooltip_y = ((event.clientY + 16) / window.innerHeight) * 100;
  }

  // 由 app-question-edit 關閉事件觸發：不論是「儲存」或「取消」都會關閉編輯視窗
  closeEdit(): void {
    this.edit = false;
  }

  // 拖曳題目排序：先更新畫面上的順序，再把新的 id 順序送到後端寫入 block_order
  onBlockDrop(event: CdkDragDrop<block[]>): void {
    if (event.previousIndex === event.currentIndex) {
      return;
    }
    const before = [...this.blocks];   // 後端失敗時還原用
    moveItemInArray(this.blocks, event.previousIndex, event.currentIndex);
    this.error_message = '';

    this.blockService.reorder(this.surveyId, this.blocks.map(b => b.block_id)).subscribe({
      error: (err) => {
        this.blocks = before;
        this.error_message =
          err.status === 403 ? '只能修改自己的問卷' :
            err.status === 401 ? '登入已過期，請重新登入' :
              err.status === 400 ? '題目清單和伺服器不一致，請重新整理' :
                err.status === 0 ? '連不到伺服器，請確認後端是否已啟動' :
                  err.error?.message ?? '排序儲存失敗，請稍後再試';
      }
    });
  }

  // 新增一個空白題目/頁面到列表最後，並立刻打開編輯視窗讓使用者填內容
  // block_id 在這裡統一產生一次，之後不管怎麼拖曳排序都不會變，讓已經送出的回覆永遠對得到正確的題目
  new_type = 'single_choice';   // 新增題目時要建立的題型，傳給 question

  // 「新增單選題」：打開空白的編輯視窗，存檔後才會出現在列表
  addChoiceQuestion(): void {
    this.selected_block = undefined;
    this.new_type = 'single_choice';
    this.edit = true;
  }

  // 「新增多選題」：和單選題一樣，只是可以勾選多個選項
  addMultipleQuestion(): void {
    this.selected_block = undefined;
    this.new_type = 'multiple_choice';
    this.edit = true;
  }

  // 「新增問答題」
  addEssayQuestion(): void {
    this.selected_block = undefined;
    this.new_type = 'essay';
    this.edit = true;
  }

  // 「新增說明欄」：只有標題和副標題，不需要使用者作答
  addTextBlock(): void {
    this.selected_block = undefined;
    this.new_type = 'text';
    this.edit = true;
  }

  // question 存檔成功：列表裡有這題就替換，沒有就加到最後
  onSaved(b: block): void {
    const i = this.blocks.findIndex(x => x.block_id === b.block_id);
    if (i >= 0) {
      this.blocks[i] = b;
    } else {
      this.blocks.push(b);
    }
  }

  // 點擊 block 最右邊的刪除按鈕：先跳出確認視窗，不會直接刪掉
  requestDeleteBlock(index: number, event: Event): void {
    event.stopPropagation();
    this.delete_tooltip_visible = false;   // 按鈕被移除時不會觸發 mouseleave，要手動關掉提示
    this.pending_delete_index = index;
  }

  // 確認刪除（warn 視窗「是」）：先呼叫後端刪除（後端會一併刪除選項並重新編號），成功後才從畫面移除
  confirmDeleteBlock = (): void => {
    if (this.pending_delete_index === null) {
      return;
    }
    const removed = this.blocks[this.pending_delete_index];
    this.pending_delete_index = null;
    if (!removed) {
      return;
    }
    this.error_message = '';

    this.blockService.delete(this.surveyId, removed.block_id).subscribe({
      next: () => {
        // 用 id 找位置，避免等待回應期間列表順序改變而刪錯題
        const i = this.blocks.findIndex(b => b.block_id === removed.block_id);
        if (i >= 0) {
          this.blocks.splice(i, 1);
        }
        if (this.edit && this.selected_block === removed) {
          this.edit = false;
          this.selected_block = undefined;
        }
      },
      error: (err) => {
        this.error_message =
          err.status === 403 ? '只能修改自己的問卷' :
            err.status === 401 ? '登入已過期，請重新登入' :
              err.status === 404 ? '題目不存在，請重新整理' :
                err.status === 0 ? '連不到伺服器，請確認後端是否已啟動' :
                  err.error?.message ?? '刪除失敗，請稍後再試';
      }
    });
  }

  // 取消刪除（warn 視窗「否」）：什麼都不做，關掉確認視窗
  cancelDeleteBlock = (): void => {
    this.pending_delete_index = null;
  }

  // 「儲存變更」：真的打後端 API 把目前的題目清單存進資料庫，成功後關閉整個 build 頁面
  saveChanges(): void {
    this.surveyService.notifyChanged();
    this.close();
  }
}
