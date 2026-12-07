import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-button',
  imports: [],
  templateUrl: './button.component.html',
  styleUrl: './button.component.scss'
})
export class ButtonComponent {
  @Input() middleWidth: string[] = ['15vw', '按鈕'];
  @Input() type: 'button' | 'submit' = 'button';
  @Input() disabled: boolean | null = false;
  @Input() locked = false;
}
