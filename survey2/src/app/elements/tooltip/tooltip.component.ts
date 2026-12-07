import { Component, Input } from '@angular/core';
import { NgIf } from '@angular/common';

@Component({
  selector: 'app-tooltip',
  imports: [NgIf],
  templateUrl: './tooltip.component.html',
  styleUrl: './tooltip.component.scss'
})
export class TooltipComponent {
  @Input() visible = false;
  @Input() x = 0;
  @Input() y = 0;

  /** x / y 是 vw / vh 百分比；換成整數 px，邊框才會對齊像素、不會出現拼接縫 */
  get leftPx(): number { return Math.round(this.x * window.innerWidth / 100); }
  get topPx(): number { return Math.round(this.y * window.innerHeight / 100); }
}
