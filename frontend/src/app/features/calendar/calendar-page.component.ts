import { Component, HostListener, computed, inject, signal } from '@angular/core';
import {
  Appointment,
  SERVICE_COLOR_STYLES,
} from '../../core/models/salon.models';
import { SalonStore } from '../../core/services/salon.store';
import {
  addDaysIso,
  computeEndTime,
  formatDayHeading,
  formatDuration,
  formatMonthYear,
  formatPrice,
  formatWeekdayShort,
  getEffectiveAppointmentStatus,
  getWeekDates,
  minutesToTime,
  parseIsoDate,
  timeToMinutes,
  todayIso,
} from '../../core/utils/date.utils';
import { AppointmentModalComponent } from '../../shared/components/appointment-modal/appointment-modal.component';

type CalendarViewMode = 'day' | 'week' | 'agenda';

interface DragState {
  appointment: Appointment;
  startY: number;
  originalStartMinutes: number;
  previewStartMinutes: number;
  isDragging: boolean;
  fromHandle: boolean;
}

interface MoveToast {
  appointmentId: string;
  clientName: string;
  previousStartTime: string;
  newStartTime: string;
  hasConflict: boolean;
}

const DAY_START_HOUR = 8;
const DAY_END_HOUR = 20;
const PIXELS_PER_HOUR = 80; // 20px per 15-min slot
const SNAP_MINUTES = 15;

