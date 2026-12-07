import { Component, Input } from '@angular/core';
import { ButtonComponent } from '../button/button.component';

@Component({
  selector: 'app-warn',
  imports: [ButtonComponent],
  templateUrl: './warn.component.html',
  styleUrl: './warn.component.scss'
})
export class WarnComponent {
  @Input() text: string = '這是內容'
  @Input() middleWidths: string[][] = [['15vw', '按鈕']];
  @Input() functions!: Function[];
}
