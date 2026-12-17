import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'calendar',
    pathMatch: 'full',
  },
  {
    path: 'calendar',
    loadComponent: () =>
      import('./features/calendar/calendar-page.component').then(
        (m) => m.CalendarPageComponent,
      ),
  },
  {
    path: 'clients',
    loadComponent: () =>
      import('./features/clients/clients-page.component').then(
        (m) => m.ClientsPageComponent,
      ),
  },
  {
    path: 'clients/:id',
    loadComponent: () =>
      import('./features/clients/client-detail-page.component').then(
        (m) => m.ClientDetailPageComponent,
      ),
  },
  {
    path: 'services',
    loadComponent: () =>
      import('./features/services/services-page.component').then(
        (m) => m.ServicesPageComponent,
      ),
  },
  {
    path: '**',
    redirectTo: 'calendar',
  },
];
