-- =====================================================================
--  Planer i Dzienniczek Szkolny – schemat bazy + RLS dla Supabase
--  Wklej całość w Supabase → SQL Editor → Run. Można uruchomić ponownie (bezpiecznie).
-- =====================================================================

-- ---------- Profile użytkowników (1:1 z auth.users) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text unique not null,
  full_name text,
  role text not null default 'parent' check (role in ('parent','child','teacher')),
  created_at timestamptz default now()
);

-- ---------- Dzieci i dostępy ----------
create table if not exists public.children (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  class_name text,
  emoji text default '🦊',
  color text default '#7c5cff',
  created_by uuid references public.profiles(id) default auth.uid(),
  created_at timestamptz default now()
);

create table if not exists public.child_members (
  child_id uuid references public.children on delete cascade,
  user_id uuid references public.profiles on delete cascade,
  role text not null check (role in ('parent','child','teacher')),
  created_at timestamptz default now(),
  primary key (child_id, user_id)
);

create table if not exists public.invites (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children on delete cascade,
  email text not null,
  role text not null check (role in ('parent','child','teacher')),
  created_by uuid default auth.uid(),
  accepted_at timestamptz,
  created_at timestamptz default now()
);

-- ---------- Plan lekcji (powtarzany co tydzień) ----------
create table if not exists public.timetable (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children on delete cascade,
  weekday smallint not null check (weekday between 1 and 5),
  lesson_no smallint not null check (lesson_no between 0 and 12),
  subject text not null,
  teacher text,
  room text,
  unique (child_id, weekday, lesson_no)
);

-- ---------- Zmiany w konkretnym dniu (zastępstwo, wycieczka...) ----------
create table if not exists public.overrides (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children on delete cascade,
  date date not null,
  lesson_no smallint,            -- NULL = cały dzień (np. wycieczka, dzień wolny)
  kind text not null check (kind in ('zastepstwo','zmiana','odwolana','dodatkowa','wycieczka','wolne')),
  subject text,
  note text,
  created_by uuid default auth.uid(),
  created_at timestamptz default now()
);

-- ---------- Wpisy dziecka ----------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children on delete cascade,
  date date not null,
  lesson_no smallint,
  kind text not null check (kind in ('kartkowka','sprawdzian','zadanie','projekt')),
  title text not null,
  details text,
  sticker text,
  done boolean default false,
  created_by uuid default auth.uid(),
  created_at timestamptz default now()
);

create table if not exists public.grades (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children on delete cascade,
  date date not null,
  lesson_no smallint,
  subject text,
  value text not null check (value ~ '^[1-6][+-]?$'),
  description text,
  created_by uuid default auth.uid(),
  created_at timestamptz default now()
);

create table if not exists public.self_assessments (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children on delete cascade,
  date date not null,
  lesson_no smallint not null,
  score smallint not null check (score between 1 and 5),
  comment text,
  created_by uuid default auth.uid(),
  created_at timestamptz default now(),
  unique (child_id, date, lesson_no)
);

-- ---------- Wpisy rodzica ----------
create table if not exists public.parent_notes (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children on delete cascade,
  date date not null,
  lesson_no smallint,
  source text not null default 'dziecko' check (source in ('dziecko','nauczyciel','inne')),
  rating smallint check (rating between 1 and 5),
  text text not null,
  author_id uuid not null default auth.uid() references public.profiles(id),
  created_at timestamptz default now()
);

-- ---------- Wpisy nauczyciela ----------
create table if not exists public.teacher_notes (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children on delete cascade,
  date date not null,
  lesson_no smallint,
  category text not null check (category in ('sprawdzian','zachowanie','uwaga','pochwala','informacja')),
  text text not null,
  author_id uuid not null default auth.uid() references public.profiles(id),
  created_at timestamptz default now()
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children on delete cascade,
  target_table text not null check (target_table in ('tasks','grades','self_assessments','overrides')),
  target_id uuid not null,
  status text not null check (status in ('ok','popraw')),
  comment text,
  author_id uuid not null default auth.uid() references public.profiles(id),
  created_at timestamptz default now(),
  unique (target_table, target_id, author_id)
);

