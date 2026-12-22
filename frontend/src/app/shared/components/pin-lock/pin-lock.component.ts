import { Component, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-pin-lock',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="flex min-h-dvh items-center justify-center bg-canvas px-4 py-8">
      <div class="w-full max-w-sm rounded-2xl border border-stoneBorder bg-white p-7 shadow-soft">
        <!-- Brand -->
        <div class="text-center">
          <div
            class="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-ink text-white"
          >
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/>
              <line x1="20" y1="4" x2="8.12" y2="15.88"/>
              <line x1="14.47" y1="14.48" x2="20" y2="20"/>
              <line x1="8.12" y1="8.12" x2="12" y2="12"/>
            </svg>
          </div>
          <h1 class="mt-4 text-xl font-bold tracking-tight text-ink">Salon Studio</h1>
          <p class="mt-1 text-xs text-muted">
            @if (auth.googleEnabled()) {
              Prywatny dostęp — zaloguj się swoim kontem Google
            } @else {
              Prywatny dostęp — wpisz hasło, aby otworzyć swój grafik
            }
          </p>
        </div>

        @if (auth.error()) {
          <p class="mt-5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-center text-xs font-medium text-red-700">
            {{ auth.error() }}
          </p>
        }

        <!-- Optional Google OAuth Mode -->
        @if (auth.googleEnabled()) {
          <div class="mt-6 space-y-4">
            <a
              href="/api/auth/google"
              class="flex w-full items-center justify-center gap-3 rounded-xl border border-stoneBorder bg-white px-4 py-3 text-sm font-semibold text-ink shadow-soft transition hover:bg-canvas active:scale-[0.99]"
            >
              <svg class="h-5 w-5 shrink-0" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"/>
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"/>
                <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"/>
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"/>
              </svg>
              <span>Zaloguj się przez Google</span>
            </a>
          </div>
        } @else {
          <!-- Clean Password Login (Keychain / FaceID / Google Password Manager friendly) -->
          <form (ngSubmit)="submit()" class="mt-6 space-y-4">
            <!-- Hidden username helps iOS Keychain / Chrome Password Manager save credentials cleanly -->
            <input
              type="text"
              name="username"
              autocomplete="username"
              value="salon-studio"
              class="hidden"
              tabindex="-1"
              aria-hidden="true"
            />

            <div>
              <label for="salon-password" class="mb-1.5 block text-xs font-semibold text-ink">
                Hasło dostępu
              </label>
              <div class="relative">
                <input
                  id="salon-password"
                  [type]="showPassword() ? 'text' : 'password'"
                  autocomplete="current-password"
                  name="password"
                  [ngModel]="password()"
                  (ngModelChange)="onInputChange($event)"
                  placeholder="Wpisz hasło..."
                  autofocus
                  class="w-full rounded-xl border border-stoneBorder bg-white py-3 pl-4 pr-11 text-sm text-ink placeholder:text-muted/70 focus:border-ink focus:outline-none"
                />
                <button
                  type="button"
                  (click)="showPassword.set(!showPassword())"
                  class="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted transition hover:bg-canvas hover:text-ink"
                  [attr.aria-label]="showPassword() ? 'Ukryj hasło' : 'Pokaż hasło'"
                >
                  @if (showPassword()) {
                    <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
                      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
                      <line x1="1" y1="1" x2="23" y2="23"/>
                    </svg>
                  } @else {
                    <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                      <circle cx="12" cy="12" r="3"/>
                    </svg>
                  }
                </button>
              </div>
            </div>

            <button
              type="submit"
              [disabled]="auth.submitting() || password().trim().length === 0"
              class="w-full rounded-xl bg-ink py-3 text-sm font-semibold text-white shadow-soft transition hover:bg-neutral-800 disabled:opacity-50"
            >
              {{ auth.submitting() ? 'Logowanie...' : 'Zaloguj się' }}
            </button>

            <p class="text-center text-[11px] leading-relaxed text-muted">
              Po zalogowaniu urządzenie pozostaje zapamiętane przez 30 dni.
            </p>
          </form>
        }
      </div>
    </div>
  `,
})
export class PinLockComponent {
  protected readonly auth = inject(AuthService);
  readonly unlocked = output<void>();

  readonly password = signal('');
  readonly showPassword = signal(false);

  onInputChange(val: string): void {
    this.password.set(val);
    this.auth.error.set('');
  }

  async submit(): Promise<void> {
    if (!this.password().trim() || this.auth.submitting()) return;
    const ok = await this.auth.login(this.password());
    if (ok) {
      this.password.set('');
      this.unlocked.emit();
    } else {
      this.password.set('');
    }
  }
}
