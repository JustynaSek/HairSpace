import { DatabaseSync } from 'node:sqlite';

function isoDateOffset(deltaDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + deltaDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function seedDatabaseIfEmpty(db: DatabaseSync, force = false): void {
  const serviceCount = (
    db.prepare('SELECT COUNT(*) as count FROM services').get() as { count: number }
  ).count;
  const clientCount = (
    db.prepare('SELECT COUNT(*) as count FROM clients').get() as { count: number }
  ).count;

  if (!force && (serviceCount > 0 || clientCount > 0)) {
    return;
  }

  db.exec('BEGIN');
  try {
    if (force) {
      db.exec('DELETE FROM appointments; DELETE FROM clients; DELETE FROM services;');
    }

    const services = [
      {
        id: 'srv-cut-women',
        name: 'Strzyżenie damskie + modelowanie',
        category: 'Strzyżenie',
        durationMinutes: 60,
        price: 160,
        priceFrom: 0,
        color: 'rose',
        description: 'Mycie, konsultacja, strzyżenie i wykończenie na szczotce.',
      },
      {
        id: 'srv-bangs',
        name: 'Podcięcie grzywki / końcówek',
        category: 'Strzyżenie',
        durationMinutes: 30,
        price: 70,
        priceFrom: 0,
        color: 'slate',
        description: 'Szybkie odświeżenie linii bez pełnego modelowania.',
      },
      {
        id: 'srv-color-roots',
        name: 'Koloryzacja odrostu',
        category: 'Koloryzacja',
        durationMinutes: 90,
        price: 240,
        priceFrom: 0,
        color: 'terracotta',
        description: 'Pokrycie odrostu do 2 cm + pielęgnacja domykająca łuskę.',
      },
      {
        id: 'srv-color-full',
        name: 'Koloryzacja jednolita (całość)',
        category: 'Koloryzacja',
        durationMinutes: 120,
        price: 320,
        priceFrom: 1,
        color: 'terracotta',
        description: 'Cena zależna od długości i gęstości włosów.',
      },
      {
        id: 'srv-airtouch',
        name: 'Rozjaśnianie / AirTouch / Sombre',
        category: 'Koloryzacja',
        durationMinutes: 180,
        price: 520,
        priceFrom: 1,
        color: 'amber',
        description: 'Wielowymiarowe rozjaśnianie z tonowaniem i regeneracją.',
      },
      {
        id: 'srv-toning',
        name: 'Tonowanie + odświeżenie koloru',
        category: 'Koloryzacja',
        durationMinutes: 60,
        price: 190,
        priceFrom: 0,
        color: 'amber',
        description: 'Nadanie chłodnego lub ciepłego odcienia między koloryzacjami.',
      },
      {
        id: 'srv-olaplex',
        name: 'Regeneracja / Rytuał nawilżający',
        category: 'Pielęgnacja',
        durationMinutes: 45,
        price: 140,
        priceFrom: 0,
        color: 'sage',
        description: 'Głęboka odbudowa wiązań z sauną lub maską lipidową.',
      },
      {
        id: 'srv-styling',
        name: 'Modelowanie / Fale okazjonalne',
        category: 'Modelowanie',
        durationMinutes: 45,
        price: 130,
        priceFrom: 0,
        color: 'plum',
        description: 'Mycie i stylizacja na szczotce lub lokówce.',
      },
    ];

    const insertService = db.prepare(`
      INSERT INTO services (id, name, category, duration_minutes, price, price_from, color, description, active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);

    for (const s of services) {
      insertService.run(
        s.id,
        s.name,
        s.category,
        s.durationMinutes,
        s.price,
        s.priceFrom,
        s.color,
        s.description,
      );
    }

    const clients = [
      {
        id: 'cli-1',
        firstName: 'Anna',
        lastName: 'Kowalska',
        phone: '604 312 890',
        hairType: 'Średnioporowate, naturalny poziom 6, lekko falujące',
        allergies: 'Brak znanych alergii',
        notes:
          'Lubi chłodny beżowy blond, bez bardzo mocnego cieniowania przy twarzy. Kawa z mlekiem owsianym.',
        createdAt: isoDateOffset(-120),
      },
      {
        id: 'cli-2',
        firstName: 'Karolina',
        lastName: 'Nowak',
        phone: '512 440 128',
        hairType: 'Cienkie, gęste, podatne na obciążenie',
        allergies: 'Wrażliwa skóra głowy — unikać wysokiego oksydantu przy nasadzie',
        notes: 'Zawsze woli krótszy czas na fotelu, ceni punktualność. Lubi lekki bob do ramion.',
        createdAt: isoDateOffset(-95),
      },
      {
        id: 'cli-3',
        firstName: 'Magdalena',
        lastName: 'Wiśniewska',
        phone: '698 201 554',
        hairType: 'Grube, długie, siwizna ok. 30% przy skroniach',
        allergies: '',
        notes: 'Regularny odrost co 5 tygodni. Chce stopniowo przejść w cieplejszy karmel.',
        createdAt: isoDateOffset(-180),
      },
      {
        id: 'cli-4',
        firstName: 'Zofia',
        lastName: 'Zielińska',
        phone: '501 774 309',
        hairType: 'Rozjaśniane, wysokoporowate końce',
        allergies: '',
        notes: 'Przed ważnymi wyjściami umawia się na fale. Polecona przez Annę Kowalską.',
        createdAt: isoDateOffset(-60),
      },
      {
        id: 'cli-5',
        firstName: 'Marta',
        lastName: 'Lewandowska',
        phone: '782 910 412',
        hairType: 'Naturalny ciemny brąz, proste, zdrowe',
        allergies: '',
        notes: 'Strzyżenie na prosto + delikatna kurtynowa grzywka.',
        createdAt: isoDateOffset(-35),
      },
    ];

    const insertClient = db.prepare(`
      INSERT INTO clients (id, first_name, last_name, phone, hair_type, allergies, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const c of clients) {
      insertClient.run(
        c.id,
        c.firstName,
        c.lastName,
        c.phone,
        c.hairType,
        c.allergies,
        c.notes,
        c.createdAt,
      );
    }

    const snap = (id: string) => {
      const s = services.find((item) => item.id === id)!;
      return {
        serviceId: s.id,
        name: s.name,
        durationMinutes: s.durationMinutes,
        price: s.price,
        color: s.color,
      };
    };

    const appointments = [
      {
        id: 'apt-today-1',
        clientId: 'cli-2',
        date: isoDateOffset(0),
        startTime: '09:30',
        durationMinutes: 60,
        totalPrice: 160,
        services: [snap('srv-cut-women')],
        status: 'completed',
        notes: 'Odświeżenie boba przed wyjazdem służbowym.',
        formulaNote:
          'Strzyżenie na prosto z lekkim podcięciem karku (-2 cm), wykończenie lekkim kremem termoochronnym.',
        createdAt: isoDateOffset(-7),
      },
      {
        id: 'apt-today-2',
        clientId: 'cli-1',
        date: isoDateOffset(0),
        startTime: '11:30',
        durationMinutes: 180,
        totalPrice: 540,
        services: [snap('srv-airtouch')],
        status: 'scheduled',
        notes: 'Odświeżenie AirTouch po 4 miesiącach, chce trochę jaśniej przy twarzy.',
        formulaNote:
          'Plan: rozjaśniacz 3% + 4,5% na długości, toner 9/16 + 9/7 (2:1) 1,9% na 15 min.',
        createdAt: isoDateOffset(-14),
      },
      {
        id: 'apt-today-3',
        clientId: 'cli-5',
        date: isoDateOffset(0),
        startTime: '15:30',
        durationMinutes: 75,
        totalPrice: 230,
        services: [snap('srv-cut-women'), snap('srv-olaplex')],
        status: 'scheduled',
        notes: 'Podcięcie grzywki curtain bangs + maska nawilżająca.',
        formulaNote: '',
        createdAt: isoDateOffset(-3),
      },
      {
        id: 'apt-tom-1',
        clientId: 'cli-3',
        date: isoDateOffset(1),
        startTime: '10:00',
        durationMinutes: 90,
        totalPrice: 240,
        services: [snap('srv-color-roots')],
        status: 'scheduled',
        notes: 'Stały odrost — sprawdzić czy robimy też refleksy przy twarzy.',
        formulaNote: '',
        createdAt: isoDateOffset(-10),
      },
      {
        id: 'apt-tom-2',
        clientId: 'cli-4',
        date: isoDateOffset(1),
        startTime: '13:00',
        durationMinutes: 105,
        totalPrice: 330,
        services: [snap('srv-toning'), snap('srv-olaplex')],
        status: 'scheduled',
        notes: 'Chłodny perłowy odcień + regeneracja końców.',
        formulaNote: '',
        createdAt: isoDateOffset(-5),
      },
      {
        id: 'apt-past-1',
        clientId: 'cli-1',
        date: isoDateOffset(-48),
        startTime: '12:00',
        durationMinutes: 60,
        totalPrice: 190,
        services: [snap('srv-toning')],
        status: 'completed',
        notes: 'Odświeżenie koloru w połowie między AirTouch.',
        formulaNote:
          'Wella Color Touch 9/16 (30g) + 9/01 (15g) + 1,9% (1:2), czas 18 min. Efekt bardzo ładny, bez fioletu.',
        createdAt: isoDateOffset(-55),
      },
      {
        id: 'apt-past-2',
        clientId: 'cli-1',
        date: isoDateOffset(-112),
        startTime: '10:00',
        durationMinutes: 180,
        totalPrice: 520,
        services: [snap('srv-airtouch')],
        status: 'completed',
        notes: 'Pierwszy AirTouch u mnie.',
        formulaNote:
          'Blondor 4% w folii (45 min), tonowanie 9/86 + 10/6 (1:1) 1,9% 15 min + maska zakwaszająca.',
        createdAt: isoDateOffset(-120),
      },
      {
        id: 'apt-past-3',
        clientId: 'cli-3',
        date: isoDateOffset(-36),
        startTime: '09:30',
        durationMinutes: 90,
        totalPrice: 240,
        services: [snap('srv-color-roots')],
        status: 'completed',
        notes: 'Regularny odrost.',
        formulaNote:
          'Koleston Perfect 6/0 (25g) + 6/7 (25g) + 6% ox (1:1), 35 min. Siwizna pokryta w 100%, odcień idealny.',
        createdAt: isoDateOffset(-45),
      },
      {
        id: 'apt-past-4',
        clientId: 'cli-3',
        date: isoDateOffset(-72),
        startTime: '11:00',
        durationMinutes: 120,
        totalPrice: 340,
        services: [snap('srv-color-full')],
        status: 'completed',
        notes: 'Odświeżenie koloru na całej długości.',
        formulaNote:
          'Odrost: 6/0 + 6/7 (1:1) 6% 35 min; długość: 7/7 + 1,9% na ostatnie 15 min.',
        createdAt: isoDateOffset(-80),
      },
      {
        id: 'apt-past-5',
        clientId: 'cli-4',
        date: isoDateOffset(-21),
        startTime: '16:00',
        durationMinutes: 45,
        totalPrice: 130,
        services: [snap('srv-styling')],
        status: 'completed',
        notes: 'Fale hollywoodzkie na wesele.',
        formulaNote: 'Lokówka 32mm, lekki puder u nasady, lakier elastyczny. Trzymały się do rana.',
        createdAt: isoDateOffset(-30),
      },
    ];

    const insertApt = db.prepare(`
      INSERT INTO appointments (
        id, client_id, date, start_time, duration_minutes, total_price,
        services_json, status, notes, formula_note, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const a of appointments) {
      insertApt.run(
        a.id,
        a.clientId,
        a.date,
        a.startTime,
        a.durationMinutes,
        a.totalPrice,
        JSON.stringify(a.services),
        a.status,
        a.notes,
        a.formulaNote,
        a.createdAt,
      );
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
