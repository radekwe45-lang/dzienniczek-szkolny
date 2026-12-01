// Warstwa danych: Supabase (produkcja) albo tryb DEMO (localStorage w przeglądarce).
import { createClient } from '@supabase/supabase-js';

const URL = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const MODE = URL && KEY ? 'supabase' : 'demo';

const DATED = ['overrides', 'tasks', 'grades', 'self_assessments', 'parent_notes', 'teacher_notes'];

// ---------------------------------------------------------------- Supabase
function supabaseApi() {
  const sb = createClient(URL, KEY);
  const profileOf = async (user) => {
    if (!user) return null;
    const { data } = await sb.from('profiles').select('*').eq('id', user.id).single();
    return data || { id: user.id, email: user.email, full_name: user.email, role: 'parent' };
  };
  const PL = [[/invalid login/i, 'Nieprawidłowy e-mail lub hasło.'], [/not confirmed/i, 'E-mail nie jest jeszcze potwierdzony – kliknij link z wiadomości od Supabase.'],
    [/already registered|already exists/i, 'Konto z tym e-mailem już istnieje – zaloguj się.'], [/rate limit|too many/i, 'Za dużo prób lub wysłanych e-maili. Spróbuj ponownie za jakiś czas.'],
    [/password should be at least/i, 'Hasło jest za krótkie (min. 6 znaków).'], [/row-level security/i, 'Brak uprawnień do tej operacji (twoja rola może tylko czytać te pola).']];
  const chk = ({ data, error }) => { if (error) { const m = PL.find(([re]) => re.test(error.message)); throw new Error(m ? m[1] : error.message); } return data; };
  return {
    async session() { const { data } = await sb.auth.getSession(); return profileOf(data.session?.user); },
    onAuth(cb) { return sb.auth.onAuthStateChange(async (_e, s) => cb(await profileOf(s?.user))).data.subscription.unsubscribe; },
    async signIn(email, password) { chk(await sb.auth.signInWithPassword({ email, password })); },
    async signUp({ email, password, full_name, role }) {
      const r = chk(await sb.auth.signUp({ email, password, options: { data: { full_name, role }, emailRedirectTo: window.location.origin + window.location.pathname } }));
      if (!r.session) return 'confirm';
    },
    async signOut() { await sb.auth.signOut(); },
    async listChildren() { return chk(await sb.from('children').select('*').order('created_at')); },
    async members(childId) {
      const m = chk(await sb.from('child_members').select('user_id, role, profiles(full_name,email)').eq('child_id', childId));
      return m.map((x) => ({ user_id: x.user_id, role: x.role, ...x.profiles }));
    },
    async list(table, childId, range) {
      let q = sb.from(table).select('*').eq('child_id', childId);
      if (range && DATED.includes(table)) q = q.gte('date', range.from).lte('date', range.to);
      return chk(await q);
    },
    async insert(table, row) { return chk(await sb.from(table).insert(row).select().single()); },
    async update(table, id, patch) { return chk(await sb.from(table).update(patch).eq('id', id).select().single()); },
    async remove(table, id) { chk(await sb.from(table).delete().eq('id', id)); },
  };
}

