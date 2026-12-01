import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { api, MODE } from './api.js';
import {
  DAYS, DAYS_SHORT, BELLS, ROLE, OVERRIDE, TASK, TEACHER_CAT, SELF, STICKERS, KID_EMOJI, KID_COLORS, GRADES,
  subjectStyle, iso, parse, addDays, mondayOf, fmtDay, schoolWeekInfo, gradeNum, gradeColor, lessonsFor,
} from './util.js';

const TABLES = ['overrides', 'tasks', 'grades', 'self_assessments', 'parent_notes', 'teacher_notes', 'reviews'];

function useAct(after) {
  return useCallback(async (fn) => {
    try { await fn(); await after?.(); } catch (e) { alert(e.message || String(e)); }
  }, [after]);
}

// ======================================================================= App
export default function App() {
  const [me, setMe] = useState(undefined);
  useEffect(() => { api.session().then(setMe); return api.onAuth(setMe); }, []);
  if (me === undefined) return <div className="center">Ładowanie… ⏳</div>;
  return me ? <Main me={me} /> : <Login />;
}

// ===================================================================== Login
function Login() {
  const [tab, setTab] = useState('in');
  const [f, setF] = useState({ email: '', password: '', full_name: '', role: 'parent' });
  const [msg, setMsg] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); setMsg('');
    try {
      if (tab === 'in') await api.signIn(f.email, f.password);
      else { const r = await api.signUp(f); if (r === 'confirm') setMsg('Sprawdź skrzynkę e-mail i potwierdź konto, potem się zaloguj.'); }
    } catch (err) { setMsg(err.message); }
  };
  return (
    <div className="login-wrap">
      <div className="login-card">
        <div className="logo-big">📒✏️🌈</div>
        <h1>Planer i Dzienniczek Szkolny</h1>
        <p className="muted">Plan lekcji, sprawdziany, oceny i uwagi — dla dziecka, rodzica i nauczyciela.</p>
        <div className="tabs small">
          <button className={tab === 'in' ? 'on' : ''} onClick={() => setTab('in')}>Zaloguj się</button>
          <button className={tab === 'up' ? 'on' : ''} onClick={() => setTab('up')}>Załóż konto</button>
        </div>
        <form onSubmit={submit} className="stack">
          {tab === 'up' && <>
            <input placeholder="Imię i nazwisko" value={f.full_name} onChange={set('full_name')} required />
            <div className="role-pick">
              {Object.entries(ROLE).map(([k, r]) => (
                <label key={k} className={f.role === k ? 'on' : ''} style={{ '--c': r.color }}>
                  <input type="radio" name="role" value={k} checked={f.role === k} onChange={set('role')} />{r.icon} {r.label}
                </label>))}
            </div>
          </>}
          <input type="email" placeholder="E-mail" value={f.email} onChange={set('email')} required />
          <input type="password" placeholder="Hasło (min. 6 znaków)" value={f.password} onChange={set('password')} required />
          <button className="btn primary" type="submit">{tab === 'in' ? 'Zaloguj' : 'Utwórz konto'}</button>
          {msg && <div className="alert">{msg}</div>}
        </form>
        {tab === 'up' && <p className="hint">Dziecko i nauczyciel zakładają konto na ten e-mail, na który rodzic wysłał zaproszenie — dostęp do dzienniczka pojawi się automatycznie.</p>}
        {MODE === 'demo' && (
          <div className="demo-box">
            <b>🧪 Tryb demonstracyjny</b> (dane zapisują się tylko w tej przeglądarce)
            <div>Konta: <code>rodzic@demo.pl</code>, <code>nauczyciel@demo.pl</code> · hasło <code>demo123</code></div>
            <div className="row">
              {['rodzic@demo.pl', 'nauczyciel@demo.pl'].map((e) => (
                <button key={e} className="btn ghost sm" onClick={() => api.signIn(e, 'demo123').catch((x) => setMsg(x.message))}>Wejdź jako {e.split('@')[0]}</button>))}
              <button className="btn ghost sm" onClick={() => { if (confirm('Usunąć wszystkie dane demo?')) api.resetDemo(); }}>↺ Wyczyść demo</button>
            </div>
          </div>)}
      </div>
    </div>
  );
}

