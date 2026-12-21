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
              Wpisz kod PIN lub hasło, aby otworzyć swój grafik
            }
          </p>
        </div>

        @if (auth.error()) {
          <p class="mt-5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-center text-xs font-medium text-red-700">
            {{ auth.error() }}
          </p>
        }

        <!-- Google OAuth Mode -->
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
            <p class="text-center text-[11px] text-muted">
              Dostęp mają wyłącznie uprawnione konta. Sesja pozostaje aktywna przez 30 dni.
            </p>
          </div>
        } @else {
          <!-- Local PIN Fallback Mode -->
          <form (ngSubmit)="submit()" class="mt-6 space-y-4">
            <div class="flex justify-center gap-2">
              @for (idx of [0, 1, 2, 3, 4, 5]; track idx) {
                <div
                  class="flex h-10 w-10 items-center justify-center rounded-xl border text-lg font-bold transition"
                  [class]="
                    pin().length > idx
                      ? 'border-ink bg-ink text-white'
                      : 'border-stoneBorder bg-canvas/70 text-transparent'
                  "
                >
                  •
                </div>
              }
            </div>

            <input
              type="password"
              autocomplete="current-password"
              name="pin"
              [ngModel]="pin()"
              (ngModelChange)="onInputChange($event)"
              placeholder="Wpisz PIN lub hasło..."
              class="w-full rounded-xl border border-stoneBorder bg-white px-4 py-2.5 text-center text-sm tracking-[0.25em] text-ink focus:border-ink focus:outline-none"
            />

            <!-- Touch keypad -->
            <div class="grid grid-cols-3 gap-2 pt-1">
              @for (digit of ['1', '2', '3', '4', '5', '6', '7', '8', '9']; track digit) {
                <button
                  type="button"
                  (click)="appendDigit(digit)"
                  class="flex h-12 items-center justify-center rounded-xl border border-stoneBorder bg-canvas/50 text-base font-semibold text-ink transition hover:bg-canvas active:scale-95"
                >
                  {{ digit }}
                </button>
              }
              <button
                type="button"
                (click)="clear()"
                class="flex h-12 items-center justify-center rounded-xl text-xs font-semibold text-muted transition hover:bg-canvas"
              >
                Wyczyść
              </button>
              <button
                type="button"
                (click)="appendDigit('0')"
                class="flex h-12 items-center justify-center rounded-xl border border-stoneBorder bg-canvas/50 text-base font-semibold text-ink transition hover:bg-canvas active:scale-95"
              >
                0
              </button>
              <button
                type="button"
                (click)="backspace()"
                class="flex h-12 items-center justify-center rounded-xl text-base font-semibold text-muted transition hover:bg-canvas"
                aria-label="Usuń cyfrę"
              >
                ⌫
              </button>
            </div>

            <button
              type="submit"
              [disabled]="auth.submitting() || pin().length === 0"
              class="mt-2 w-full rounded-xl bg-ink py-3 text-sm font-semibold text-white shadow-soft transition hover:bg-neutral-800 disabled:opacity-50"
            >
              {{ auth.submitting() ? 'Sprawdzam...' : 'Odblokuj' }}
            </button>
          </form>
        }
      </div>
    </div>
  `,
})
export class PinLockComponent {
  protected readonly auth = inject(AuthService);
  readonly unlocked = output<void>();

  readonly pin = signal('');

  onInputChange(val: string): void {
    this.pin.set(val);
    this.auth.error.set('');
  }

  appendDigit(digit: string): void {
    if (this.pin().length >= 32) return;
    this.pin.update((p) => p + digit);
    this.auth.error.set('');
  }

  backspace(): void {
    this.pin.update((p) => p.slice(0, -1));
  }

  clear(): void {
    this.pin.set('');
    this.auth.error.set('');
  }

  async submit(): Promise<void> {
    if (!this.pin().trim() || this.auth.submitting()) return;
    const ok = await this.auth.login(this.pin());
    if (ok) {
      this.pin.set('');
      this.unlocked.emit();
    } else {
      this.pin.set('');
    }
  }
}
