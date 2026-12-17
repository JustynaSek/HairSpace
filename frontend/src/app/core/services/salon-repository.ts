import { InjectionToken } from '@angular/core';
import { SalonDataSnapshot } from '../models/salon.models';
import { createSeedData } from '../data/seed-data';

export interface SalonRepository {
  load(): SalonDataSnapshot;
  save(snapshot: SalonDataSnapshot): void;
  reset(): SalonDataSnapshot;
}

export const SALON_REPOSITORY = new InjectionToken<SalonRepository>('SALON_REPOSITORY');

const STORAGE_KEY = 'salon_studio_data_v1';

export class LocalStorageSalonRepository implements SalonRepository {
  load(): SalonDataSnapshot {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seed = createSeedData();
        this.save(seed);
        return seed;
      }
      const parsed = JSON.parse(raw) as SalonDataSnapshot;
      if (!parsed || !Array.isArray(parsed.services) || !Array.isArray(parsed.clients) || !Array.isArray(parsed.appointments)) {
        const seed = createSeedData();
        this.save(seed);
        return seed;
      }
      return parsed;
    } catch {
      return createSeedData();
    }
  }

  save(snapshot: SalonDataSnapshot): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore storage quota errors in restricted environments
    }
  }

  reset(): SalonDataSnapshot {
    const seed = createSeedData();
    this.save(seed);
    return seed;
  }
}
