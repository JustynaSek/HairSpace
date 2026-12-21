import { Component, inject, OnInit } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/services/auth.service';
import { SalonStore } from './core/services/salon.store';
import { formatPrice } from './core/utils/date.utils';
import { PinLockComponent } from './shared/components/pin-lock/pin-lock.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, PinLockComponent],
  template: `
    @if (auth.state() === 'loading') {
      <div class="flex min-h-dvh flex-col items-center justify-center bg-canvas px-4 text-center">
        <div
          class="flex h-11 w-11 animate-pulse items-center justify-center rounded-xl bg-ink text-white"
        >
          <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/>
            <line x1="20" y1="4" x2="8.12" y2="15.88"/>
            <line x1="14.47" y1="14.48" x2="20" y2="20"/>
            <line x1="8.12" y1="8.12" x2="12" y2="12"/>
          </svg>
        </div>
        <p class="mt-3 text-xs font-medium text-muted">Ładowanie grafiku...</p>
      </div>
    } @else if (auth.state() === 'locked') {
      <app-pin-lock (unlocked)="onUnlocked()" />
    } @else {
      <div class="flex min-h-dvh flex-col bg-canvas md:flex-row">
        <!-- Desktop Sidebar -->
        <aside
          class="hidden w-60 shrink-0 flex-col justify-between border-r border-stoneBorder bg-white px-4 py-5 md:flex"
        >
          <div class="space-y-6">
            <!-- Brand -->
            <div class="flex items-center gap-2.5 px-2">
              <div
                class="flex h-9 w-9 items-center justify-center rounded-xl bg-ink text-white"
              >
                <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/>
                  <line x1="20" y1="4" x2="8.12" y2="15.88"/>
                  <line x1="14.47" y1="14.48" x2="20" y2="20"/>
                  <line x1="8.12" y1="8.12" x2="12" y2="12"/>
                </svg>
              </div>
              <div>
                <p class="text-sm font-bold tracking-tight text-ink">Salon Studio</p>
                <p class="text-[11px] text-muted">Twój grafik i klientki</p>
              </div>
            </div>

            <!-- Navigation -->
            <nav class="space-y-1">
              <a
                routerLink="/calendar"
                routerLinkActive="bg-ink text-white shadow-soft"
                [routerLinkActiveOptions]="{ exact: false }"
                class="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-muted transition hover:bg-canvas hover:text-ink"
              >
                <svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
                </svg>
                <span>Kalendarz</span>
              </a>
              <a
                routerLink="/clients"
                routerLinkActive="bg-ink text-white shadow-soft"
                class="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-muted transition hover:bg-canvas hover:text-ink"
              >
                <svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
                </svg>
                <span>Klientki</span>
              </a>
              <a
                routerLink="/services"
                routerLinkActive="bg-ink text-white shadow-soft"
                class="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-muted transition hover:bg-canvas hover:text-ink"
              >
                <svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z"/><path d="M7 7h.01"/>
                </svg>
                <span>Cennik i usługi</span>
              </a>
            </nav>

            <!-- Today mini summary -->
            <div class="rounded-2xl border border-stoneBorder bg-canvas/80 p-3.5">
              <p class="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Dzisiaj
              </p>
              <div class="mt-1.5 flex items-baseline justify-between tabular-nums">
                <span class="text-lg font-bold text-ink">
                  {{ store.todaySummary().count }}
                  <span class="text-xs font-normal text-muted">
                    {{ store.todaySummary().count === 1 ? 'wizyta' : 'wizyt' }}
                  </span>
                </span>
                <span class="text-xs font-semibold text-ink">
                  {{ formatPrice(store.todaySummary().revenue) }}
                </span>
              </div>
            </div>
          </div>

          @if (auth.pinRequired()) {
            <div class="space-y-2">
              @if (auth.userEmail()) {
                <p class="truncate px-1 text-[11px] text-muted" [title]="auth.userEmail()!">
                  {{ auth.userEmail() }}
                </p>
              }
              <button
                type="button"
                (click)="onLock()"
                class="flex w-full items-center justify-center gap-2 rounded-xl border border-stoneBorder px-3 py-2 text-xs font-medium text-muted transition hover:bg-canvas hover:text-ink"
              >
                <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                </svg>
                <span>{{ auth.googleEnabled() ? 'Wyloguj się' : 'Zablokuj aplikację' }}</span>
              </button>
            </div>
          }
        </aside>

        <!-- Mobile Top Header -->
        <header
          class="sticky top-0 z-30 flex items-center justify-between border-b border-stoneBorder bg-white/95 px-4 py-2.5 backdrop-blur md:hidden"
        >
          <div class="flex items-center gap-2">
            <div
              class="flex h-7 w-7 items-center justify-center rounded-lg bg-ink text-white"
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/>
                <line x1="20" y1="4" x2="8.12" y2="15.88"/>
                <line x1="14.47" y1="14.48" x2="20" y2="20"/>
                <line x1="8.12" y1="8.12" x2="12" y2="12"/>
              </svg>
            </div>
            <span class="text-sm font-bold tracking-tight text-ink">Salon Studio</span>
          </div>
          <div class="flex items-center gap-2">
            <span class="rounded-lg bg-canvas px-2.5 py-1 text-xs font-semibold tabular-nums text-ink">
              Dziś: {{ store.todaySummary().count }} · {{ formatPrice(store.todaySummary().revenue) }}
            </span>
            @if (auth.pinRequired()) {
              <button
                type="button"
                (click)="onLock()"
                class="flex h-8 w-8 items-center justify-center rounded-lg border border-stoneBorder text-muted"
                aria-label="Zablokuj aplikację"
                title="Zablokuj"
              >
                <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                </svg>
              </button>
            }
          </div>
        </header>

        <!-- Main Content -->
        <main class="flex-1 px-4 pb-28 pt-5 md:px-8 md:pb-10 md:pt-7">
          @if (store.syncError()) {
            <div class="mx-auto mb-4 flex max-w-5xl items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
              <span>{{ store.syncError() }}</span>
              <button
                type="button"
                (click)="store.load()"
                class="font-semibold underline"
              >
                Odśwież
              </button>
            </div>
          }
          <router-outlet />
        </main>

        <!-- Mobile Bottom Navigation -->
        <nav
          class="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-stoneBorder bg-white/95 px-2 pt-2 backdrop-blur safe-pb md:hidden"
        >
          <a
            routerLink="/calendar"
            routerLinkActive="text-ink font-bold"
            class="flex flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-medium text-muted transition"
          >
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
            </svg>
            <span>Kalendarz</span>
          </a>
          <a
            routerLink="/clients"
            routerLinkActive="text-ink font-bold"
            class="flex flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-medium text-muted transition"
          >
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
            </svg>
            <span>Klientki</span>
          </a>
          <a
            routerLink="/services"
            routerLinkActive="text-ink font-bold"
            class="flex flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-medium text-muted transition"
          >
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z"/><path d="M7 7h.01"/>
            </svg>
            <span>Cennik</span>
          </a>
        </nav>
      </div>
    }
  `,
})
export class AppComponent implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly store = inject(SalonStore);
  protected readonly formatPrice = formatPrice;

  async ngOnInit(): Promise<void> {
    const authed = await this.auth.checkStatus();
    if (authed) {
      await this.store.load();
    }
  }

  async onUnlocked(): Promise<void> {
    await this.store.load();
  }

  async onLock(): Promise<void> {
    await this.auth.logout();
    this.store.clearState();
  }
}
