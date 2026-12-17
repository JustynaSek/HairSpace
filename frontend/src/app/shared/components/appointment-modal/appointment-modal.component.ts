import { Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  Appointment,
  AppointmentServiceSnapshot,
  AppointmentStatus,
  SERVICE_COLOR_STYLES,
} from '../../../core/models/salon.models';
import { SalonStore } from '../../../core/services/salon.store';
import {
  computeEndTime,
  formatDuration,
  formatPrice,
  getEffectiveAppointmentStatus,
  todayIso,
} from '../../../core/utils/date.utils';

@Component({
  selector: 'app-appointment-modal',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div
      class="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 backdrop-blur-[2px] md:items-center md:p-4"
      (click)="close.emit()"
    >
      <div
        class="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-sheet md:rounded-3xl"
        (click)="$event.stopPropagation()"
      >
        <!-- Header -->
        <div class="flex items-center justify-between border-b border-stoneBorder px-5 py-4">
          <div>
            <h2 class="text-lg font-semibold text-ink">
              {{ editingAppointment() ? 'Szczegóły i edycja wizyty' : 'Nowa rezerwacja' }}
            </h2>
            @if (editingAppointment() && selectedClient()) {
              <a
                [routerLink]="['/clients', selectedClient()!.id]"
                (click)="close.emit()"
                class="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-roseAccent-600 hover:underline"
              >
                Otwórz profil klientki: {{ selectedClient()!.firstName }} {{ selectedClient()!.lastName }} →
              </a>
            }
          </div>
          <button
            type="button"
            (click)="close.emit()"
            class="flex h-9 w-9 items-center justify-center rounded-full text-muted transition hover:bg-canvas hover:text-ink"
            aria-label="Zamknij"
          >
            ✕
          </button>
        </div>

        <!-- Body -->
        <div class="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          <!-- Status switcher when editing -->
          @if (editingAppointment()) {
            <div>
              <label class="mb-2 block text-xs font-semibold uppercase tracking-wide text-muted">
                Status wizyty
              </label>
              <div class="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  (click)="status.set('scheduled')"
                  class="rounded-xl border px-3 py-2 text-xs font-semibold transition"
                  [class]="
                    status() === 'scheduled'
                      ? 'border-roseAccent-600 bg-roseAccent-50 text-roseAccent-700'
                      : 'border-stoneBorder bg-white text-muted hover:text-ink'
                  "
                >
                  Zaplanowana
                </button>
                <button
                  type="button"
                  (click)="status.set('completed')"
                  class="rounded-xl border px-3 py-2 text-xs font-semibold transition"
                  [class]="
                    status() === 'completed'
                      ? 'border-[#4F775A] bg-[#EEF5F0] text-[#355B40]'
                      : 'border-stoneBorder bg-white text-muted hover:text-ink'
                  "
                >
                  ✓ Zakończona
                </button>
                <button
                  type="button"
                  (click)="status.set('cancelled')"
                  class="rounded-xl border px-3 py-2 text-xs font-semibold transition"
                  [class]="
                    status() === 'cancelled'
                      ? 'border-neutral-400 bg-neutral-100 text-neutral-700'
                      : 'border-stoneBorder bg-white text-muted hover:text-ink'
                  "
                >
                  Odwołana
                </button>
              </div>
              <p class="mt-1.5 text-[11px] text-muted">
                Po minięciu godziny zabiegu wizyta automatycznie przechodzi do historii jako zakończona.
              </p>
            </div>
          }

          <!-- Client selection or quick create -->
          <div>
            <div class="mb-2 flex items-center justify-between">
              <label class="text-xs font-semibold uppercase tracking-wide text-muted">
                Klientka *
              </label>
              <button
                type="button"
                (click)="toggleQuickClient()"
                class="text-xs font-semibold text-roseAccent-600 hover:text-roseAccent-700"
              >
                {{ addingQuickClient() ? '← Wybierz z listy' : '+ Nowa klientka' }}
              </button>
            </div>

            @if (!addingQuickClient()) {
              <select
                [ngModel]="clientId()"
                (ngModelChange)="clientId.set($event)"
                class="w-full rounded-xl border border-stoneBorder bg-canvas/50 px-3.5 py-2.5 text-sm text-ink focus:border-roseAccent-500 focus:bg-white focus:outline-none"
              >
                <option value="">— Wybierz klientkę —</option>
                @for (client of sortedClients(); track client.id) {
                  <option [value]="client.id">
                    {{ client.firstName }} {{ client.lastName }}
                    @if (client.phone) {
                      ({{ client.phone }})
                    }
                  </option>
                }
              </select>

              @if (selectedClient()?.allergies) {
                <div class="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  <span class="font-semibold">Uwaga / Alergie:</span> {{ selectedClient()!.allergies }}
                </div>
              }
            } @else {
              <div class="space-y-2.5 rounded-2xl border border-roseAccent-200 bg-roseAccent-50/40 p-3.5">
                <div class="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    placeholder="Imię *"
                    [ngModel]="quickFirstName()"
                    (ngModelChange)="quickFirstName.set($event)"
                    class="rounded-xl border border-stoneBorder bg-white px-3 py-2 text-sm focus:border-roseAccent-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="Nazwisko"
                    [ngModel]="quickLastName()"
                    (ngModelChange)="quickLastName.set($event)"
                    class="rounded-xl border border-stoneBorder bg-white px-3 py-2 text-sm focus:border-roseAccent-500 focus:outline-none"
                  />
                </div>
                <input
                  type="tel"
                  placeholder="Telefon (np. 600 123 456)"
                  [ngModel]="quickPhone()"
                  (ngModelChange)="quickPhone.set($event)"
                  class="w-full rounded-xl border border-stoneBorder bg-white px-3 py-2 text-sm focus:border-roseAccent-500 focus:outline-none"
                />
              </div>
            }
          </div>

          <!-- Date & Time -->
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">
                Data *
              </label>
              <input
                type="date"
                [ngModel]="date()"
                (ngModelChange)="date.set($event)"
                class="w-full rounded-xl border border-stoneBorder bg-canvas/50 px-3 py-2.5 text-sm text-ink focus:border-roseAccent-500 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label class="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">
                Godzina rozpoczęcia *
              </label>
              <input
                type="time"
                step="900"
                [ngModel]="startTime()"
                (ngModelChange)="startTime.set($event)"
                class="w-full rounded-xl border border-stoneBorder bg-canvas/50 px-3 py-2.5 text-sm text-ink focus:border-roseAccent-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          @if (conflictingAppointment(); as conflict) {
            <div class="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
              <span class="font-semibold">Nakładające się godziny:</span>
              w tym czasie jest już zapisana
              <span class="font-semibold">{{ conflictClientName(conflict.clientId) }}</span>
              ({{ conflict.startTime }}–{{ endTimeFor(conflict.startTime, conflict.durationMinutes) }}).
              Możesz mimo to zapisać wizytę.
            </div>
          }

          <!-- Services multi-select -->
          <div>
            <div class="mb-2 flex items-center justify-between">
              <label class="text-xs font-semibold uppercase tracking-wide text-muted">
                Usługi *
              </label>
              <span class="text-xs text-muted">
                Wybrano: {{ selectedServices().length }}
              </span>
            </div>
            <div class="grid max-h-48 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              @for (service of store.activeServices(); track service.id) {
                <button
                  type="button"
                  (click)="toggleService(service.id)"
                  class="flex items-start justify-between gap-2 rounded-xl border p-2.5 text-left transition"
                  [class]="
                    isServiceSelected(service.id)
                      ? 'border-roseAccent-600 bg-roseAccent-50/70 ring-1 ring-roseAccent-600/20'
                      : 'border-stoneBorder bg-white hover:border-roseAccent-200'
                  "
                >
                  <div class="min-w-0">
                    <div class="flex items-center gap-1.5">
                      <span
                        class="h-2 w-2 shrink-0 rounded-full"
                        [class]="colorStyles[service.color].dot"
                      ></span>
                      <span class="truncate text-xs font-semibold text-ink">
                        {{ service.name }}
                      </span>
                    </div>
                    <p class="mt-1 text-[11px] text-muted">
                      {{ formatDuration(service.durationMinutes) }} •
                      {{ formatPrice(service.price, service.priceFrom) }}
                    </p>
                  </div>
                  <span
                    class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px]"
                    [class]="
                      isServiceSelected(service.id)
                        ? 'border-roseAccent-600 bg-roseAccent-600 text-white'
                        : 'border-stoneBorder text-transparent'
                    "
                  >
                    ✓
                  </span>
                </button>
              }
            </div>
          </div>

          <!-- Duration & Price (auto-calculated, editable) -->
          <div class="grid grid-cols-2 gap-3 rounded-2xl border border-stoneBorder bg-canvas/60 p-3.5">
            <div>
              <label class="mb-1 block text-xs font-semibold text-muted">
                Łączny czas (min)
              </label>
              <input
                type="number"
                min="15"
                step="15"
                [ngModel]="durationMinutes()"
                (ngModelChange)="onManualDuration($event)"
                class="w-full rounded-xl border border-stoneBorder bg-white px-3 py-2 text-sm font-semibold text-ink focus:border-roseAccent-500 focus:outline-none"
              />
              <p class="mt-1 text-[11px] text-muted">
                Koniec ok. <span class="font-semibold text-ink">{{ computedEndTime() }}</span>
              </p>
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-muted">
                Cena wizyty (zł)
              </label>
              <input
                type="number"
                min="0"
                step="10"
                [ngModel]="totalPrice()"
                (ngModelChange)="onManualPrice($event)"
                class="w-full rounded-xl border border-stoneBorder bg-white px-3 py-2 text-sm font-semibold text-ink focus:border-roseAccent-500 focus:outline-none"
              />
              <p class="mt-1 text-[11px] text-muted">
                Możesz zmienić np. za długość
              </p>
            </div>
          </div>

          <!-- Formula / Technical note -->
          <div>
            <label class="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-800">
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M9 3h6"/><path d="M10 3v6.5L4.5 19a2 2 0 0 0 1.7 3h11.6a2 2 0 0 0 1.7-3L14 9.5V3"/>
              </svg>
              Receptura / co dokładnie było robione
            </label>
            <textarea
              rows="2"
              placeholder="Np. Wella Koleston 7/1 + 7/0 (2:1) + 6% ox, 35 min; toner 9/16..."
              [ngModel]="formulaNote()"
              (ngModelChange)="formulaNote.set($event)"
              class="w-full rounded-xl border border-amber-200/80 bg-amber-50/40 px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:border-amber-400 focus:bg-white focus:outline-none"
            ></textarea>
          </div>

          <!-- General notes -->
          <div>
            <label class="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">
              Notatka do wizyty
            </label>
            <textarea
              rows="2"
              placeholder="Np. prosi o cichą wizytę, chce podciąć grzywkę..."
              [ngModel]="notes()"
              (ngModelChange)="notes.set($event)"
              class="w-full rounded-xl border border-stoneBorder bg-canvas/50 px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:border-roseAccent-500 focus:bg-white focus:outline-none"
            ></textarea>
          </div>

          @if (errorMessage()) {
            <p class="rounded-xl bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700">
              {{ errorMessage() }}
            </p>
          }
        </div>

        <!-- Footer -->
        <div class="flex items-center justify-between gap-2 border-t border-stoneBorder bg-canvas/50 px-5 py-3.5 safe-pb">
          @if (editingAppointment()) {
            <button
              type="button"
              (click)="onDelete()"
              class="rounded-xl px-3 py-2.5 text-xs font-semibold text-red-600 transition hover:bg-red-50"
            >
              Usuń wizytę
            </button>
          } @else {
            <span></span>
          }
          <div class="flex items-center gap-2">
            <button
              type="button"
              (click)="close.emit()"
              class="rounded-xl border border-stoneBorder bg-white px-4 py-2.5 text-sm font-medium text-ink transition hover:bg-canvas"
            >
              Anuluj
            </button>
            <button
              type="button"
              (click)="onSave()"
              class="rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-white shadow-soft transition hover:bg-neutral-800 active:scale-[0.99]"
            >
              {{ editingAppointment() ? 'Zapisz zmiany' : 'Dodaj wizytę' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class AppointmentModalComponent implements OnInit {
  protected readonly store = inject(SalonStore);
  protected readonly colorStyles = SERVICE_COLOR_STYLES;
  protected readonly formatDuration = formatDuration;
  protected readonly formatPrice = formatPrice;

  readonly appointment = input<Appointment | null>(null);
  readonly defaultDate = input<string>(todayIso());
  readonly defaultStartTime = input<string>('10:00');
  readonly defaultClientId = input<string>('');

  readonly close = output<void>();
  readonly saved = output<Appointment>();

  readonly editingAppointment = computed(() => this.appointment());

  readonly clientId = signal('');
  readonly date = signal(todayIso());
  readonly startTime = signal('10:00');
  readonly selectedServices = signal<AppointmentServiceSnapshot[]>([]);
  readonly durationMinutes = signal(60);
  readonly totalPrice = signal(0);
  readonly status = signal<AppointmentStatus>('scheduled');
  readonly notes = signal('');
  readonly formulaNote = signal('');
  readonly errorMessage = signal('');

  readonly addingQuickClient = signal(false);
  readonly quickFirstName = signal('');
  readonly quickLastName = signal('');
  readonly quickPhone = signal('');

  readonly sortedClients = computed(() =>
    [...this.store.clients()].sort((a, b) =>
      `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`, 'pl'),
    ),
  );

  readonly selectedClient = computed(() => {
    const id = this.clientId();
    return id ? this.store.getClientById(id) : undefined;
  });

  readonly computedEndTime = computed(() =>
    computeEndTime(this.startTime(), this.durationMinutes()),
  );

  readonly conflictingAppointment = computed(() => {
    if (this.status() === 'cancelled') return undefined;
    return this.store.hasTimeConflict(
      this.date(),
      this.startTime(),
      this.durationMinutes(),
      this.editingAppointment()?.id,
    );
  });

  ngOnInit(): void {
    const existing = this.appointment();
    if (existing) {
      this.clientId.set(existing.clientId);
      this.date.set(existing.date);
      this.startTime.set(existing.startTime);
      this.selectedServices.set([...existing.services]);
      this.durationMinutes.set(existing.durationMinutes);
      this.totalPrice.set(existing.totalPrice);
      this.status.set(getEffectiveAppointmentStatus(existing));
      this.notes.set(existing.notes);
      this.formulaNote.set(existing.formulaNote);
    } else {
      this.date.set(this.defaultDate() || todayIso());
      this.startTime.set(this.defaultStartTime() || '10:00');
      this.clientId.set(this.defaultClientId() || '');
      const firstService = this.store.activeServices()[0];
      if (firstService) {
        this.selectedServices.set([
          {
            serviceId: firstService.id,
            name: firstService.name,
            durationMinutes: firstService.durationMinutes,
            price: firstService.price,
            color: firstService.color,
          },
        ]);
        this.durationMinutes.set(firstService.durationMinutes);
        this.totalPrice.set(firstService.price);
      }
    }
  }

  toggleQuickClient(): void {
    this.addingQuickClient.update((v) => !v);
    this.errorMessage.set('');
  }

  isServiceSelected(serviceId: string): boolean {
    return this.selectedServices().some((s) => s.serviceId === serviceId);
  }

  toggleService(serviceId: string): void {
    const service = this.store.services().find((s) => s.id === serviceId);
    if (!service) return;

    const current = this.selectedServices();
    const exists = current.some((s) => s.serviceId === serviceId);
    const next = exists
      ? current.filter((s) => s.serviceId !== serviceId)
      : [
          ...current,
          {
            serviceId: service.id,
            name: service.name,
            durationMinutes: service.durationMinutes,
            price: service.price,
            color: service.color,
          },
        ];

    this.selectedServices.set(next);
    if (next.length > 0) {
      this.durationMinutes.set(next.reduce((sum, item) => sum + item.durationMinutes, 0));
      this.totalPrice.set(next.reduce((sum, item) => sum + item.price, 0));
    }
  }

  onManualDuration(value: number): void {
    const parsed = Number(value);
    if (!Number.isNaN(parsed) && parsed > 0) {
      this.durationMinutes.set(parsed);
    }
  }

  onManualPrice(value: number): void {
    const parsed = Number(value);
    if (!Number.isNaN(parsed) && parsed >= 0) {
      this.totalPrice.set(parsed);
    }
  }

  conflictClientName(clientId: string): string {
    const client = this.store.getClientById(clientId);
    return client ? `${client.firstName} ${client.lastName}` : 'inna klientka';
  }

  endTimeFor(startTime: string, duration: number): string {
    return computeEndTime(startTime, duration);
  }

  async onSave(): Promise<void> {
    this.errorMessage.set('');

    try {
      let resolvedClientId = this.clientId();
      if (this.addingQuickClient()) {
        if (!this.quickFirstName().trim()) {
          this.errorMessage.set('Podaj przynajmniej imię nowej klientki.');
          return;
        }
        const createdClient = await this.store.addClient({
          firstName: this.quickFirstName(),
          lastName: this.quickLastName(),
          phone: this.quickPhone(),
        });
        resolvedClientId = createdClient.id;
      }

      if (!resolvedClientId) {
        this.errorMessage.set('Wybierz klientkę lub dodaj nową.');
        return;
      }

      if (this.selectedServices().length === 0) {
        this.errorMessage.set('Wybierz co najmniej jedną usługę.');
        return;
      }

      if (!this.date() || !this.startTime()) {
        this.errorMessage.set('Uzupełnij datę i godzinę wizyty.');
        return;
      }

      const existing = this.editingAppointment();
      if (existing) {
        const updated = await this.store.updateAppointment(existing.id, {
          clientId: resolvedClientId,
          date: this.date(),
          startTime: this.startTime(),
          durationMinutes: this.durationMinutes(),
          totalPrice: this.totalPrice(),
          services: this.selectedServices(),
          status: this.status(),
          notes: this.notes().trim(),
          formulaNote: this.formulaNote().trim(),
        });
        this.saved.emit(updated);
        this.close.emit();
        return;
      }

      const created = await this.store.addAppointment({
        clientId: resolvedClientId,
        date: this.date(),
        startTime: this.startTime(),
        durationMinutes: this.durationMinutes(),
        totalPrice: this.totalPrice(),
        services: this.selectedServices(),
        status: 'scheduled',
        notes: this.notes(),
        formulaNote: this.formulaNote(),
      });
      this.saved.emit(created);
      this.close.emit();
    } catch {
      this.errorMessage.set('Nie udało się zapisać wizyty. Sprawdź połączenie z serwerem.');
    }
  }

  async onDelete(): Promise<void> {
    const existing = this.editingAppointment();
    if (!existing) return;
    if (confirm('Na pewno usunąć tę wizytę z kalendarza?')) {
      try {
        await this.store.deleteAppointment(existing.id);
        this.close.emit();
      } catch {
        this.errorMessage.set('Nie udało się usunąć wizyty.');
      }
    }
  }
}
