# Salon Studio — Prywatny organizer fryzjerki (Angular PWA + Node/Fastify + SQLite)

Prywatna aplikacja webowa (PWA) dla jednej fryzjerki do zarządzania salonem z jednego miejsca:
- **Kalendarz** (widok dnia `08:00–20:00` z klikalnymi godzinami, widok tygodnia, lista nadchodzących wizyt + ostrzeżenie o kolizjach godzin)
- **Klientki i historia zabiegów** (wyszukiwarka, szybki telefon/SMS, typ włosów, alergie, preferencje i chronologiczna historia z polem **🧪 Receptura**)
- **Usługi i cennik** (kategorie, czas trwania, cena stała lub „od”, kolory w kalendarzu; snapshoty w wizytach chronią historię)
- **Baza SQLite + logowanie PIN-em** (ciasteczko `HttpOnly` na 30 dni + ochrona przed brute-force)

---

## 1. Uruchomienie lokalnie (Windows / PowerShell)

### Terminal 1 — Backend API + baza SQLite (`http://localhost:3000`)
```powershell
cd C:\work\ai-projects\SalonStudio\backend
npm run dev
```
Domyślny lokalny PIN: **`1234`** (możesz zmienić zmienną środowiskową `APP_PIN`).
Baza SQLite tworzy się automatycznie w `backend/data/salon.db` z przykładowymi danymi startowymi.

### Terminal 2 — Frontend Angular (`http://localhost:4200`)
```powershell
cd C:\work\ai-projects\SalonStudio\frontend
npm start
```
Frontend przekierowuje `/api/*` do backendu dzięki `frontend/proxy.conf.json`.

---

## 2. Wdrożenie na Fly.io (1 kontener = PWA + API + SQLite Volume)

1. Zainstaluj Fly CLI i zaloguj się:
   ```powershell
   fly auth login
   ```
2. W pliku `fly.toml` zmień `app = "salon-studio-app"` na swoją unikalną nazwę (np. `salon-studio-kasia`).
3. Zarejestruj aplikację i utwórz trwały wolumen (1 GB) we Frankfurcie (`fra`) na plik SQLite:
   ```powershell
   cd C:\work\ai-projects\SalonStudio
   fly apps create hairspace-salon
   fly volumes create salon_data --region fra --size 1 -a hairspace-salon
   ```
4. Ustaw prywatny PIN koleżanki i klucz sesji jako sekrety (nigdy nie wpisuj ich do kodu):
   ```powershell
   fly secrets set APP_PIN=5829 SESSION_SECRET=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
   ```
5. Wdróż aplikację:
   ```powershell
   fly deploy
   ```
   Aplikacja będzie dostępna pod adresem `https://TWOJA-NAZWA-APKI.fly.dev` z automatycznym certyfikatem HTTPS.

---

## 3. Instalacja jako PWA na telefonie

- **iPhone (Safari):** otwórz `https://TWOJA-NAZWA-APKI.fly.dev` → ikona **Udostępnij** (kwadrat ze strzałką w górę) → **Do ekranu początkowego** → **Dodaj**.
- **Android (Chrome):** otwórz link → menu `⋮` → **Dodaj do ekranu głównego / Zainstaluj aplikację**.

Po jednorazowym wpisaniu PIN-u sesja jest zapamiętana w bezpiecznym cookie przez 30 dni.

---

## 4. Kopia zapasowa bazy SQLite z Fly.io (kiedy zechcesz)
```powershell
fly sftp get /data/salon.db ./backup-salon.db
```