@Component({
  selector: 'app-calendar-page',
  standalone: true,
  imports: [AppointmentModalComponent],
  template: `
    <div class="mx-auto max-w-5xl space-y-5">
      <!-- Top Bar -->
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="text-xs font-medium text-muted">
            {{ monthYearLabel() }}
          </p>
          <h1 class="mt-0.5 text-xl font-bold tracking-tight text-ink sm:text-2xl">
            {{ dayHeading() }}
          </h1>
        </div>

        <div class="flex items-center gap-2">
          @if (selectedDate() !== today) {
            <button
              type="button"
              (click)="goToToday()"
              class="rounded-xl border border-stoneBorder bg-white px-3 py-2 text-xs font-semibold text-ink shadow-soft transition hover:bg-canvas"
            >
              Dzisiaj
            </button>
          }

          <div class="flex rounded-xl border border-stoneBorder bg-white p-0.5 shadow-soft">
            <button
              type="button"
              (click)="viewMode.set('day')"
              class="rounded-lg px-3 py-1.5 text-xs font-semibold transition"
              [class]="viewMode() === 'day' ? 'bg-ink text-white' : 'text-muted hover:text-ink'"
            >
              Dzień
            </button>
            <button
              type="button"
              (click)="viewMode.set('week')"
              class="rounded-lg px-3 py-1.5 text-xs font-semibold transition"
              [class]="viewMode() === 'week' ? 'bg-ink text-white' : 'text-muted hover:text-ink'"
            >
              Tydzień
            </button>
            <button
              type="button"
              (click)="viewMode.set('agenda')"
              class="rounded-lg px-3 py-1.5 text-xs font-semibold transition"
              [class]="viewMode() === 'agenda' ? 'bg-ink text-white' : 'text-muted hover:text-ink'"
            >
              Lista
            </button>
          </div>

          <button
            type="button"
            (click)="openNewAppointment()"
            class="hidden items-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-xs font-semibold text-white shadow-soft transition hover:bg-neutral-800 sm:inline-flex"
          >
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
              <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
            <span>Nowa wizyta</span>
          </button>
        </div>
      </div>

      <!-- Week Strip Navigator -->
      <div class="rounded-2xl border border-stoneBorder bg-white p-3.5 shadow-soft">
        <div class="mb-3 flex items-center justify-between">
          <button
            type="button"
            (click)="shiftWeek(-7)"
            class="flex h-8 w-8 items-center justify-center rounded-lg border border-stoneBorder text-ink transition hover:bg-canvas"
            aria-label="Poprzedni tydzień"
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="15 18 9 12 15 6"/>
            </svg>
          </button>

          <div class="flex items-center gap-3 text-xs tabular-nums text-muted">
            <span>
              <strong class="font-semibold text-ink">{{ dayStats().activeCount }}</strong>
              {{ dayStats().activeCount === 1 ? 'wizyta' : dayStats().activeCount >= 2 && dayStats().activeCount <= 4 ? 'wizyty' : 'wizyt' }}
            </span>
            <span class="text-stoneBorder">|</span>
            <span>{{ formatDuration(dayStats().totalMinutes) }}</span>
            <span class="text-stoneBorder">|</span>
            <span class="font-semibold text-ink">{{ formatPrice(dayStats().totalRevenue) }}</span>
          </div>

          <button
            type="button"
            (click)="shiftWeek(7)"
            class="flex h-8 w-8 items-center justify-center rounded-lg border border-stoneBorder text-ink transition hover:bg-canvas"
            aria-label="Następny tydzień"
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="9 18 15 12 9 6"/>
            </svg>
          </button>
        </div>

        <div class="grid grid-cols-7 gap-1.5">
          @for (dayIso of weekDates(); track dayIso) {
            <button
              type="button"
              (click)="selectDate(dayIso)"
              class="flex flex-col items-center rounded-xl py-2 transition"
              [class]="
                dayIso === selectedDate()
                  ? 'bg-ink text-white shadow-soft'
                  : dayIso === today
                    ? 'bg-roseAccent-50 text-roseAccent-700 ring-1 ring-roseAccent-200'
                    : 'text-ink hover:bg-canvas'
              "
            >
              <span
                class="text-[11px] font-medium uppercase"
                [class]="dayIso === selectedDate() ? 'text-white/70' : 'text-muted'"
              >
                {{ formatWeekdayShort(dayIso) }}
              </span>
              <span class="mt-0.5 text-sm font-bold tabular-nums">
                {{ dayNumber(dayIso) }}
              </span>
              <div class="mt-1 flex h-1.5 items-center gap-0.5">
                @for (dot of appointmentDotsForDay(dayIso); track $index) {
                  <span
                    class="h-1 w-1 rounded-full"
                    [class]="dayIso === selectedDate() ? 'bg-roseAccent-200' : 'bg-roseAccent-500'"
                  ></span>
                }
              </div>
            </button>
          }
        </div>
      </div>

      <!-- DAY TIMELINE VIEW (with Drag & Drop!) -->
      @if (viewMode() === 'day') {
        <div class="overflow-hidden rounded-2xl border border-stoneBorder bg-white shadow-soft">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-stoneBorder bg-canvas/60 px-4 py-2.5 text-xs text-muted">
            <span class="flex items-center gap-1.5">
              <svg class="h-3.5 w-3.5 text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                <circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/>
                <circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/>
              </svg>
              Przeciągnij wizytę w górę/dół (co 15 min) lub kliknij wolną godzinę
            </span>
            <span class="tabular-nums font-medium">08:00 – 20:00</span>
          </div>

          <div class="relative select-none" [style.height.px]="timelineHeight">
            <!-- Hour grid rows -->
            @for (hour of hours; track hour) {
              <div
                class="group absolute inset-x-0 flex cursor-pointer border-b border-stoneBorder/80 transition hover:bg-canvas/70"
                [style.top.px]="(hour - dayStartHour) * pixelsPerHour"
                [style.height.px]="pixelsPerHour"
                (click)="openNewAppointmentAtHour(hour)"
              >
                <div class="w-14 shrink-0 border-r border-stoneBorder/70 pr-2.5 pt-2 text-right text-xs font-medium tabular-nums text-muted sm:w-16">
                  {{ formatHour(hour) }}
                </div>
                <div class="relative flex-1">
                  <!-- Half-hour subtle guide -->
                  <div class="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-stoneBorder/60"></div>
                  <span class="pointer-events-none absolute right-3 top-2 hidden text-[11px] font-medium text-muted group-hover:inline">
                    + Dodaj o {{ formatHour(hour) }}
                  </span>
                </div>
              </div>
            }

            <!-- Current time indicator -->
            @if (selectedDate() === today && currentTimeOffsetPx() !== null) {
              <div
                class="pointer-events-none absolute left-14 right-0 z-20 flex items-center sm:left-16"
                [style.top.px]="currentTimeOffsetPx()"
              >
                <span class="-ml-1.5 h-2.5 w-2.5 rounded-full bg-roseAccent-600 ring-2 ring-white"></span>
                <div class="h-[1.5px] flex-1 bg-roseAccent-500"></div>
              </div>
            }

            <!-- Appointment blocks -->
            <div class="pointer-events-none absolute bottom-0 left-14 right-2 top-0 z-10 sm:left-16 sm:right-3">
              <!-- Ghost slot showing original position while dragging -->
              @if (activeDrag(); as drag) {
                @if (drag.isDragging) {
                  <div
                    class="pointer-events-none absolute left-1 right-1 rounded-xl border-2 border-dashed border-slate-300 bg-slate-100/60"
                    [style.top.px]="minutesToTopPx(drag.originalStartMinutes)"
                    [style.height.px]="appointmentHeightPx(drag.appointment)"
                  ></div>
                }
              }

              @for (apt of dayAppointments(); track apt.id) {
                <div
                  role="button"
                  tabindex="0"
                  (pointerdown)="onAppointmentPointerDown($event, apt, false)"
                  (click)="onAppointmentClick(apt, $event)"
                  (keydown.enter)="openEditAppointment(apt)"
                  class="pointer-events-auto absolute left-1 right-1 flex items-stretch overflow-hidden rounded-xl border border-l-4 text-left transition-shadow"
                  [class]="appointmentCardClasses(apt)"
                  [style.top.px]="effectiveTopPx(apt)"
                  [style.height.px]="appointmentHeightPx(apt)"
                >
                  <!-- Main content -->
                  <div class="flex min-w-0 flex-1 flex-col justify-between px-3 py-2">
                    <div class="min-w-0">
                      <div class="flex items-center justify-between gap-2">
                        <div class="flex min-w-0 items-center gap-2">
                          <span
                            class="truncate text-sm font-semibold text-ink"
                            [class.line-through]="apt.status === 'cancelled'"
                          >
                            {{ clientFullName(apt.clientId) }}
                          </span>
                          @if (effectiveStatus(apt) === 'completed') {
                            <span class="shrink-0 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                              Zakończona
                            </span>
                          } @else if (effectiveStatus(apt) === 'cancelled') {
                            <span class="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                              Odwołana
                            </span>
                          }
                        </div>

                        <div class="flex shrink-0 items-center gap-1.5">
                          @if (apt.formulaNote) {
                            <span
                              title="Zapisana receptura"
                              class="inline-flex h-5 w-5 items-center justify-center rounded-md bg-amber-50 text-amber-700"
                            >
                              <svg class="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M9 3h6"/><path d="M10 3v6.5L4.5 19a2 2 0 0 0 1.7 3h11.6a2 2 0 0 0 1.7-3L14 9.5V3"/>
                              </svg>
                            </span>
                          }
                          <span
                            class="rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums"
                            [class]="isBeingDragged(apt.id) ? 'bg-ink text-white' : 'bg-canvas text-ink'"
                          >
                            {{ displayTimeRange(apt) }}
                          </span>
                        </div>
                      </div>

                      <p class="mt-0.5 truncate text-xs text-muted">
                        {{ serviceNamesLabel(apt) }}
                      </p>
                    </div>

                    @if (apt.durationMinutes >= 60) {
                      <div class="mt-1 flex items-center justify-between gap-2 text-[11px] text-muted">
                        <span class="truncate">{{ apt.notes || '' }}</span>
                        <span class="shrink-0 font-semibold tabular-nums text-ink">
                          {{ formatPrice(apt.totalPrice) }}
                        </span>
                      </div>
                    }
                  </div>

                  <!-- Dedicated drag grip handle (touch-friendly on mobile + cursor-grab on desktop) -->
                  <div
                    (pointerdown)="onAppointmentPointerDown($event, apt, true)"
                    (click)="$event.stopPropagation()"
                    title="Chwyć i przesuń na inną godzinę"
                    class="flex w-8 shrink-0 touch-none cursor-grab items-center justify-center border-l border-stoneBorder/70 bg-canvas/40 text-muted/70 transition hover:bg-canvas hover:text-ink active:cursor-grabbing"
                  >
                    <svg class="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
                      <circle cx="9" cy="6" r="1.5"/><circle cx="15" cy="6" r="1.5"/>
                      <circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/>
                      <circle cx="9" cy="18" r="1.5"/><circle cx="15" cy="18" r="1.5"/>
                    </svg>
                  </div>
                </div>
              }
            </div>
          </div>
        </div>
      }

      <!-- WEEK VIEW -->
      @if (viewMode() === 'week') {
        <div class="grid grid-cols-1 gap-3 md:grid-cols-7">
          @for (dayIso of weekDates(); track dayIso) {
            <div
              class="flex flex-col rounded-2xl border bg-white p-3 shadow-soft"
              [class]="dayIso === selectedDate() ? 'border-ink ring-1 ring-ink/10' : 'border-stoneBorder'"
            >
              <button
                type="button"
                (click)="selectDate(dayIso); viewMode.set('day')"
                class="mb-2.5 flex items-center justify-between border-b border-stoneBorder pb-2 text-left"
              >
                <div>
                  <p class="text-[11px] font-medium uppercase text-muted">
                    {{ formatWeekdayShort(dayIso) }}
                  </p>
                  <p class="text-base font-bold tabular-nums" [class]="dayIso === today ? 'text-roseAccent-600' : 'text-ink'">
                    {{ dayNumber(dayIso) }}
                  </p>
                </div>
                <span class="rounded-md bg-canvas px-2 py-0.5 text-[11px] font-semibold tabular-nums text-muted">
                  {{ appointmentsForDate(dayIso).length }}
                </span>
              </button>

              <div class="flex-1 space-y-2">
                @for (apt of appointmentsForDate(dayIso); track apt.id) {
                  <button
                    type="button"
                    (click)="openEditAppointment(apt)"
                    class="w-full rounded-xl border border-stoneBorder border-l-[3px] bg-white p-2 text-left transition hover:bg-canvas/70"
                    [class]="weekCardBarClass(apt)"
                  >
                    <p class="text-[11px] font-semibold tabular-nums text-ink">
                      {{ apt.startTime }}
                      <span class="font-normal text-muted">· {{ formatDuration(apt.durationMinutes) }}</span>
                    </p>
                    <p class="mt-0.5 truncate text-xs font-semibold text-ink">
                      {{ clientFullName(apt.clientId) }}
                    </p>
                    <p class="truncate text-[11px] text-muted">
                      {{ serviceNamesLabel(apt) }}
                    </p>
                  </button>
                } @empty {
                  <button
                    type="button"
                    (click)="openNewAppointmentForDate(dayIso)"
                    class="w-full rounded-xl border border-dashed border-stoneBorder py-4 text-center text-xs text-muted transition hover:border-ink/40 hover:text-ink"
                  >
                    + Wolny dzień
                  </button>
                }
              </div>
            </div>
          }
        </div>
      }

      <!-- AGENDA / LIST VIEW -->
      @if (viewMode() === 'agenda') {
        <div class="space-y-4">
          @for (group of upcomingGrouped(); track group.date) {
            <div class="overflow-hidden rounded-2xl border border-stoneBorder bg-white shadow-soft">
              <div class="flex items-center justify-between border-b border-stoneBorder bg-canvas/60 px-4 py-2.5">
                <h2 class="text-xs font-bold uppercase tracking-wide text-ink">
                  {{ formatDayHeading(group.date) }}
                  @if (group.date === today) {
                    <span class="ml-1.5 rounded-md bg-roseAccent-50 px-2 py-0.5 text-[10px] font-semibold normal-case text-roseAccent-700">
                      Dzisiaj
                    </span>
                  }
                </h2>
                <span class="text-xs text-muted">{{ group.items.length }} wizyt</span>
              </div>
              <div class="divide-y divide-stoneBorder/70">
                @for (apt of group.items; track apt.id) {
                  <button
                    type="button"
                    (click)="openEditAppointment(apt)"
                    class="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-canvas/50"
                  >
                    <div class="flex min-w-0 items-center gap-3.5">
                      <div class="w-14 shrink-0 tabular-nums">
                        <p class="text-sm font-bold text-ink">{{ apt.startTime }}</p>
                        <p class="text-[11px] text-muted">{{ formatDuration(apt.durationMinutes) }}</p>
                      </div>
                      <span
                        class="h-8 w-1 shrink-0 rounded-full"
                        [class]="primaryDotClass(apt)"
                      ></span>
                      <div class="min-w-0">
                        <p class="truncate text-sm font-semibold text-ink">
                          {{ clientFullName(apt.clientId) }}
                        </p>
                        <p class="truncate text-xs text-muted">
                          {{ serviceNamesLabel(apt) }}
                        </p>
                        @if (apt.formulaNote) {
                          <p class="mt-0.5 truncate text-[11px] text-amber-800">
                            Receptura: {{ apt.formulaNote }}
                          </p>
                        }
                      </div>
                    </div>
                    <div class="shrink-0 text-right tabular-nums">
                      <p class="text-sm font-bold text-ink">{{ formatPrice(apt.totalPrice) }}</p>
                      <span
                        class="mt-0.5 inline-block rounded-md px-2 py-0.5 text-[10px] font-semibold"
                        [class]="statusBadgeClass(effectiveStatus(apt))"
                      >
                        {{ statusLabel(effectiveStatus(apt)) }}
                      </span>
                    </div>
                  </button>
                }
              </div>
            </div>
          } @empty {
            <div class="rounded-2xl border border-dashed border-stoneBorder bg-white p-10 text-center">
              <p class="text-sm font-semibold text-ink">Brak nadchodzących wizyt</p>
              <p class="mt-1 text-xs text-muted">Dodaj pierwszą rezerwację przyciskiem poniżej.</p>
              <button
                type="button"
                (click)="openNewAppointment()"
                class="mt-4 rounded-xl bg-ink px-4 py-2 text-xs font-semibold text-white"
              >
                + Nowa wizyta
              </button>
            </div>
          }
        </div>
      }
    </div>

    <!-- Move confirmation toast with Undo -->
    @if (moveToast(); as toast) {
      <div class="fixed bottom-24 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between gap-3 rounded-2xl bg-ink px-4 py-3 text-xs text-white shadow-drag md:bottom-6">
        <div class="min-w-0">
          <p class="truncate font-semibold">
            Przeniesiono: {{ toast.clientName }} → {{ toast.newStartTime }}
          </p>
          @if (toast.hasConflict) {
            <p class="mt-0.5 text-[11px] text-amber-300">
              Uwaga: ta godzina nakłada się na inną wizytę
            </p>
          }
        </div>
        <button
          type="button"
          (click)="undoLastMove()"
          class="shrink-0 rounded-lg bg-white/15 px-3 py-1.5 font-semibold text-white transition hover:bg-white/25"
        >
          Cofnij
        </button>
      </div>
    }

    <!-- Mobile FAB -->
    <button
      type="button"
      (click)="openNewAppointment()"
      class="fixed bottom-24 right-5 z-30 flex h-13 w-13 items-center justify-center rounded-2xl bg-ink text-white shadow-drag transition hover:bg-neutral-800 active:scale-95 sm:hidden"
      style="height: 52px; width: 52px;"
      aria-label="Dodaj wizytę"
    >
      <svg class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
        <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
      </svg>
    </button>

    @if (modalOpen()) {
      <app-appointment-modal
        [appointment]="editingAppointment()"
        [defaultDate]="modalDate()"
        [defaultStartTime]="modalStartTime()"
        (close)="closeModal()"
      />
    }
  `,
})
export class CalendarPageComponent {
  protected readonly store = inject(SalonStore);
  protected readonly today = todayIso();
  protected readonly dayStartHour = DAY_START_HOUR;
  protected readonly pixelsPerHour = PIXELS_PER_HOUR;
  protected readonly hours = Array.from(
    { length: DAY_END_HOUR - DAY_START_HOUR },
    (_, idx) => DAY_START_HOUR + idx,
  );
  protected readonly timelineHeight = (DAY_END_HOUR - DAY_START_HOUR) * PIXELS_PER_HOUR;

