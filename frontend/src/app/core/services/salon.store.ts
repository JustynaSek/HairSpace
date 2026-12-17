import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import {
  Appointment,
  AppointmentServiceSnapshot,
  AppointmentStatus,
  Client,
  SalonDataSnapshot,
  SalonService,
} from '../models/salon.models';
import { timeToMinutes, todayIso } from '../utils/date.utils';

export interface CreateAppointmentInput {
  clientId: string;
  date: string;
  startTime: string;
  durationMinutes: number;
  totalPrice: number;
  services: AppointmentServiceSnapshot[];
  status?: AppointmentStatus;
  notes?: string;
  formulaNote?: string;
}

export interface CreateClientInput {
  firstName: string;
  lastName: string;
  phone: string;
  hairType?: string;
  allergies?: string;
  notes?: string;
}

export interface CreateServiceInput {
  name: string;
  category: SalonService['category'];
  durationMinutes: number;
  price: number;
  priceFrom: boolean;
  color: SalonService['color'];
  description?: string;
  active?: boolean;
}

@Injectable({ providedIn: 'root' })
export class SalonStore {
  private readonly http = inject(HttpClient);

  private readonly _services = signal<SalonService[]>([]);
  private readonly _clients = signal<Client[]>([]);
  private readonly _appointments = signal<Appointment[]>([]);

  readonly services = this._services.asReadonly();
  readonly clients = this._clients.asReadonly();
  readonly appointments = this._appointments.asReadonly();
  readonly loading = signal(false);
  readonly syncError = signal('');

  readonly activeServices = computed(() =>
    this._services().filter((service) => service.active),
  );

  readonly clientMap = computed(() => {
    const map = new Map<string, Client>();
    for (const client of this._clients()) {
      map.set(client.id, client);
    }
    return map;
  });

  readonly todaySummary = computed(() => {
    const today = todayIso();
    const list = this._appointments().filter(
      (apt) => apt.date === today && apt.status !== 'cancelled',
    );
    return {
      count: list.length,
      revenue: list.reduce((sum, apt) => sum + apt.totalPrice, 0),
    };
  });

  async load(): Promise<void> {
    this.loading.set(true);
    this.syncError.set('');
    try {
      const data = await firstValueFrom(
        this.http.get<SalonDataSnapshot>('/api/bootstrap'),
      );
      this._services.set(data.services);
      this._clients.set(data.clients);
      this._appointments.set(data.appointments);
    } catch {
      this.syncError.set('Nie udało się pobrać danych z bazy.');
    } finally {
      this.loading.set(false);
    }
  }

  clearState(): void {
    this._services.set([]);
    this._clients.set([]);
    this._appointments.set([]);
  }

  getClientById(id: string): Client | undefined {
    return this.clientMap().get(id);
  }

  getAppointmentsForDate(dateIso: string): Appointment[] {
    return this._appointments()
      .filter((apt) => apt.date === dateIso)
      .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  }

  getAppointmentsForClient(clientId: string): Appointment[] {
    return this._appointments()
      .filter((apt) => apt.clientId === clientId)
      .sort((a, b) => {
        if (a.date !== b.date) {
          return b.date.localeCompare(a.date);
        }
        return timeToMinutes(b.startTime) - timeToMinutes(a.startTime);
      });
  }

  hasTimeConflict(
    date: string,
    startTime: string,
    durationMinutes: number,
    ignoreAppointmentId?: string,
  ): Appointment | undefined {
    const start = timeToMinutes(startTime);
    const end = start + durationMinutes;

    return this._appointments().find((apt) => {
      if (apt.id === ignoreAppointmentId || apt.date !== date || apt.status === 'cancelled') {
        return false;
      }
      const aptStart = timeToMinutes(apt.startTime);
      const aptEnd = aptStart + apt.durationMinutes;
      return start < aptEnd && end > aptStart;
    });
  }

  // --- Appointments CRUD ---

