import { Injectable, signal, computed, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, of, map, tap, catchError } from 'rxjs';

/** 後端 UserController.UserResponse 回傳的格式（不含密碼） */
export interface UserResponse {
  id: number;
  name: string;
  createdAt: string;
}

/** 登入 / 註冊的結果，給 component 顯示訊息用 */
export interface AuthResult {
  ok: boolean;
  message: string;
}

const SESSION_KEY = 'auth_session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);

  /** Spring Boot 後端的 /user API，協定與主機跟著目前網頁走 */
  private readonly apiUrl =
    `${window.location.protocol}//${window.location.hostname}:8080/user`;

  /** 目前登入的使用者名稱，未登入時為 null */
  readonly currentUser = signal<string | null>(localStorage.getItem(SESSION_KEY));

  /** 是否已登入 */
  readonly isLoggedIn = computed(() => this.currentUser() !== null);

  /** 註冊：POST /user */
  register(username: string, password: string): Observable<AuthResult> {
    username = username.trim();
    if (!username || !password) {
      return of({ ok: false, message: '帳號與密碼不可為空白' });
    }

    return this.http.post<UserResponse>(this.apiUrl, { name: username, password }).pipe(
      map(() => ({ ok: true, message: '註冊成功，請登入' })),
      catchError((err: HttpErrorResponse) =>
        of({
          ok: false,
          message:
            err.status === 409 ? '這個帳號已經被註冊過了' :
              err.status === 0 ? '連不到伺服器，請確認後端是否已啟動' :
                '註冊失敗，請稍後再試',
        })
      )
    );
  }

  /** 登入：POST /user/login */
  login(username: string, password: string): Observable<AuthResult> {
    username = username.trim();
    if (!username || !password) {
      return of({ ok: false, message: '帳號與密碼不可為空白' });
    }

    return this.http
      .post<UserResponse>(`${this.apiUrl}/login`, { name: username, password },
        { withCredentials: true })
      .pipe(
        tap((user) => {
          localStorage.setItem(SESSION_KEY, user.name);
          this.currentUser.set(user.name);
        }),
        map(() => ({ ok: true, message: '登入成功' })),
        catchError((err: HttpErrorResponse) =>
          of({
            ok: false,
            message:
              err.status === 401 ? '帳號或密碼錯誤' :
                err.status === 0 ? '連不到伺服器，請確認後端是否已啟動' :
                  '登入失敗，請稍後再試',
          })
        )
      );
  }

  /** 登出：POST /user/logout 清掉後端的 session，前端的登入狀態不管成功與否都清掉 */
  logout(): void {
    this.http.post(`${this.apiUrl}/logout`, null, { withCredentials: true }).subscribe({
      error: () => { },   // 連不到後端也照樣登出前端；session 之後會自己過期
    });
    localStorage.removeItem(SESSION_KEY);
    this.currentUser.set(null);
  }
}
