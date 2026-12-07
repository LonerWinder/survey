import { ButtonComponent } from '../../elements/button/button.component';
import { Component, signal, Output, EventEmitter, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../auth.service';

@Component({
  selector: 'app-register',
  imports: [FormsModule, ButtonComponent],
  templateUrl: './register.component.html',
  styleUrl: './register.component.scss'
})
export class RegisterComponent {
  private auth = inject(AuthService);

  @Output() switchToLogin = new EventEmitter<void>();

  username = '';
  password = '';
  confirmPassword = '';
  errorMessage = signal<string | null>(null);
  successMessage = signal<string | null>(null);

  onSubmit(): void {
    this.errorMessage.set(null);
    this.successMessage.set(null);

    if (this.password !== this.confirmPassword) {
      this.errorMessage.set('兩次輸入的密碼不一致');
      return;
    }

    this.auth.register(this.username, this.password).subscribe((result) => {
      if (result.ok) {
        this.successMessage.set(result.message);
        setTimeout(() => this.switchToLogin.emit(), 800);
      } else {
        this.errorMessage.set(result.message);
      }
    });
  }
}
