import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap, map } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface User {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'user';
  age: number | null;
  gender: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  age?: number;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private apiUrl = environment.apiUrl;

  private currentUserSignal = signal<User | null>(this.getStoredUser());

  private tokenSignal = signal<string | null>(this.getStoredToken());

  private loadingSignal = signal<boolean>(false);
  private errorSignal = signal<string | null>(null);

  isLoggedIn = computed(() => !!this.tokenSignal() && !!this.currentUserSignal());

  currentUser = computed(() => this.currentUserSignal());
  currentToken = computed(() => this.tokenSignal());
  isLoading = computed(() => this.loadingSignal());
  error = computed(() => this.errorSignal());

  login(credentials: LoginRequest): Observable<AuthResponse> {
    this.loadingSignal.set(true);
    this.errorSignal.set(null);

    return this.http.post<ApiResponse<AuthResponse>>(`${this.apiUrl}/auth/login`, credentials).pipe(
      tap({
        next: (response) => {
          if (response.success && response.data) {
            this.handleLoginSuccess(response.data);
          }
        },
        error: (error) => {
          this.loadingSignal.set(false);
          this.errorSignal.set(error.error?.error?.message || 'Login failed');
        },
      }),
      map((response) => {
        this.loadingSignal.set(false);

        if (!response.data) {
          throw new Error('Invalid login response');
        }

        return response.data;
      }),
    );
  }

  register(data: RegisterRequest): Observable<{ message: string }> {
    this.loadingSignal.set(true);
    this.errorSignal.set(null);

    return this.http
      .post<ApiResponse<{ message: string; userId: number }>>(`${this.apiUrl}/auth/register`, data)
      .pipe(
        tap({
          error: (error) => {
            this.loadingSignal.set(false);
            this.errorSignal.set(error.error?.error?.message || 'Registration failed');
          },
        }),
        map((response) => {
          this.loadingSignal.set(false);

          return {
            message: response.data?.message || 'Registration successful',
          };
        }),
      );
  }

  verifyEmail(token: string): Observable<{ message: string }> {
    return this.http
      .get<ApiResponse<null>>(`${this.apiUrl}/auth/verify-email`, {
        params: { token },
      })
      .pipe(
        map((response) => ({
          message: response.message || 'Email verified successfully',
        })),
      );
  }

  forgotPassword(email: string): Observable<{ message: string }> {
    return this.http.post<ApiResponse<null>>(`${this.apiUrl}/auth/forgot-password`, { email }).pipe(
      map((response) => ({
        message: response.message || 'Reset link sent',
      })),
    );
  }

  resetPassword(token: string, newPassword: string): Observable<{ message: string }> {
    return this.http
      .post<ApiResponse<null>>(`${this.apiUrl}/auth/reset-password`, { token, newPassword })
      .pipe(
        map((response) => ({
          message: response.message || 'Password reset successful',
        })),
      );
  }

  getCurrentUser(): Observable<User> {
    return this.http.get<ApiResponse<User | { user: User }>>(`${this.apiUrl}/auth/me`).pipe(
      map((response) => {
        const rawData = response.data;

        const user =
          rawData && 'user' in rawData && rawData.user
            ? rawData.user
            : (rawData as User | undefined);

        if (!user) {
          throw new Error('Unable to retrieve user information.');
        }

        const storedUser = this.currentUserSignal();

        // Keep the previously loaded age if the API omits it.
        const ageValue = user.age ?? storedUser?.age ?? null;

        const updatedUser: User = {
          ...user,
          age: ageValue === null ? null : Number(ageValue),
        };

        this.currentUserSignal.set(updatedUser);

        localStorage.setItem('current_user', JSON.stringify(updatedUser));

        console.log('Updated user profile:', updatedUser);

        return updatedUser;
      }),
    );
  }

  logout(): void {
    this.currentUserSignal.set(null);
    this.tokenSignal.set(null);

    localStorage.removeItem('auth_token');
    localStorage.removeItem('current_user');

    this.router.navigate(['/auth/login']);
  }

  clearError(): void {
    this.errorSignal.set(null);
  }

  private handleLoginSuccess(authData: AuthResponse): void {
    const user: User = {
      ...authData.user,
      age:
        authData.user.age === null || authData.user.age === undefined
          ? null
          : Number(authData.user.age),
    };

    this.tokenSignal.set(authData.token);
    this.currentUserSignal.set(user);

    localStorage.setItem('auth_token', authData.token);
    localStorage.setItem('current_user', JSON.stringify(user));
  }

  private getStoredToken(): string | null {
    return localStorage.getItem('auth_token');
  }

  private getStoredUser(): User | null {
    const stored = localStorage.getItem('current_user');

    if (!stored) {
      return null;
    }

    try {
      return JSON.parse(stored) as User;
    } catch {
      return null;
    }
  }
}