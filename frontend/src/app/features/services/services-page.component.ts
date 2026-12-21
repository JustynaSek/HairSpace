import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  SERVICE_CATEGORIES,
  SERVICE_COLOR_STYLES,
  SalonService,
  ServiceCategory,
  ServiceColor,
} from '../../core/models/salon.models';
import { AuthService } from '../../core/services/auth.service';
import { SalonStore } from '../../core/services/salon.store';
import { formatDuration, formatPrice } from '../../core/utils/date.utils';

const DURATION_PRESETS = [30, 45, 60, 90, 120, 150, 180];

@Component({
  selector: 'app-services-page',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="mx-auto max-w-4xl space-y-5">
      <!-- Header -->
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="text-xs font-medium text-muted">Rozpiska cenowa i godzinowa</p>
          <h1 class="mt-0.5 text-xl font-bold tracking-tight text-ink sm:text-2xl">
            Cennik i usługi
          </h1>
        </div>

        <button
          type="button"
          (click)="openCreateModal()"
          class="inline-flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-xs font-semibold text-white shadow-soft transition hover:bg-neutral-800"
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          <span>Dodaj usługę</span>
        </button>
      </div>

      <!-- Category filter pills -->
      <div class="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          (click)="selectedCategory.set('ALL')"
          class="shrink-0 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition"
          [class]="
            selectedCategory() === 'ALL'
              ? 'border-ink bg-ink text-white'
              : 'border-stoneBorder bg-white text-muted hover:text-ink'
          "
        >
          Wszystkie ({{ store.services().length }})
        </button>
        @for (cat of categories; track cat) {
          <button
            type="button"
            (click)="selectedCategory.set(cat)"
            class="shrink-0 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition"
            [class]="
              selectedCategory() === cat
                ? 'border-ink bg-ink text-white'
                : 'border-stoneBorder bg-white text-muted hover:text-ink'
            "
          >
            {{ cat }}
          </button>
        }
      </div>

      <!-- Grouped service lists -->
      <div class="space-y-4">
        @for (group of groupedServices(); track group.category) {
          <section class="overflow-hidden rounded-2xl border border-stoneBorder bg-white shadow-soft">
            <div class="flex items-center justify-between border-b border-stoneBorder bg-canvas/60 px-4 py-2.5">
              <h2 class="text-xs font-bold uppercase tracking-wider text-ink">
                {{ group.category }}
              </h2>
              <div class="hidden items-center gap-6 text-[11px] font-medium text-muted sm:flex">
                <span class="w-20 text-right">Czas</span>
                <span class="w-24 text-right">Cena</span>
              </div>
            </div>

            <div class="divide-y divide-stoneBorder/70">
              @for (srv of group.items; track srv.id) {
                <button
                  type="button"
                  (click)="openEditModal(srv)"
                  class="flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left transition hover:bg-canvas/50"
                  [class.opacity-50]="!srv.active"
                >
                  <div class="flex min-w-0 items-start gap-3">
                    <span
                      class="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                      [class]="colorStyles[srv.color].dot"
                    ></span>
                    <div class="min-w-0">
                      <div class="flex items-center gap-2">
                        <span class="truncate text-sm font-semibold text-ink">
                          {{ srv.name }}
                        </span>
                        @if (!srv.active) {
                          <span class="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                            Ukryta
                          </span>
                        }
                      </div>
                      @if (srv.description) {
                        <p class="mt-0.5 line-clamp-1 text-xs text-muted">
                          {{ srv.description }}
                        </p>
                      }
                    </div>
                  </div>

                  <div class="flex shrink-0 items-center gap-4 tabular-nums sm:gap-6">
                    <span class="inline-flex w-20 items-center justify-end gap-1 text-xs font-medium text-muted">
                      <svg class="h-3.5 w-3.5 text-muted/70" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                        <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
                      </svg>
                      {{ formatDuration(srv.durationMinutes) }}
                    </span>
                    <span class="w-20 text-right text-sm font-bold text-ink sm:w-24">
                      {{ formatPrice(srv.price, srv.priceFrom) }}
                    </span>
                  </div>
                </button>
              }
            </div>
          </section>
        } @empty {
          <div class="rounded-2xl border border-dashed border-stoneBorder bg-white p-10 text-center">
            <p class="text-sm font-semibold text-ink">Brak usług w tej kategorii</p>
            <button
              type="button"
              (click)="openCreateModal()"
              class="mt-3 rounded-xl bg-ink px-4 py-2 text-xs font-semibold text-white"
            >
              + Dodaj pierwszą usługę
            </button>
          </div>
        }
      </div>

      <!-- Footer note & demo reset (dev only) -->
      <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stoneBorder bg-white px-4 py-3 text-xs text-muted">
        <span>
          Zmiana ceny lub czasu usługi nie wpływa na historyczne wizyty klientek.
        </span>
        @if (auth.allowDemoReset()) {
          <button
            type="button"
            (click)="onResetDemo()"
            class="font-semibold text-ink hover:underline"
          >
            Przywróć dane przykładowe
          </button>
        }
      </div>
    </div>

    <!-- Create / Edit Service Modal -->
    @if (modalOpen()) {
      <div
        class="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 backdrop-blur-[2px] md:items-center md:p-4"
        (click)="modalOpen.set(false)"
      >
        <div
          class="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-sheet md:rounded-2xl"
          (click)="$event.stopPropagation()"
        >
          <div class="flex items-center justify-between border-b border-stoneBorder px-5 py-4">
            <h2 class="text-base font-bold text-ink">
              {{ editingService() ? 'Edytuj usługę' : 'Nowa usługa w cenniku' }}
            </h2>
            <button
              type="button"
              (click)="modalOpen.set(false)"
              class="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-canvas hover:text-ink"
            >
              ✕
            </button>
          </div>

          <div class="space-y-4 overflow-y-auto px-5 py-4">
            <div>
              <label class="mb-1.5 block text-xs font-semibold text-ink">
                Nazwa usługi *
              </label>
              <input
                type="text"
                [ngModel]="name()"
                (ngModelChange)="name.set($event)"
                placeholder="Np. Strzyżenie damskie + modelowanie"
                class="w-full rounded-xl border border-stoneBorder bg-white px-3.5 py-2.5 text-sm focus:border-ink focus:outline-none"
              />
            </div>

            <div>
              <label class="mb-1.5 block text-xs font-semibold text-ink">
                Kategoria
              </label>
              <select
                [ngModel]="category()"
                (ngModelChange)="category.set($event)"
                class="w-full rounded-xl border border-stoneBorder bg-white px-3.5 py-2.5 text-sm focus:border-ink focus:outline-none"
              >
                @for (cat of categories; track cat) {
                  <option [value]="cat">{{ cat }}</option>
                }
              </select>
            </div>

            <!-- Duration -->
            <div>
              <label class="mb-1.5 block text-xs font-semibold text-ink">
                Czas trwania (minuty) *
              </label>
              <div class="mb-2 flex flex-wrap gap-1.5">
                @for (preset of durationPresets; track preset) {
                  <button
                    type="button"
                    (click)="durationMinutes.set(preset)"
                    class="rounded-lg border px-2.5 py-1 text-xs font-semibold transition"
                    [class]="
                      durationMinutes() === preset
                        ? 'border-ink bg-ink text-white'
                        : 'border-stoneBorder bg-white text-muted hover:text-ink'
                    "
                  >
                    {{ formatDuration(preset) }}
                  </button>
                }
              </div>
              <input
                type="number"
                min="15"
                step="15"
                [ngModel]="durationMinutes()"
                (ngModelChange)="durationMinutes.set(+$event || 30)"
                class="w-full rounded-xl border border-stoneBorder bg-white px-3.5 py-2 text-sm font-semibold tabular-nums focus:border-ink focus:outline-none"
              />
            </div>

            <!-- Price -->
            <div class="grid grid-cols-2 items-end gap-3">
              <div>
                <label class="mb-1.5 block text-xs font-semibold text-ink">
                  Cena (zł) *
                </label>
                <input
                  type="number"
                  min="0"
                  step="10"
                  [ngModel]="price()"
                  (ngModelChange)="price.set(+$event || 0)"
                  class="w-full rounded-xl border border-stoneBorder bg-white px-3.5 py-2.5 text-sm font-semibold tabular-nums focus:border-ink focus:outline-none"
                />
              </div>
              <label class="flex cursor-pointer items-center gap-2 rounded-xl border border-stoneBorder bg-canvas/60 px-3 py-2.5 text-xs font-medium text-ink">
                <input
                  type="checkbox"
                  [ngModel]="priceFrom()"
                  (ngModelChange)="priceFrom.set($event)"
                  class="h-4 w-4 accent-ink"
                />
                Cena „od” (długość)
              </label>
            </div>

            <!-- Calendar Color -->
            <div>
              <label class="mb-1.5 block text-xs font-semibold text-ink">
                Kolor w kalendarzu
              </label>
              <div class="grid grid-cols-3 gap-2 sm:grid-cols-6">
                @for (col of colorOptions; track col) {
                  <button
                    type="button"
                    (click)="color.set(col)"
                    class="flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition"
                    [class]="
                      color() === col
                        ? 'border-ink bg-canvas ring-1 ring-ink'
                        : 'border-stoneBorder bg-white hover:bg-canvas/50'
                    "
                  >
                    <span class="h-2.5 w-2.5 rounded-full" [class]="colorStyles[col].dot"></span>
                    <span>{{ colorStyles[col].label }}</span>
                  </button>
                }
              </div>
            </div>

            <div>
              <label class="mb-1.5 block text-xs font-semibold text-ink">
                Krótki opis (opcjonalnie)
              </label>
              <textarea
                rows="2"
                [ngModel]="description()"
                (ngModelChange)="description.set($event)"
                placeholder="Np. mycie, strzyżenie, modelowanie na szczotce..."
                class="w-full rounded-xl border border-stoneBorder bg-white px-3.5 py-2 text-sm focus:border-ink focus:outline-none"
              ></textarea>
            </div>

            @if (editingService()) {
              <label class="flex cursor-pointer items-center gap-2 text-xs font-medium text-ink">
                <input
                  type="checkbox"
                  [ngModel]="active()"
                  (ngModelChange)="active.set($event)"
                  class="h-4 w-4 accent-ink"
                />
                Usługa aktywna (widoczna przy dodawaniu wizyty)
              </label>
            }

            @if (formError()) {
              <p class="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {{ formError() }}
              </p>
            }
          </div>

          <div class="flex items-center justify-between border-t border-stoneBorder bg-canvas/60 px-5 py-3.5 safe-pb">
            @if (editingService()) {
              <button
                type="button"
                (click)="deleteService()"
                class="rounded-xl px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
              >
                Usuń usługę
              </button>
            } @else {
              <span></span>
            }
            <div class="flex gap-2">
              <button
                type="button"
                (click)="modalOpen.set(false)"
                class="rounded-xl border border-stoneBorder bg-white px-4 py-2 text-xs font-semibold text-ink"
              >
                Anuluj
              </button>
              <button
                type="button"
                (click)="saveService()"
                class="rounded-xl bg-ink px-5 py-2 text-xs font-semibold text-white hover:bg-neutral-800"
              >
                {{ editingService() ? 'Zapisz' : 'Dodaj' }}
              </button>
            </div>
          </div>
        </div>
      </div>
    }
  `,
})
export class ServicesPageComponent {
  protected readonly auth = inject(AuthService);
  protected readonly store = inject(SalonStore);
  protected readonly categories = SERVICE_CATEGORIES;
  protected readonly colorStyles = SERVICE_COLOR_STYLES;
  protected readonly colorOptions: ServiceColor[] = [
    'rose',
    'terracotta',
    'amber',
    'sage',
    'plum',
    'slate',
  ];
  protected readonly durationPresets = DURATION_PRESETS;
  protected readonly formatDuration = formatDuration;
  protected readonly formatPrice = formatPrice;

  readonly selectedCategory = signal<ServiceCategory | 'ALL'>('ALL');
  readonly modalOpen = signal(false);
  readonly editingService = signal<SalonService | null>(null);

  readonly name = signal('');
  readonly category = signal<ServiceCategory>('Strzyżenie');
  readonly durationMinutes = signal(60);
  readonly price = signal(150);
  readonly priceFrom = signal(false);
  readonly color = signal<ServiceColor>('rose');
  readonly description = signal('');
  readonly active = signal(true);
  readonly formError = signal('');

  readonly groupedServices = computed(() => {
    const filter = this.selectedCategory();
    const list = this.store
      .services()
      .filter((s) => filter === 'ALL' || s.category === filter);

    return this.categories
      .map((category) => ({
        category,
        items: list.filter((s) => s.category === category),
      }))
      .filter((group) => group.items.length > 0);
  });

  openCreateModal(): void {
    this.editingService.set(null);
    this.name.set('');
    this.category.set('Strzyżenie');
    this.durationMinutes.set(60);
    this.price.set(150);
    this.priceFrom.set(false);
    this.color.set('rose');
    this.description.set('');
    this.active.set(true);
    this.formError.set('');
    this.modalOpen.set(true);
  }

  openEditModal(srv: SalonService): void {
    this.editingService.set(srv);
    this.name.set(srv.name);
    this.category.set(srv.category);
    this.durationMinutes.set(srv.durationMinutes);
    this.price.set(srv.price);
    this.priceFrom.set(srv.priceFrom);
    this.color.set(srv.color);
    this.description.set(srv.description);
    this.active.set(srv.active);
    this.formError.set('');
    this.modalOpen.set(true);
  }

  async saveService(): Promise<void> {
    if (!this.name().trim()) {
      this.formError.set('Podaj nazwę usługi.');
      return;
    }
    if (this.durationMinutes() < 15) {
      this.formError.set('Minimalny czas trwania to 15 minut.');
      return;
    }

    try {
      const existing = this.editingService();
      if (existing) {
        await this.store.updateService(existing.id, {
          name: this.name().trim(),
          category: this.category(),
          durationMinutes: this.durationMinutes(),
          price: this.price(),
          priceFrom: this.priceFrom(),
          color: this.color(),
          description: this.description().trim(),
          active: this.active(),
        });
      } else {
        await this.store.addService({
          name: this.name(),
          category: this.category(),
          durationMinutes: this.durationMinutes(),
          price: this.price(),
          priceFrom: this.priceFrom(),
          color: this.color(),
          description: this.description(),
          active: true,
        });
      }
      this.modalOpen.set(false);
    } catch {
      this.formError.set('Nie udało się zapisać usługi.');
    }
  }

  async deleteService(): Promise<void> {
    const existing = this.editingService();
    if (!existing) return;
    if (confirm(`Usunąć usługę „${existing.name}” z cennika? Historyczne wizyty pozostaną nienaruszone.`)) {
      await this.store.deleteService(existing.id);
      this.modalOpen.set(false);
    }
  }

  async onResetDemo(): Promise<void> {
    if (confirm('Przywrócić przykładowy cennik, klientki i wizyty w bazie SQLite? Obecne dane zostaną nadpisane.')) {
      await this.store.resetDemoData();
    }
  }
}