// ====================================================================== Main
function Main({ me }) {
  const [children, setChildren] = useState(null);
  const [childId, setChildId] = useState(localStorage.getItem('dz_child'));
  const [roleHere, setRoleHere] = useState(null);
  const [tab, setTab] = useState('week');
  const loadChildren = useCallback(async () => setChildren(await api.listChildren()), []);
  useEffect(() => { loadChildren(); }, [loadChildren]);
  const child = children?.find((c) => c.id === childId) || children?.[0];
  useEffect(() => { if (child) localStorage.setItem('dz_child', child.id); }, [child]);
  useEffect(() => {
    if (!child) return setRoleHere(null);
    api.members(child.id).then((m) => setRoleHere(m.find((x) => x.user_id === me.id)?.role || me.role));
  }, [child?.id, me.id]);
  const r = ROLE[me.role];
  const tabs = [['week', '🗓️ Tydzień'], ['plan', '🧩 Plan lekcji'], ['grades', '🏅 Oceny']];
  if (me.role === 'parent') tabs.push(['family', '👪 Dzieci i dostępy']);
  useEffect(() => { if (children && !children.length && me.role === 'parent') setTab('family'); }, [children, me.role]);
  const curTab = !child && me.role === 'parent' ? 'family' : tab;

  return (
    <div className="app">
      <header className="top">
        <div className="brand">📒 <span>Planer i Dzienniczek</span>{MODE === 'demo' && <em className="demo-tag">DEMO</em>}</div>
        <div className="me"><span className="role-badge" style={{ background: r.color }}>{r.icon} {r.label}</span> {me.full_name}
          <button className="btn ghost sm" onClick={() => api.signOut()}>Wyloguj</button></div>
      </header>
      {children && children.length > 0 && (
        <div className="kids">
          {children.map((c) => (
            <button key={c.id} className={'kid' + (child?.id === c.id ? ' on' : '')} style={{ '--c': c.color }} onClick={() => setChildId(c.id)}>
              <span className="kid-emoji">{c.emoji}</span>{c.name}{c.class_name && <small>kl. {c.class_name}</small>}
            </button>))}
        </div>)}
      <nav className="tabs">
        {tabs.map(([k, l]) => <button key={k} className={curTab === k ? 'on' : ''} onClick={() => setTab(k)} disabled={!child && k !== 'family'}>{l}</button>)}
      </nav>
      <main>
        {!children ? <div className="center">Ładowanie…</div>
          : curTab === 'family' ? <Family me={me} children={children} reload={loadChildren} />
          : !child ? <div className="empty">👋 Nie masz jeszcze dostępu do żadnego dzienniczka.<br />Poproś rodzica, żeby wysłał zaproszenie na Twój e-mail: <b>{me.email}</b></div>
          : !roleHere ? <div className="center">Ładowanie…</div>
          : curTab === 'week' ? <Week key={child.id} me={me} child={child} role={roleHere} />
          : curTab === 'plan' ? <Timetable key={child.id} child={child} role={roleHere} />
          : <Grades key={child.id} child={child} />}
      </main>
    </div>
  );
}

// ====================================================================== Week
function Week({ me, child, role }) {
  const [monday, setMonday] = useState(() => { const t = new Date(); const m = mondayOf(t); return t.getDay() === 6 || t.getDay() === 0 ? addDays(m, 7) : m; });
  const [data, setData] = useState(null);
  const [members, setMembers] = useState([]);
  const [open, setOpen] = useState(null);
  const dates = useMemo(() => [0, 1, 2, 3, 4].map((i) => iso(addDays(monday, i))), [monday]);
  const load = useCallback(async () => {
    const range = { from: dates[0], to: dates[4] };
    const [timetable, ...rest] = await Promise.all([api.list('timetable', child.id), ...TABLES.map((t) => api.list(t, child.id, t === 'reviews' ? null : range))]);
    const d = { timetable }; TABLES.forEach((t, i) => (d[t] = rest[i])); setData(d);
  }, [child.id, dates]);
  useEffect(() => { load(); api.members(child.id).then(setMembers); }, [load, child.id]);
  const info = schoolWeekInfo(monday);
  const today = iso(new Date());
  const stats = data && {
    sprawdzian: data.tasks.filter((t) => t.kind === 'sprawdzian').length,
    kartkowka: data.tasks.filter((t) => t.kind === 'kartkowka').length,
    zadanie: data.tasks.filter((t) => t.kind === 'zadanie' && !t.done).length,
    oceny: data.grades.length,
    popraw: data.reviews.filter((r) => r.status === 'popraw').length,
  };
  return (
    <div>
      <div className="week-bar">
        <button className="btn ghost" onClick={() => setMonday(addDays(monday, -7))}>◀ Poprzedni</button>
        <div className="week-title">
          <b>{fmtDay(monday)} – {fmtDay(addDays(monday, 4))} {monday.getFullYear()}</b>
          <small>{info.inYear ? `Tydzień ${info.n}. roku szkolnego ${info.year}` : `Poza rokiem szkolnym ${info.year} ☀️`}</small>
        </div>
        <button className="btn ghost" onClick={() => setMonday(mondayOf(new Date()))}>Dziś</button>
        <button className="btn ghost" onClick={() => setMonday(addDays(monday, 7))}>Następny ▶</button>
      </div>
      {stats && (
        <div className="stats">
          <span className="chip" style={{ '--c': TASK.sprawdzian.color }}>🧠 Sprawdziany: {stats.sprawdzian}</span>
          <span className="chip" style={{ '--c': TASK.kartkowka.color }}>📝 Kartkówki: {stats.kartkowka}</span>
          <span className="chip" style={{ '--c': TASK.zadanie.color }}>🏠 Zadania do zrobienia: {stats.zadanie}</span>
          <span className="chip" style={{ '--c': '#2f9e44' }}>🏅 Oceny: {stats.oceny}</span>
          {stats.popraw > 0 && <span className="chip" style={{ '--c': '#e03131' }}>✗ Do poprawy (nauczyciel): {stats.popraw}</span>}
          <span className="legend">Kto wpisuje: <i style={{ '--c': ROLE.child.color }}>🧒 dziecko</i><i style={{ '--c': ROLE.parent.color }}>👪 rodzic</i><i style={{ '--c': ROLE.teacher.color }}>🍎 nauczyciel</i></span>
        </div>)}
      {!data ? <div className="center">Ładowanie…</div> : data.timetable.length === 0 && data.overrides.length === 0 ? (
        <div className="empty">🧩 Plan lekcji jest pusty. Przejdź do zakładki <b>Plan lekcji</b> i wpisz lekcje — będą się powtarzać co tydzień.</div>
      ) : (
        <div className="week">
          {dates.map((d, i) => <Day key={d} date={d} idx={i} today={d === today} data={data} onOpen={setOpen} />)}
        </div>)}
      {open && data && <Entry {...open} me={me} role={role} child={child} data={data} members={members} reload={load} onClose={() => setOpen(null)} />}
    </div>
  );
}