  protected readonly formatDuration = formatDuration;
  protected readonly formatPrice = formatPrice;
  protected readonly formatWeekdayShort = formatWeekdayShort;
  protected readonly formatDayHeading = formatDayHeading;
  protected readonly computeEndTime = computeEndTime;

  readonly selectedDate = signal(todayIso());
  readonly viewMode = signal<CalendarViewMode>('day');

  readonly modalOpen = signal(false);
  readonly editingAppointment = signal<Appointment | null>(null);
  readonly modalDate = signal(todayIso());
  readonly modalStartTime = signal('10:00');

  // Drag & Drop state
  readonly activeDrag = signal<DragState | null>(null);
  readonly moveToast = signal<MoveToast | null>(null);
  private suppressNextClick = false;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;

  readonly weekDates = computed(() => getWeekDates(this.selectedDate()));
  readonly monthYearLabel = computed(() => formatMonthYear(this.selectedDate()));
  readonly dayHeading = computed(() => formatDayHeading(this.selectedDate()));

  readonly dayAppointments = computed(() =>
    this.store.getAppointmentsForDate(this.selectedDate()),
  );

  readonly dayStats = computed(() => {
    const active = this.dayAppointments().filter((a) => a.status !== 'cancelled');
    return {
      activeCount: active.length,
      totalMinutes: active.reduce((sum, a) => sum + a.durationMinutes, 0),
      totalRevenue: active.reduce((sum, a) => sum + a.totalPrice, 0),
    };
  });

