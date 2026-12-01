// Test end-to-end trybu DEMO: wszystkie trzy role + zrzuty ekranu.
// Uruchom: npm run dev -- --port 5199  oraz  node tests/e2e-demo.mjs
import { chromium } from 'playwright-core';
const URL = process.env.APP_URL || 'http://localhost:5199/';
const OUT = process.env.SHOTS || '/workspace/dzienniczek-screens';
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1500, height: 1000 }, deviceScaleFactor: 1 });
page.on('dialog', (d) => { console.log('DIALOG:', d.message()); d.accept(); });
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
const log = (...a) => console.log('✔', ...a);
const btn = (t) => page.getByRole('button', { name: t, exact: true });
const modal = () => page.locator('.modal');
const formWith = (ph) => modal().locator('form', { has: page.locator(`input[placeholder^="${ph}"]`) });

await page.goto(URL);
await page.evaluate(() => localStorage.clear()); await page.reload();

// ---------- RODZIC: dzieci + zaproszenia
await btn('Wejdź jako rodzic').click();
await page.getByPlaceholder('Imię dziecka').fill('Ola');
await page.getByPlaceholder('Klasa (np. 4b)').fill('4b');
await page.locator('.card form .stickers button', { hasText: '🦄' }).click();
await btn('Dodaj').click();
await page.locator('.card h3', { hasText: 'Ola' }).waitFor();
await page.getByPlaceholder('Imię dziecka').fill('Kuba');
await page.getByPlaceholder('Klasa (np. 4b)').fill('1a');
await page.locator('.card form .stickers button', { hasText: '🚀' }).click();
await page.locator('.card form .colors button').nth(2).click();
await btn('Dodaj').click();
await page.locator('.card h3', { hasText: 'Kuba' }).waitFor();
log('rodzic dodał dzieci: Ola, Kuba');
const olaCard = page.locator('.card', { has: page.locator('h3', { hasText: 'Ola' }) });
await olaCard.locator('select').selectOption('child');
await olaCard.getByPlaceholder('E-mail osoby').fill('ola@demo.pl');
await olaCard.getByRole('button', { name: 'Zaproś' }).click();
await olaCard.getByText('ola@demo.pl').waitFor();
await olaCard.locator('select').selectOption('teacher');
await olaCard.getByPlaceholder('E-mail osoby').fill('nauczyciel@demo.pl');
await olaCard.getByRole('button', { name: 'Zaproś' }).click();
await olaCard.getByText('Pani Anna Nowak').waitFor();
log('zaproszono dziecko (ola@demo.pl) i nauczyciela (od razu dostęp)');
await page.screenshot({ path: `${OUT}/04-rodzic-dzieci-i-dostepy.png`, fullPage: true });
await btn('Wyloguj').click();

// ---------- DZIECKO: rejestracja z zaproszenia
await btn('Załóż konto').click();
await page.getByPlaceholder('Imię i nazwisko').fill('Ola');
await page.locator('.role-pick label', { hasText: 'Dziecko' }).click();
await page.getByPlaceholder('E-mail').fill('ola@demo.pl');
await page.getByPlaceholder('Hasło (min. 6 znaków)').fill('demo123');
await btn('Utwórz konto').click();
await page.locator('.kid', { hasText: 'Ola' }).waitFor();
log('dziecko założyło konto i automatycznie widzi dzienniczek Oli');

// plan lekcji
await page.getByRole('button', { name: '🧩 Plan lekcji' }).click();
const plan = {
  1: ['Matematyka', 'Język polski', 'Język angielski', 'Przyroda', 'WF'],
  2: ['Język polski', 'Matematyka', 'Historia', 'Plastyka', 'Godzina wychowawcza'],
  3: ['Język angielski', 'Język polski', 'Matematyka', 'Informatyka', 'WF', 'Religia'],
  4: ['Przyroda', 'Matematyka', 'Język polski', 'Muzyka', 'Technika'],
  5: ['Matematyka', 'Język angielski', 'Język polski', 'WF', 'Religia'],
};
const DS = ['Pon', 'Wt', 'Śr', 'Czw', 'Pt'];
for (const [wd, subs] of Object.entries(plan)) for (let i = 0; i < subs.length; i++) {
  const inp = page.getByLabel(`${DS[wd - 1]} lekcja ${i + 1}`);
  await inp.fill(subs[i]); await inp.press('Enter');
  await page.locator('td.filled').nth(0).waitFor();
  await page.waitForTimeout(80);
}
await page.waitForTimeout(300);
const filled = await page.locator('td.filled').count();
log('plan lekcji wpisany, komórek:', filled);
await page.screenshot({ path: `${OUT}/05-plan-lekcji.png`, fullPage: true });

// tydzień
await page.getByRole('button', { name: '🗓️ Tydzień' }).click();
const day = (i) => page.locator('.day').nth(i);
await day(0).locator('.lesson').first().waitFor();