function reviewState(data, table, ids) {
  const rs = data.reviews.filter((r) => r.target_table === table && ids.includes(r.target_id));
  return rs;
}

function Day({ date, idx, today, data, onOpen }) {
  const { lessons, dayOv } = lessonsFor(date, data.timetable, data.overrides);
  const dayPN = data.parent_notes.filter((n) => n.date === date && n.lesson_no == null);
  const dayTN = data.teacher_notes.filter((n) => n.date === date && n.lesson_no == null);
  return (
    <section className={'day' + (today ? ' today' : '')}>
      <button className="day-head" onClick={() => onOpen({ date, no: null })} title="Sprawy całego dnia">
        <b>{DAYS[idx]}</b><span>{fmtDay(parse(date))}{today && ' · dziś'}</span>
        <span className="day-icons">{dayPN.length > 0 && `👪${dayPN.length}`} {dayTN.length > 0 && `🍎${dayTN.length}`} <u>＋ dzień</u></span>
      </button>
      {dayOv.map((o) => (
        <div key={o.id} className="banner" style={{ '--c': OVERRIDE[o.kind].color }} onClick={() => onOpen({ date, no: null })}>
          {OVERRIDE[o.kind].icon} {OVERRIDE[o.kind].label}{o.note ? `: ${o.note}` : ''}
        </div>))}
      {lessons.map((l) => <LessonCard key={l.no} date={date} l={l} data={data} onOpen={onOpen} />)}
      {lessons.length === 0 && <div className="muted pad">Brak lekcji</div>}
    </section>
  );
}

function LessonCard({ date, l, data, onOpen }) {
  const at = (arr) => arr.filter((x) => x.date === date && x.lesson_no === l.no);
  const tasks = at(data.tasks), grades = at(data.grades), self = at(data.self_assessments)[0];
  const pn = at(data.parent_notes), tn = at(data.teacher_notes);
  const ids = [...tasks, ...grades, ...(self ? [self] : []), ...(l.override ? [l.override] : [])].map((x) => x.id);
  const rs = data.reviews.filter((r) => ids.includes(r.target_id));
  const bad = rs.some((r) => r.status === 'popraw');
  const st = subjectStyle(l.subject);
  return (
    <button className={'lesson' + (l.cancelled ? ' cancelled' : '')} style={{ '--c': st.color }} onClick={() => onOpen({ date, no: l.no })}>
      <div className="l-top">
        <span className="l-no">{l.no}</span><span className="l-time">{BELLS[l.no] || ''}</span>
        {rs.length > 0 && <span className={'rev-dot ' + (bad ? 'bad' : 'ok')} title={bad ? 'Nauczyciel prosi o poprawkę' : 'Sprawdzone przez nauczyciela'}>{bad ? '✗' : '✓'}</span>}
      </div>
      <div className="l-subj">{st.icon} {l.subject}</div>
      {l.override && <div className="ov" style={{ '--c': OVERRIDE[l.override.kind].color }}>{OVERRIDE[l.override.kind].icon} {OVERRIDE[l.override.kind].label}{l.override.kind !== 'odwolana' && l.slot && l.override.subject && l.override.subject !== l.slot.subject ? ` (zamiast: ${l.slot.subject})` : ''}</div>}
      <div className="l-items">
        {tasks.map((t) => <span key={t.id} className={'mini' + (t.done ? ' done' : '')} style={{ '--c': TASK[t.kind].color }} title={t.title}>{TASK[t.kind].icon} {t.title}{t.sticker ? ' ' + t.sticker : ''}</span>)}
        {grades.map((g) => <span key={g.id} className="grade" style={{ '--c': gradeColor(g.value) }}>{g.value}</span>)}
        {self && <span className="self" title="Samoocena">{SELF[self.score - 1].e}</span>}
        {pn.length > 0 && <span className="cnt" style={{ '--c': ROLE.parent.color }}>👪 {pn.length}</span>}
        {tn.length > 0 && <span className="cnt" style={{ '--c': ROLE.teacher.color }}>🍎 {tn.length}</span>}
      </div>
    </button>
  );
}

