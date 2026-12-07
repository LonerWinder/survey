import { Component, inject } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ButtonComponent } from '../../elements/button/button.component';
import { TooltipComponent } from '../../elements/tooltip/tooltip.component';
import { SurveyService } from '../../services/survey.service';
import { itemNames } from '../../structure/item-names';
import { CalendarComponent } from '../../elements/calendar/calendar.component';
import { ClockComponent } from '../../elements/clock/clock.component';
import { lockScroll } from '../../services/scroll-lock';

/** Date → "2026-10-20T09:30"（當地時間，給 datetime-local 和後端用） */
function toLocal(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

@Component({
  selector: 'app-build',
  imports: [ButtonComponent, FormsModule, TooltipComponent, CalendarComponent, ClockComponent],
  templateUrl: './build.component.html',
  styleUrl: './build.component.scss'
})
export class BuildComponent {
  /** 這個覆蓋層開著時，背景不能捲動 */
  private scrollLock = lockScroll();

  private surveyService = inject(SurveyService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  // 預設：現在 ～ 一小時後
  private now = new Date();
  private later = new Date(this.now.getTime() + 60 * 60 * 1000);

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
  start = toLocal(new Date());
  end = toLocal(new Date(Date.now() + 60 * 60 * 1000));   // 預設一小時後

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

  build() {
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

    this.surveyService.create({
      name: this.title.trim(),
      start: toLocal(start),
      end: toLocal(end),
      point: this.point,
      icon: this.icon,
      archive: this.archive,          // ← 加
    }).subscribe({
      next: () => {
        this.saving = false;
        this.surveyService.notifyChanged();
        this.close();
      },
      error: (err) => {
        this.saving = false;
        this.error_message =
          err.status === 401 ? '登入已過期，請重新登入' :
            err.status === 0 ? '連不到伺服器，請確認後端是否已啟動' :
              err.error?.message ?? '新增問卷失敗，請稍後再試';
      }
    });
  }

  cancel() {
    this.error_message = '';
    this.close();
  }

  /** /all/build → /all */
  private close() {
    this.router.navigate(['..'], { relativeTo: this.route });
  }

  unopen(code: number) {
    switch (code) {
      case 0: this.error_message = '建立後才能編輯內容'; break;
      case 1: this.error_message = '建立後才能查看結果'; break;
      case 2: this.error_message = '建立後才能預覽表單'; break;
    }
  }
}
