import crypto from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { requireAuth, verifySameOrigin } from '../auth.js';
import { config } from '../config.js';
import type { AppointmentRow, ClientRow, SalonServiceRow } from '../db/database.js';
import { seedDatabaseIfEmpty } from '../db/seed.js';

const serviceCategories = [
  'Strzyżenie',
  'Koloryzacja',
  'Pielęgnacja',
  'Modelowanie',
  'Inne',
] as const;

const serviceColors = [
  'rose',
  'amber',
  'sage',
  'plum',
  'slate',
  'terracotta',
] as const;

const appointmentStatuses = ['scheduled', 'completed', 'cancelled'] as const;

const createServiceSchema = z.object({
  name: z.string().trim().min(1).max(120),
  category: z.enum(serviceCategories),
  durationMinutes: z.number().int().min(15).max(720),
  price: z.number().min(0).max(50000),
  priceFrom: z.boolean().default(false),
  color: z.enum(serviceColors).default('rose'),
  description: z.string().trim().max(500).default(''),
  active: z.boolean().default(true),
});

const updateServiceSchema = createServiceSchema.partial();

const createClientSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().max(80).default(''),
  phone: z.string().trim().max(40).default(''),
  hairType: z.string().trim().max(300).default(''),
  allergies: z.string().trim().max(300).default(''),
  notes: z.string().trim().max(2000).default(''),
});

const updateClientSchema = createClientSchema.partial();

const serviceSnapshotSchema = z.object({
  serviceId: z.string().min(1),
  name: z.string().min(1),
  durationMinutes: z.number().int().min(5),
  price: z.number().min(0),
  color: z.enum(serviceColors),
});

const createAppointmentSchema = z.object({
  clientId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  durationMinutes: z.number().int().min(15).max(720),
  totalPrice: z.number().min(0).max(50000),
  services: z.array(serviceSnapshotSchema).min(1),
  status: z.enum(appointmentStatuses).default('scheduled'),
  notes: z.string().trim().max(2000).default(''),
  formulaNote: z.string().trim().max(3000).default(''),
});

const updateAppointmentSchema = createAppointmentSchema.partial();

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function mapService(row: SalonServiceRow) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    durationMinutes: row.duration_minutes,
    price: row.price,
    priceFrom: Boolean(row.price_from),
    color: row.color,
    description: row.description,
    active: Boolean(row.active),
  };
}

function mapClient(row: ClientRow) {
  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    phone: row.phone,
    hairType: row.hair_type,
    allergies: row.allergies,
    notes: row.notes,
    createdAt: row.created_at,
  };
}

function mapAppointment(row: AppointmentRow) {
  return {
    id: row.id,
    clientId: row.client_id,
    date: row.date,
    startTime: row.start_time,
    durationMinutes: row.duration_minutes,
    totalPrice: row.total_price,
    services: JSON.parse(row.services_json),
    status: row.status,
    notes: row.notes,
    formulaNote: row.formula_note,
    createdAt: row.created_at,
  };
}

function loadBootstrap(db: DatabaseSync) {
  const services = (
    db.prepare('SELECT * FROM services ORDER BY rowid ASC').all() as unknown as SalonServiceRow[]
  ).map(mapService);
  const clients = (
    db.prepare('SELECT * FROM clients ORDER BY first_name ASC, last_name ASC').all() as unknown as ClientRow[]
  ).map(mapClient);
  const appointments = (
    db.prepare('SELECT * FROM appointments ORDER BY date ASC, start_time ASC').all() as unknown as AppointmentRow[]
  ).map(mapAppointment);

  return { version: 1, services, clients, appointments };
}

