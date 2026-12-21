import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

export type AuthState = 'loading' | 'locked' | 'authenticated';

interface AuthStatusResponse {
  authenticated: boolean;
  googleEnabled: boolean;
  pinEnabled: boolean;
  pinRequired: boolean;
  userEmail: string | null;
  allowDemoReset?: boolean;
}

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  unauthorized: 'Brak dostępu — to konto Google nie jest uprawnione do tego grafiku.',
  cancelled: 'Logowanie przez Google zostało anulowane.',
  invalid_state: 'Sesja logowania wygasła. Spróbuj zalogować się ponownie.',
  failed: 'Nie udało się zalogować przez Google. Spróbuj ponownie.',
  google_not_configured: 'Logowanie przez Google nie jest jeszcze skonfigurowane.',
};

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  readonly state = signal<AuthState>('loading');
  readonly googleEnabled = signal(false);
  readonly pinEnabled = signal(false);
  readonly pinRequired = signal(true);
  readonly userEmail = signal<string | null>(null);
  readonly allowDemoReset = signal(false);
  readonly error = signal('');
  readonly submitting = signal(false);

  async checkStatus(): Promise<boolean> {
    this.state.set('loading');
    this.error.set('');
    this.readOAuthErrorFromUrl();

    try {
      const res = await firstValueFrom(
        this.http.get<AuthStatusResponse>('/api/auth/status'),
      );
      this.googleEnabled.set(Boolean(res.googleEnabled));
      this.pinEnabled.set(Boolean(res.pinEnabled));
      this.pinRequired.set(Boolean(res.pinRequired));
      this.userEmail.set(res.userEmail ?? null);
      this.allowDemoReset.set(Boolean(res.allowDemoReset));
      this.state.set(res.authenticated ? 'authenticated' : 'locked');
      return res.authenticated;
    } catch {
      this.state.set('locked');
      this.error.set('Brak połączenia z serwerem aplikacji.');
      return false;
    }
  }

  private readOAuthErrorFromUrl(): void {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('authError');
    if (code) {
      this.error.set(OAUTH_ERROR_MESSAGES[code] ?? 'Błąd logowania.');
      params.delete('authError');
      const cleanQuery = params.toString();
      const cleanUrl = `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ''}`;
      window.history.replaceState({}, '', cleanUrl);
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
        this.error.set('Nie udało się zalogować. Sprawdź kod i połączenie.');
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
      this.userEmail.set(null);
      this.state.set('locked');
    }
  }
}
