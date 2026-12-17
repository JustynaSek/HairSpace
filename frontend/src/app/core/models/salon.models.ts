export type ServiceCategory =
  | 'Strzyżenie'
  | 'Koloryzacja'
  | 'Pielęgnacja'
  | 'Modelowanie'
  | 'Inne';

export const SERVICE_CATEGORIES: ServiceCategory[] = [
  'Strzyżenie',
  'Koloryzacja',
  'Pielęgnacja',
  'Modelowanie',
  'Inne',
];

export type ServiceColor = 'rose' | 'amber' | 'sage' | 'plum' | 'slate' | 'terracotta';

export interface ServiceColorPalette {
  label: string;
  bg: string;
  border: string;
  bar: string;
  text: string;
  dot: string;
}

export const SERVICE_COLOR_STYLES: Record<ServiceColor, ServiceColorPalette> = {
  rose: {
    label: 'Róż',
    bg: 'bg-rose-50/75',
    border: 'border-rose-200',
    bar: 'border-l-rose-500',
    text: 'text-rose-700',
    dot: 'bg-rose-500',
  },
  terracotta: {
    label: 'Koral',
    bg: 'bg-orange-50/75',
    border: 'border-orange-200',
    bar: 'border-l-orange-500',
    text: 'text-orange-700',
    dot: 'bg-orange-500',
  },
  amber: {
    label: 'Złoto',
    bg: 'bg-amber-50/80',
    border: 'border-amber-200',
    bar: 'border-l-amber-500',
    text: 'text-amber-800',
    dot: 'bg-amber-500',
  },
  sage: {
    label: 'Zieleń',
    bg: 'bg-emerald-50/75',
    border: 'border-emerald-200',
    bar: 'border-l-emerald-500',
    text: 'text-emerald-700',
    dot: 'bg-emerald-500',
  },
  plum: {
    label: 'Fiolet',
    bg: 'bg-violet-50/75',
    border: 'border-violet-200',
    bar: 'border-l-violet-500',
    text: 'text-violet-700',
    dot: 'bg-violet-500',
  },
  slate: {
    label: 'Grafit',
    bg: 'bg-slate-100/80',
    border: 'border-slate-200',
    bar: 'border-l-slate-500',
    text: 'text-slate-700',
    dot: 'bg-slate-500',
  },
};

export interface SalonService {
  id: string;
  name: string;
  category: ServiceCategory;
  durationMinutes: number;
  price: number;
  priceFrom: boolean;
  color: ServiceColor;
  description: string;
  active: boolean;
}

export interface Client {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  hairType: string;
  allergies: string;
  notes: string;
  createdAt: string;
}

export interface AppointmentServiceSnapshot {
  serviceId: string;
  name: string;
  durationMinutes: number;
  price: number;
  color: ServiceColor;
}

export type AppointmentStatus = 'scheduled' | 'completed' | 'cancelled';

export interface Appointment {
  id: string;
  clientId: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  durationMinutes: number;
  totalPrice: number;
  services: AppointmentServiceSnapshot[];
  status: AppointmentStatus;
  notes: string;
  formulaNote: string;
  createdAt: string;
}

export interface SalonDataSnapshot {
  version: number;
  services: SalonService[];
  clients: Client[];
  appointments: Appointment[];
}

/**
 * Planned for Phase 2 (Inventory / Stock tracking).
 */
export interface InventoryProductDraft {
  id: string;
  brand: string;
  name: string;
  shadeCode?: string;
  unit: 'ml' | 'szt';
  quantityOnHand: number;
  lowStockThreshold: number;
}