  readonly currentTimeOffsetPx = computed(() => {
    const now = new Date();
    const minutes = now.getHours() * 60 + now.getMinutes();
    const startMin = DAY_START_HOUR * 60;
    const endMin = DAY_END_HOUR * 60;
    if (minutes < startMin || minutes > endMin) return null;
    return ((minutes - startMin) / 60) * PIXELS_PER_HOUR;
  });

  readonly upcomingGrouped = computed(() => {
    const map = new Map<string, Appointment[]>();
    const upcoming = this.store
      .appointments()
      .filter((a) => a.date >= this.today && a.status !== 'cancelled')
      .sort((a, b) =>
        a.date !== b.date
          ? a.date.localeCompare(b.date)
          : timeToMinutes(a.startTime) - timeToMinutes(b.startTime),
      );

    for (const apt of upcoming) {
      const bucket = map.get(apt.date) ?? [];
      bucket.push(apt);
      map.set(apt.date, bucket);
    }

    return Array.from(map.entries()).map(([date, items]) => ({ date, items }));
  });

  // --- Drag & Drop Handlers ---

  onAppointmentPointerDown(
    event: PointerEvent,
    apt: Appointment,
    fromHandle: boolean,
  ): void {
    if (event.button !== 0) return;
    // On touch devices, only start drag from the dedicated grip handle so vertical page scroll works smoothly
    if (!fromHandle && event.pointerType === 'touch') {
      return;
    }

    event.stopPropagation();
    if (fromHandle) {
      event.preventDefault();
    }

    const originalStartMinutes = timeToMinutes(apt.startTime);
    this.activeDrag.set({
      appointment: apt,
      startY: event.clientY,
      originalStartMinutes,
      previewStartMinutes: originalStartMinutes,
      isDragging: fromHandle,
      fromHandle,
    });
  }

