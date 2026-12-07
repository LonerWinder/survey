import { Component, DestroyRef, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { SignComponent } from '../../elements/sign/sign.component';
import { UserComponent } from '../../elements/user/user.component';

@Component({
  selector: 'app-header',
  imports: [SignComponent, UserComponent],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss'
})
export class HeaderComponent {
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  routes_list: string[] = ['all', 'mine', 'archive'];

  ngOnInit(): void {
    // 1. 先用目前的網址設定一次
    this.updatePage(this.router.url);

    // 2. 之後每次換頁完成，都重新判斷
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),   // header 被移除時（例如登出）自動取消監聽
      )
      .subscribe(e => this.updatePage(e.urlAfterRedirects));
  }

  /** "/mine/edit/3?x=1" → 取第一段 "mine" → 對應到第 1 頁 */
  private updatePage(url: string): void {
    const first = url.split('?')[0].split('/')[1] ?? '';
    const index = this.routes_list.indexOf(first);
    if (index !== -1) {
      this.page_now = index;
    }
  }

  pages: number[] = [0, 1, 2];
  page_names: string[] = ['所有表單', '我的表單', '已封存'];
  page_now: number = 0;
}
