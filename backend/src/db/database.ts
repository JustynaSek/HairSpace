import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export interface SalonServiceRow {
  id: string;
  name: string;
  category: string;
  duration_minutes: number;
  price: number;
  price_from: number;
  color: string;
  description: string;
  active: number;
}

export interface ClientRow {
  id: string;
  first_name: string;
  last_name: string;
  phone: string;
  hair_type: string;
  allergies: string;
  notes: string;
  created_at: string;
}

export interface AppointmentRow {
  id: string;
  client_id: string;
  date: string;
  start_time: string;
  duration_minutes: number;
  total_price: number;
  services_json: string;
  status: string;
  notes: string;
  formula_note: string;
  created_at: string;
}

export function openDatabase(dbPath: string): DatabaseSync {
  const dir = path.dirname(dbPath);
  fs.mkdirSync(dir, { recursive: true });

  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS services (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL,
      price REAL NOT NULL,
      price_from INTEGER NOT NULL DEFAULT 0,
      color TEXT NOT NULL DEFAULT 'rose',
      description TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS clients (
      id TEXT PRIMARY KEY,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      hair_type TEXT NOT NULL DEFAULT '',
      allergies TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS appointments (
      id TEXT PRIMARY KEY,
      client_id TEXT NOT NULL,
      date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL,
      total_price REAL NOT NULL,
      services_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'scheduled',
      notes TEXT NOT NULL DEFAULT '',
      formula_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_appointments_date ON appointments(date);
    CREATE INDEX IF NOT EXISTS idx_appointments_client ON appointments(client_id);

    CREATE TABLE IF NOT EXISTS auth_lockout (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      failed_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until INTEGER NOT NULL DEFAULT 0
    );
    INSERT OR IGNORE INTO auth_lockout (id, failed_attempts, locked_until)
    VALUES (1, 0, 0);
  `);

  return db;
}