create index if not exists idx_overrides_cd on public.overrides(child_id, date);
create index if not exists idx_tasks_cd on public.tasks(child_id, date);
create index if not exists idx_grades_cd on public.grades(child_id, date);
create index if not exists idx_self_cd on public.self_assessments(child_id, date);
create index if not exists idx_pn_cd on public.parent_notes(child_id, date);
create index if not exists idx_tn_cd on public.teacher_notes(child_id, date);
create index if not exists idx_rev_c on public.reviews(child_id);

-- =====================================================================
--  Funkcje pomocnicze i triggery
-- =====================================================================
create or replace function public.member_role(c uuid) returns text
language sql stable security definer set search_path = public as $$
  select role from public.child_members where child_id = c and user_id = auth.uid()
$$;

-- nowy użytkownik → profil + automatyczne przyjęcie zaproszeń
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, email, full_name, role)
  values (new.id, lower(new.email),
          coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)),
          coalesce(new.raw_user_meta_data->>'role', 'parent'))
  on conflict (id) do nothing;

  insert into public.child_members(child_id, user_id, role)
  select child_id, new.id, role from public.invites
   where lower(email) = lower(new.email) and accepted_at is null
  on conflict do nothing;
  update public.invites set accepted_at = now()
   where lower(email) = lower(new.email) and accepted_at is null;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- twórca dziecka zostaje automatycznie jego rodzicem
create or replace function public.handle_new_child() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.child_members(child_id, user_id, role)
  values (new.id, auth.uid(), 'parent') on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_child_created on public.children;
create trigger on_child_created after insert on public.children
  for each row execute function public.handle_new_child();

-- zaproszenie dla istniejącego konta → od razu dostęp
create or replace function public.handle_new_invite() returns trigger
language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  select id into uid from public.profiles where lower(email) = lower(new.email);
  if uid is not null then
    insert into public.child_members(child_id, user_id, role)
    values (new.child_id, uid, new.role) on conflict do nothing;
    update public.invites set accepted_at = now() where id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists on_invite_created on public.invites;
create trigger on_invite_created after insert on public.invites
  for each row execute function public.handle_new_invite();

-- =====================================================================
--  Row Level Security
-- =====================================================================
alter table public.profiles enable row level security;
alter table public.children enable row level security;
alter table public.child_members enable row level security;
alter table public.invites enable row level security;
alter table public.timetable enable row level security;
alter table public.overrides enable row level security;
alter table public.tasks enable row level security;
alter table public.grades enable row level security;
alter table public.self_assessments enable row level security;
alter table public.parent_notes enable row level security;
alter table public.teacher_notes enable row level security;
alter table public.reviews enable row level security;

-- profile: własny + osoby związane z tym samym dzieckiem
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select using (
  id = auth.uid() or exists (
    select 1 from public.child_members a join public.child_members b on a.child_id = b.child_id
    where a.user_id = auth.uid() and b.user_id = profiles.id));
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update using (id = auth.uid())
  with check (id = auth.uid());

-- dzieci
drop policy if exists children_select on public.children;
create policy children_select on public.children for select
  using (public.member_role(id) is not null or created_by = auth.uid());
drop policy if exists children_insert on public.children;
create policy children_insert on public.children for insert
  with check (auth.uid() is not null and created_by = auth.uid()
              and (select role from public.profiles where id = auth.uid()) = 'parent');
drop policy if exists children_update on public.children;
create policy children_update on public.children for update using (public.member_role(id) = 'parent');
drop policy if exists children_delete on public.children;
create policy children_delete on public.children for delete using (public.member_role(id) = 'parent');

-- członkowie (dodawani tylko triggerami)
drop policy if exists members_select on public.child_members;
create policy members_select on public.child_members for select using (public.member_role(child_id) is not null);
drop policy if exists members_delete on public.child_members;
create policy members_delete on public.child_members for delete using (public.member_role(child_id) = 'parent');

