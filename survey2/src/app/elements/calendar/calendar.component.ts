import {
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Inject,
  Input,
  LOCALE_ID,
  OnChanges,
  Output,
  SimpleChanges,
  forwardRef,
} from '@angular/core';
import { formatDate } from '@angular/common';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { ButtonComponent } from '../button/button.component';

interface DayCell {
  date: Date;
  inMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
  disabled: boolean;
}

/**
 * 可共用的日期選擇器元件。
 *
 * 用法一（一般雙向綁定）：
 *   <app-calendar [(value)]="myDate"></app-calendar>
 *
 * 用法二（Template-driven Forms）：
 *   <app-calendar [(ngModel)]="myDate"></app-calendar>
 *
 * 用法三（Reactive Forms）：
 *   <app-calendar formControlName="startDate"></app-calendar>
 */
@Component({
  selector: 'app-calendar',
  imports: [ButtonComponent],
  templateUrl: './calendar.component.html',
  styleUrl: './calendar.component.scss',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => CalendarComponent),
      multi: true,
    },
  ],
})
export class CalendarComponent implements ControlValueAccessor, OnChanges {
  /** 目前選取的日期，可傳入 Date 或 ISO 字串。 */
  @Input() value: Date | string | null = null;
  /** 可選取的最小日期（含）。 */
  @Input() min: Date | string | null = null;
  /** 可選取的最大日期（含）。 */
  @Input() max: Date | string | null = null;
  /** 尚未選取日期時顯示的文字。 */
  @Input() placeholder = '選擇日期';
  /** 一週的第一天，0 = 星期日、1 = 星期一。 */
  @Input() startOfWeek: 0 | 1 = 0;
  /** true 時常駐顯示日曆本體（不彈出、不可收合），適合直接嵌在版面中。 */
  @Input() inline = false;

  @Output() valueChange = new EventEmitter<Date | null>();

  isOpen = false;
  disabled = false;
  selected: Date | null = null;
  viewYear = new Date().getFullYear();
  viewMonth = new Date().getMonth();
  weeks: DayCell[][] = [];


  private onChange: (value: Date | null) => void = () => { };
  private onTouched: () => void = () => { };

  constructor(
    private elementRef: ElementRef<HTMLElement>,
    @Inject(LOCALE_ID) private locale: string
  ) {
    this.buildMonth();
  }

  get weekdayLabels(): string[] {
    return this.startOfWeek === 1
      ? ['一', '二', '三', '四', '五', '六', '日']
      : ['日', '一', '二', '三', '四', '五', '六'];
  }

  get panelVisible(): boolean {
    return this.inline || this.isOpen;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['value']) {
      this.applyValue(this.toDate(this.value));
    }
    if (changes['min'] || changes['max'] || changes['startOfWeek']) {
      this.buildMonth();
    }
  }

  // ---- ControlValueAccessor ----
  writeValue(value: Date | string | null): void {
    this.applyValue(this.toDate(value));
  }
  registerOnChange(fn: (value: Date | null) => void): void {
    this.onChange = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
    if (isDisabled) {
      this.isOpen = false;
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.inline || !this.isOpen) return;
    if (!this.elementRef.nativeElement.contains(event.target as Node)) {
      this.close();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.inline || !this.isOpen) return;
    this.close();
  }

  get displayText(): string {
    return this.selected ? formatDate(this.selected, 'yyyy/MM/dd', this.locale) : this.placeholder;
  }

  get headerText(): string {
    return formatDate(new Date(this.viewYear, this.viewMonth, 1), 'yyyy 年 M 月', this.locale);
  }

  get canGoPrev(): boolean {
    const min = this.toDate(this.min);
    if (!min) return true;
    return new Date(this.viewYear, this.viewMonth, 0) >= min;
  }

  get canGoNext(): boolean {
    const max = this.toDate(this.max);
    if (!max) return true;
    return new Date(this.viewYear, this.viewMonth + 1, 1) <= max;
  }

  toggle(): void {
    if (this.disabled || this.inline) return;
    if (this.isOpen) {
      this.close();
    } else {
      this.open();
    }
  }

  open(): void {
    if (this.disabled || this.inline || this.isOpen) return;
    const base = this.selected ?? new Date();
    this.viewYear = base.getFullYear();
    this.viewMonth = base.getMonth();
    this.buildMonth();
    this.isOpen = true;
  }

  close(): void {
    if (this.inline || !this.isOpen) return;
    this.isOpen = false;
    this.onTouched();
  }

  prevMonth(): void {
    if (!this.canGoPrev) return;
    this.viewMonth--;
    if (this.viewMonth < 0) {
      this.viewMonth = 11;
      this.viewYear--;
    }
    this.buildMonth();
  }

  nextMonth(): void {
    if (!this.canGoNext) return;
    this.viewMonth++;
    if (this.viewMonth > 11) {
      this.viewMonth = 0;
      this.viewYear++;
    }
    this.buildMonth();
  }

  selectDay(cell: DayCell): void {
    if (this.disabled || cell.disabled) return;
    this.pickDate(cell.date);
  }

  goToday(): void {
    if (this.disabled) return;
    const today = this.stripTime(new Date());
    if (this.isDateDisabled(today)) return;
    this.pickDate(today);
  }

  private pickDate(date: Date): void {
    this.applyValue(date, true);
    this.close();
  }

  private applyValue(date: Date | null, emit = false): void {
    this.selected = date;
    if (date) {
      this.viewYear = date.getFullYear();
      this.viewMonth = date.getMonth();
    }
    this.buildMonth();
    if (emit) {
      this.valueChange.emit(this.selected);
      this.onChange(this.selected);
      this.onTouched();
    }
  }

  private buildMonth(): void {
    const firstOfMonth = new Date(this.viewYear, this.viewMonth, 1);
    const offset = (firstOfMonth.getDay() - this.startOfWeek + 7) % 7;
    const gridStart = new Date(this.viewYear, this.viewMonth, 1 - offset);
    const today = this.stripTime(new Date());
    const weeks: DayCell[][] = [];
    const cursor = new Date(gridStart);
    for (let w = 0; w < 6; w++) {
      const week: DayCell[] = [];
      for (let d = 0; d < 7; d++) {
        const date = new Date(cursor);
        week.push({
          date,
          inMonth: date.getMonth() === this.viewMonth,
          isToday: date.getTime() === today.getTime(),
          isSelected: !!this.selected && date.getTime() === this.selected.getTime(),
          disabled: this.isDateDisabled(date),
        });
        cursor.setDate(cursor.getDate() + 1);
      }
      weeks.push(week);
    }
    this.weeks = weeks;
  }

  private isDateDisabled(date: Date): boolean {
    const min = this.toDate(this.min);
    const max = this.toDate(this.max);
    if (min && date < min) return true;
    if (max && date > max) return true;
    return false;
  }

  private toDate(value: Date | string | null | undefined): Date | null {
    if (!value) return null;
    const d = value instanceof Date ? new Date(value.getTime()) : new Date(value);
    return isNaN(d.getTime()) ? null : this.stripTime(d);
  }

  private stripTime(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }
}
