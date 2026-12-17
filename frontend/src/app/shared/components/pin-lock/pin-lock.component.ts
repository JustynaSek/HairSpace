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
            Wpisz kod PIN, aby otworzyć swój grafik
          </p>
        </div>

        <form (ngSubmit)="submit()" class="mt-6 space-y-4">
          <div class="flex justify-center gap-2.5">
            @for (idx of [0, 1, 2, 3]; track idx) {
              <div
                class="flex h-12 w-12 items-center justify-center rounded-xl border text-xl font-bold transition"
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
            inputmode="numeric"
            autocomplete="current-password"
            name="pin"
            [ngModel]="pin()"
            (ngModelChange)="onInputChange($event)"
            placeholder="Wpisz PIN..."
            class="w-full rounded-xl border border-stoneBorder bg-white px-4 py-2.5 text-center text-sm tracking-[0.35em] text-ink focus:border-ink focus:outline-none"
          />

          @if (auth.error()) {
            <p class="rounded-xl bg-red-50 px-3 py-2 text-center text-xs font-medium text-red-700">
              {{ auth.error() }}
            </p>
          }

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
    if (this.pin().length >= 12) return;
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
