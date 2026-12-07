import { Component, inject } from '@angular/core';
import { Router, ActivatedRoute, RouterOutlet } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ButtonComponent } from '../../elements/button/button.component';
import { TooltipComponent } from '../../elements/tooltip/tooltip.component';
import { SurveyService } from '../../services/survey.service';
import { ResponseService } from '../../services/response.service';
import { itemNames } from '../../structure/item-names';
import { CalendarComponent } from '../../elements/calendar/calendar.component';
import { ClockComponent } from '../../elements/clock/clock.component';
import { lockScroll } from '../../services/scroll-lock';

function toLocal(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

@Component({
  selector: 'app-edit',
  imports: [ButtonComponent, FormsModule, TooltipComponent, CalendarComponent, ClockComponent, RouterOutlet],
  templateUrl: './edit.component.html',
  styleUrl: './edit.component.scss'
})
export class EditComponent {
  /** 這個覆蓋層開著時，背景不能捲動 */
  private scrollLock = lockScroll();

  private surveyService = inject(SurveyService);
  private responseService = inject(ResponseService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  // 預設：現在 ～ 一小時後
  private now = new Date();
  private later = new Date(this.now.getTime() + 60 * 60 * 1000);

  surveyId = 0;
  loading = true;
  /** 讀取問卷失敗時為 true，畫面只顯示錯誤訊息和返回按鈕，不顯示表單 */
  load_failed = false;

  ngOnInit() {
    this.surveyId = Number(this.route.snapshot.paramMap.get('id'));

    this.surveyService.getById(this.surveyId).subscribe({
      next: s => {
        this.title = s.survey_name;
        this.original_name = s.survey_name;
        this.point = s.survey_point;
        this.archive = s.survey_archive;
        this.icon = s.Survey_icon;

        // 後端給的是 "2026-10-20T09:30:00"（沒有 Z），new Date() 會當成本地時間，不會差 8 小時
        const start = new Date(s.survey_time.start_time);
        const end = new Date(s.survey_time.end_time);

        this.start_date = start;
        this.start_hour = start.getHours();
        this.start_minute = start.getMinutes();

        this.end_date = end;
        this.end_hour = end.getHours();
        this.end_minute = end.getMinutes();

        this.loading = false;
      },
      error: err => {
        this.loading = false;
        this.load_failed = true;
        this.error_message = err.status === 404 ? '問卷不存在' : '讀取問卷失敗';
      }
    });
  }

  start_date: Date = this.now;
  start_hour = this.now.getHours();
  start_minute = this.now.getMinutes();

  end_date: Date = this.later;
  end_hour = this.later.getHours();
  end_minute = this.later.getMinutes();

  onStartTimeChange(t: { hour: number; minute: number }) {
    this.start_hour = t.hour;
    this.start_minute = t.minute;
  }
  onEndTimeChange(t: { hour: number; minute: number }) {
    this.end_hour = t.hour;
    this.end_minute = t.minute;
  }

  /** 日期 + 時、分 → 一個 Date */
  private compose(date: Date, hour: number, minute: number): Date {
    const d = new Date(date);
    d.setHours(hour, minute, 0, 0);
    return d;
  }

  // 表單欄位
  title = '';
  point = false;
  archive = false;
  icon = 1;

  // 圖示選擇
  icon_choose = false;
  row_count = [0, 1, 2];
  names = itemNames;

  // tooltip
  tooltipVisible = false;
  tooltipX = 0;
  tooltipY = 0;
  tooltipText = '';

  saving = false;
  error_message = '';

  onMouseMove(event: MouseEvent): void {
    this.tooltipX = ((event.clientX + 16) / window.innerWidth) * 100;
    this.tooltipY = ((event.clientY + 16) / window.innerHeight) * 100;
  }

  openIconChoose(): void {
    this.icon_choose = true;
    this.tooltipVisible = false;
  }

  chooseIcon(iconIndex: number): void {
    this.icon = iconIndex;
    this.icon_choose = false;
    this.tooltipVisible = false;
  }

  save() {
    if (this.saving) return;
    if (!this.title.trim()) {
      this.error_message = '請輸入問卷名稱';
      return;
    }

    const start = this.compose(this.start_date, this.start_hour, this.start_minute);
    const end = this.compose(this.end_date, this.end_hour, this.end_minute);

    if (end <= start) {
      this.error_message = '結束時間需晚於開始時間';
      return;
    }

    this.saving = true;
    this.error_message = '';

    this.surveyService.update(this.surveyId, {
      name: this.title.trim(),
      start: toLocal(start),
      end: toLocal(end),
      point: this.point,
      icon: this.icon,
      archive: this.archive,
    }).subscribe({
      next: () => {
        this.saving = false;
        this.surveyService.notifyChanged();   // 列表會自動重新抓
        this.close();
      },
      error: (err) => {
        this.saving = false;
        this.error_message =
          err.status === 403 ? '只能修改自己的問卷' :
            err.status === 401 ? '登入已過期，請重新登入' :
              err.status === 0 ? '連不到伺服器，請確認後端是否已啟動' :
                err.error?.message ?? '修改失敗，請稍後再試';
      }
    });
  }

  cancel() {
    this.error_message = '';
    this.close();
  }

  /** /all/build → /all */
  private close() {
    this.router.navigate(['.'], { relativeTo: this.route.parent });
  }

  goWrite() {
    // /all/edit/3 → /all/edit/3/write（write 是 edit 的子路由，edit 不會被銷毀，未儲存的內容會保留）
    this.router.navigate(['write'], { relativeTo: this.route });
  }

  // ===== 刪除問卷 =====

  /** 資料庫裡的問卷名稱（確認刪除時要輸入這個，不是畫面上正在修改中的名稱） */
  original_name = '';
  /** 是否顯示刪除確認視窗 */
  confirm_delete = false;
  /** 使用者在確認視窗裡輸入的名稱 */
  delete_input = '';
  /** 已經有幾個人填答；null = 還在讀取或讀取失敗 */
  delete_response_count: number | null = null;
  deleting = false;
  delete_error = '';

  /** 輸入的名稱和問卷名稱完全一樣，才能按「刪除」 */
  get canConfirmDelete(): boolean {
    return this.delete_input === this.original_name && !this.deleting;
  }

  /** 「刪除」按鈕：打開確認視窗，順便查有幾個人填答 */
  openDelete(): void {
    this.confirm_delete = true;
    this.delete_input = '';
    this.delete_error = '';
    this.delete_response_count = null;
    this.responseService.getStats(this.surveyId).subscribe({
      next: s => this.delete_response_count = s.responseCount,
      error: () => this.delete_response_count = null,   // 查不到人數也不影響刪除
    });
  }

  cancelDelete(): void {
    if (this.deleting) return;
    this.confirm_delete = false;
  }

  /** 確認刪除：呼叫後端刪除，成功後通知列表重新整理並關閉頁面 */
  confirmDelete(): void {
    if (!this.canConfirmDelete) return;
    this.deleting = true;
    this.delete_error = '';
    this.surveyService.delete(this.surveyId).subscribe({
      next: () => {
        this.deleting = false;
        this.confirm_delete = false;
        this.surveyService.notifyChanged();
        this.close();
      },
      error: (err) => {
        this.deleting = false;
        this.delete_error =
          err.status === 403 ? '只能刪除自己的問卷' :
            err.status === 404 ? '問卷不存在，可能已經被刪除' :
              err.status === 401 ? '登入已過期，請重新登入' :
                err.status === 0 ? '連不到伺服器，請確認後端是否已啟動' :
                  err.error?.message ?? '刪除失敗，請稍後再試';
      }
    });
  }

  /** 開啟統計書本：/all/edit/3 → /all/stats/3 */
  goStats() {
    this.router.navigate(['stats', this.surveyId], { relativeTo: this.route.parent });
  }
  goPreview() {
    this.router.navigate(['preview', this.surveyId], { relativeTo: this.route.parent });
  }
}

