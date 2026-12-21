import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

export type AuthState = 'loading' | 'locked' | 'authenticated';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  readonly state = signal<AuthState>('loading');
  readonly pinRequired = signal(true);
  readonly allowDemoReset = signal(false);
  readonly error = signal('');
  readonly submitting = signal(false);

  async checkStatus(): Promise<boolean> {
    this.state.set('loading');
    this.error.set('');
    try {
      const res = await firstValueFrom(
        this.http.get<{
          authenticated: boolean;
          pinRequired: boolean;
          allowDemoReset?: boolean;
        }>('/api/auth/status'),
      );
      this.pinRequired.set(res.pinRequired);
      this.allowDemoReset.set(Boolean(res.allowDemoReset));
      this.state.set(res.authenticated ? 'authenticated' : 'locked');
      return res.authenticated;
    } catch {
      this.state.set('locked');
      this.error.set('Brak połączenia z serwerem aplikacji.');
      return false;
    }
  }

  async login(pin: string): Promise<boolean> {
    this.submitting.set(true);
    this.error.set('');
    try {
      await firstValueFrom(
        this.http.post<{ authenticated: boolean }>('/api/auth/login', { pin }),
      );
      this.state.set('authenticated');
      return true;
    } catch (err) {
      if (err instanceof HttpErrorResponse && err.error?.error) {
        this.error.set(err.error.error);
      } else {
        this.error.set('Nie udało się zalogować. Sprawdź PIN i połączenie.');
      }
      return false;
    } finally {
      this.submitting.set(false);
    }
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.http.post('/api/auth/logout', {}));
    } finally {
      this.state.set('locked');
    }
  }
}