export async function registerSalonRoutes(
  app: FastifyInstance,
  db: DatabaseSync,
): Promise<void> {
  app.register(async (protectedApp) => {
    protectedApp.addHook('preHandler', verifySameOrigin);
    protectedApp.addHook('preHandler', requireAuth);

    // Bootstrap all data
    protectedApp.get('/api/bootstrap', async () => {
      return loadBootstrap(db);
    });

    // Reset demo data (disabled in production to prevent accidental data loss)
    protectedApp.post('/api/reset-demo', async (_request, reply) => {
      if (config.isProd) {
        return reply.code(403).send({ error: 'Reset danych demo jest wyłączony na produkcji.' });
      }
      seedDatabaseIfEmpty(db, true);
      return loadBootstrap(db);
    });

    // --- Services ---
    protectedApp.post('/api/services', async (request, reply) => {
      const parsed = createServiceSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'Nieprawidłowe dane usługi', issues: parsed.error.issues });
      }
      const d = parsed.data;
      const id = makeId('srv');
      db.prepare(`
        INSERT INTO services (id, name, category, duration_minutes, price, price_from, color, description, active)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, d.name, d.category, d.durationMinutes, d.price, d.priceFrom ? 1 : 0, d.color, d.description, d.active ? 1 : 0);

      const row = db.prepare('SELECT * FROM services WHERE id = ?').get(id) as unknown as SalonServiceRow;
      return reply.code(201).send(mapService(row));
    });

    protectedApp.patch<{ Params: { id: string } }>('/api/services/:id', async (request, reply) => {
      const existing = db.prepare('SELECT * FROM services WHERE id = ?').get(request.params.id) as unknown as SalonServiceRow | undefined;
      if (!existing) {
        return reply.code(404).send({ error: 'Nie znaleziono usługi' });
      }
      const parsed = updateServiceSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'Nieprawidłowe dane usługi', issues: parsed.error.issues });
      }
      const merged = { ...mapService(existing), ...parsed.data };
      db.prepare(`
        UPDATE services
        SET name = ?, category = ?, duration_minutes = ?, price = ?, price_from = ?, color = ?, description = ?, active = ?
        WHERE id = ?
      `).run(
        merged.name,
        merged.category,
        merged.durationMinutes,
        merged.price,
        merged.priceFrom ? 1 : 0,
        merged.color,
        merged.description,
        merged.active ? 1 : 0,
        request.params.id,
      );
      const updated = db.prepare('SELECT * FROM services WHERE id = ?').get(request.params.id) as unknown as SalonServiceRow;
      return mapService(updated);
    });

    protectedApp.delete<{ Params: { id: string } }>('/api/services/:id', async (request, reply) => {
      db.prepare('DELETE FROM services WHERE id = ?').run(request.params.id);
      return reply.code(204).send();
    });

    // --- Clients ---
    protectedApp.post('/api/clients', async (request, reply) => {
      const parsed = createClientSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'Nieprawidłowe dane klientki', issues: parsed.error.issues });
      }
      const d = parsed.data;
      const id = makeId('cli');
      const createdAt = todayIso();
      db.prepare(`
        INSERT INTO clients (id, first_name, last_name, phone, hair_type, allergies, notes, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, d.firstName, d.lastName, d.phone, d.hairType, d.allergies, d.notes, createdAt);

      const row = db.prepare('SELECT * FROM clients WHERE id = ?').get(id) as unknown as ClientRow;
      return reply.code(201).send(mapClient(row));
    });

    protectedApp.patch<{ Params: { id: string } }>('/api/clients/:id', async (request, reply) => {
      const existing = db.prepare('SELECT * FROM clients WHERE id = ?').get(request.params.id) as unknown as ClientRow | undefined;
      if (!existing) {
        return reply.code(404).send({ error: 'Nie znaleziono klientki' });
      }
      const parsed = updateClientSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'Nieprawidłowe dane klientki', issues: parsed.error.issues });
      }
      const merged = { ...mapClient(existing), ...parsed.data };
      db.prepare(`
        UPDATE clients
        SET first_name = ?, last_name = ?, phone = ?, hair_type = ?, allergies = ?, notes = ?
        WHERE id = ?
      `).run(
        merged.firstName,
        merged.lastName,
        merged.phone,
        merged.hairType,
        merged.allergies,
        merged.notes,
        request.params.id,
      );
      const updated = db.prepare('SELECT * FROM clients WHERE id = ?').get(request.params.id) as unknown as ClientRow;
      return mapClient(updated);
    });

    protectedApp.delete<{ Params: { id: string } }>('/api/clients/:id', async (request, reply) => {
      db.prepare('DELETE FROM clients WHERE id = ?').run(request.params.id);
      return reply.code(204).send();
    });

    // --- Appointments ---
    protectedApp.post('/api/appointments', async (request, reply) => {
      const parsed = createAppointmentSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'Nieprawidłowe dane wizyty', issues: parsed.error.issues });
      }
      const d = parsed.data;
      const clientExists = db.prepare('SELECT 1 FROM clients WHERE id = ?').get(d.clientId);
      if (!clientExists) {
        return reply.code(400).send({ error: 'Wybrana klientka nie istnieje' });
      }
      const id = makeId('apt');
      const createdAt = todayIso();
      db.prepare(`
        INSERT INTO appointments (
          id, client_id, date, start_time, duration_minutes, total_price,
          services_json, status, notes, formula_note, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        d.clientId,
        d.date,
        d.startTime,
        d.durationMinutes,
        d.totalPrice,
        JSON.stringify(d.services),
        d.status,
        d.notes,
        d.formulaNote,
        createdAt,
      );

      const row = db.prepare('SELECT * FROM appointments WHERE id = ?').get(id) as unknown as AppointmentRow;
      return reply.code(201).send(mapAppointment(row));
    });

    protectedApp.patch<{ Params: { id: string } }>('/api/appointments/:id', async (request, reply) => {
      const existing = db.prepare('SELECT * FROM appointments WHERE id = ?').get(request.params.id) as unknown as AppointmentRow | undefined;
      if (!existing) {
        return reply.code(404).send({ error: 'Nie znaleziono wizyty' });
      }
      const parsed = updateAppointmentSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'Nieprawidłowe dane wizyty', issues: parsed.error.issues });
      }
      const merged = { ...mapAppointment(existing), ...parsed.data };
      db.prepare(`
        UPDATE appointments
        SET client_id = ?, date = ?, start_time = ?, duration_minutes = ?, total_price = ?,
            services_json = ?, status = ?, notes = ?, formula_note = ?
        WHERE id = ?
      `).run(
        merged.clientId,
        merged.date,
        merged.startTime,
        merged.durationMinutes,
        merged.totalPrice,
        JSON.stringify(merged.services),
        merged.status,
        merged.notes,
        merged.formulaNote,
        request.params.id,
      );
      const updated = db.prepare('SELECT * FROM appointments WHERE id = ?').get(request.params.id) as unknown as AppointmentRow;
      return mapAppointment(updated);
    });

    protectedApp.delete<{ Params: { id: string } }>('/api/appointments/:id', async (request, reply) => {
      db.prepare('DELETE FROM appointments WHERE id = ?').run(request.params.id);
      return reply.code(204).send();
    });
  });
}