  @HostListener('window:pointermove', ['$event'])
  onWindowPointerMove(event: PointerEvent): void {
    const drag = this.activeDrag();
    if (!drag) return;

    const deltaY = event.clientY - drag.startY;
    if (!drag.isDragging && Math.abs(deltaY) < 6) {
      return;
    }

    const rawDeltaMinutes = (deltaY / PIXELS_PER_HOUR) * 60;
    const snappedDelta = Math.round(rawDeltaMinutes / SNAP_MINUTES) * SNAP_MINUTES;
    const minStart = DAY_START_HOUR * 60;
    const maxStart =
      DAY_END_HOUR * 60 - Math.min(drag.appointment.durationMinutes, 60);
    const clamped = Math.max(
      minStart,
      Math.min(maxStart, drag.originalStartMinutes + snappedDelta),
    );

    this.activeDrag.set({
      ...drag,
      isDragging: true,
      previewStartMinutes: clamped,
    });
  }

  @HostListener('window:pointerup')
  @HostListener('window:pointercancel')
  async onWindowPointerUp(): Promise<void> {
    const drag = this.activeDrag();
    if (!drag) return;
    this.activeDrag.set(null);

    if (!drag.isDragging) return;

    this.suppressNextClick = true;
    setTimeout(() => {
      this.suppressNextClick = false;
    }, 60);

    if (drag.previewStartMinutes === drag.originalStartMinutes) {
      return;
    }

    const newStartTime = minutesToTime(drag.previewStartMinutes);
    const previousStartTime = drag.appointment.startTime;
    const conflict = this.store.hasTimeConflict(
      drag.appointment.date,
      newStartTime,
      drag.appointment.durationMinutes,
      drag.appointment.id,
    );

    await this.store.updateAppointment(drag.appointment.id, {
      startTime: newStartTime,
    });

    this.showMoveToast({
      appointmentId: drag.appointment.id,
      clientName: this.clientFullName(drag.appointment.clientId),
      previousStartTime,
      newStartTime,
      hasConflict: Boolean(conflict),
    });
  }

