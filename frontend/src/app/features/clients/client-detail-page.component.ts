import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Appointment, SERVICE_COLOR_STYLES } from '../../core/models/salon.models';
import { SalonStore } from '../../core/services/salon.store';
import {
  computeEndTime,
  formatDuration,
  formatPrice,
  formatShortDate,
  getEffectiveAppointmentStatus,
  relativeDaysLabel,
  timeToMinutes,
  todayIso,
} from '../../core/utils/date.utils';
import { AppointmentModalComponent } from '../../shared/components/appointment-modal/appointment-modal.component';

@Component({
  selector: 'app-client-detail-page',
  standalone: true,
  imports: [FormsModule, RouterLink, AppointmentModalComponent],
  template: `
    <div class="mx-auto max-w-4xl space-y-5">
      <a
        routerLink="/clients"
        class="inline-flex items-center gap-1.5 text-xs font-semibold text-muted transition hover:text-ink"
      >
        <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="15 18 9 12 15 6"/>
        </svg>
        <span>Wszystkie klientki</span>
      </a>

      @if (client(); as c) {
        <!-- Profile Header Card -->
        <div class="rounded-2xl border border-stoneBorder bg-white p-5 shadow-soft">
          <div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div class="flex items-center gap-3.5">
              <div
                class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-canvas text-base font-bold text-ink ring-1 ring-stoneBorder"
              >
                {{ (c.firstName.charAt(0) + c.lastName.charAt(0)).toUpperCase() }}
              </div>
              <div>
                <h1 class="text-xl font-bold tracking-tight text-ink">
                  {{ c.firstName }} {{ c.lastName }}
                </h1>
                @if (c.phone) {
                  <div class="mt-1 flex flex-wrap items-center gap-3 text-xs">
                    <a
                      [href]="phoneHref('tel', c.phone)"
                      class="inline-flex items-center gap-1 font-semibold tabular-nums text-ink hover:text-roseAccent-600"
                    >
                      <svg class="h-3.5 w-3.5 text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                      </svg>
                      {{ c.phone }}
                    </a>
                    <a
                      [href]="phoneHref('sms', c.phone)"
                      class="font-medium text-muted hover:text-ink hover:underline"
                    >
                      Wyślij SMS
                    </a>
                  </div>
                }
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <button
                type="button"
                (click)="openEditProfile()"
                class="rounded-xl border border-stoneBorder bg-white px-3.5 py-2 text-xs font-semibold text-ink transition hover:bg-canvas"
              >
                Edytuj dane
              </button>
              <button
                type="button"
                (click)="openNewVisit()"
                class="rounded-xl bg-ink px-4 py-2 text-xs font-semibold text-white shadow-soft transition hover:bg-neutral-800"
              >
                + Umów wizytę
              </button>
            </div>
          </div>

          <!-- Stats Row -->
          <div class="mt-5 grid grid-cols-3 gap-3 border-t border-stoneBorder pt-4 tabular-nums">
            <div class="rounded-xl bg-canvas/80 p-3">
              <p class="text-[11px] font-medium text-muted">Odbyte wizyty</p>
              <p class="mt-0.5 text-lg font-bold text-ink">{{ stats().completedVisits }}</p>
            </div>
            <div class="rounded-xl bg-canvas/80 p-3">
              <p class="text-[11px] font-medium text-muted">Ostatnia wizyta</p>
              <p class="mt-0.5 truncate text-sm font-bold text-ink sm:text-base">
                {{ stats().lastCompletedDate ? relativeDaysLabel(stats().lastCompletedDate!) : '—' }}
              </p>
            </div>
            <div class="rounded-xl bg-canvas/80 p-3">
              <p class="text-[11px] font-medium text-muted">Łącznie (odbyte)</p>
              <p class="mt-0.5 text-lg font-bold text-ink">
                {{ formatPrice(stats().totalSpent) }}
              </p>
            </div>
          </div>

          <!-- Hair & Notes details -->
          <div class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div class="rounded-xl border border-stoneBorder bg-canvas/40 p-3.5">
              <p class="text-[11px] font-semibold uppercase tracking-wide text-muted">
                Typ i charakterystyka włosów
              </p>
              <p class="mt-1 text-sm text-ink">
                {{ c.hairType || 'Nie uzupełniono — kliknij „Edytuj dane”, aby dopisać.' }}
              </p>
            </div>

            <div
              class="rounded-xl border p-3.5"
              [class]="
                c.allergies && c.allergies !== 'Brak znanych alergii'
                  ? 'border-amber-200 bg-amber-50/70'
                  : 'border-stoneBorder bg-canvas/40'
              "
            >
              <p class="text-[11px] font-semibold uppercase tracking-wide text-muted">
                Alergie i skóra głowy
              </p>
              <p class="mt-1 text-sm text-ink">
                {{ c.allergies || 'Brak zapisanych uwag.' }}
              </p>
            </div>

            @if (c.notes) {
              <div class="rounded-xl border border-stoneBorder bg-canvas/40 p-3.5 sm:col-span-2">
                <p class="text-[11px] font-semibold uppercase tracking-wide text-muted">
                  Stałe preferencje i notatki
                </p>
                <p class="mt-1 whitespace-pre-line text-sm text-ink">{{ c.notes }}</p>
              </div>
            }
          </div>
        </div>

        <!-- Upcoming Visits -->
        @if (upcomingVisits().length > 0) {
          <div class="space-y-2.5">
            <div class="flex items-center justify-between">
              <h2 class="text-sm font-bold uppercase tracking-wide text-ink">
                Nadchodzące wizyty ({{ upcomingVisits().length }})
              </h2>
              <span class="text-xs text-muted">Po zakończeniu automatycznie trafią do historii</span>
            </div>

            @for (apt of upcomingVisits(); track apt.id) {
              <button
                type="button"
                (click)="openEditVisit(apt)"
                class="block w-full rounded-2xl border border-roseAccent-200/80 bg-white p-4 text-left shadow-soft transition hover:border-ink/40"
              >
                <div class="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="text-sm font-bold text-ink">
                        {{ formatShortDate(apt.date) }}
                      </span>
                      <span class="text-xs tabular-nums text-muted">
                        {{ apt.startTime }}–{{ computeEndTime(apt.startTime, apt.durationMinutes) }}
                        ({{ formatDuration(apt.durationMinutes) }})
                      </span>
                      <span class="rounded-md bg-roseAccent-50 px-2 py-0.5 text-[10px] font-semibold text-roseAccent-700">
                        {{ relativeDaysLabel(apt.date) }}
                      </span>
                    </div>

                    <div class="mt-2 flex flex-wrap gap-1.5">
                      @for (srv of apt.services; track srv.serviceId) {
                        <span
                          class="inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-xs font-medium"
                          [class]="
                            colorStyles[srv.color].bg +
                            ' ' +
                            colorStyles[srv.color].border +
                            ' ' +
                            colorStyles[srv.color].text
                          "
                        >
                          <span class="h-1.5 w-1.5 rounded-full" [class]="colorStyles[srv.color].dot"></span>
                          {{ srv.name }}
                        </span>
                      }
                    </div>
                  </div>

                  <span class="text-sm font-bold tabular-nums text-ink">
                    {{ formatPrice(apt.totalPrice) }}
                  </span>
                </div>

                @if (apt.formulaNote) {
                  <div class="mt-3 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2.5">
                    <p class="text-[11px] font-semibold uppercase tracking-wide text-amber-900">
                      Planowana receptura
                    </p>
                    <p class="mt-1 whitespace-pre-line text-sm text-ink">{{ apt.formulaNote }}</p>
                  </div>
                }

                @if (apt.notes) {
                  <p class="mt-2 text-xs text-muted">
                    <strong class="font-semibold text-ink">Notatka:</strong> {{ apt.notes }}
                  </p>
                }
              </button>
            }
          </div>
        }

        <!-- Visit History Timeline -->
        <div class="space-y-3">
          <div class="flex items-center justify-between">
            <h2 class="text-sm font-bold uppercase tracking-wide text-ink">
              Historia odbytych wizyt i receptur ({{ pastVisits().length }})
            </h2>
            <span class="text-xs text-muted">Kliknij wizytę, aby dopisać recepturę</span>
          </div>

          @for (apt of pastVisits(); track apt.id) {
            <button
              type="button"
              (click)="openEditVisit(apt)"
              class="block w-full rounded-2xl border border-stoneBorder bg-white p-4 text-left shadow-soft transition hover:border-ink/30"
              [class.opacity-65]="effectiveStatus(apt) === 'cancelled'"
            >
              <div class="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="text-sm font-bold text-ink">
                      {{ formatShortDate(apt.date) }}
                    </span>
                    <span class="text-xs tabular-nums text-muted">
                      {{ apt.startTime }}–{{ computeEndTime(apt.startTime, apt.durationMinutes) }}
                      ({{ formatDuration(apt.durationMinutes) }})
                    </span>
                    <span
                      class="rounded-md px-2 py-0.5 text-[10px] font-semibold"
                      [class]="statusBadgeClass(effectiveStatus(apt))"
                    >
                      {{ statusLabel(effectiveStatus(apt)) }}
                    </span>
                  </div>

                  <!-- Services badges -->
                  <div class="mt-2 flex flex-wrap gap-1.5">
                    @for (srv of apt.services; track srv.serviceId) {
                      <span
                        class="inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-xs font-medium"
                        [class]="
                          colorStyles[srv.color].bg +
                          ' ' +
                          colorStyles[srv.color].border +
                          ' ' +
                          colorStyles[srv.color].text
                        "
                      >
                        <span class="h-1.5 w-1.5 rounded-full" [class]="colorStyles[srv.color].dot"></span>
                        {{ srv.name }}
                      </span>
                    }
                  </div>
                </div>

                <span class="text-sm font-bold tabular-nums text-ink">
                  {{ formatPrice(apt.totalPrice) }}
                </span>
              </div>

              @if (apt.formulaNote) {
                <div class="mt-3 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2.5">
                  <p class="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-amber-900">
                    <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M9 3h6"/><path d="M10 3v6.5L4.5 19a2 2 0 0 0 1.7 3h11.6a2 2 0 0 0 1.7-3L14 9.5V3"/>
                    </svg>
                    Receptura / wykonane zabiegi
                  </p>
                  <p class="mt-1 whitespace-pre-line text-sm text-ink">
                    {{ apt.formulaNote }}
                  </p>
                </div>
              }

              @if (apt.notes) {
                <p class="mt-2.5 text-xs text-muted">
                  <strong class="font-semibold text-ink">Notatka:</strong> {{ apt.notes }}
                </p>
              }
            </button>
          } @empty {
            <div class="rounded-2xl border border-dashed border-stoneBorder bg-white p-8 text-center">
              <p class="text-sm font-semibold text-ink">Brak odbytych wizyt w historii</p>
              <p class="mt-1 text-xs text-muted">
                Zakończone wizyty trafiają tu automatycznie po upływie godziny zabiegu.
              </p>
              @if (upcomingVisits().length === 0) {
                <button
                  type="button"
                  (click)="openNewVisit()"
                  class="mt-4 rounded-xl bg-ink px-4 py-2 text-xs font-semibold text-white"
                >
                  + Umów wizytę
                </button>
              }
            </div>
          }
        </div>
      } @else {
        <div class="rounded-2xl border border-stoneBorder bg-white p-10 text-center">
          <p class="text-sm font-semibold text-ink">Nie znaleziono tej klientki.</p>
          <a routerLink="/clients" class="mt-3 inline-block text-xs font-semibold text-ink underline">
            Wróć do listy
          </a>
        </div>
      }
    </div>

    <!-- Edit Client Profile Modal -->
    @if (editProfileOpen() && client()) {
      <div
        class="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 backdrop-blur-[2px] md:items-center md:p-4"
        (click)="editProfileOpen.set(false)"
      >
        <div
          class="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-sheet md:rounded-2xl"
          (click)="$event.stopPropagation()"
        >
          <div class="flex items-center justify-between border-b border-stoneBorder px-5 py-4">
            <h2 class="text-base font-bold text-ink">Edytuj profil klientki</h2>
            <button
              type="button"
              (click)="editProfileOpen.set(false)"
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
                  [ngModel]="editFirstName()"
                  (ngModelChange)="editFirstName.set($event)"
                  class="w-full rounded-xl border border-stoneBorder bg-white px-3 py-2.5 text-sm focus:border-ink focus:outline-none"
                />
              </div>
              <div>
                <label class="mb-1.5 block text-xs font-semibold text-ink">Nazwisko</label>
                <input
                  type="text"
                  [ngModel]="editLastName()"
                  (ngModelChange)="editLastName.set($event)"
                  class="w-full rounded-xl border border-stoneBorder bg-white px-3 py-2.5 text-sm focus:border-ink focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label class="mb-1.5 block text-xs font-semibold text-ink">Telefon</label>
              <input
                type="tel"
                [ngModel]="editPhone()"
                (ngModelChange)="editPhone.set($event)"
                class="w-full rounded-xl border border-stoneBorder bg-white px-3 py-2.5 text-sm focus:border-ink focus:outline-none"
              />
            </div>

            <div>
              <label class="mb-1.5 block text-xs font-semibold text-ink">Typ i stan włosów</label>
              <input
                type="text"
                [ngModel]="editHairType()"
                (ngModelChange)="editHairType.set($event)"
                class="w-full rounded-xl border border-stoneBorder bg-white px-3 py-2.5 text-sm focus:border-ink focus:outline-none"
              />
            </div>

            <div>
              <label class="mb-1.5 block text-xs font-semibold text-ink">Alergie / wrażliwość</label>
              <input
                type="text"
                [ngModel]="editAllergies()"
                (ngModelChange)="editAllergies.set($event)"
                class="w-full rounded-xl border border-stoneBorder bg-white px-3 py-2.5 text-sm focus:border-ink focus:outline-none"
              />
            </div>

            <div>
              <label class="mb-1.5 block text-xs font-semibold text-ink">Stałe notatki i preferencje</label>
              <textarea
                rows="3"
                [ngModel]="editNotes()"
                (ngModelChange)="editNotes.set($event)"
                class="w-full rounded-xl border border-stoneBorder bg-white px-3 py-2.5 text-sm focus:border-ink focus:outline-none"
              ></textarea>
            </div>
          </div>

          <div class="flex items-center justify-between border-t border-stoneBorder bg-canvas/60 px-5 py-3.5 safe-pb">
            <button
              type="button"
              (click)="deleteClient()"
              class="rounded-xl px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
            >
              Usuń klientkę
            </button>
            <div class="flex gap-2">
              <button
                type="button"
                (click)="editProfileOpen.set(false)"
                class="rounded-xl border border-stoneBorder bg-white px-4 py-2 text-xs font-semibold text-ink"
              >
                Anuluj
              </button>
              <button
                type="button"
                (click)="saveProfile()"
                class="rounded-xl bg-ink px-5 py-2 text-xs font-semibold text-white hover:bg-neutral-800"
              >
                Zapisz
              </button>
            </div>
          </div>
        </div>
      </div>
    }

    <!-- Appointment Modal -->
    @if (visitModalOpen() && client()) {
      <app-appointment-modal
        [appointment]="editingVisit()"
        [defaultClientId]="client()!.id"
        [defaultDate]="today"
        (close)="visitModalOpen.set(false)"
      />
    }
  `,
})
export class ClientDetailPageComponent {
  protected readonly store = inject(SalonStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly colorStyles = SERVICE_COLOR_STYLES;
  protected readonly today = todayIso();
  protected readonly formatShortDate = formatShortDate;
  protected readonly formatDuration = formatDuration;
  protected readonly formatPrice = formatPrice;
  protected readonly computeEndTime = computeEndTime;
  protected readonly relativeDaysLabel = relativeDaysLabel;

  private readonly clientId = signal(this.route.snapshot.paramMap.get('id') ?? '');

  readonly client = computed(() => this.store.getClientById(this.clientId()));

  readonly allVisits = computed(() =>
    this.store.getAppointmentsForClient(this.clientId()),
  );

  readonly upcomingVisits = computed(() =>
    this.allVisits()
      .filter((a) => getEffectiveAppointmentStatus(a) === 'scheduled')
      .sort((a, b) =>
        a.date !== b.date
          ? a.date.localeCompare(b.date)
          : timeToMinutes(a.startTime) - timeToMinutes(b.startTime),
      ),
  );

  readonly pastVisits = computed(() =>
    this.allVisits().filter((a) => getEffectiveAppointmentStatus(a) !== 'scheduled'),
  );

  readonly stats = computed(() => {
    const completed = this.allVisits().filter(
      (a) => getEffectiveAppointmentStatus(a) === 'completed',
    );
    return {
      completedVisits: completed.length,
      totalSpent: completed.reduce((sum, a) => sum + a.totalPrice, 0),
      lastCompletedDate: completed[0]?.date ?? null,
    };
  });

  effectiveStatus(apt: Appointment): Appointment['status'] {
    return getEffectiveAppointmentStatus(apt);
  }

  readonly visitModalOpen = signal(false);
  readonly editingVisit = signal<Appointment | null>(null);

  readonly editProfileOpen = signal(false);
  readonly editFirstName = signal('');
  readonly editLastName = signal('');
  readonly editPhone = signal('');
  readonly editHairType = signal('');
  readonly editAllergies = signal('');
  readonly editNotes = signal('');

  phoneHref(scheme: 'tel' | 'sms', phone: string): string {
    return `${scheme}:${phone.replace(/\s+/g, '')}`;
  }

  openNewVisit(): void {
    this.editingVisit.set(null);
    this.visitModalOpen.set(true);
  }

  openEditVisit(apt: Appointment): void {
    this.editingVisit.set(apt);
    this.visitModalOpen.set(true);
  }

  openEditProfile(): void {
    const c = this.client();
    if (!c) return;
    this.editFirstName.set(c.firstName);
    this.editLastName.set(c.lastName);
    this.editPhone.set(c.phone);
    this.editHairType.set(c.hairType);
    this.editAllergies.set(c.allergies);
    this.editNotes.set(c.notes);
    this.editProfileOpen.set(true);
  }

  async saveProfile(): Promise<void> {
    const c = this.client();
    if (!c || !this.editFirstName().trim()) return;
    await this.store.updateClient(c.id, {
      firstName: this.editFirstName().trim(),
      lastName: this.editLastName().trim(),
      phone: this.editPhone().trim(),
      hairType: this.editHairType().trim(),
      allergies: this.editAllergies().trim(),
      notes: this.editNotes().trim(),
    });
    this.editProfileOpen.set(false);
  }

  async deleteClient(): Promise<void> {
    const c = this.client();
    if (!c) return;
    if (confirm(`Usunąć profil ${c.firstName} ${c.lastName} wraz z historią wizyt?`)) {
      await this.store.deleteClient(c.id);
      this.router.navigate(['/clients']);
    }
  }

  statusLabel(status: Appointment['status']): string {
    switch (status) {
      case 'completed':
        return 'Zakończona';
      case 'cancelled':
        return 'Odwołana';
      default:
        return 'Zaplanowana';
    }
  }

  statusBadgeClass(status: Appointment['status']): string {
    switch (status) {
      case 'completed':
        return 'bg-emerald-50 text-emerald-700';
      case 'cancelled':
        return 'bg-slate-100 text-slate-600';
      default:
        return 'bg-roseAccent-50 text-roseAccent-700';
    }
  }
}
