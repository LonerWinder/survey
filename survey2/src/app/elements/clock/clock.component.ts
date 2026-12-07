import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
@Component({
  selector: 'app-clock',
  imports: [FormsModule],
  templateUrl: './clock.component.html',
  styleUrl: './clock.component.scss'
})
export class ClockComponent {
  @Input() hour = 0;
  @Input() minute = 0;
  @Output() timeChange = new EventEmitter<{ hour: number; minute: number }>();

  changeHour(delta: number): void {
    this.hour = (this.hour + delta + 24) % 24;
    this.emit();
  }

  changeMinute(delta: number): void {
    this.minute = (this.minute + delta + 60) % 60;
    this.emit();
  }

  pad(n: number): string {
    return n.toString().padStart(2, '0');
  }

  private emit(): void {
    this.timeChange.emit({ hour: this.hour, minute: this.minute });
  }
  onHourInput(raw: string): void {
    const n = parseInt(raw, 10);
    this.hour = Number.isNaN(n) ? this.hour : Math.min(23, Math.max(0, n));
    this.emit();
  }

  onMinuteInput(raw: string): void {
    const n = parseInt(raw, 10);
    this.minute = Number.isNaN(n) ? this.minute : Math.min(59, Math.max(0, n));
    this.emit();
  }
}