  onAppointmentClick(apt: Appointment, event: MouseEvent): void {
    event.stopPropagation();
    if (this.suppressNextClick) return;
    this.openEditAppointment(apt);
  }

  private showMoveToast(toast: MoveToast): void {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.moveToast.set(toast);
    this.toastTimer = setTimeout(() => {
      this.moveToast.set(null);
    }, 5500);
  }

  async undoLastMove(): Promise<void> {
    const toast = this.moveToast();
    if (!toast) return;
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.moveToast.set(null);
    await this.store.updateAppointment(toast.appointmentId, {
      startTime: toast.previousStartTime,
    });
  }

  isBeingDragged(aptId: string): boolean {
    const drag = this.activeDrag();
    return Boolean(drag && drag.isDragging && drag.appointment.id === aptId);
  }

  minutesToTopPx(totalMinutes: number): number {
    return Math.max(0, ((totalMinutes - DAY_START_HOUR * 60) / 60) * PIXELS_PER_HOUR);
  }

  effectiveTopPx(apt: Appointment): number {
    const drag = this.activeDrag();
    if (drag && drag.isDragging && drag.appointment.id === apt.id) {
      return this.minutesToTopPx(drag.previewStartMinutes);
    }
    return this.minutesToTopPx(timeToMinutes(apt.startTime));
  }

