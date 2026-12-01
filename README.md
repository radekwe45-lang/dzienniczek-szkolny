# 📒 Planer i Dzienniczek Szkolny

Aplikacja internetowa dla **dziecka, rodzica i nauczyciela**: tygodniowy plan lekcji (Pon–Pt) powtarzany co tydzień,
jednorazowe zmiany (zastępstwo, zmiana lekcji, lekcja odwołana, dodatkowa, wycieczka, dzień wolny), kartkówki,
sprawdziany, zadania domowe (z naklejkami 🚀🦄), oceny 1–6 z plusami/minusami, samoocena zachowania (emoji 😣…🤩),
uwagi rodzica (z gwiazdkami i źródłem informacji) oraz uwagi i weryfikacja nauczyciela (✓ poprawnie / ✗ do poprawy z komentarzem).

## Kto co może

| | Plan lekcji i zmiany | Zadania / testy / oceny / samoocena | Uwagi rodzica | Uwagi i weryfikacja nauczyciela | Dzieci i zaproszenia |
|---|---|---|---|---|---|
| 🧒 Dziecko | ✏️ edytuje | ✏️ edytuje | 👀 widzi | 👀 widzi | — |
| 👪 Rodzic | ✏️ edytuje | 👀 widzi | ✏️ edytuje (swoje) | 👀 widzi | ✏️ dodaje dzieci, zaprasza |
| 🍎 Nauczyciel | 👀 widzi | 👀 widzi + ✓/✗ | 👀 widzi | ✏️ edytuje (swoje) | — |

Każdy widzi tylko dzieci, do których został zaproszony. Uprawnienia pilnuje baza danych (Row Level Security), nie tylko wygląd strony.

Jak dodać osoby: rodzic zakłada konto → **Dzieci i dostępy** → dodaje dziecko → wpisuje e-mail dziecka / nauczyciela → ta osoba
zakłada konto na ten sam e-mail (albo loguje się, jeśli już ma konto) i od razu widzi dzienniczek.

## Uruchomienie lokalne (tryb DEMO)

```bash
npm install
npm run dev          # http://localhost:5173
```
Bez pliku `.env` aplikacja działa w **trybie DEMO** – dane zapisują się tylko w tej przeglądarce (localStorage).
Konta demo: `rodzic@demo.pl`, `nauczyciel@demo.pl`, hasło `demo123` (konto dziecka zakłada się z zaproszenia).
Test automatyczny wszystkich ról: `npm run dev -- --port 5199` i w drugim oknie `npm test` (wymaga Chrome w `/usr/bin/google-chrome`).

## Publikacja w internecie (za darmo)

Potrzebne konta (oba darmowe):
1. **Supabase** – https://supabase.com (logowanie + baza danych). Darmowy plan wystarcza dla rodziny.
2. **Hosting strony** – jedno z: **Netlify** (https://netlify.com), **Vercel** (https://vercel.com) albo GitHub Pages.

Kroki:
1. Supabase → *New project* (region np. *Central EU (Frankfurt)*), zapisz hasło bazy.
2. *SQL Editor* → *New query* → wklej całą zawartość `supabase/schema.sql` → *Run*.
3. *Authentication → Sign In / Providers → Email*: zostaw włączone. Decyzja: czy wymagać potwierdzania e-maila
   (bezpieczniej: tak; prościej dla dziecka bez skrzynki: wyłącz *Confirm email*).
4. *Project Settings → API*: skopiuj **Project URL** i klucz **anon public** do pliku `.env` (wzór: `.env.example`).
5. `npm run build` → powstaje folder `dist/`.
6. Netlify: *Add new site → Deploy manually* → przeciągnij folder `dist/` (albo podłącz repozytorium i ustaw zmienne
   `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, polecenie `npm run build`, katalog `dist`).
7. Supabase → *Authentication → URL Configuration* → **Site URL** = adres strony z Netlify/Vercel (np. `https://dzienniczek-xyz.netlify.app`),
   żeby linki potwierdzające z e-maili prowadziły do aplikacji.
8. Wejdź na stronę, załóż konto **rodzica**, dodaj dzieci i zaproś dziecko oraz nauczyciela.

Klucz *anon public* może być w kodzie strony – dostęp do danych chroni RLS. **Nigdy** nie wklejaj klucza `service_role`.

## Struktura

- `src/App.jsx` – interfejs (logowanie, tydzień, okno lekcji/dnia, plan lekcji, oceny, dzieci i dostępy)
- `src/api.js` – warstwa danych: Supabase albo tryb DEMO (z tymi samymi zasadami uprawnień)
- `src/util.js` – daty, rok szkolny, dzwonki, ikony przedmiotów, średnie ocen
- `supabase/schema.sql` – tabele, triggery (profile, zaproszenia), polityki RLS
- `tests/e2e-demo.mjs` – test przeglądarkowy wszystkich trzech ról + zrzuty ekranu

## Ograniczenia pierwszej wersji

- Tryb DEMO nie współdzieli danych między urządzeniami – do wspólnej pracy potrzebny jest Supabase.
- Zaproszenia nie wysyłają e-maili – rodzic przekazuje link do strony sam (SMS/Messenger).
- Brak powiadomień, kalendarza ferii/świąt (dni wolne zaznacza się ręcznie jako „Dzień wolny”) i odświeżania na żywo (odśwież stronę / przełącz tydzień).
- Godziny dzwonków są stałe (8:00, 8:55, …) – można zmienić w `src/util.js`.
- Darmowy projekt Supabase usypia się po ~7 dniach bez ruchu (wybudza się z panelu Supabase).
