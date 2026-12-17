const WEEKDAYS_SHORT = ['ndz.', 'pon.', 'wt.', 'śr.', 'czw.', 'pt.', 'sob.'];
const WEEKDAYS_FULL = [
  'Niedziela',
  'Poniedziałek',
  'Wtorek',
  'Środa',
  'Czwartek',
  'Piątek',
  'Sobota',
];
const MONTHS_GENITIVE = [
  'stycznia',
  'lutego',
  'marca',
  'kwietnia',
  'maja',
  'czerwca',
  'lipca',
  'sierpnia',
  'września',
  'października',
  'listopada',
  'grudnia',
];
const MONTHS_NOMINATIVE = [
  'Styczeń',
  'Luty',
  'Marzec',
  'Kwiecień',
  'Maj',
  'Czerwiec',
  'Lipiec',
  'Sierpień',
  'Wrzesień',
  'Październik',
  'Listopad',
  'Grudzień',
];

export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function todayIso(): string {
  return toIsoDate(new Date());
}

export function addDaysIso(iso: string, deltaDays: number): string {
  const date = parseIsoDate(iso);
  date.setDate(date.getDate() + deltaDays);
  return toIsoDate(date);
}

export function startOfWeekIso(iso: string): string {
  const date = parseIsoDate(iso);
  const day = date.getDay(); // 0 = Sun, 1 = Mon
  const diffToMonday = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diffToMonday);
  return toIsoDate(date);
}

export function getWeekDates(iso: string): string[] {
  const monday = startOfWeekIso(iso);
  return Array.from({ length: 7 }, (_, i) => addDaysIso(monday, i));
}

export function formatDayHeading(iso: string): string {
  const date = parseIsoDate(iso);
  return `${WEEKDAYS_FULL[date.getDay()]}, ${date.getDate()} ${MONTHS_GENITIVE[date.getMonth()]}`;
}

export function formatShortDate(iso: string): string {
  const date = parseIsoDate(iso);
  return `${date.getDate()} ${MONTHS_GENITIVE[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatWeekdayShort(iso: string): string {
  return WEEKDAYS_SHORT[parseIsoDate(iso).getDay()];
}

export function formatMonthYear(iso: string): string {
  const date = parseIsoDate(iso);
  return `${MONTHS_NOMINATIVE[date.getMonth()]} ${date.getFullYear()}`;
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function computeEndTime(startTime: string, durationMinutes: number): string {
  return minutesToTime(timeToMinutes(startTime) + durationMinutes);
}

export function isAppointmentPast(
  dateIso: string,
  startTime: string,
  durationMinutes: number,
  now = new Date(),
): boolean {
  const [y, m, d] = dateIso.split('-').map(Number);
  const endMinutes = timeToMinutes(startTime) + durationMinutes;
  const endDate = new Date(
    y,
    (m || 1) - 1,
    d || 1,
    Math.floor(endMinutes / 60),
    endMinutes % 60,
  );
  return endDate.getTime() <= now.getTime();
}

export function getEffectiveAppointmentStatus(
  apt: {
    date: string;
    startTime: string;
    durationMinutes: number;
    status: 'scheduled' | 'completed' | 'cancelled';
  },
  now = new Date(),
): 'scheduled' | 'completed' | 'cancelled' {
  if (apt.status === 'cancelled' || apt.status === 'completed') {
    return apt.status;
  }
  return isAppointmentPast(apt.date, apt.startTime, apt.durationMinutes, now)
    ? 'completed'
    : 'scheduled';
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) {
    return `${minutes} min`;
  }
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

export function formatPrice(amount: number, priceFrom = false): string {
  const formatted = new Intl.NumberFormat('pl-PL', {
    maximumFractionDigits: 0,
  }).format(amount);
  return priceFrom ? `od ${formatted} zł` : `${formatted} zł`;
}

export function relativeDaysLabel(iso: string): string {
  const today = parseIsoDate(todayIso());
  const target = parseIsoDate(iso);
  const diffDays = Math.round((today.getTime() - target.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return 'dzisiaj';
  if (diffDays === 1) return 'wczoraj';
  if (diffDays < 0) {
    const ahead = Math.abs(diffDays);
    return ahead === 1 ? 'jutro' : `za ${ahead} dni`;
  }
  if (diffDays < 7) return `${diffDays} dni temu`;
  const weeks = Math.floor(diffDays / 7);
  if (weeks < 5) return weeks === 1 ? 'tydzień temu' : `${weeks} tyg. temu`;
  const months = Math.floor(diffDays / 30);
  return months === 1 ? 'miesiąc temu' : `${months} mies. temu`;
}