  displayTimeRange(apt: Appointment): string {
    const drag = this.activeDrag();
    const start =
      drag && drag.isDragging && drag.appointment.id === apt.id
        ? minutesToTime(drag.previewStartMinutes)
        : apt.startTime;
    return `${start}–${computeEndTime(start, apt.durationMinutes)}`;
  }

  // --- Navigation & Formatting ---

  selectDate(dateIso: string): void {
    this.selectedDate.set(dateIso);
  }

  goToToday(): void {
    this.selectedDate.set(this.today);
  }

  shiftWeek(deltaDays: number): void {
    this.selectedDate.set(addDaysIso(this.selectedDate(), deltaDays));
  }

  dayNumber(dateIso: string): number {
    return parseIsoDate(dateIso).getDate();
  }

  appointmentsForDate(dateIso: string): Appointment[] {
    return this.store.getAppointmentsForDate(dateIso).filter((a) => a.status !== 'cancelled');
  }

  appointmentDotsForDay(dateIso: string): number[] {
    const count = Math.min(3, this.appointmentsForDate(dateIso).length);
    return Array.from({ length: count }, (_, i) => i);
  }

  formatHour(hour: number): string {
    return `${String(hour).padStart(2, '0')}:00`;
  }

  appointmentHeightPx(apt: Appointment): number {
    return Math.max(44, (apt.durationMinutes / 60) * PIXELS_PER_HOUR - 4);
  }

