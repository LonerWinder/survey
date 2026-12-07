import { Component, DestroyRef, inject } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { AuthService } from '../../auth/auth.service';
import { ButtonComponent } from '../../elements/button/button.component';
import { TooltipComponent } from '../../elements/tooltip/tooltip.component';
import { lockScroll } from '../../services/scroll-lock';

@Component({
  selector: 'app-die',
  imports: [ButtonComponent, TooltipComponent],
  templateUrl: './die.component.html',
  styleUrl: './die.component.scss'
})
export class DieComponent {
  /** 這個覆蓋層開著時，背景不能捲動 */
  private scrollLock = lockScroll();

  auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  /** 跟原版一樣，死亡畫面出現 1 秒（20 tick）後按鈕才能按 */
  ready = false;
  private readyTimer = setTimeout(() => this.ready = true, 1000);
  private stopTimer = inject(DestroyRef).onDestroy(() => clearTimeout(this.readyTimer));

  /** 死因：網址 /die/:reason 的 reason */
  private reason = this.route.snapshot.paramMap.get('reason');

  /** 依死因顯示的死亡訊息；亂打或沒帶 → 掉到世界外 */
  get message(): string {
    const name = this.auth.currentUser() ?? '';
    switch (this.reason) {
      case 'edit':    return `${name} 編輯了不屬於他的表單`;
      case 'preview': return `${name} 偷看了不屬於他的表單`;
      case 'stats':   return `${name} 偷看了別人的問卷結果`;
      default:        return `${name} 掉到世界外了`;
    }
  }
  tooltipVisible = false;
  tooltipX = 0;
  tooltipY = 0;

  /** 「回到表單列表」 */
  backToList(): void {
    this.router.navigate(['/all']);
  }

  onMouseMove(event: MouseEvent): void {
    this.tooltipX = ((event.clientX + 16) / window.innerWidth) * 100;
    this.tooltipY = ((event.clientY + 16) / window.innerHeight) * 100;
  }
}