// ================================================================ Entry modal
function Modal({ title, onClose, children }) {
  useEffect(() => { const h = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [onClose]);
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal"><div className="modal-head"><h2>{title}</h2><button className="x" onClick={onClose}>✕</button></div>{children}</div>
    </div>);
}

function Entry({ date, no, me, role, child, data, members, reload, onClose }) {
  const act = useAct(reload);
  const isDay = no == null;
  const { lessons, dayOv } = lessonsFor(date, data.timetable, data.overrides);
  const lesson = lessons.find((l) => l.no === no);
  const at = (arr) => arr.filter((x) => x.date === date && (isDay ? x.lesson_no == null : x.lesson_no === no));
  const wd = DAYS[(parse(date).getDay() + 6) % 7];
  const title = isDay ? `${wd}, ${fmtDay(parse(date))} — cały dzień` : `${no}. lekcja · ${subjectStyle(lesson?.subject).icon} ${lesson?.subject || ''} · ${wd}, ${fmtDay(parse(date))}`;
  const name = (id) => members.find((m) => m.user_id === id)?.full_name || '';
  const base = { child_id: child.id, date, lesson_no: no };
  const canPlan = role === 'child' || role === 'parent';
  const isChild = role === 'child';
  const ovs = isDay ? dayOv : lesson?.override ? [lesson.override] : [];
  const tasks = at(data.tasks), grades = at(data.grades), self = isDay ? null : at(data.self_assessments)[0];
  const ro = (who) => role !== who && <span className="ro">tylko podgląd</span>;

  return (
    <Modal title={title} onClose={onClose}>
      {/* ---------------- DZIECKO ---------------- */}
      <div className="sect" style={{ '--c': ROLE.child.color }}>
        <h3>🧒 Dziecko {!canPlan && <span className="ro">tylko podgląd</span>}</h3>

        <h4>{isDay ? 'Zmiany na cały dzień (wycieczka, dzień wolny)' : 'Zmiana w planie'}</h4>
        {ovs.map((o) => (
          <div key={o.id} className="item" style={{ '--c': OVERRIDE[o.kind].color }}>
            <span className="txt">{OVERRIDE[o.kind].icon} <b>{OVERRIDE[o.kind].label}</b>{o.subject ? ` → ${o.subject}` : ''}{o.note ? ` — ${o.note}` : ''}</span>
            {canPlan && <button className="btn ghost sm" onClick={() => act(() => api.remove('overrides', o.id))}>Usuń</button>}
            <Review table="overrides" row={o} data={data} role={role} me={me} act={act} name={name} />
          </div>))}
        {canPlan && (isDay || ovs.length === 0) && <OverrideForm isDay={isDay} lesson={lesson} onSave={(v) => act(() => api.insert('overrides', { ...base, ...v }))} />}
        {!canPlan && ovs.length === 0 && <p className="muted">Bez zmian.</p>}

        {!isDay && <>
          <h4>Kartkówki, sprawdziany, zadania</h4>
          {tasks.map((t) => (
            <div key={t.id} className={'item' + (t.done ? ' done' : '')} style={{ '--c': TASK[t.kind].color }}>
              {isChild ? <input type="checkbox" checked={!!t.done} onChange={() => act(() => api.update('tasks', t.id, { done: !t.done }))} title="Zrobione" /> : <span>{t.done ? '☑️' : '⬜'}</span>}
              <span className="txt">{TASK[t.kind].icon} <b>{TASK[t.kind].label}:</b> {t.title}{t.details ? <small> — {t.details}</small> : ''} {t.sticker}</span>
              {isChild && <button className="btn ghost sm" onClick={() => act(() => api.remove('tasks', t.id))}>Usuń</button>}
              <Review table="tasks" row={t} data={data} role={role} me={me} act={act} name={name} />
            </div>))}
          {isChild ? <TaskForm onSave={(v) => act(() => api.insert('tasks', { ...base, ...v }))} /> : tasks.length === 0 && <p className="muted">Brak wpisów.</p>}

          <h4>Oceny</h4>
          {grades.map((g) => (
            <div key={g.id} className="item" style={{ '--c': gradeColor(g.value) }}>
              <span className="grade big" style={{ '--c': gradeColor(g.value) }}>{g.value}</span><span className="txt">{g.description}</span>
              {isChild && <button className="btn ghost sm" onClick={() => act(() => api.remove('grades', g.id))}>Usuń</button>}
              <Review table="grades" row={g} data={data} role={role} me={me} act={act} name={name} />
            </div>))}
          {isChild ? <GradeForm onSave={(v) => act(() => api.insert('grades', { ...base, subject: lesson?.subject, ...v }))} /> : grades.length === 0 && <p className="muted">Brak ocen.</p>}

          <h4>Samoocena zachowania na lekcji</h4>
          <div className="self-pick">
            {SELF.map((s) => (
              <button key={s.v} disabled={!isChild} className={self?.score === s.v ? 'on' : ''} title={s.t}
                onClick={() => act(() => self ? api.update('self_assessments', self.id, { score: s.v }) : api.insert('self_assessments', { ...base, score: s.v }))}>
                <span>{s.e}</span><small>{s.t}</small></button>))}
          </div>
          {self && <div className="item" style={{ '--c': ROLE.child.color }}>
            {isChild ? <InlineEdit value={self.comment || ''} placeholder="Dlaczego? (np. pomagałem koledze 🙂)" onSave={(v) => act(() => api.update('self_assessments', self.id, { comment: v }))} />
              : <span className="txt">{SELF[self.score - 1].e} {self.comment || <i className="muted">bez komentarza</i>}</span>}
            <Review table="self_assessments" row={self} data={data} role={role} me={me} act={act} name={name} />
          </div>}
        </>}
      </div>

      {/* ---------------- RODZIC ---------------- */}
      <div className="sect" style={{ '--c': ROLE.parent.color }}>
        <h3>👪 Rodzic — ocena i uwagi {ro('parent')}</h3>
        {at(data.parent_notes).map((n) => (
          <div key={n.id} className="item" style={{ '--c': ROLE.parent.color }}>
            <span className="txt"><b>{n.source === 'dziecko' ? '🗣️ Od dziecka' : n.source === 'nauczyciel' ? '🍎 Od nauczyciela' : '💬 Inne'}</b>
              {n.rating ? ' ' + '★'.repeat(n.rating) + '☆'.repeat(5 - n.rating) : ''} — {n.text} <small className="muted">({name(n.author_id)})</small></span>
            {n.author_id === me.id && <button className="btn ghost sm" onClick={() => act(() => api.remove('parent_notes', n.id))}>Usuń</button>}
          </div>))}
        {role === 'parent' ? <ParentForm onSave={(v) => act(() => api.insert('parent_notes', { ...base, ...v, author_id: me.id }))} />
          : at(data.parent_notes).length === 0 && <p className="muted">Brak uwag rodzica.</p>}
      </div>

      {/* ---------------- NAUCZYCIEL ---------------- */}
      <div className="sect" style={{ '--c': ROLE.teacher.color }}>
        <h3>🍎 Nauczyciel — uwagi {ro('teacher')}</h3>
        {role === 'teacher' && <p className="hint">Poprawność wpisów dziecka oznaczasz przyciskami ✓ / ✗ przy każdym wpisie powyżej.</p>}
        {at(data.teacher_notes).map((n) => (
          <div key={n.id} className="item" style={{ '--c': ROLE.teacher.color }}>
            <span className="txt"><b>{TEACHER_CAT[n.category].icon} {TEACHER_CAT[n.category].label}:</b> {n.text} <small className="muted">({name(n.author_id)})</small></span>
            {n.author_id === me.id && <button className="btn ghost sm" onClick={() => act(() => api.remove('teacher_notes', n.id))}>Usuń</button>}
          </div>))}
        {role === 'teacher' ? <TeacherForm onSave={(v) => act(() => api.insert('teacher_notes', { ...base, ...v, author_id: me.id }))} />
          : at(data.teacher_notes).length === 0 && <p className="muted">Brak uwag nauczyciela.</p>}
      </div>
    </Modal>
  );
}