// ---------------------------------------------------------------- DEMO
function demoApi() {
  const KEY_DB = 'dzienniczek_demo_db_v1', KEY_S = 'dzienniczek_demo_session';
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2));
  const empty = () => ({ users: [], children: [], child_members: [], invites: [], timetable: [], overrides: [], tasks: [], grades: [], self_assessments: [], parent_notes: [], teacher_notes: [], reviews: [] });
  const load = () => {
    let db = JSON.parse(localStorage.getItem(KEY_DB) || 'null');
    if (!db) {
      db = empty();
      db.users.push(
        { id: uid(), email: 'rodzic@demo.pl', password: 'demo123', full_name: 'Radek (rodzic)', role: 'parent' },
        { id: uid(), email: 'nauczyciel@demo.pl', password: 'demo123', full_name: 'Pani Anna Nowak', role: 'teacher' },
      );
      localStorage.setItem(KEY_DB, JSON.stringify(db));
    }
    return db;
  };
  const save = (db) => localStorage.setItem(KEY_DB, JSON.stringify(db));
  const listeners = new Set();
  const me = () => { const id = localStorage.getItem(KEY_S); const u = load().users.find((x) => x.id === id); if (!u) return null; const { password, ...p } = u; return p; };
  const emit = () => listeners.forEach((cb) => cb(me()));
  const roleOf = (db, childId) => db.child_members.find((m) => m.child_id === childId && m.user_id === me()?.id)?.role;
  // odzwierciedlenie polityk RLS z supabase/schema.sql
  const canWrite = (db, table, row) => {
    const r = roleOf(db, row.child_id), u = me();
    switch (table) {
      case 'timetable': case 'overrides': return r === 'child' || r === 'parent';
      case 'tasks': case 'grades': case 'self_assessments': return r === 'child';
      case 'parent_notes': return r === 'parent' && row.author_id === u.id;
      case 'teacher_notes': case 'reviews': return r === 'teacher' && row.author_id === u.id;
      case 'invites': return r === 'parent';
      default: return false;
    }
  };
  const acceptInvites = (db, user) => {
    db.invites.filter((i) => !i.accepted_at && i.email.toLowerCase() === user.email.toLowerCase()).forEach((i) => {
      if (!db.child_members.some((m) => m.child_id === i.child_id && m.user_id === user.id))
        db.child_members.push({ child_id: i.child_id, user_id: user.id, role: i.role });
      i.accepted_at = new Date().toISOString();
    });
  };
  const deny = () => { throw new Error('Brak uprawnień do tej operacji (twoja rola może tylko czytać te pola).'); };
  const delay = (v) => new Promise((r) => setTimeout(() => r(v), 30));

  return {
    async session() { return me(); },
    onAuth(cb) { listeners.add(cb); return () => listeners.delete(cb); },
    async signIn(email, password) {
      const u = load().users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase() && x.password === password);
      if (!u) throw new Error('Nieprawidłowy e-mail lub hasło.');
      localStorage.setItem(KEY_S, u.id); emit();
    },
    async signUp({ email, password, full_name, role }) {
      const db = load(); email = email.trim().toLowerCase();
      if (db.users.some((x) => x.email === email)) throw new Error('Konto z tym e-mailem już istnieje.');
      if (!password || password.length < 6) throw new Error('Hasło musi mieć min. 6 znaków.');
      const u = { id: uid(), email, password, full_name: full_name || email.split('@')[0], role };
      db.users.push(u); acceptInvites(db, u); save(db);
      localStorage.setItem(KEY_S, u.id); emit();
    },
    async signOut() { localStorage.removeItem(KEY_S); emit(); },
    async listChildren() {
      const db = load(), id = me()?.id;
      const ids = db.child_members.filter((m) => m.user_id === id).map((m) => m.child_id);
      return delay(db.children.filter((c) => ids.includes(c.id)));
    },
    async members(childId) {
      const db = load(); if (!roleOf(db, childId)) return [];
      return db.child_members.filter((m) => m.child_id === childId).map((m) => {
        const u = db.users.find((x) => x.id === m.user_id) || {};
        return { user_id: m.user_id, role: m.role, full_name: u.full_name, email: u.email };
      });
    },
    async list(table, childId, range) {
      const db = load(); if (!roleOf(db, childId)) return [];
      if (table === 'invites' && roleOf(db, childId) !== 'parent') return [];
      return delay(db[table].filter((r) => r.child_id === childId && (!range || !DATED.includes(table) || (r.date >= range.from && r.date <= range.to))));
    },
    async insert(table, row) {
      const db = load(), u = me(); if (!u) deny();
      if (table === 'children') {
        if (u.role !== 'parent') deny();
        const c = { id: uid(), emoji: '🦊', color: '#7c5cff', ...row, created_by: u.id, created_at: new Date().toISOString() };
        db.children.push(c); db.child_members.push({ child_id: c.id, user_id: u.id, role: 'parent' }); save(db); return c;
      }
      const r = { id: uid(), created_at: new Date().toISOString(), ...row };
      if (table === 'parent_notes' || table === 'teacher_notes' || table === 'reviews') r.author_id = r.author_id || u.id;
      if (!canWrite(db, table, r)) deny();
      if (table === 'self_assessments' && db.self_assessments.some((x) => x.child_id === r.child_id && x.date === r.date && x.lesson_no === r.lesson_no)) throw new Error('Samoocena już istnieje.');
      if (table === 'timetable' && db.timetable.some((x) => x.child_id === r.child_id && x.weekday === r.weekday && x.lesson_no === r.lesson_no)) throw new Error('Ta lekcja jest już w planie.');
      if (table === 'grades' && !/^[1-6][+-]?$/.test(r.value)) throw new Error('Ocena musi być w skali 1–6 (np. 5+, 4-).');
      db[table].push(r);
      if (table === 'invites') {
        const ex = db.users.find((x) => x.email.toLowerCase() === r.email.toLowerCase());
        if (ex) acceptInvites(db, ex);
      }
      save(db); return r;
    },
    async update(table, id, patch) {
      const db = load(); const r = db[table].find((x) => x.id === id);
      if (!r) throw new Error('Nie znaleziono wpisu.');
      if (table === 'children') { if (roleOf(db, r.id) !== 'parent') deny(); }
      else if (!canWrite(db, table, r) || !canWrite(db, table, { ...r, ...patch })) deny();
      Object.assign(r, patch); save(db); return r;
    },
    async remove(table, id) {
      const db = load(); const r = db[table].find((x) => x.id === id);
      if (!r) return;
      if (table === 'children') { if (roleOf(db, r.id) !== 'parent') deny(); }
      else if (!canWrite(db, table, r)) deny();
      db[table] = db[table].filter((x) => x.id !== id); save(db);
    },
    resetDemo() { localStorage.removeItem(KEY_DB); localStorage.removeItem(KEY_S); emit(); },
  };
}

export const api = MODE === 'supabase' ? supabaseApi() : demoApi();
