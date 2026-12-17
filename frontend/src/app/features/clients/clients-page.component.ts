import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Client } from '../../core/models/salon.models';
import { SalonStore } from '../../core/services/salon.store';
import {
  getEffectiveAppointmentStatus,
  relativeDaysLabel,
  timeToMinutes,
} from '../../core/utils/date.utils';

@Component({
  selector: 'app-clients-page',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="mx-auto max-w-4xl space-y-5">
      <!-- Header -->
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="text-xs font-medium text-muted">Kartoteka i historia</p>
          <h1 class="mt-0.5 text-xl font-bold tracking-tight text-ink sm:text-2xl">
            Klientki <span class="font-normal text-muted">({{ store.clients().length }})</span>
          </h1>
        </div>

        <button
          type="button"
          (click)="openNewClientModal()"
          class="inline-flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-xs font-semibold text-white shadow-soft transition hover:bg-neutral-800"
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          <span>Dodaj klientkę</span>
        </button>
      </div>

      <!-- Search -->
      <div class="relative">
        <svg class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
        </svg>
        <input
          type="search"
          [ngModel]="query()"
          (ngModelChange)="query.set($event)"
          placeholder="Szukaj po imieniu, nazwisku, telefonie lub notatce..."
          class="w-full rounded-xl border border-stoneBorder bg-white py-2.5 pl-10 pr-4 text-sm text-ink shadow-soft placeholder:text-muted/70 focus:border-ink focus:outline-none"
        />
      </div>

      <!-- Clean Client List -->
      <div class="overflow-hidden rounded-2xl border border-stoneBorder bg-white shadow-soft">
        <div class="divide-y divide-stoneBorder/70">
          @for (item of enrichedClients(); track item.client.id) {
            <a
              [routerLink]="['/clients', item.client.id]"
              class="group flex items-center justify-between gap-4 px-4 py-3.5 transition hover:bg-canvas/60"
            >
              <div class="flex min-w-0 items-center gap-3.5">
                <div
                  class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-canvas text-xs font-bold text-ink ring-1 ring-stoneBorder"
                >
                  {{ initials(item.client) }}
                </div>
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-2">
                    <h2 class="truncate text-sm font-semibold text-ink group-hover:text-roseAccent-700">
                      {{ item.client.firstName }} {{ item.client.lastName }}
                    </h2>
                    @if (item.client.allergies && item.client.allergies !== 'Brak znanych alergii') {
                      <span class="rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                        Uwaga / alergia
                      </span>
                    }
                  </div>
                  <div class="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted">
                    @if (item.client.phone) {
                      <span class="tabular-nums">{{ item.client.phone }}</span>
                    }
                    @if (item.lastVisit) {
                      <span class="text-stoneBorder">•</span>
                      <span class="truncate">
                        Ostatnio: <strong class="font-medium text-ink">{{ relativeDaysLabel(item.lastVisit.date) }}</strong>
                        @if (item.lastVisit.services.length > 0) {
                          ({{ item.lastVisit.services[0].name }})
                        }
                      </span>
                    }
                    @if (item.nextVisit) {
                      <span class="text-stoneBorder">•</span>
                      <span class="font-medium text-roseAccent-700">
                        Następna: {{ relativeDaysLabel(item.nextVisit.date) }} ({{ item.nextVisit.startTime }})
                      </span>
                    }
                  </div>
                </div>
              </div>

              <div class="flex shrink-0 items-center gap-3">
                <span class="hidden rounded-lg bg-canvas px-2.5 py-1 text-xs font-medium tabular-nums text-muted sm:inline-block">
                  {{ item.visitCount }}
                  {{ item.visitCount === 1 ? 'wizyta' : item.visitCount >= 2 && item.visitCount <= 4 ? 'wizyty' : 'wizyt' }}
                </span>
                <svg class="h-4 w-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-ink" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="9 18 15 12 9 6"/>
                </svg>
              </div>
            </a>
          } @empty {
            <div class="p-10 text-center">
              <p class="text-sm font-semibold text-ink">Nie znaleziono klientek</p>
              <p class="mt-1 text-xs text-muted">
                Zmień frazę wyszukiwania lub dodaj nową klientkę do kartoteki.
              </p>
            </div>
          }
        </div>
      </div>
    </div>

    <!-- New Client Modal -->
    @if (showNewModal()) {
      <div
        class="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 backdrop-blur-[2px] md:items-center md:p-4"
        (click)="showNewModal.set(false)"
      >
        <div
          class="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-sheet md:rounded-2xl"
          (click)="$event.stopPropagation()"
        >
          <div class="flex items-center justify-between border-b border-stoneBorder px-5 py-4">
            <h2 class="text-base font-bold text-ink">Nowa klientka</h2>
            <button
              type="button"
              (click)="showNewModal.set(false)"
              class="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-canvas hover:text-ink"
            >
              ✕
            </button>
          </div>

          <div class="space-y-4 overflow-y-auto px-5 py-4">
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="mb-1.5 block text-xs font-semibold text-ink">Imię *</label>
                <input
                  type="text"
                  [ngModel]="firstName()"
                  (ngModelChange)="firstName.set($event)"
                  placeholder="Np. Joanna"
                  class="w-full rounded-xl border border-stoneBorder bg-white px-3 py-2.5 text-sm focus:border-ink focus:outline-none"
                />
              </div>
              <div>
                <label class="mb-1.5 block text-xs font-semibold text-ink">Nazwisko</label>
                <input
                  type="text"
                  [ngModel]="lastName()"
                  (ngModelChange)="lastName.set($event)"
                  placeholder="Np. Mazur"
                  class="w-full rounded-xl border border-stoneBorder bg-white px-3 py-2.5 text-sm focus:border-ink focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label class="mb-1.5 block text-xs font-semibold text-ink">Telefon</label>
              <input
                type="tel"
                [ngModel]="phone()"
                (ngModelChange)="phone.set($event)"
                placeholder="Np. 600 123 456"
                class="w-full rounded-xl border border-stoneBorder bg-white px-3 py-2.5 text-sm focus:border-ink focus:outline-none"
              />
            </div>

            <div>
              <label class="mb-1.5 block text-xs font-semibold text-ink">Typ i stan włosów</label>
              <input
                type="text"
                [ngModel]="hairType()"
                (ngModelChange)="hairType.set($event)"
                placeholder="Np. cienkie, rozjaśniane, naturalny poziom 7"
                class="w-full rounded-xl border border-stoneBorder bg-white px-3 py-2.5 text-sm focus:border-ink focus:outline-none"
              />
            </div>

            <div>
              <label class="mb-1.5 block text-xs font-semibold text-ink">Alergie / wrażliwość skóry głowy</label>
              <input
                type="text"
                [ngModel]="allergies()"
                (ngModelChange)="allergies.set($event)"
                placeholder="Np. wrażliwa skóra, uczulenie na PPD"
                class="w-full rounded-xl border border-stoneBorder bg-white px-3 py-2.5 text-sm focus:border-ink focus:outline-none"
              />
            </div>

            <div>
              <label class="mb-1.5 block text-xs font-semibold text-ink">Stałe notatki i preferencje</label>
              <textarea
                rows="3"
                [ngModel]="notes()"
                (ngModelChange)="notes.set($event)"
                placeholder="Np. lubi chłodne odcienie, nie lubi mocnego cieniowania..."
                class="w-full rounded-xl border border-stoneBorder bg-white px-3 py-2.5 text-sm focus:border-ink focus:outline-none"
              ></textarea>
            </div>

            @if (formError()) {
              <p class="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {{ formError() }}
              </p>
            }
          </div>

          <div class="flex justify-end gap-2 border-t border-stoneBorder bg-canvas/60 px-5 py-3.5 safe-pb">
            <button
              type="button"
              (click)="showNewModal.set(false)"
              class="rounded-xl border border-stoneBorder bg-white px-4 py-2 text-xs font-semibold text-ink"
            >
              Anuluj
            </button>
            <button
              type="button"
              (click)="createClient()"
              class="rounded-xl bg-ink px-5 py-2 text-xs font-semibold text-white hover:bg-neutral-800"
            >
              Zapisz klientkę
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ClientsPageComponent {
  protected readonly store = inject(SalonStore);
  private readonly router = inject(Router);
  protected readonly relativeDaysLabel = relativeDaysLabel;

  readonly query = signal('');
  readonly showNewModal = signal(false);

  readonly firstName = signal('');
  readonly lastName = signal('');
  readonly phone = signal('');
  readonly hairType = signal('');
  readonly allergies = signal('');
  readonly notes = signal('');
  readonly formError = signal('');

  readonly enrichedClients = computed(() => {
    const q = this.query().trim().toLowerCase();
    const list = this.store
      .clients()
      .filter((client) => {
        if (!q) return true;
        const haystack =
          `${client.firstName} ${client.lastName} ${client.phone} ${client.hairType} ${client.notes}`.toLowerCase();
        return haystack.includes(q);
      })
      .map((client) => {
        const visits = this.store.getAppointmentsForClient(client.id);
        const completed = visits.filter(
          (a) => getEffectiveAppointmentStatus(a) === 'completed',
        );
        const upcoming = visits
          .filter((a) => getEffectiveAppointmentStatus(a) === 'scheduled')
          .sort((a, b) =>
            a.date !== b.date
              ? a.date.localeCompare(b.date)
              : timeToMinutes(a.startTime) - timeToMinutes(b.startTime),
          );
        return {
          client,
          visitCount: completed.length,
          lastVisit: completed[0],
          nextVisit: upcoming[0],
        };
      });

    return list.sort((a, b) =>
      `${a.client.firstName} ${a.client.lastName}`.localeCompare(
        `${b.client.firstName} ${b.client.lastName}`,
        'pl',
      ),
    );
  });

  initials(client: Client): string {
    return `${client.firstName.charAt(0)}${client.lastName.charAt(0)}`.toUpperCase() || '?';
  }

  openNewClientModal(): void {
    this.firstName.set('');
    this.lastName.set('');
    this.phone.set('');
    this.hairType.set('');
    this.allergies.set('');
    this.notes.set('');
    this.formError.set('');
    this.showNewModal.set(true);
  }

  async createClient(): Promise<void> {
    if (!this.firstName().trim()) {
      this.formError.set('Podaj imię klientki.');
      return;
    }
    try {
      const created = await this.store.addClient({
        firstName: this.firstName(),
        lastName: this.lastName(),
        phone: this.phone(),
        hairType: this.hairType(),
        allergies: this.allergies(),
        notes: this.notes(),
      });
      this.showNewModal.set(false);
      this.router.navigate(['/clients', created.id]);
    } catch {
      this.formError.set('Nie udało się zapisać klientki.');
    }
  }
}
