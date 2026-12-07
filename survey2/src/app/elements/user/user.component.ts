import { Component,inject } from '@angular/core';
import { AuthService } from '../../auth/auth.service';
import { TooltipComponent } from '../tooltip/tooltip.component';

@Component({
  selector: 'app-user',
  imports: [TooltipComponent],
  templateUrl: './user.component.html',
  styleUrl: './user.component.scss'
})
export class UserComponent {
  auth = inject(AuthService);

  tooltipVisible = false;
  tooltipX = 0;
  tooltipY = 0;

  logout(): void {
    this.auth.logout();
  }

  onMouseMove(event: MouseEvent): void {
    this.tooltipX = ((event.clientX + 16) / window.innerWidth) * 100;
    this.tooltipY = ((event.clientY + 16) / window.innerHeight) * 100;
  }
}