-- zaproszenia: tylko rodzic dziecka
drop policy if exists invites_all on public.invites;
create policy invites_all on public.invites for all
  using (public.member_role(child_id) = 'parent')
  with check (public.member_role(child_id) = 'parent');

-- odczyt wszystkich wpisów: każdy członek dziecka
drop policy if exists tt_select on public.timetable;
create policy tt_select on public.timetable for select using (public.member_role(child_id) is not null);
drop policy if exists ov_select on public.overrides;
create policy ov_select on public.overrides for select using (public.member_role(child_id) is not null);
drop policy if exists tasks_select on public.tasks;
create policy tasks_select on public.tasks for select using (public.member_role(child_id) is not null);
drop policy if exists grades_select on public.grades;
create policy grades_select on public.grades for select using (public.member_role(child_id) is not null);
drop policy if exists self_select on public.self_assessments;
create policy self_select on public.self_assessments for select using (public.member_role(child_id) is not null);
drop policy if exists pn_select on public.parent_notes;
create policy pn_select on public.parent_notes for select using (public.member_role(child_id) is not null);
drop policy if exists tn_select on public.teacher_notes;
create policy tn_select on public.teacher_notes for select using (public.member_role(child_id) is not null);
drop policy if exists rev_select on public.reviews;
create policy rev_select on public.reviews for select using (public.member_role(child_id) is not null);

-- plan lekcji i zmiany: dziecko + rodzic
drop policy if exists tt_write on public.timetable;
create policy tt_write on public.timetable for all
  using (public.member_role(child_id) in ('child','parent'))
  with check (public.member_role(child_id) in ('child','parent'));
drop policy if exists ov_write on public.overrides;
create policy ov_write on public.overrides for all
  using (public.member_role(child_id) in ('child','parent'))
  with check (public.member_role(child_id) in ('child','parent'));

-- zadania, oceny, samoocena: tylko dziecko
drop policy if exists tasks_write on public.tasks;
create policy tasks_write on public.tasks for all
  using (public.member_role(child_id) = 'child') with check (public.member_role(child_id) = 'child');
drop policy if exists grades_write on public.grades;
create policy grades_write on public.grades for all
  using (public.member_role(child_id) = 'child') with check (public.member_role(child_id) = 'child');
drop policy if exists self_write on public.self_assessments;
create policy self_write on public.self_assessments for all
  using (public.member_role(child_id) = 'child') with check (public.member_role(child_id) = 'child');

-- uwagi rodzica: tylko rodzic, tylko własne
drop policy if exists pn_write on public.parent_notes;
create policy pn_write on public.parent_notes for all
  using (public.member_role(child_id) = 'parent' and author_id = auth.uid())
  with check (public.member_role(child_id) = 'parent' and author_id = auth.uid());

-- uwagi i weryfikacje nauczyciela: tylko nauczyciel, tylko własne
drop policy if exists tn_write on public.teacher_notes;
create policy tn_write on public.teacher_notes for all
  using (public.member_role(child_id) = 'teacher' and author_id = auth.uid())
  with check (public.member_role(child_id) = 'teacher' and author_id = auth.uid());
drop policy if exists rev_write on public.reviews;
create policy rev_write on public.reviews for all
  using (public.member_role(child_id) = 'teacher' and author_id = auth.uid())
  with check (public.member_role(child_id) = 'teacher' and author_id = auth.uid());

-- =====================================================================
--  Uprawnienia dla API (Data API) – jawnie, na wypadek nowych ustawień Supabase
-- =====================================================================
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on all tables in schema public from anon;
grant execute on function public.member_role(uuid) to authenticated;

-- trigger functions: nobody needs to call them directly (triggers fire regardless)
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.handle_new_child() from public, anon, authenticated;
revoke execute on function public.handle_new_invite() from public, anon, authenticated;
-- member_role: only for logged-in users (used inside RLS policies)
revoke execute on function public.member_role(uuid) from public, anon;
grant execute on function public.member_role(uuid) to authenticated;