function Review({ table, row, data, role, me, act, name }) {
  const rs = data.reviews.filter((r) => r.target_table === table && r.target_id === row.id);
  const mine = rs.find((r) => r.author_id === me.id);
  const [asking, setAsking] = useState(false);
  const [c, setC] = useState('');
  const setStatus = (status, comment) => act(() => mine
    ? api.update('reviews', mine.id, { status, comment })
    : api.insert('reviews', { child_id: row.child_id, target_table: table, target_id: row.id, status, comment, author_id: me.id }));
  return (
    <div className="review">
      {rs.map((r) => (
        <span key={r.id} className={'rv ' + r.status}>{r.status === 'ok' ? '✓ Poprawnie' : '✗ Do poprawy'}{r.comment ? `: ${r.comment}` : ''} <small>— {name(r.author_id)}</small></span>))}
      {role === 'teacher' && !asking && <>
        <button className="btn sm ok" onClick={() => setStatus('ok', null)} title="Wpis poprawny">✓</button>
        <button className="btn sm bad" onClick={() => { setC(mine?.comment || ''); setAsking(true); }} title="Wymaga poprawy">✗</button>
      </>}
      {asking && <span className="row">
        <input autoFocus placeholder="Co poprawić?" value={c} onChange={(e) => setC(e.target.value)} />
        <button className="btn sm bad" onClick={() => { setAsking(false); setStatus('popraw', c); }}>Zapisz ✗</button>
        <button className="btn sm ghost" onClick={() => setAsking(false)}>Anuluj</button>
      </span>}
    </div>);
}