  appointmentCardClasses(apt: Appointment): string {
    const dragged = this.isBeingDragged(apt.id);
    if (apt.status === 'cancelled') {
      return 'border-slate-200 border-l-slate-300 bg-slate-50/90 opacity-70';
    }
    const primaryColor = apt.services[0]?.color ?? 'rose';
    const palette = SERVICE_COLOR_STYLES[primaryColor];
    if (dragged) {
      return `z-30 border-ink/30 ${palette.bar} bg-white shadow-drag ring-2 ring-ink/10 cursor-grabbing`;
    }
    return `border-stoneBorder ${palette.bar} bg-white shadow-soft hover:shadow-card cursor-pointer`;
  }

  weekCardBarClass(apt: Appointment): string {
    const primaryColor = apt.services[0]?.color ?? 'rose';
    return SERVICE_COLOR_STYLES[primaryColor].bar;
  }

  primaryDotClass(apt: Appointment): string {
    const primaryColor = apt.services[0]?.color ?? 'rose';
    return SERVICE_COLOR_STYLES[primaryColor].dot;
  }

  clientFullName(clientId: string): string {
    const client = this.store.getClientById(clientId);
    return client ? `${client.firstName} ${client.lastName}`.trim() : 'Nieznana klientka';
  }

  serviceNamesLabel(apt: Appointment): string {
    return apt.services.map((s) => s.name).join(' + ');
  }

  effectiveStatus(apt: Appointment): Appointment['status'] {
    return getEffectiveAppointmentStatus(apt);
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

  openNewAppointment(): void {
    this.editingAppointment.set(null);
    this.modalDate.set(this.selectedDate());
    this.modalStartTime.set('10:00');
    this.modalOpen.set(true);
  }

  openNewAppointmentForDate(dateIso: string): void {
    this.editingAppointment.set(null);
    this.modalDate.set(dateIso);
    this.modalStartTime.set('10:00');
    this.modalOpen.set(true);
  }

  openNewAppointmentAtHour(hour: number): void {
    this.editingAppointment.set(null);
    this.modalDate.set(this.selectedDate());
    this.modalStartTime.set(this.formatHour(hour));
    this.modalOpen.set(true);
  }

  openEditAppointment(apt: Appointment): void {
    this.editingAppointment.set(apt);
    this.modalDate.set(apt.date);
    this.modalStartTime.set(apt.startTime);
    this.modalOpen.set(true);
  }

  closeModal(): void {
    this.modalOpen.set(false);
    this.editingAppointment.set(null);
  }
}
