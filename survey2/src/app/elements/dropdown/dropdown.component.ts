import {
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  Output,
  forwardRef,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/** 下拉選單的一個選項；info 是顯示在右側的灰色補充文字（可省略） */
export interface DropdownOption<T = unknown> {
  value: T;
  label: string;
  info?: string;
}

/**
 * 可共用的下拉選單元件（做法參考 app-calendar）。
 *
 * 用法一（一般雙向綁定）：
 *   <app-dropdown [options]="opts" [(value)]="selected"></app-dropdown>
 *
 * 用法二（Template-driven Forms）：
 *   <app-dropdown [options]="opts" [(ngModel)]="selected"></app-dropdown>
 *
 * 用法三（Reactive Forms）：
 *   <app-dropdown [options]="opts" formControlName="person"></app-dropdown>
 */
@Component({
  selector: 'app-dropdown',
  imports: [],
  templateUrl: './dropdown.component.html',
  styleUrl: './dropdown.component.scss',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => DropdownComponent),
      multi: true,
    },
  ],
})
export class DropdownComponent implements ControlValueAccessor {
  /** 所有選項 */
  @Input() options: DropdownOption[] = [];
  /** 目前選取的值 */
  @Input() value: unknown = null;
  /** 沒有選取任何選項時顯示的文字 */
  @Input() placeholder = '請選擇';

  @Output() valueChange = new EventEmitter<unknown>();

  isOpen = false;
  disabled = false;

  private onChange: (value: unknown) => void = () => { };
  private onTouched: () => void = () => { };

  constructor(private elementRef: ElementRef<HTMLElement>) { }

  // ---- ControlValueAccessor ----
  writeValue(value: unknown): void {
    this.value = value;
  }
  registerOnChange(fn: (value: unknown) => void): void {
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

  /** 點下拉選單以外的地方就收起來 */
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.isOpen) return;
    if (!this.elementRef.nativeElement.contains(event.target as Node)) {
      this.close();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.close();
  }

  get selectedOption(): DropdownOption | undefined {
    return this.options.find(o => o.value === this.value);
  }

  get displayText(): string {
    return this.selectedOption?.label ?? this.placeholder;
  }

  toggle(): void {
    if (this.disabled) return;
    this.isOpen = !this.isOpen;
    if (!this.isOpen) this.onTouched();
  }

  close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.onTouched();
  }

  select(option: DropdownOption): void {
    if (this.disabled) return;
    this.value = option.value;
    this.valueChange.emit(this.value);
    this.onChange(this.value);
    this.close();
  }
}