function InlineEdit({ value, placeholder, onSave }) {
  const [v, setV] = useState(value);
  return <input className="grow" value={v} placeholder={placeholder} onChange={(e) => setV(e.target.value)} onBlur={() => v !== value && onSave(v)} />;
}

function OverrideForm({ isDay, lesson, onSave }) {
  const kinds = isDay ? ['wycieczka', 'wolne'] : lesson?.slot ? ['zastepstwo', 'zmiana', 'odwolana', 'wycieczka'] : ['dodatkowa', 'zastepstwo'];
  const [kind, setKind] = useState(kinds[0]); const [subject, setSubject] = useState(''); const [note, setNote] = useState('');
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); onSave({ kind, subject: subject || null, note: note || null }); setSubject(''); setNote(''); }}>
      <select value={kind} onChange={(e) => setKind(e.target.value)}>{kinds.map((k) => <option key={k} value={k}>{OVERRIDE[k].icon} {OVERRIDE[k].label}</option>)}</select>
      {!isDay && kind !== 'odwolana' && <input placeholder={kind === 'zastepstwo' ? 'Przedmiot / kto zastępuje' : 'Nowy przedmiot'} value={subject} onChange={(e) => setSubject(e.target.value)} />}
      <input className="grow" placeholder={isDay ? 'Dokąd / co? (np. Muzeum Techniki, zbiórka 7:45)' : 'Notatka (np. pani Kowalska chora)'} value={note} onChange={(e) => setNote(e.target.value)} />
      <button className="btn primary sm">Dodaj zmianę</button>
    </form>);
}

function TaskForm({ onSave }) {
  const [kind, setKind] = useState('zadanie'); const [title, setTitle] = useState(''); const [details, setDetails] = useState(''); const [sticker, setSticker] = useState('');
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); if (!title.trim()) return; onSave({ kind, title: title.trim(), details: details || null, sticker: sticker || null, done: false }); setTitle(''); setDetails(''); setSticker(''); }}>
      <select value={kind} onChange={(e) => setKind(e.target.value)}>{Object.entries(TASK).map(([k, t]) => <option key={k} value={k}>{t.icon} {t.label}</option>)}</select>
      <input placeholder="Co? (np. Ułamki zwykłe)" value={title} onChange={(e) => setTitle(e.target.value)} />
      <input className="grow" placeholder="Szczegóły (strony, ćwiczenia…)" value={details} onChange={(e) => setDetails(e.target.value)} />
      <div className="stickers">{STICKERS.map((s) => <button type="button" key={s} className={sticker === s ? 'on' : ''} onClick={() => setSticker(sticker === s ? '' : s)}>{s}</button>)}</div>
      <button className="btn primary sm">Dodaj</button>
    </form>);
}

function GradeForm({ onSave }) {
  const [value, setValue] = useState('5'); const [description, setDescription] = useState('');
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); onSave({ value, description: description || null }); setDescription(''); }}>
      <div className="grade-pick">{GRADES.map((g) => <button type="button" key={g} className={'grade' + (value === g ? ' on' : '')} style={{ '--c': gradeColor(g) }} onClick={() => setValue(g)}>{g}</button>)}</div>
      <input className="grow" placeholder="Za co? (np. kartkówka z ułamków)" value={description} onChange={(e) => setDescription(e.target.value)} />
      <button className="btn primary sm">Dodaj ocenę</button>
    </form>);
}

function Stars({ value, onChange }) {
  return <span className="stars">{[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} onClick={() => onChange(value === n ? null : n)}>{value >= n ? '★' : '☆'}</button>)}</span>;
}