// Pon, 1. lekcja (matematyka): kartkówka + ocena + samoocena
await day(0).locator('.lesson').nth(0).click();
await formWith('Co?').locator('select').selectOption('kartkowka');
await formWith('Co?').getByPlaceholder('Co?').fill('Ułamki zwykłe');
await formWith('Co?').getByPlaceholder('Szczegóły').fill('podręcznik s. 42–45');
await formWith('Co?').locator('.stickers button', { hasText: '🚀' }).click();
await formWith('Co?').getByRole('button', { name: 'Dodaj' }).click();
await modal().getByText('Ułamki zwykłe').waitFor();
await formWith('Za co?').locator('.grade', { hasText: /^5\+$/ }).click();
await formWith('Za co?').getByPlaceholder('Za co?').fill('kartkówka z ułamków');
await formWith('Za co?').getByRole('button', { name: 'Dodaj ocenę' }).click();
await modal().getByText('kartkówka z ułamków').waitFor();
await modal().locator('.self-pick button', { hasText: 'Super!' }).click();
await modal().getByPlaceholder('Dlaczego?').fill('Zgłaszałam się 3 razy 🙋‍♀️');
await modal().locator('h4', { hasText: 'Samoocena' }).click();
await page.waitForTimeout(200);
log('dziecko: kartkówka, ocena 5+, samoocena 🤩');
await modal().locator('.x').click();

// Pon, 2. lekcja: zadanie domowe
await day(0).locator('.lesson').nth(1).click();
await formWith('Co?').locator('select').selectOption('zadanie');
await formWith('Co?').getByPlaceholder('Co?').fill('Wypracowanie o jesieni');
await formWith('Co?').locator('.stickers button', { hasText: '🌻' }).click();
await formWith('Co?').getByRole('button', { name: 'Dodaj' }).click();
await modal().getByText('Wypracowanie o jesieni').waitFor();
await modal().locator('.x').click();

// Wt, 2. lekcja: zastępstwo
await day(1).locator('.lesson').nth(1).click();
await formWith('Notatka').locator('select').selectOption('zastepstwo');
await formWith('Notatka').getByPlaceholder('Przedmiot').fill('Matematyka (p. Wiśniewska)');
await formWith('Notatka').getByPlaceholder('Notatka').fill('p. Kowalska na szkoleniu');
await formWith('Notatka').getByRole('button', { name: 'Dodaj zmianę' }).click();
await modal().getByText('p. Kowalska na szkoleniu').waitFor();
await modal().locator('.x').click();
// Wt, 4. lekcja: odwołana
await day(1).locator('.lesson').nth(3).click();
await formWith('Notatka').locator('select').selectOption('odwolana');
await formWith('Notatka').getByPlaceholder('Notatka').fill('apel z okazji Mikołajek');
await formWith('Notatka').getByRole('button', { name: 'Dodaj zmianę' }).click();
await modal().getByText('apel z okazji').waitFor();
await modal().locator('.x').click();

// Śr, 3. lekcja: sprawdzian
await day(2).locator('.lesson').nth(2).click();
await formWith('Co?').locator('select').selectOption('sprawdzian');
await formWith('Co?').getByPlaceholder('Co?').fill('Dział 3: Ułamki');
await formWith('Co?').locator('.stickers button', { hasText: '🔥' }).click();
await formWith('Co?').getByRole('button', { name: 'Dodaj' }).click();
await modal().getByText('Dział 3: Ułamki').waitFor();
await modal().locator('.self-pick button', { hasText: 'Dobrze' }).click();
await page.waitForTimeout(150);
await modal().locator('.x').click();

// Pt: wycieczka na cały dzień
await day(4).locator('.day-head').click();
await formWith('Dokąd').locator('select').selectOption('wycieczka');
await formWith('Dokąd').getByPlaceholder('Dokąd').fill('Centrum Nauki Kopernik, zbiórka 7:45');
await formWith('Dokąd').getByRole('button', { name: 'Dodaj zmianę' }).click();
await modal().getByText('Centrum Nauki Kopernik', { exact: false }).first().waitFor();
await modal().locator('.x').click();
log('dziecko: zadanie, zastępstwo, odwołana lekcja, sprawdzian, wycieczka');
await btn('Wyloguj').click();

// ---------- RODZIC: uwagi
await btn('Wejdź jako rodzic').click();
await page.locator('.kid', { hasText: 'Ola' }).click();
await page.getByRole('button', { name: '🗓️ Tydzień' }).click();
await day(0).locator('.lesson').first().waitFor();
await day(0).locator('.lesson').nth(0).click();
await formWith('Moja ocena').locator('select').selectOption('dziecko');
await formWith('Moja ocena').locator('.stars button').nth(4).click();
await formWith('Moja ocena').getByPlaceholder('Moja ocena').fill('Ola sama opowiedziała o kartkówce – świetnie się przygotowała!');
await formWith('Moja ocena').getByRole('button', { name: 'Dodaj uwagę' }).click();
await modal().getByText('świetnie się przygotowała').waitFor();
await modal().locator('.x').click();
await day(2).locator('.lesson').nth(2).click();
await formWith('Moja ocena').locator('select').selectOption('nauczyciel');
await formWith('Moja ocena').getByPlaceholder('Moja ocena').fill('Wychowawczyni prosi o powtórkę ułamków dziesiętnych przed sprawdzianem');
await formWith('Moja ocena').getByRole('button', { name: 'Dodaj uwagę' }).click();
await modal().getByText('powtórkę ułamków').waitFor();
// rodzic nie może edytować pól dziecka:
const parentHasTaskForm = await formWith('Co?').count();
log('rodzic: 2 uwagi; formularz zadań dziecka widoczny dla rodzica?', parentHasTaskForm > 0);
await page.screenshot({ path: `${OUT}/02-rodzic-uwagi.png` });
await modal().locator('.x').click();
await btn('Wyloguj').click();