  async addAppointment(input: CreateAppointmentInput): Promise<Appointment> {
    const created = await firstValueFrom(
      this.http.post<Appointment>('/api/appointments', {
        clientId: input.clientId,
        date: input.date,
        startTime: input.startTime,
        durationMinutes: input.durationMinutes,
        totalPrice: input.totalPrice,
        services: input.services,
        status: input.status ?? 'scheduled',
        notes: input.notes?.trim() ?? '',
        formulaNote: input.formulaNote?.trim() ?? '',
      }),
    );
    this._appointments.update((list) => [...list, created]);
    return created;
  }

  async updateAppointment(
    id: string,
    patch: Partial<Omit<Appointment, 'id' | 'createdAt'>>,
  ): Promise<Appointment> {
    const updated = await firstValueFrom(
      this.http.patch<Appointment>(`/api/appointments/${id}`, patch),
    );
    this._appointments.update((list) =>
      list.map((apt) => (apt.id === id ? updated : apt)),
    );
    return updated;
  }

  async setAppointmentStatus(id: string, status: AppointmentStatus): Promise<void> {
    await this.updateAppointment(id, { status });
  }

  async deleteAppointment(id: string): Promise<void> {
    await firstValueFrom(this.http.delete<void>(`/api/appointments/${id}`));
    this._appointments.update((list) => list.filter((apt) => apt.id !== id));
  }

  // --- Clients CRUD ---

  async addClient(input: CreateClientInput): Promise<Client> {
    const created = await firstValueFrom(
      this.http.post<Client>('/api/clients', {
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        phone: input.phone.trim(),
        hairType: input.hairType?.trim() ?? '',
        allergies: input.allergies?.trim() ?? '',
        notes: input.notes?.trim() ?? '',
      }),
    );
    this._clients.update((list) => [created, ...list]);
    return created;
  }

  async updateClient(
    id: string,
    patch: Partial<Omit<Client, 'id' | 'createdAt'>>,
  ): Promise<Client> {
    const updated = await firstValueFrom(
      this.http.patch<Client>(`/api/clients/${id}`, patch),
    );
    this._clients.update((list) =>
      list.map((client) => (client.id === id ? updated : client)),
    );
    return updated;
  }

  async deleteClient(id: string): Promise<void> {
    await firstValueFrom(this.http.delete<void>(`/api/clients/${id}`));
    this._clients.update((list) => list.filter((client) => client.id !== id));
    this._appointments.update((list) => list.filter((apt) => apt.clientId !== id));
  }

  // --- Services CRUD ---

  async addService(input: CreateServiceInput): Promise<SalonService> {
    const created = await firstValueFrom(
      this.http.post<SalonService>('/api/services', {
        name: input.name.trim(),
        category: input.category,
        durationMinutes: input.durationMinutes,
        price: input.price,
        priceFrom: input.priceFrom,
        color: input.color,
        description: input.description?.trim() ?? '',
        active: input.active ?? true,
      }),
    );
    this._services.update((list) => [...list, created]);
    return created;
  }

  async updateService(
    id: string,
    patch: Partial<Omit<SalonService, 'id'>>,
  ): Promise<SalonService> {
    const updated = await firstValueFrom(
      this.http.patch<SalonService>(`/api/services/${id}`, patch),
    );
    this._services.update((list) =>
      list.map((service) => (service.id === id ? updated : service)),
    );
    return updated;
  }

  async deleteService(id: string): Promise<void> {
    await firstValueFrom(this.http.delete<void>(`/api/services/${id}`));
    this._services.update((list) => list.filter((service) => service.id !== id));
  }

  async resetDemoData(): Promise<void> {
    const data = await firstValueFrom(
      this.http.post<SalonDataSnapshot>('/api/reset-demo', {}),
    );
    this._services.set(data.services);
    this._clients.set(data.clients);
    this._appointments.set(data.appointments);
  }
}
