import { Component, input, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Survey } from '../../structure/survey_structure';
import { DatePipe } from '@angular/common';
import { state_check } from '../../structure/state_check';
import { TooltipComponent } from '../tooltip/tooltip.component';
import { AuthService } from '../../auth/auth.service';
import { SharedService } from '../../services/shared.service';

@Component({
  selector: 'app-server',
  imports: [DatePipe, TooltipComponent,],
  templateUrl: './server.component.html',
  styleUrl: './server.component.scss'
})
export class ServerComponent {
  private router = inject(Router);
  auth = inject(AuthService);
  survey = input.required<Survey>();
  constructor(public overlay: SharedService) { }

  state = computed(() => state_check(this.survey().survey_time, this.survey().survey_archive));

  state_url = computed(() =>
    this.state() === '進行中' ? '/gui/online.png' : '/gui/offline.png'
  );

  point = computed(() =>
    this.survey().survey_point ? '計分' : '問卷'
  );

  tooltipVisible = false;
  tooltipX = 0;
  tooltipY = 0;

  onMouseMove(event: MouseEvent): void {
    this.tooltipX = ((event.clientX + 16) / window.innerWidth) * 100;
    this.tooltipY = ((event.clientY + 16) / window.innerHeight) * 100;
  }

  open() {
    if (this.auth.currentUser() === this.survey().survey_builder) {
      // 自己的問卷：不管什麼狀態，一律打開編輯表單
      const current = this.router.url.split('?')[0];
      this.router.navigateByUrl(`${current}/edit/${this.survey().survey_id}`);
    } else {
      // 別人的問卷：打開書本。進行中可以作答；未開始 / 已結束 / 已封存只顯示提醒（填過的人會看到得分）
      this.overlay.open(this.survey());
    }
  }
}