function ParentForm({ onSave }) {
  const [source, setSource] = useState('dziecko'); const [rating, setRating] = useState(null); const [text, setText] = useState('');
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; onSave({ source, rating, text: text.trim() }); setText(''); setRating(null); }}>
      <select value={source} onChange={(e) => setSource(e.target.value)}>
        <option value="dziecko">🗣️ Informacja od dziecka</option><option value="nauczyciel">🍎 Informacja od nauczyciela</option><option value="inne">💬 Inne</option>
      </select>
      <Stars value={rating} onChange={setRating} />
      <input className="grow" placeholder="Moja ocena / uwaga…" value={text} onChange={(e) => setText(e.target.value)} />
      <button className="btn primary sm">Dodaj uwagę</button>
    </form>);
}

function TeacherForm({ onSave }) {
  const [category, setCategory] = useState('uwaga'); const [text, setText] = useState('');
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; onSave({ category, text: text.trim() }); setText(''); }}>
      <select value={category} onChange={(e) => setCategory(e.target.value)}>{Object.entries(TEACHER_CAT).map(([k, c]) => <option key={k} value={k}>{c.icon} {c.label}</option>)}</select>
      <input className="grow" placeholder="Treść uwagi…" value={text} onChange={(e) => setText(e.target.value)} />
      <button className="btn primary sm">Dodaj</button>
    </form>);
}

