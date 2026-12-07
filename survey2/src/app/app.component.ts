import { Component, signal } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { RouterOutlet } from '@angular/router';
import { HeaderComponent } from './components/header/header.component';
import { AuthService } from './auth/auth.service';
import { LoginComponent } from './auth/login/login.component';
import { RegisterComponent } from './auth/register/register.component';
import { BookComponent } from './components/fill/fill.component';
import { SharedService } from './services/shared.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, HeaderComponent, LoginComponent, RegisterComponent, BookComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent {
  constructor(public auth: AuthService, public overlay: SharedService, private router: Router, private route: ActivatedRoute) { };
  authMode = signal<'login' | 'register'>('login');

  build() {
    const current = this.router.url.split('?')[0];   // 例如 "/all"
    if (current.endsWith('/build')) return;          // 已經在 build 了就不用再跳
    this.router.navigateByUrl(`${current}/build`);   // → "/all/build"
  }
}
