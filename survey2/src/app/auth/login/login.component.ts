import { ButtonComponent } from '../../elements/button/button.component';
import { Component, signal, Output, EventEmitter, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../auth.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule, ButtonComponent],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss'
})
export class LoginComponent {
  private auth = inject(AuthService);

  @Output() switchToRegister = new EventEmitter<void>();

  username = '';
  password = '';
  errorMessage = signal<string | null>(null);

  onSubmit(): void {
    this.errorMessage.set(null);
    this.auth.login(this.username, this.password).subscribe(result => {
      if (!result.ok) this.errorMessage.set(result.message);
    });
  }
}