// ================================================================= Timetable
function Timetable({ child, role }) {
  const [slots, setSlots] = useState(null);
  const load = useCallback(async () => setSlots(await api.list('timetable', child.id)), [child.id]);
  useEffect(() => { load(); }, [load]);
  const act = useAct(load);
  const can = role === 'child' || role === 'parent';
  const [rows, setRows] = useState(8);
  if (!slots) return <div className="center">Ładowanie…</div>;
  const maxNo = Math.max(rows, ...slots.map((s) => s.lesson_no));
  const subjects = [...new Set(slots.map((s) => s.subject))];
  const saveCell = (weekday, lesson_no, field, value) => act(async () => {
    const s = slots.find((x) => x.weekday === weekday && x.lesson_no === lesson_no);
    value = value.trim();
    if (s) {
      if (field === 'subject' && !value) return api.remove('timetable', s.id);
      if ((s[field] || '') !== value) return api.update('timetable', s.id, { [field]: value || null });
    } else if (field === 'subject' && value) return api.insert('timetable', { child_id: child.id, weekday, lesson_no, subject: value });
  });
  return (
    <div className="tt-wrap">
      <p className="muted">🔁 Ten plan powtarza się w każdym tygodniu. Jednorazowe zmiany (zastępstwo, wycieczka, odwołana lekcja) dodajesz w widoku <b>Tydzień</b>, klikając lekcję lub nagłówek dnia.
        {!can && ' (Masz dostęp tylko do podglądu.)'}</p>
      <datalist id="subj">{[...subjects, 'Matematyka', 'Język polski', 'Język angielski', 'Przyroda', 'Historia', 'WF', 'Muzyka', 'Plastyka', 'Informatyka', 'Technika', 'Religia', 'Godzina wychowawcza'].filter((v, i, a) => a.indexOf(v) === i).map((s) => <option key={s} value={s} />)}</datalist>
      <table className="tt">
        <thead><tr><th>#</th>{DAYS.map((d) => <th key={d}>{d}</th>)}</tr></thead>
        <tbody>
          {Array.from({ length: maxNo }, (_, i) => i + 1).map((no) => (
            <tr key={no}>
              <td className="tt-no"><b>{no}</b><small>{BELLS[no]}</small></td>
              {[1, 2, 3, 4, 5].map((wd) => {
                const s = slots.find((x) => x.weekday === wd && x.lesson_no === no);
                const st = subjectStyle(s?.subject);
                return (
                  <td key={wd} style={s ? { '--c': st.color } : undefined} className={s ? 'filled' : ''}>
                    {can ? <>
                      <input key={'s' + (s?.id || '') + (s?.subject || '')} list="subj" defaultValue={s?.subject || ''} placeholder="＋" aria-label={`${DAYS_SHORT[wd - 1]} lekcja ${no}`}
                        onBlur={(e) => saveCell(wd, no, 'subject', e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.target.blur()} />
                      {s && <input className="tt-room" key={'r' + s.id} defaultValue={s.room || ''} placeholder="sala" onBlur={(e) => saveCell(wd, no, 'room', e.target.value)} />}
                    </> : s ? <span>{st.icon} {s.subject}{s.room ? <small> · s. {s.room}</small> : ''}</span> : null}
                    {s && can && <span className="tt-icon">{st.icon}</span>}
                  </td>);
              })}
            </tr>))}
        </tbody>
      </table>
      {can && <button className="btn ghost sm" onClick={() => setRows(maxNo + 1)}>＋ dodaj wiersz (lekcja {maxNo + 1})</button>}
    </div>);
}

// ==================================================================== Grades
function Grades({ child }) {
  const [grades, setGrades] = useState(null);
  useEffect(() => { api.list('grades', child.id).then(setGrades); }, [child.id]);
  if (!grades) return <div className="center">Ładowanie…</div>;
  if (!grades.length) return <div className="empty">🏅 Jeszcze nie ma ocen. Dziecko dodaje je w widoku tygodnia, klikając lekcję.</div>;
  const by = {}; grades.forEach((g) => (by[g.subject || 'Inne'] ||= []).push(g));
  return (
    <div className="grades-list">
      {Object.entries(by).sort().map(([s, gs]) => {
        const avg = gs.reduce((a, g) => a + gradeNum(g.value), 0) / gs.length;
        const st = subjectStyle(s);
        return (
          <div key={s} className="g-row" style={{ '--c': st.color }}>
            <b>{st.icon} {s}</b>
            <div>{gs.sort((a, b) => a.date.localeCompare(b.date)).map((g) => <span key={g.id} className="grade" style={{ '--c': gradeColor(g.value) }} title={`${g.date}: ${g.description || ''}`}>{g.value}</span>)}</div>
            <span className="avg">średnia <b>{avg.toFixed(2)}</b></span>
          </div>);
      })}
    </div>);
}

// ==================================================================== Family
function Family({ me, children, reload }) {
  const act = useAct(reload);
  const [f, setF] = useState({ name: '', class_name: '', emoji: KID_EMOJI[0], color: KID_COLORS[0] });
  return (
    <div className="family">
      <div className="card">
        <h3>➕ Dodaj dziecko</h3>
        <form className="form" onSubmit={(e) => { e.preventDefault(); if (!f.name.trim()) return; act(() => api.insert('children', { ...f, name: f.name.trim() })); setF({ ...f, name: '', class_name: '' }); }}>
          <input placeholder="Imię dziecka" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <input placeholder="Klasa (np. 4b)" value={f.class_name} onChange={(e) => setF({ ...f, class_name: e.target.value })} style={{ width: 110 }} />
          <div className="stickers">{KID_EMOJI.map((x) => <button type="button" key={x} className={f.emoji === x ? 'on' : ''} onClick={() => setF({ ...f, emoji: x })}>{x}</button>)}</div>
          <div className="colors">{KID_COLORS.map((c) => <button type="button" key={c} className={f.color === c ? 'on' : ''} style={{ background: c }} onClick={() => setF({ ...f, color: c })} />)}</div>
          <button className="btn primary sm">Dodaj</button>
        </form>
      </div>
      {children.map((c) => <ChildAccess key={c.id} child={c} me={me} />)}
    </div>);
}

function ChildAccess({ child, me }) {
  const [members, setMembers] = useState([]); const [invites, setInvites] = useState([]);
  const load = useCallback(async () => { setMembers(await api.members(child.id)); setInvites((await api.list('invites', child.id)).filter((i) => !i.accepted_at)); }, [child.id]);
  useEffect(() => { load(); }, [load]);
  const act = useAct(load);
  const [email, setEmail] = useState(''); const [role, setRole] = useState('child');
  return (
    <div className="card" style={{ borderTop: `6px solid ${child.color}` }}>
      <h3>{child.emoji} {child.name} {child.class_name && <small>kl. {child.class_name}</small>}</h3>
      <h4>Mają dostęp</h4>
      <ul className="members">{members.map((m) => <li key={m.user_id}><span className="role-badge" style={{ background: ROLE[m.role].color }}>{ROLE[m.role].icon} {ROLE[m.role].label}</span> {m.full_name} <small className="muted">{m.email}</small></li>)}</ul>
      {invites.length > 0 && <><h4>Zaproszenia oczekujące</h4>
        <ul className="members">{invites.map((i) => <li key={i.id}>✉️ {i.email} — {ROLE[i.role].label} <button className="btn ghost sm" onClick={() => act(() => api.remove('invites', i.id))}>Anuluj</button></li>)}</ul></>}
      <form className="form" onSubmit={(e) => { e.preventDefault(); if (!email.trim()) return; act(() => api.insert('invites', { child_id: child.id, email: email.trim().toLowerCase(), role })); setEmail(''); }}>
        <select value={role} onChange={(e) => setRole(e.target.value)}><option value="child">🧒 Dziecko</option><option value="teacher">🍎 Nauczyciel</option><option value="parent">👪 Drugi rodzic</option></select>
        <input className="grow" type="email" placeholder="E-mail osoby" value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="btn primary sm">Zaproś</button>
      </form>
      <p className="hint">Osoba zakłada konto (lub loguje się, jeśli już je ma) na podany e-mail — dostęp do dzienniczka {child.name} pojawi się automatycznie. Wyślij jej link do aplikacji.</p>
    </div>);
}
