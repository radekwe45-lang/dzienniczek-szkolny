export const DAYS = ['Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek'];
export const DAYS_SHORT = ['Pon', 'Wt', 'Śr', 'Czw', 'Pt'];
export const BELLS = { 0: '7:10', 1: '8:00', 2: '8:55', 3: '9:50', 4: '10:55', 5: '11:50', 6: '12:45', 7: '13:40', 8: '14:35', 9: '15:30', 10: '16:25' };
export const ROLE = { parent: { label: 'Rodzic', icon: '👪', color: '#2f9e6b' }, child: { label: 'Dziecko', icon: '🧒', color: '#7c5cff' }, teacher: { label: 'Nauczyciel', icon: '🍎', color: '#e8590c' } };

export const OVERRIDE = {
  zastepstwo: { label: 'Zastępstwo', icon: '🔄', color: '#f59f00' },
  zmiana: { label: 'Zmiana lekcji', icon: '🔀', color: '#1c7ed6' },
  odwolana: { label: 'Lekcja odwołana', icon: '🚫', color: '#868e96' },
  dodatkowa: { label: 'Dodatkowa lekcja', icon: '➕', color: '#12b886' },
  wycieczka: { label: 'Wycieczka', icon: '🚌', color: '#e64980' },
  wolne: { label: 'Dzień wolny', icon: '🏖️', color: '#20c997' },
};
export const TASK = {
  kartkowka: { label: 'Kartkówka', icon: '📝', color: '#f59f00' },
  sprawdzian: { label: 'Sprawdzian', icon: '🧠', color: '#e03131' },
  zadanie: { label: 'Zadanie domowe', icon: '🏠', color: '#1c7ed6' },
  projekt: { label: 'Projekt', icon: '🎨', color: '#9c36b5' },
};
export const TEACHER_CAT = {
  sprawdzian: { label: 'Sprawdzian / kartkówka', icon: '🧠' },
  zachowanie: { label: 'Zachowanie', icon: '🙂' },
  uwaga: { label: 'Uwaga', icon: '⚠️' },
  pochwala: { label: 'Pochwała', icon: '🏆' },
  informacja: { label: 'Informacja', icon: 'ℹ️' },
};
export const SELF = [
  { v: 1, e: '😣', t: 'Słabo' }, { v: 2, e: '😕', t: 'Tak sobie' }, { v: 3, e: '😐', t: 'OK' },
  { v: 4, e: '🙂', t: 'Dobrze' }, { v: 5, e: '🤩', t: 'Super!' },
];
export const STICKERS = ['⭐', '🦄', '🚀', '🐱', '🌈', '🍕', '⚽', '🎵', '🔥', '💎', '🐸', '🌻'];
export const KID_EMOJI = ['🦊', '🐼', '🐯', '🦁', '🐨', '🐙', '🦄', '🐸', '🐧', '🐝', '🚀', '⚽'];
export const KID_COLORS = ['#7c5cff', '#e64980', '#1c7ed6', '#12b886', '#f59f00', '#e8590c'];
export const GRADES = ['6', '6-', '5+', '5', '5-', '4+', '4', '4-', '3+', '3', '3-', '2+', '2', '2-', '1+', '1'];

const SUBJECTS = [
  [/matem/i, '📐', '#4dabf7'], [/polsk/i, '📖', '#ff8787'], [/angiel|niemiec|hiszp|franc|język/i, '🌍', '#63e6be'],
  [/przyr|biol/i, '🌿', '#8ce99a'], [/geogr/i, '🗺️', '#a9e34b'], [/hist/i, '🏰', '#e0b97a'], [/fiz/i, '⚛️', '#91a7ff'],
  [/chem/i, '🧪', '#da77f2'], [/wf|w-f|wychowanie fiz/i, '⚽', '#ffa94d'], [/muz/i, '🎵', '#f783ac'],
  [/plast|sztuk/i, '🎨', '#ffd43b'], [/inform/i, '💻', '#74c0fc'], [/techn/i, '🔧', '#adb5bd'], [/relig|etyk/i, '🕊️', '#d0bfff'],
  [/wych|godz/i, '🤝', '#ffc078'], [/edukacja wczesn|zintegr/i, '🧩', '#66d9e8'],
];
export function subjectStyle(name = '') {
  const m = SUBJECTS.find(([re]) => re.test(name));
  if (m) return { icon: m[1], color: m[2] };
  let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
  return { icon: '📚', color: `hsl(${h} 70% 75%)` };
}

// ---- daty (lokalnie, bez stref czasowych)
export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export function mondayOf(d) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); const wd = (x.getDay() + 6) % 7; return addDays(x, -wd); }
export const fmtDay = (d) => d.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' });
export function schoolWeekInfo(monday) {
  // rok szkolny: od 1 września do ostatniego piątku czerwca
  const y = monday.getMonth() >= 7 ? monday.getFullYear() : monday.getFullYear() - 1;
  const start = mondayOf(new Date(y, 8, 1));
  const end = new Date(y + 1, 5, 30);
  const n = Math.floor((monday - start) / (7 * 864e5)) + 1;
  const inYear = monday >= addDays(start, 0) && monday <= end;
  return { year: `${y}/${y + 1}`, n, inYear };
}

export function gradeNum(v) { const b = parseInt(v, 10); return v.endsWith('+') ? b + 0.5 : v.endsWith('-') ? b - 0.25 : b; }
export function gradeColor(v) { const n = parseInt(v, 10); return ['#868e96', '#e03131', '#f76707', '#f59f00', '#74b816', '#2f9e44', '#1971c2'][n] || '#868e96'; }

// lekcje danego dnia = plan tygodniowy + zmiany
export function lessonsFor(dateStr, timetable, overrides) {
  const wd = (parse(dateStr).getDay() + 6) % 7 + 1;
  const base = timetable.filter((s) => s.weekday === wd);
  const ov = overrides.filter((o) => o.date === dateStr);
  const dayOv = ov.filter((o) => o.lesson_no == null);
  const nums = new Set([...base.map((s) => s.lesson_no), ...ov.filter((o) => o.lesson_no != null).map((o) => o.lesson_no)]);
  const lessons = [...nums].sort((a, b) => a - b).map((no) => {
    const slot = base.find((s) => s.lesson_no === no);
    const o = ov.find((x) => x.lesson_no === no);
    const subject = o && o.subject && o.kind !== 'odwolana' ? o.subject : slot?.subject || o?.subject || '—';
    return { no, slot, override: o, subject, cancelled: o?.kind === 'odwolana' || dayOv.some((d) => d.kind === 'wolne' || d.kind === 'wycieczka') };
  });
  return { lessons, dayOv };
}