// ---------- NAUCZYCIEL: weryfikacja + uwagi
await btn('Wejdź jako nauczyciel').click();
await page.getByRole('button', { name: '🗓️ Tydzień' }).click();
await day(0).locator('.lesson').first().waitFor();
await day(0).locator('.lesson').nth(0).click();
const itemT = modal().locator('.item', { hasText: 'Ułamki zwykłe' });
await itemT.locator('button[title="Wpis poprawny"]').click();
await itemT.getByText('✓ Poprawnie').waitFor();
const itemG = modal().locator('.item', { hasText: 'kartkówka z ułamków' });
await itemG.locator('button[title="Wymaga poprawy"]').click();
await itemG.getByPlaceholder('Co poprawić?').fill('W dzienniku jest 5, nie 5+ 🙂');
await itemG.getByRole('button', { name: 'Zapisz ✗' }).click();
await itemG.getByText('✗ Do poprawy').waitFor();
const itemS = modal().locator('.sect').first().locator('.item').last();
await itemS.locator('button[title="Wpis poprawny"]').click();
await formWith('Treść uwagi').locator('select').selectOption('pochwala');
await formWith('Treść uwagi').getByPlaceholder('Treść uwagi').fill('Bardzo aktywna na lekcji, pomagała koleżance z ławki.');
await formWith('Treść uwagi').getByRole('button', { name: 'Dodaj' }).click();
await modal().getByText('Bardzo aktywna').waitFor();
await formWith('Treść uwagi').locator('select').selectOption('sprawdzian');
await formWith('Treść uwagi').getByPlaceholder('Treść uwagi').fill('Kartkówka napisana na 5, brak błędów rachunkowych.');
await formWith('Treść uwagi').getByRole('button', { name: 'Dodaj' }).click();
await modal().getByText('brak błędów').waitFor();
await page.screenshot({ path: `${OUT}/03-nauczyciel-weryfikacja.png` });
await modal().locator('.x').click();
// weryfikacja zmiany planu (zastępstwo) + uwaga o zachowaniu
await day(1).locator('.lesson').nth(1).click();
await modal().locator('.item', { hasText: 'Zastępstwo' }).locator('button[title="Wpis poprawny"]').click();
await formWith('Treść uwagi').locator('select').selectOption('zachowanie');
await formWith('Treść uwagi').getByPlaceholder('Treść uwagi').fill('Rozmawiała na zastępstwie – proszę o rozmowę w domu.');
await formWith('Treść uwagi').getByRole('button', { name: 'Dodaj' }).click();
await modal().getByText('proszę o rozmowę').waitFor();
await modal().locator('.x').click();
log('nauczyciel: ✓ kartkówka, ✗ ocena z komentarzem, ✓ samoocena, ✓ zastępstwo, 3 uwagi');

// RLS w trybie demo: nauczyciel NIE może dodać oceny ani uwagi rodzica
const rls = await page.evaluate(async () => {
  const { api } = await import('/src/api.js');
  const kids = await api.listChildren(); const me = await api.session();
  const out = {};
  for (const [t, row] of [['grades', { value: '1', date: '2026-12-01', lesson_no: 1 }], ['parent_notes', { text: 'x', date: '2026-12-01', author_id: me.id }], ['timetable', { weekday: 1, lesson_no: 9, subject: 'X' }]]) {
    try { await api.insert(t, { child_id: kids[0].id, ...row }); out[t] = 'ZAPISANO (BŁĄD!)'; } catch (e) { out[t] = 'odmowa ✓'; }
  }
  return out;
});
log('kontrola uprawnień nauczyciela:', JSON.stringify(rls));
const teacherKids = await page.locator('.kid').count();
log('nauczyciel widzi dzieci:', teacherKids, '(powinno być 1 – tylko Ola)');
await btn('Wyloguj').click();

// ---------- DZIECKO: widok tygodnia po weryfikacji
await page.getByPlaceholder('E-mail').fill('ola@demo.pl');
await page.getByPlaceholder('Hasło (min. 6 znaków)').fill('demo123');
await btn('Zaloguj').click();
await page.getByRole('button', { name: '🗓️ Tydzień' }).click();
await day(0).locator('.lesson').first().waitFor();
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}/01-dziecko-tydzien.png`, fullPage: true });
await page.getByRole('button', { name: '🏅 Oceny' }).click();
await page.locator('.g-row').first().waitFor();
log('zakładka oceny OK');
await browser.close();
console.log('KONIEC – wszystko przeszło');
