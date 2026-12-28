-- =============================================================================
-- STUDENT MANAGEMENT + ALUMNI NETWORK
-- Faculties, programs, batch availability, graduation policies, automatic
-- student -> alumni transition, Family/Alumni visibility, alumni-only chat,
-- blocks, report evidence and audit logs.
--
-- Run after the earlier migrations. Safe to run more than once.
-- =============================================================================

create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;

-- -----------------------------------------------------------------------------
-- UNIVERSITY CALENDAR
-- -----------------------------------------------------------------------------
alter table public.app_settings add column if not exists timezone text not null default 'Asia/Karachi';

-- Every date rule uses this one clock, never the visitor's or server's.
create or replace function public.university_today()
returns date language sql stable security definer set search_path = public as $$
  select (now() at time zone coalesce((select timezone from public.app_settings where id = 1), 'Asia/Karachi'))::date;
$$;

-- -----------------------------------------------------------------------------
-- TABLES
-- -----------------------------------------------------------------------------
create table if not exists public.faculties (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(trim(name)) between 2 and 160),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.departments (
  id uuid primary key default gen_random_uuid(),
  faculty_id uuid not null references public.faculties (id) on delete restrict,
  name text not null unique check (char_length(trim(name)) between 2 and 120),
  degree_title text not null default 'BS' check (char_length(trim(degree_title)) between 1 and 40),
  duration_years smallint not null default 4 check (duration_years between 1 and 7),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists departments_faculty_idx on public.departments (faculty_id);

alter table public.batches add column if not exists start_date date;

-- Which programs a batch offers.
create table if not exists public.batch_departments (
  batch_id uuid not null references public.batches (id) on delete cascade,
  department_id uuid not null references public.departments (id) on delete cascade,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (batch_id, department_id)
);
create index if not exists batch_departments_department_idx on public.batch_departments (department_id);

-- Graduation falls on month/day of (batch year + program duration).
-- The row without a batch is the default for every batch without its own row.
create table if not exists public.graduation_policies (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid unique references public.batches (id) on delete cascade,
  graduation_month smallint not null check (graduation_month between 1 and 12),
  graduation_day smallint not null default 1 check (graduation_day between 1 and 28),
  auto_confirm boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists graduation_policies_default_uidx
  on public.graduation_policies ((true)) where batch_id is null;

alter table public.profiles
  add column if not exists registration_number text,
  add column if not exists department_id uuid references public.departments (id) on delete restrict,
  add column if not exists enrollment_date date,
  add column if not exists academic_year smallint,
  add column if not exists academic_year_override smallint,
  add column if not exists expected_graduation_date date,
  add column if not exists graduation_date_override date,
  add column if not exists graduation_confirmed boolean not null default false,
  add column if not exists graduation_confirmed_at timestamptz,
  add column if not exists graduation_confirmed_by uuid,
  add column if not exists graduation_date date,
  add column if not exists graduation_hold boolean not null default false,
  add column if not exists graduation_hold_reason text,
  add column if not exists is_enrolled boolean not null default true,
  add column if not exists academic_status text not null default 'active',
  add column if not exists academic_refreshed_at timestamptz;

alter table public.profiles drop constraint if exists profiles_academic_status_check;
alter table public.profiles add constraint profiles_academic_status_check
  check (academic_status in ('active', 'graduation_eligible', 'alumni', 'inactive'));
alter table public.profiles drop constraint if exists profiles_academic_year_override_check;
alter table public.profiles add constraint profiles_academic_year_override_check
  check (academic_year_override between 1 and 7);
alter table public.profiles drop constraint if exists profiles_registration_number_check;
alter table public.profiles add constraint profiles_registration_number_check
  check (registration_number ~ '^[A-Za-z0-9][A-Za-z0-9/._-]{2,39}$');
alter table public.profiles drop constraint if exists profiles_hold_reason_check;
alter table public.profiles add constraint profiles_hold_reason_check
  check (char_length(graduation_hold_reason) <= 500);

create unique index if not exists profiles_registration_number_uidx
  on public.profiles (upper(registration_number));
create index if not exists profiles_community_idx
  on public.profiles (batch_id, department_id, academic_status, full_name);
create index if not exists profiles_department_idx on public.profiles (department_id);
create index if not exists profiles_academic_status_idx
  on public.profiles (academic_status, expected_graduation_date);
create index if not exists profiles_name_trgm_idx
  on public.profiles using gin (full_name extensions.gin_trgm_ops);

-- Students an admin adds before they sign up. Applied when that email registers.
create table if not exists public.student_invites (
  email text primary key check (email = lower(trim(email)) and position('@' in email) > 1),
  full_name text not null check (char_length(trim(full_name)) between 2 and 100),
  registration_number text not null check (registration_number ~ '^[A-Za-z0-9][A-Za-z0-9/._-]{2,39}$'),
  batch_id uuid not null references public.batches (id) on delete cascade,
  department_id uuid not null references public.departments (id) on delete cascade,
  enrollment_date date,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index if not exists student_invites_registration_uidx
  on public.student_invites (upper(registration_number));

create table if not exists public.user_blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index if not exists user_blocks_blocked_idx on public.user_blocks (blocked_id);

alter table public.reports
  add column if not exists conversation_id uuid references public.conversations (id) on delete set null,
  add column if not exists message_id uuid references public.messages (id) on delete set null,
  add column if not exists evidence jsonb;

-- Append-only: nobody has insert/update/delete rights, triggers write here.
create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid, -- null = automatic system change
  action text not null,
  entity text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_logs_created_idx on public.audit_logs (created_at desc);
create index if not exists audit_logs_entity_idx on public.audit_logs (entity, entity_id, created_at desc);

create table if not exists public.graduation_runs (
  id bigint generated always as identity primary key,
  source text not null check (source in ('schedule', 'manual', 'setup')),
  run_date date not null,
  updated_count int not null default 0,
  newly_eligible int not null default 0,
  new_alumni int not null default 0,
  created_at timestamptz not null default now()
);

alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'connection_request', 'connection_accepted', 'connection_rejected',
  'account_verified', 'account_approved', 'account_rejected', 'account_suspended', 'account_reactivated',
  'academic_status', 'graduation_eligible', 'graduation_confirmed', 'alumni_activated',
  'new_message', 'report_update', 'system'
));

do $$
declare t text;
begin
  foreach t in array array['faculties', 'departments', 'batch_departments', 'graduation_policies'] loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format('create trigger set_updated_at before update on public.%I
      for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- SEED: official undergraduate programs (https://aror.edu.pk/eligibility-criteria/)
-- -----------------------------------------------------------------------------
insert into public.faculties (name) values
  ('Architecture, Sciences, Engineering and Town Planning'),
  ('Fine Arts'), ('Design'), ('Heritage'),
  ('Emerging Sciences and Technology'),
  ('Performing Arts, Musicology, and Photography')
on conflict (name) do nothing;

insert into public.departments (faculty_id, name, degree_title, duration_years)
select f.id, v.name, v.degree, v.years
from (values
  ('Architecture, Sciences, Engineering and Town Planning', 'Architecture', 'B.Arch', 5),
  ('Architecture, Sciences, Engineering and Town Planning', 'Civil Engineering', 'BS', 4),
  ('Architecture, Sciences, Engineering and Town Planning', 'Environmental Sciences', 'BS', 4),
  ('Architecture, Sciences, Engineering and Town Planning', 'Climate Change & Sustainable Development', 'BS', 4),
  ('Fine Arts', 'Visual Arts', 'BS', 4),
  ('Fine Arts', 'Digital Art', 'BS', 4),
  ('Design', 'Textile Design', 'BS', 4),
  ('Design', 'Fashion Design', 'BS', 4),
  ('Design', 'Ceramic Design', 'BS', 4),
  ('Heritage', 'Archaeology', 'BS', 4),
  ('Heritage', 'Tourism & Hospitality', 'BS', 4),
  ('Heritage', 'Pakistan Studies', 'BS', 4),
  ('Heritage', 'History', 'BS', 4),
  ('Emerging Sciences and Technology', 'Artificial Intelligence', 'BS', 4),
  ('Emerging Sciences and Technology', 'Multimedia & Gaming', 'BS', 4),
  ('Emerging Sciences and Technology', 'Cyber Security', 'BS', 4),
  ('Performing Arts, Musicology, and Photography', 'Film & TV', 'BS', 4)
) as v (faculty, name, degree, years)
join public.faculties f on f.name = v.faculty
on conflict (name) do nothing;

-- Batches are named after the year students enrolled.
update public.batches b
   set name = 'Batch ' || b.year, slug = 'batch-' || b.year,
       description = case when b.description is null or b.description = 'Graduating class of Fall ' || b.year || '.'
                          then 'Students who enrolled in ' || b.year || '.' else b.description end
 where b.season = 'Fall' and b.name = 'Fall ' || b.year
   and not exists (select 1 from public.batches o
                    where o.id <> b.id and (o.name = 'Batch ' || b.year or o.slug = 'batch-' || b.year));
insert into public.batches (name, slug, season, year, color, description) values
  ('Batch 2022', 'batch-2022', 'Fall', 2022, '#F59E0B', 'Students who enrolled in 2022.'),
  ('Batch 2023', 'batch-2023', 'Fall', 2023, '#8B5CF6', 'Students who enrolled in 2023.'),
  ('Batch 2024', 'batch-2024', 'Fall', 2024, '#3B82F6', 'Students who enrolled in 2024.'),
  ('Batch 2025', 'batch-2025', 'Fall', 2025, '#0D9488', 'Students who enrolled in 2025.')
on conflict do nothing;
-- "Spring 2022" was only a placeholder: hide it when nobody uses it.
update public.batches b set is_active = false
 where b.name = 'Spring 2022' and b.start_date is null
   and not exists (select 1 from public.profiles p where p.batch_id = b.id);
update public.batches
   set start_date = make_date(year, case season when 'Spring' then 2 when 'Summer' then 6 when 'Winter' then 1 else 9 end, 1)
 where start_date is null;

insert into public.graduation_policies (batch_id, graduation_month)
select null, 6 where not exists (select 1 from public.graduation_policies where batch_id is null);
insert into public.graduation_policies (batch_id, graduation_month)
select id, 12 from public.batches where year = 2022
on conflict (batch_id) do nothing;

-- Availability starts fully enabled; admins untick programs a batch does not offer.
insert into public.batch_departments (batch_id, department_id)
select b.id, d.id from public.batches b cross join public.departments d
where not exists (select 1 from public.batch_departments x where x.batch_id = b.id)
on conflict do nothing;

update public.profiles p set department_id = d.id
from public.departments d
where p.department_id is null and p.department is not null
  and lower(d.name) = case lower(trim(p.department))
    when 'cybersecurity' then 'cyber security'
    when 'visual art' then 'visual arts'
    when 'digital arts' then 'digital art'
    when 'ai' then 'artificial intelligence'
    else lower(trim(p.department)) end;

-- -----------------------------------------------------------------------------
-- ROLE HELPERS
--   verified = approved by an admin and profile completed (students + alumni)
--   alumni   = verified and graduation confirmed
-- -----------------------------------------------------------------------------
create or replace function public.is_verified(p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles
                  where id = p_user and status = 'approved' and onboarding_completed);
$$;

create or replace function public.is_alumni(p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles
                  where id = p_user and status = 'approved' and onboarding_completed
                    and academic_status = 'alumni');
$$;

-- Used by the chat and chat-request rules: alumni only, admins included.
create or replace function public.is_approved(p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_alumni(p_user);
$$;

create or replace function public.is_blocked_pair(p_a uuid, p_b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_blocks
                  where (blocker_id = p_a and blocked_id = p_b) or (blocker_id = p_b and blocked_id = p_a));
$$;

create or replace function public.can_message_in(p_conversation uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.conversations c
    join public.connection_requests cr on cr.id = c.connection_id
    where c.id = p_conversation
      and cr.status = 'accepted'
      and p_user in (cr.sender_id, cr.receiver_id)
      and public.is_alumni(cr.sender_id)
      and public.is_alumni(cr.receiver_id)
      and not public.is_blocked_pair(cr.sender_id, cr.receiver_id)
  );
$$;

-- -----------------------------------------------------------------------------
-- ACADEMIC STATE
-- -----------------------------------------------------------------------------
create or replace function public.policy_graduation_date(p_batch uuid, p_department uuid)
returns date language sql stable security definer set search_path = public as $$
  select make_date(b.year + d.duration_years, coalesce(g.graduation_month, 6), coalesce(g.graduation_day, 1))
  from public.batches b
  join public.departments d on d.id = p_department
  left join lateral (
    select graduation_month, graduation_day from public.graduation_policies
     where batch_id = b.id or batch_id is null
     order by batch_id nulls last limit 1
  ) g on true
  where b.id = p_batch;
$$;

-- Works out everything that follows from batch, program, policy and today's date.
create or replace function public.compute_academic(
  p public.profiles,
  out o_year smallint, out o_expected date, out o_status text,
  out o_grad_year int, out o_degree text, out o_department text
)
language plpgsql stable security definer set search_path = public as $$
declare
  v_today date := public.university_today();
  v_start date;
  d public.departments%rowtype;
begin
  select * into d from public.departments where id = p.department_id;
  o_degree := coalesce(d.degree_title, p.degree);
  o_department := coalesce(d.name, p.department);
  o_expected := coalesce(p.graduation_date_override, public.policy_graduation_date(p.batch_id, p.department_id));

  select coalesce(p.enrollment_date, start_date, make_date(year, 9, 1)) into v_start
    from public.batches where id = p.batch_id;
  if v_start is not null and d.id is not null then
    -- anniversaries of the enrollment date, not calendar-year subtraction
    o_year := coalesce(p.academic_year_override,
      greatest(1, least(d.duration_years, extract(year from age(v_today, v_start))::int + 1)));
  end if;

  o_status := case
    when p.graduation_confirmed and v_today >= coalesce(p.graduation_date, o_expected, v_today) then 'alumni'
    when not p.is_enrolled then 'inactive'
    when o_expected <= v_today and not p.graduation_hold then 'graduation_eligible'
    else 'active' end;
  o_grad_year := coalesce(
    extract(year from case when p.graduation_confirmed then coalesce(p.graduation_date, o_expected) else o_expected end)::int,
    p.graduation_year);
end;
$$;

create or replace function public.sync_academic_state()
returns trigger language plpgsql security definer set search_path = public as $$
declare s record;
begin
  new.registration_number := nullif(upper(trim(new.registration_number)), '');
  s := public.compute_academic(new);
  new.academic_year := s.o_year;
  new.expected_graduation_date := s.o_expected;
  new.academic_status := s.o_status;
  new.graduation_year := s.o_grad_year;
  new.degree := s.o_degree;
  new.department := s.o_department;
  return new;
end;
$$;

-- Runs after protect_profile_columns (triggers fire in name order).
drop trigger if exists sync_academic_state on public.profiles;
create trigger sync_academic_state
  before insert or update of batch_id, department_id, registration_number, enrollment_date,
    academic_year_override, graduation_date_override, graduation_confirmed, graduation_date,
    graduation_hold, is_enrolled, academic_refreshed_at, academic_year, academic_status,
    expected_graduation_date, graduation_year, degree, department
  on public.profiles
  for each row execute function public.sync_academic_state();

-- Users may edit their own profile but never protected or derived columns.
-- SECURITY INVOKER on purpose, so current_user is the real caller.
create or replace function public.protect_profile_columns()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user = 'authenticated' then
    new.id := old.id;
    new.email := old.email;
    new.status := old.status;
    new.status_reason := old.status_reason;
    new.registration_completed := old.registration_completed;
    new.created_at := old.created_at;
    new.onboarding_completed := old.onboarding_completed or new.onboarding_completed;

    -- Once verified, academic details can only be corrected by an admin.
    if old.status = 'approved' then
      new.batch_id := coalesce(old.batch_id, new.batch_id);
      new.department_id := coalesce(old.department_id, new.department_id);
      new.registration_number := coalesce(old.registration_number, new.registration_number);
    end if;

    if (new.batch_id is distinct from old.batch_id or new.department_id is distinct from old.department_id)
       and new.batch_id is not null and new.department_id is not null
       and not exists (
         select 1 from public.batch_departments bd
         join public.batches b on b.id = bd.batch_id and b.is_active
         join public.departments d on d.id = bd.department_id and d.is_active
         where bd.batch_id = new.batch_id and bd.department_id = new.department_id and bd.is_active) then
      raise exception 'This program is not available in the selected batch';
    end if;

    if new.onboarding_completed and not old.onboarding_completed
       and (new.batch_id is null or new.department_id is null or nullif(trim(new.registration_number), '') is null) then
      raise exception 'Batch, program and registration number are required';
    end if;
  end if;
  return new;
end;
$$;

-- Only touches students whose stored state is out of date.
create or replace function public.refresh_academic_states()
returns int language plpgsql security definer set search_path = public as $$
declare v_count int;
begin
  update public.profiles t set academic_refreshed_at = now()
    from public.profiles p cross join lateral public.compute_academic(p) s
   where t.id = p.id
     and (p.academic_year, p.expected_graduation_date, p.academic_status, p.graduation_year, p.degree, p.department)
         is distinct from (s.o_year, s.o_expected, s.o_status, s.o_grad_year, s.o_degree, s.o_department);
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- First calculation for existing members, before the notification trigger exists.
select public.refresh_academic_states();

-- -----------------------------------------------------------------------------
-- AUDIT LOG + NOTIFICATIONS ON STUDENT CHANGES
-- -----------------------------------------------------------------------------
create or replace function public.write_audit(p_action text, p_entity text, p_entity_id text, p_details jsonb default '{}')
returns void language sql security definer set search_path = public as $$
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), p_action, p_entity, p_entity_id, coalesce(p_details, '{}'));
$$;

create or replace function public.changed_fields(p_old jsonb, p_new jsonb, p_skip text[] default '{}')
returns jsonb language sql immutable set search_path = public as $$
  select coalesce(jsonb_object_agg(n.key, jsonb_build_object('from', p_old -> n.key, 'to', n.value)), '{}')
  from jsonb_each(p_new) n
  where n.value is distinct from p_old -> n.key
    and n.key not in ('updated_at', 'created_at') and not n.key = any (p_skip);
$$;

create or replace function public.audit_row()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_old jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_new jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_details jsonb;
begin
  if tg_op = 'UPDATE' then
    v_details := public.changed_fields(v_old, v_new, array['evidence']);
    if v_details = '{}' then return null; end if;
    if v_row ? 'name' then v_details := v_details || jsonb_build_object('_name', v_row -> 'name'); end if;
  else
    v_details := v_row - 'evidence' - 'created_at' - 'updated_at';
  end if;
  if tg_table_name = 'batch_departments' then
    v_details := v_details || jsonb_build_object('batch_id', v_row -> 'batch_id', 'department_id', v_row -> 'department_id');
  end if;
  perform public.write_audit(lower(tg_op), tg_table_name,
    coalesce(v_row ->> 'id', v_row ->> 'user_id', v_row ->> 'email', v_row ->> 'batch_id'), v_details);
  return null;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['faculties', 'departments', 'batches', 'graduation_policies', 'app_settings',
                           'admin_roles', 'student_invites', 'email_exceptions'] loop
    execute format('drop trigger if exists audit_row on public.%I', t);
    execute format('create trigger audit_row after insert or update or delete on public.%I
      for each row execute function public.audit_row()', t);
  end loop;
end $$;
drop trigger if exists audit_row on public.batch_departments;
create trigger audit_row after update on public.batch_departments
  for each row execute function public.audit_row();
drop trigger if exists audit_row on public.reports;
create trigger audit_row after update on public.reports
  for each row execute function public.audit_row();

create or replace function public.ordinal_year(p_year int)
returns text language sql immutable as $$
  select p_year || case p_year when 1 then 'st' when 2 then 'nd' when 3 then 'rd' else 'th' end || ' Year';
$$;

create or replace function public.on_student_changed()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_actor uuid := nullif(auth.uid(), new.id); -- a student never causes their own transition
  v_changes jsonb;
begin
  select coalesce(jsonb_object_agg(key, value), '{}') into v_changes
  from jsonb_each(public.changed_fields(to_jsonb(old), to_jsonb(new)))
  where key in ('full_name', 'registration_number', 'batch_id', 'department_id', 'enrollment_date',
                'academic_year_override', 'graduation_date_override', 'graduation_confirmed',
                'graduation_date', 'graduation_hold', 'graduation_hold_reason', 'is_enrolled', 'status', 'status_reason');
  if v_changes <> '{}' then
    perform public.write_audit('student_updated', 'profiles', new.id::text, v_changes);
  end if;

  if new.academic_status is distinct from old.academic_status then
    insert into public.audit_logs (actor_id, action, entity, entity_id, details)
    values (v_actor, 'academic_status_changed', 'profiles', new.id::text,
            jsonb_build_object('from', old.academic_status, 'to', new.academic_status,
                               'batch_id', new.batch_id, 'department_id', new.department_id));
  end if;
  if new.academic_year is distinct from old.academic_year and old.academic_year is not null then
    insert into public.audit_logs (actor_id, action, entity, entity_id, details)
    values (v_actor, 'academic_year_changed', 'profiles', new.id::text,
            jsonb_build_object('from', old.academic_year, 'to', new.academic_year));
  end if;

  if new.status = 'approved' and new.onboarding_completed then
    if new.graduation_confirmed and not old.graduation_confirmed then
      insert into public.notifications (user_id, type, title, body, link)
      values (new.id, 'graduation_confirmed', 'Your graduation has been confirmed',
              'Graduation date: ' || to_char(coalesce(new.graduation_date, new.expected_graduation_date), 'FMMonth YYYY'), '/profile');
    end if;
    if new.academic_status is distinct from old.academic_status then
      insert into public.notifications (user_id, type, title, body, link)
      select new.id, v.type, v.title, v.body, v.link from (values
        ('alumni', 'alumni_activated', 'Welcome to the alumni network!', 'You can now connect and chat with other alumni.', '/alumni'),
        ('graduation_eligible', 'graduation_eligible', 'You are eligible for graduation', 'The university will confirm your graduation. You stay in Family until then.', '/profile'),
        ('active', 'academic_status', 'Your academic status was updated', 'You are listed as an active student.', '/profile'),
        ('inactive', 'academic_status', 'Your academic status was updated', 'You are no longer listed as an enrolled student.', '/profile')
      ) v (status, type, title, body, link) where v.status = new.academic_status;
    elsif new.academic_year is distinct from old.academic_year and old.academic_year is not null
          and new.academic_status = 'active' then
      insert into public.notifications (user_id, type, title, body, link)
      values (new.id, 'academic_status', 'You are now in ' || public.ordinal_year(new.academic_year), null, '/profile');
    end if;
  end if;
  return null;
end;
$$;

drop trigger if exists on_student_changed on public.profiles;
create trigger on_student_changed
  after update on public.profiles
  for each row
  when (old.academic_status is distinct from new.academic_status
     or old.academic_year is distinct from new.academic_year
     or old.full_name is distinct from new.full_name
     or old.registration_number is distinct from new.registration_number
     or old.batch_id is distinct from new.batch_id
     or old.department_id is distinct from new.department_id
     or old.enrollment_date is distinct from new.enrollment_date
     or old.academic_year_override is distinct from new.academic_year_override
     or old.graduation_date_override is distinct from new.graduation_date_override
     or old.graduation_confirmed is distinct from new.graduation_confirmed
     or old.graduation_date is distinct from new.graduation_date
     or old.graduation_hold is distinct from new.graduation_hold
     or old.graduation_hold_reason is distinct from new.graduation_hold_reason
     or old.is_enrolled is distinct from new.is_enrolled
     or old.status is distinct from new.status
     or old.status_reason is distinct from new.status_reason)
  execute function public.on_student_changed();

-- -----------------------------------------------------------------------------
-- GRADUATION JOB
-- -----------------------------------------------------------------------------
create or replace function public.run_graduation_job(p_source text default 'schedule')
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_today date := public.university_today();
  v_updated int; v_auto int; v_eligible int; v_alumni int;
begin
  perform pg_advisory_xact_lock(hashtext('graduation_job'));
  select count(*) filter (where academic_status = 'graduation_eligible'),
         count(*) filter (where academic_status = 'alumni')
    into v_eligible, v_alumni from public.profiles;

  v_updated := public.refresh_academic_states();

  -- Only for batches whose policy says graduation needs no manual confirmation.
  update public.profiles p
     set graduation_confirmed = true, graduation_confirmed_at = now(), graduation_date = p.expected_graduation_date
   where p.academic_status = 'graduation_eligible' and p.status = 'approved' and p.onboarding_completed
     and (select g.auto_confirm from public.graduation_policies g
           where g.batch_id = p.batch_id or g.batch_id is null order by g.batch_id nulls last limit 1);
  get diagnostics v_auto = row_count;

  select count(*) filter (where academic_status = 'graduation_eligible') - v_eligible + v_auto,
         count(*) filter (where academic_status = 'alumni') - v_alumni
    into v_eligible, v_alumni from public.profiles;

  insert into public.graduation_runs (source, run_date, updated_count, newly_eligible, new_alumni)
  values (p_source, v_today, v_updated + v_auto, greatest(v_eligible, 0), greatest(v_alumni, 0));

  if v_eligible - v_auto > 0 and p_source = 'schedule' then
    insert into public.notifications (user_id, type, title, body, link)
    select a.user_id, 'system', 'Students are waiting for graduation confirmation',
           (v_eligible - v_auto) || ' more student(s) reached their graduation date.', '/admin/graduation'
    from public.admin_roles a join public.profiles p on p.id = a.user_id;
  end if;
  return jsonb_build_object('run_date', v_today, 'updated', v_updated + v_auto,
                            'newly_eligible', greatest(v_eligible, 0), 'new_alumni', greatest(v_alumni, 0));
end;
$$;

-- Policy, duration or batch-date edits apply to students immediately.
create or replace function public.refresh_after_rule_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.refresh_academic_states();
  return null;
end;
$$;
drop trigger if exists zz_refresh_students on public.graduation_policies;
create trigger zz_refresh_students after insert or update or delete on public.graduation_policies
  for each statement execute function public.refresh_after_rule_change();
drop trigger if exists zz_refresh_students on public.departments;
create trigger zz_refresh_students after update on public.departments
  for each statement execute function public.refresh_after_rule_change();
drop trigger if exists zz_refresh_students on public.batches;
create trigger zz_refresh_students after update on public.batches
  for each statement execute function public.refresh_after_rule_change();

-- A new batch starts with the programs of the most recent batch.
create or replace function public.copy_batch_programs()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_from uuid;
begin
  if new.start_date is null then
    update public.batches set start_date = make_date(new.year, case new.season
      when 'Spring' then 2 when 'Summer' then 6 when 'Winter' then 1 else 9 end, 1) where id = new.id;
  end if;
  select b.id into v_from from public.batches b
   where b.id <> new.id and exists (select 1 from public.batch_departments x where x.batch_id = b.id)
   order by b.is_active desc, b.year desc limit 1;
  insert into public.batch_departments (batch_id, department_id, is_active)
  select new.id, d.id, coalesce(x.is_active, v_from is null)
  from public.departments d
  left join public.batch_departments x on x.batch_id = v_from and x.department_id = d.id
  where d.is_active
  on conflict do nothing;
  return null;
end;
$$;
drop trigger if exists copy_batch_programs on public.batches;
create trigger copy_batch_programs after insert on public.batches
  for each row execute function public.copy_batch_programs();

-- Daily at 00:05 Pakistan time, inside the database: no visitor or server needed.
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('aror-graduation-job', '5 19 * * *', 'select public.run_graduation_job(''schedule'')');
exception when others then
  raise warning 'pg_cron is not available (%). Enable it under Database > Extensions, then run this file again.', sqlerrm;
end $$;

-- -----------------------------------------------------------------------------
-- ACCOUNT CREATION
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_require boolean;
  v_invite public.student_invites%rowtype;
begin
  select require_admin_approval into v_require from public.app_settings where id = 1;
  delete from public.student_invites where email = lower(new.email) returning * into v_invite;

  insert into public.profiles (id, email, full_name, status, registration_number, batch_id, department_id, enrollment_date)
  values (
    new.id, lower(new.email),
    coalesce(v_invite.full_name, left(coalesce(trim(new.raw_user_meta_data ->> 'full_name'), ''), 100)),
    case when v_invite.email is null and coalesce(v_require, true)
         then 'pending'::public.account_status else 'approved'::public.account_status end,
    v_invite.registration_number, v_invite.batch_id, v_invite.department_id, v_invite.enrollment_date
  )
  on conflict (id) do nothing;

  insert into public.user_privacy (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end;
$$;

create or replace function public.complete_registration(p_full_name text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_ok boolean; v_first boolean;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select email_confirmed_at is not null into v_ok from auth.users where id = auth.uid();
  if not coalesce(v_ok, false) then raise exception 'email not verified'; end if;
  select not registration_completed into v_first from public.profiles where id = auth.uid();
  -- An admin-approved name (added by the university) is not replaced.
  update public.profiles
     set registration_completed = true,
         full_name = case when status = 'approved' and full_name <> '' then full_name
                          else coalesce(nullif(left(trim(p_full_name), 100), ''), full_name) end
   where id = auth.uid();
  if v_first then
    insert into public.notifications (user_id, type, title, body, link)
    values (auth.uid(), 'account_verified', 'Your email is verified', 'Complete your profile so the university can verify you.', '/profile');
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- DIRECTORY VIEWS (security_barrier, owner rights, rows filtered by auth.uid())
-- -----------------------------------------------------------------------------
drop view if exists public.alumni_directory;
create view public.alumni_directory with (security_barrier = true) as
select
  p.id, p.full_name, p.avatar_url, p.batch_id,
  b.name as batch_name, b.slug as batch_slug, b.color as batch_color,
  p.degree, p.department, p.graduation_year,
  p.current_job, p.company, p.city, p.linkedin_url, p.bio, p.skills,
  -- contact details: the owner, admins and fellow alumni only
  case when p.id = auth.uid() or v.admin or v.alumni then p.email end as email,
  case when p.id = auth.uid() or v.admin or v.alumni then p.contact_email end as contact_email,
  case when p.id = auth.uid() or v.admin or v.alumni then p.contact_phone end as contact_phone,
  p.status, p.last_seen_at, p.created_at,
  p.department_id, d.faculty_id, f.name as faculty, d.duration_years,
  b.year as enrollment_year, p.academic_status, p.academic_year,
  p.expected_graduation_date, p.graduation_date,
  case when p.id = auth.uid() or v.admin then p.registration_number end as registration_number
from public.profiles p
cross join (select public.is_admin() as admin, public.is_alumni() as alumni, public.is_verified() as verified) v
left join public.batches b on b.id = p.batch_id
left join public.departments d on d.id = p.department_id
left join public.faculties f on f.id = d.faculty_id
where p.onboarding_completed
  and (p.id = auth.uid() or v.admin
       or (v.verified and p.status = 'approved' and p.academic_status = 'alumni'));

-- Family card: name, picture and class only. Never contact details.
drop view if exists public.family_directory;
create view public.family_directory with (security_barrier = true) as
select
  p.id, p.full_name, p.avatar_url, p.batch_id,
  b.name as batch_name, b.color as batch_color, b.year as enrollment_year,
  p.department_id, p.degree, p.department, d.faculty_id, f.name as faculty, p.academic_year,
  case when p.academic_status = 'graduation_eligible' and p.id is distinct from auth.uid() and not v.admin
       then 'active' else p.academic_status end as academic_status
from public.profiles p
cross join (select public.is_admin() as admin, public.is_verified() as verified) v
left join public.batches b on b.id = p.batch_id
left join public.departments d on d.id = p.department_id
left join public.faculties f on f.id = d.faculty_id
where (v.verified or v.admin)
  and p.onboarding_completed and p.status = 'approved'
  and p.academic_status in ('active', 'graduation_eligible');

-- Batch -> program -> count, for the Family and Alumni tabs.
create or replace function public.get_community_tree(p_kind text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.is_verified() or public.is_admin()) then raise exception 'Not allowed'; end if;
  if p_kind not in ('family', 'alumni') then raise exception 'Unknown list'; end if;
  return (
    with counts as (
      select batch_id, department_id, count(*) as n from public.profiles
       where status = 'approved' and onboarding_completed
         and academic_status = any (case when p_kind = 'alumni' then array['alumni']
                                         else array['active', 'graduation_eligible'] end)
       group by 1, 2
    ), slots as (
      select batch_id, department_id from counts
      union
      select bd.batch_id, bd.department_id
        from public.batch_departments bd
        join public.batches b on b.id = bd.batch_id and b.is_active
        join public.departments d on d.id = bd.department_id and d.is_active
       where p_kind = 'family' and bd.is_active
         and public.policy_graduation_date(b.id, d.id) > public.university_today()
    )
    select coalesce(jsonb_agg(jsonb_build_object(
        'batch_id', s.batch_id, 'batch', b.name, 'color', b.color, 'year', b.year,
        'department_id', s.department_id, 'department', d.name, 'degree', d.degree_title,
        'faculty_id', d.faculty_id, 'faculty', f.name, 'count', coalesce(c.n, 0))
      order by b.year desc nulls last, b.name, d.name nulls last), '[]')
    from slots s
    left join counts c on c.batch_id is not distinct from s.batch_id and c.department_id is not distinct from s.department_id
    left join public.batches b on b.id = s.batch_id
    left join public.departments d on d.id = s.department_id
    left join public.faculties f on f.id = d.faculty_id
  );
end;
$$;

-- Global search. Members get alumni plus Family cards; registration numbers,
-- emails and unverified accounts are searchable by admins only.
create or replace function public.search_people(
  p_q text default null, p_batch uuid default null, p_department uuid default null, p_faculty uuid default null,
  p_enrollment_year int default null, p_graduation_year int default null, p_status text default null,
  p_limit int default 24, p_offset int default 0
)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_admin boolean := public.is_admin();
  v_uid uuid := auth.uid();
  v_words text[] := array(select w from regexp_split_to_table(lower(trim(left(coalesce(p_q, ''), 80))), '\s+') w where w <> '');
begin
  if not (v_admin or public.is_verified()) then raise exception 'Not allowed'; end if;
  return (
    with people as (
      select p.id, p.full_name, p.avatar_url, p.batch_id, b.name as batch_name, b.color as batch_color,
             b.year as enrollment_year, p.department_id, p.department, p.degree, d.faculty_id, f.name as faculty,
             p.academic_year, p.graduation_year,
             case when p.academic_status = 'graduation_eligible' and not v_admin and p.id <> v_uid
                  then 'active' else p.academic_status end as academic_status,
             case when v_admin or p.id = v_uid then p.registration_number end as registration_number,
             case when v_admin then p.email end as email
      from public.profiles p
      left join public.batches b on b.id = p.batch_id
      left join public.departments d on d.id = p.department_id
      left join public.faculties f on f.id = d.faculty_id
      where p.onboarding_completed
        and (v_admin or p.id = v_uid
             or (p.status = 'approved' and p.academic_status in ('active', 'graduation_eligible', 'alumni')))
    ), hits as (
      select *, count(*) over () as total,
             case when cardinality(v_words) > 0 and position(v_words[1] in lower(full_name)) = 1 then 0 else 1 end as rank
      from people x
      where (p_batch is null or batch_id = p_batch)
        and (p_department is null or department_id = p_department)
        and (p_faculty is null or faculty_id = p_faculty)
        and (p_enrollment_year is null or enrollment_year = p_enrollment_year)
        and (p_graduation_year is null or graduation_year = p_graduation_year)
        and (p_status is null or academic_status = p_status
             or (p_status ~ '^year-[1-7]$' and academic_status in ('active', 'graduation_eligible')
                 and academic_year = right(p_status, 1)::int))
        and not exists (
          select 1 from unnest(v_words) w
          where position(w in lower(concat_ws(' ', x.full_name, x.batch_name, x.degree, x.department, x.faculty,
                  x.enrollment_year, x.graduation_year, x.registration_number, x.email,
                  case x.academic_status when 'alumni' then 'alumni graduate' when 'inactive' then 'inactive'
                       else 'active student ' || coalesce(public.ordinal_year(x.academic_year), '') end))) = 0)
      order by rank, full_name, id
      limit least(greatest(coalesce(p_limit, 24), 1), 60) offset greatest(coalesce(p_offset, 0), 0)
    )
    select jsonb_build_object(
      'total', coalesce(max(total), 0),
      'items', coalesce(jsonb_agg(
        to_jsonb(hits) - 'total' - 'rank'
        || jsonb_build_object('can_open', v_admin or id = v_uid or academic_status = 'alumni')
        order by rank, full_name, id), '[]'))
    from hits
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- STATISTICS
-- -----------------------------------------------------------------------------
create or replace function public.get_platform_stats()
returns json language plpgsql stable security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  return json_build_object(
    'total_alumni', (select count(*) from public.profiles where status = 'approved' and onboarding_completed and academic_status = 'alumni'),
    'verified_alumni', (select count(*) from public.profiles where status = 'approved' and onboarding_completed and academic_status = 'alumni'),
    'active_students', (select count(*) from public.profiles where status = 'approved' and onboarding_completed
                          and academic_status in ('active', 'graduation_eligible')),
    'batches', (select count(*) from public.batches where is_active),
    'pending_requests', (select count(*) from public.connection_requests where receiver_id = v_uid and status = 'pending'),
    'connections', (select count(*) from public.connection_requests
                    where status = 'accepted' and v_uid in (sender_id, receiver_id))
  );
end;
$$;

create or replace function public.get_admin_stats()
returns json language plpgsql stable security definer set search_path = public as $$
declare v_today date := public.university_today();
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  return json_build_object(
    'total_users', (select count(*) from public.profiles),
    'onboarded', (select count(*) from public.profiles where onboarding_completed),
    'pending', (select count(*) from public.profiles where status = 'pending' and onboarding_completed),
    'approved', (select count(*) from public.profiles where status = 'approved'),
    'suspended', (select count(*) from public.profiles where status = 'suspended'),
    'rejected', (select count(*) from public.profiles where status = 'rejected'),
    'batches', (select count(*) from public.batches where is_active),
    'open_reports', (select count(*) from public.reports where status = 'open'),
    'connections', (select count(*) from public.connection_requests where status = 'accepted'),
    'chat_requests', (select count(*) from public.connection_requests),
    'chat_requests_pending', (select count(*) from public.connection_requests where status = 'pending'),
    'messages', (select count(*) from public.messages),
    'active_students', (select count(*) from public.profiles where status = 'approved' and onboarding_completed
                          and academic_status in ('active', 'graduation_eligible')),
    'alumni', (select count(*) from public.profiles where status = 'approved' and onboarding_completed and academic_status = 'alumni'),
    'eligible', (select count(*) from public.profiles where status = 'approved' and onboarding_completed and academic_status = 'graduation_eligible'),
    'faculties', (select count(*) from public.faculties where is_active),
    'departments', (select count(*) from public.departments where is_active),
    'by_batch', (select coalesce(json_agg(r), '[]') from (
        select b.id, b.name, b.color,
               count(p.id) filter (where p.academic_status in ('active', 'graduation_eligible')) as students,
               count(p.id) filter (where p.academic_status = 'alumni') as alumni
        from public.batches b
        left join public.profiles p on p.batch_id = b.id and p.status = 'approved' and p.onboarding_completed
        group by b.id having b.is_active or count(p.id) > 0 order by b.year desc, b.name) r),
    'by_department', (select coalesce(json_agg(r), '[]') from (
        select d.id, d.name, f.name as faculty,
               count(p.id) filter (where p.academic_status in ('active', 'graduation_eligible')) as students,
               count(p.id) filter (where p.academic_status = 'alumni') as alumni
        from public.departments d join public.faculties f on f.id = d.faculty_id
        left join public.profiles p on p.department_id = d.id and p.status = 'approved' and p.onboarding_completed
        group by d.id, f.name having d.is_active or count(p.id) > 0 order by f.name, d.name) r),
    'upcoming', (select coalesce(json_agg(r), '[]') from (
        select b.name as batch, p.department, p.expected_graduation_date as date, count(*) as students
        from public.profiles p join public.batches b on b.id = p.batch_id
        where p.status = 'approved' and p.onboarding_completed and p.academic_status = 'active' and not p.graduation_hold
          and p.expected_graduation_date > v_today and p.expected_graduation_date <= v_today + interval '12 months'
        group by 1, 2, 3 order by 3, 1, 2 limit 50) r)
  );
end;
$$;

-- Names of batches and programs for the public landing page. No personal data.
create or replace function public.public_overview()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'batches', (select coalesce(jsonb_agg(jsonb_build_object('name', name, 'color', color) order by year desc, name), '[]')
                  from public.batches where is_active),
    'programs', (select count(*) from public.departments where is_active));
$$;

create or replace function public.app_health()
returns jsonb language plpgsql stable security definer set search_path = public, storage as $$
declare v_job boolean := false;
begin
  if to_regclass('cron.job') is not null then
    execute $q$select exists (select 1 from cron.job where jobname = 'aror-graduation-job' and active)$q$ into v_job;
  end if;
  return jsonb_build_object(
    'schema', true,
    'platform', true,
    'graduation_job', v_job,
    'batches', (select count(*) from public.batches),
    'admins', (select count(*) from public.admin_roles),
    'avatars_bucket', exists (select 1 from storage.buckets where id = 'avatars'));
end;
$$;

-- -----------------------------------------------------------------------------
-- CHAT: blocks, limits, notifications, reports
-- -----------------------------------------------------------------------------
create or replace function public.send_connection_request(p_receiver uuid, p_message text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_existing public.connection_requests%rowtype;
  v_id uuid;
  v_name text;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  if p_receiver = v_uid then raise exception 'You cannot send a request to yourself'; end if;
  if not public.is_alumni(v_uid) then raise exception 'Chat is available to verified alumni only'; end if;
  if not public.is_alumni(p_receiver) or public.is_blocked_pair(v_uid, p_receiver) then
    raise exception 'This alumni account is not available';
  end if;
  if p_message is not null and char_length(p_message) > 300 then
    raise exception 'Message is too long (max 300 characters)';
  end if;

  select * into v_existing from public.connection_requests
   where least(sender_id, receiver_id) = least(v_uid, p_receiver)
     and greatest(sender_id, receiver_id) = greatest(v_uid, p_receiver)
   for update;
  if found then
    if v_existing.status = 'accepted' then
      raise exception 'You are already connected';
    elsif v_existing.status = 'pending' and v_existing.sender_id = v_uid then
      raise exception 'Request already sent';
    elsif v_existing.status = 'pending' then
      raise exception 'This person already sent you a request. Check your chat requests.';
    elsif v_existing.status = 'rejected' and v_existing.sender_id = v_uid
          and v_existing.responded_at > now() - interval '30 days' then
      raise exception 'Your previous request was declined. You can try again after 30 days.';
    end if;
  end if;

  -- One chat request per day. A single UPDATE, so two requests sent at the
  -- same moment cannot both pass.
  update public.profiles set last_request_on = public.university_today()
   where id = v_uid and last_request_on is distinct from public.university_today();
  if not found then
    raise exception 'You can send only one chat request per day. Please try again tomorrow.';
  end if;

  if v_existing.id is not null then
    update public.connection_requests
       set sender_id = v_uid, receiver_id = p_receiver, status = 'pending',
           message = nullif(trim(p_message), ''), responded_at = null, created_at = now()
     where id = v_existing.id returning id into v_id;
  else
    insert into public.connection_requests (sender_id, receiver_id, message)
    values (v_uid, p_receiver, nullif(trim(p_message), '')) returning id into v_id;
  end if;

  select full_name into v_name from public.profiles where id = v_uid;
  insert into public.notifications (user_id, actor_id, type, title, body, link)
  values (p_receiver, v_uid, 'connection_request',
          coalesce(nullif(v_name, ''), 'An alumnus') || ' sent you a chat request',
          nullif(trim(p_message), ''), '/requests');
  return v_id;
end;
$$;

create or replace function public.set_user_block(p_user uuid, p_block boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if not public.is_alumni(v_uid) then raise exception 'Not allowed'; end if;
  if p_user = v_uid then raise exception 'You cannot block yourself'; end if;
  if p_block then
    insert into public.user_blocks (blocker_id, blocked_id)
    select v_uid, id from public.profiles where id = p_user
    on conflict do nothing;
    update public.connection_requests set status = 'cancelled', responded_at = now()
     where status = 'pending' and least(sender_id, receiver_id) = least(v_uid, p_user)
       and greatest(sender_id, receiver_id) = greatest(v_uid, p_user);
  else
    delete from public.user_blocks where blocker_id = v_uid and blocked_id = p_user;
  end if;
end;
$$;

create or replace function public.guard_new_message()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.created_at := now(); -- never trust a client timestamp
  new.updated_at := now();
  if (select count(*) from public.messages
       where sender_id = new.sender_id and created_at > now() - interval '1 minute') >= 30 then
    raise exception 'You are sending messages too quickly. Please wait a moment.';
  end if;
  return new;
end;
$$;
drop trigger if exists guard_new_message on public.messages;
create trigger guard_new_message before insert on public.messages
  for each row execute function public.guard_new_message();
create index if not exists messages_sender_time_idx on public.messages (sender_id, created_at desc);

create or replace function public.handle_new_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_name text;
  v_link text := '/messages/' || new.conversation_id;
begin
  update public.conversations
     set last_message_at = new.created_at,
         last_message_preview = left(new.body, 140),
         last_message_sender = new.sender_id
   where id = new.conversation_id;
  update public.conversation_participants
     set last_read_at = new.created_at
   where conversation_id = new.conversation_id and user_id = new.sender_id;

  -- One unread notification per conversation, without the message text.
  select coalesce(nullif(full_name, ''), 'An alumnus') into v_name from public.profiles where id = new.sender_id;
  insert into public.notifications (user_id, actor_id, type, title, link)
  select cp.user_id, new.sender_id, 'new_message', 'New message from ' || v_name, v_link
    from public.conversation_participants cp
   where cp.conversation_id = new.conversation_id and cp.user_id <> new.sender_id
     and not exists (select 1 from public.notifications n
                      where n.user_id = cp.user_id and n.type = 'new_message' and n.link = v_link and n.read_at is null);
  return new;
end;
$$;

create or replace function public.mark_conversation_read(p_conversation uuid)
returns void language sql security definer set search_path = public as $$
  update public.conversation_participants set last_read_at = now()
   where conversation_id = p_conversation and user_id = auth.uid();
  update public.notifications set read_at = now()
   where user_id = auth.uid() and type = 'new_message' and read_at is null
     and link = '/messages/' || p_conversation;
$$;

create or replace function public.get_my_conversations()
returns table (
  conversation_id uuid, other_user_id uuid, other_full_name text, other_avatar_url text,
  other_last_seen_at timestamptz, last_message_at timestamptz, last_message_preview text,
  last_message_sender uuid, unread_count bigint, can_message boolean
)
language sql stable security definer set search_path = public as $$
  select c.id, o.user_id, op.full_name, op.avatar_url, op.last_seen_at,
         c.last_message_at, c.last_message_preview, c.last_message_sender,
         (select count(*) from public.messages m
           where m.conversation_id = c.id and m.sender_id <> auth.uid() and m.created_at > me.last_read_at),
         public.can_message_in(c.id, auth.uid())
  from public.conversation_participants me
  join public.conversations c on c.id = me.conversation_id
  join public.conversation_participants o on o.conversation_id = c.id and o.user_id <> me.user_id
  join public.profiles op on op.id = o.user_id
  where me.user_id = auth.uid() and public.is_alumni()
  order by coalesce(c.last_message_at, c.created_at) desc;
$$;

-- Admins never read private chats. Reporting copies only the reported message,
-- or the latest 30 messages of a reported conversation, into the report.
create or replace function public.report_user(
  p_user uuid, p_reason text, p_conversation uuid default null, p_message uuid default null
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_conversation uuid := p_conversation;
  v_evidence jsonb;
  v_id uuid;
begin
  if not (public.is_verified() or public.is_admin()) then raise exception 'Not allowed'; end if;
  if p_user = v_uid then raise exception 'You cannot report yourself'; end if;
  if (select count(*) from public.reports where reporter_id = v_uid and created_at > now() - interval '1 day') >= 10 then
    raise exception 'You have reached the daily limit for reports. Please try again tomorrow.';
  end if;

  if p_message is not null then
    select m.conversation_id, jsonb_build_array(jsonb_build_object('sender_id', m.sender_id, 'body', m.body, 'created_at', m.created_at))
      into v_conversation, v_evidence
      from public.messages m
     where m.id = p_message and m.sender_id = p_user and public.is_conversation_participant(m.conversation_id, v_uid);
    if v_conversation is null then raise exception 'Message not found'; end if;
  elsif p_conversation is not null then
    if not (public.is_conversation_participant(p_conversation, v_uid) and public.is_conversation_participant(p_conversation, p_user)) then
      raise exception 'Conversation not found';
    end if;
    select coalesce(jsonb_agg(jsonb_build_object('sender_id', sender_id, 'body', body, 'created_at', created_at) order by created_at), '[]')
      into v_evidence
      from (select * from public.messages where conversation_id = p_conversation order by created_at desc limit 30) m;
  elsif not exists (select 1 from public.alumni_directory where id = p_user) then
    raise exception 'This profile is not available';
  end if;

  insert into public.reports (reporter_id, reported_user_id, reason, conversation_id, message_id, evidence)
  values (v_uid, p_user, trim(p_reason), v_conversation, p_message, v_evidence)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.on_report_updated()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, type, title, body, link)
  values (new.reporter_id, 'report_update', 'Your report was reviewed',
          case new.status when 'resolved' then 'Thank you. The admins have taken action.'
                          when 'dismissed' then 'The admins reviewed it and found no violation.'
                          else 'Your report was reopened.' end, null);
  return null;
end;
$$;
drop trigger if exists on_report_updated on public.reports;
create trigger on_report_updated after update on public.reports
  for each row when (old.status is distinct from new.status)
  execute function public.on_report_updated();

-- -----------------------------------------------------------------------------
-- ADMINISTRATION
-- -----------------------------------------------------------------------------
create or replace function public.admin_set_user_status(p_user uuid, p_status public.account_status, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_old public.profiles%rowtype; v_type text; v_title text;
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  if p_user = auth.uid() then raise exception 'You cannot change your own status'; end if;
  if public.is_admin(p_user) and not public.is_super_admin() then
    raise exception 'Only a super admin can change another admin''s status';
  end if;
  select * into v_old from public.profiles where id = p_user for update;
  if not found then raise exception 'User not found'; end if;
  if p_status = 'approved' and v_old.onboarding_completed and (v_old.batch_id is null or v_old.department_id is null) then
    raise exception 'Assign a batch and a program to this student first (Edit student)';
  end if;

  update public.profiles set status = p_status, status_reason = nullif(trim(p_reason), '') where id = p_user;

  v_type := case
    when p_status = 'approved' and v_old.status = 'suspended' then 'account_reactivated'
    when p_status = 'approved' then 'account_approved'
    when p_status = 'rejected' then 'account_rejected'
    when p_status = 'suspended' then 'account_suspended' end;
  v_title := case v_type
    when 'account_reactivated' then 'Your account has been reactivated'
    when 'account_approved' then 'Welcome! Your profile has been verified'
    when 'account_rejected' then 'Your verification was not approved'
    when 'account_suspended' then 'Your account has been suspended' end;
  if v_type is not null and v_old.status is distinct from p_status then
    insert into public.notifications (user_id, actor_id, type, title, body, link)
    values (p_user, auth.uid(), v_type, v_title, nullif(trim(p_reason), ''), '/dashboard');
  end if;
end;
$$;

create or replace function public.assert_can_manage(p_user uuid)
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'Student not found'; end if;
  if public.is_admin(p_user) and not public.is_super_admin() then
    raise exception 'Only a super admin can edit an admin''s record';
  end if;
end;
$$;

create or replace function public.assert_program_offered(p_batch uuid, p_department uuid)
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from public.batch_departments
                  where batch_id = p_batch and department_id = p_department and is_active) then
    raise exception 'This program is not offered in that batch. Enable it under Batches first.';
  end if;
end;
$$;

create or replace function public.admin_update_student(
  p_user uuid, p_full_name text, p_registration_number text, p_batch uuid, p_department uuid,
  p_enrollment_date date default null, p_academic_year int default null, p_graduation_date date default null,
  p_is_enrolled boolean default true
)
returns void language plpgsql security definer set search_path = public as $$
declare v_old public.profiles%rowtype;
begin
  perform public.assert_can_manage(p_user);
  if char_length(trim(coalesce(p_full_name, ''))) not between 2 and 100 then raise exception 'Enter the full name'; end if;
  select * into v_old from public.profiles where id = p_user for update;
  if (p_batch, p_department) is distinct from (v_old.batch_id, v_old.department_id) then
    perform public.assert_program_offered(p_batch, p_department);
  end if;
  if p_academic_year > (select duration_years from public.departments where id = p_department) then
    raise exception 'That year is longer than the program';
  end if;
  update public.profiles
     set full_name = trim(p_full_name), registration_number = p_registration_number,
         batch_id = p_batch, department_id = p_department, enrollment_date = p_enrollment_date,
         academic_year_override = p_academic_year, graduation_date_override = p_graduation_date,
         is_enrolled = p_is_enrolled
   where id = p_user;
end;
$$;

-- Without a date the policy date must have been reached. With a date an admin
-- records an exceptional case (for example an early or late graduation).
create or replace function public.admin_confirm_graduation(p_users uuid[], p_date date default null)
returns int language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_p public.profiles%rowtype; v_n int := 0;
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  if p_date > public.university_today() then raise exception 'The graduation date cannot be in the future'; end if;
  foreach v_id in array p_users loop
    perform public.assert_can_manage(v_id);
    select * into v_p from public.profiles where id = v_id for update;
    if v_p.status <> 'approved' or not v_p.onboarding_completed then
      raise exception '% must be verified first', coalesce(nullif(v_p.full_name, ''), v_p.email);
    end if;
    if v_p.batch_id is null or v_p.department_id is null then
      raise exception 'Assign a batch and a program to % first', v_p.full_name;
    end if;
    if p_date is null and (v_p.expected_graduation_date is null or v_p.expected_graduation_date > public.university_today()) then
      raise exception '% has not reached the graduation date yet', v_p.full_name;
    end if;
    if not v_p.graduation_confirmed or p_date is not null then
      update public.profiles
         set graduation_confirmed = true, graduation_confirmed_at = now(), graduation_confirmed_by = auth.uid(),
             graduation_date = coalesce(p_date, v_p.expected_graduation_date),
             graduation_hold = false, graduation_hold_reason = null
       where id = v_id;
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end;
$$;

create or replace function public.admin_confirm_group(p_batch uuid, p_department uuid default null)
returns int language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  return public.admin_confirm_graduation(array(
    select p.id from public.profiles p
     where p.academic_status = 'graduation_eligible' and p.status = 'approved' and p.onboarding_completed
       and p.batch_id = p_batch and (p_department is null or p.department_id = p_department)
       and (public.is_super_admin() or not public.is_admin(p.id))));
end;
$$;

-- Reject/hold a graduation, undo a confirmed one, or release the hold.
create or replace function public.admin_set_graduation_hold(p_user uuid, p_hold boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.assert_can_manage(p_user);
  if p_hold and char_length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Please give a reason'; end if;
  update public.profiles
     set graduation_hold = p_hold, graduation_hold_reason = case when p_hold then trim(p_reason) end,
         graduation_confirmed = case when p_hold then false else graduation_confirmed end,
         graduation_confirmed_at = case when p_hold then null else graduation_confirmed_at end,
         graduation_confirmed_by = case when p_hold then null else graduation_confirmed_by end,
         graduation_date = case when p_hold then null else graduation_date end
   where id = p_user;
end;
$$;

create or replace function public.admin_run_graduation_job()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  return public.run_graduation_job('manual');
end;
$$;

create or replace function public.admin_add_student(
  p_email text, p_full_name text, p_registration_number text, p_batch uuid, p_department uuid, p_enrollment_date date default null
)
returns void language plpgsql security definer set search_path = public as $$
declare v_email text := lower(trim(p_email));
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  if not public.is_university_email(v_email) then raise exception 'Use the student''s official @aror.edu.pk email'; end if;
  if exists (select 1 from public.profiles where lower(email) = v_email) then
    raise exception 'This email is already registered. Open the student to edit them.';
  end if;
  if exists (select 1 from public.profiles where upper(registration_number) = upper(trim(p_registration_number))) then
    raise exception 'This registration number is already in use';
  end if;
  perform public.assert_program_offered(p_batch, p_department);
  insert into public.student_invites (email, full_name, registration_number, batch_id, department_id, enrollment_date, created_by)
  values (v_email, trim(p_full_name), upper(trim(p_registration_number)), p_batch, p_department, p_enrollment_date, auth.uid());
end;
$$;

-- Permanent. Suspending is the reversible alternative.
create or replace function public.admin_delete_user(p_user uuid, p_confirm_email text)
returns void language plpgsql security definer set search_path = public as $$
declare v_p public.profiles%rowtype;
begin
  if not public.is_super_admin() then raise exception 'Only a super admin can delete accounts'; end if;
  if p_user = auth.uid() then raise exception 'You cannot delete your own account'; end if;
  if public.is_admin(p_user) then raise exception 'Remove this person''s admin role first'; end if;
  select * into v_p from public.profiles where id = p_user for update;
  if not found then raise exception 'Student not found'; end if;
  if lower(trim(coalesce(p_confirm_email, ''))) <> lower(v_p.email) then raise exception 'The email does not match'; end if;
  perform public.write_audit('student_deleted', 'profiles', p_user::text, jsonb_build_object(
    'full_name', v_p.full_name, 'email', v_p.email, 'registration_number', v_p.registration_number,
    'batch_id', v_p.batch_id, 'department_id', v_p.department_id, 'academic_status', v_p.academic_status));
  delete from auth.users where id = p_user;
end;
$$;

-- Records that an admin opened a private student record (at most once per 10 minutes).
create or replace function public.admin_log_view(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  if not exists (select 1 from public.audit_logs where entity = 'profiles' and entity_id = p_user::text
                  and action = 'student_viewed' and actor_id = auth.uid() and created_at > now() - interval '10 minutes') then
    perform public.write_audit('student_viewed', 'profiles', p_user::text);
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- ROW LEVEL SECURITY
-- -----------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['faculties', 'departments', 'batch_departments', 'graduation_policies',
                           'student_invites', 'user_blocks', 'audit_logs', 'graduation_runs'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
  -- Reference data: readable by signed-in users (needed at sign-up), written by admins.
  foreach t in array array['faculties', 'departments', 'batch_departments', 'graduation_policies'] loop
    execute format('drop policy if exists "readable by signed-in users" on public.%I', t);
    execute format('create policy "readable by signed-in users" on public.%I for select to authenticated using (true)', t);
    execute format('drop policy if exists "managed by admins" on public.%I', t);
    execute format('create policy "managed by admins" on public.%I for all to authenticated
      using ((select public.is_admin())) with check ((select public.is_admin()))', t);
  end loop;
  foreach t in array array['audit_logs', 'graduation_runs', 'student_invites'] loop
    execute format('drop policy if exists "readable by admins" on public.%I', t);
    execute format('create policy "readable by admins" on public.%I for select to authenticated using ((select public.is_admin()))', t);
  end loop;
end $$;
drop policy if exists "admins cancel invites" on public.student_invites;
create policy "admins cancel invites" on public.student_invites
  for delete to authenticated using ((select public.is_admin()));
drop policy if exists "own blocks readable" on public.user_blocks;
create policy "own blocks readable" on public.user_blocks
  for select to authenticated using (blocker_id = auth.uid());

-- Chat is private: no admin access, alumni only.
drop policy if exists "participants read requests" on public.connection_requests;
create policy "participants read requests" on public.connection_requests
  for select to authenticated using (auth.uid() in (sender_id, receiver_id));
drop policy if exists "participants read conversations" on public.conversations;
create policy "participants read conversations" on public.conversations
  for select to authenticated using ((select public.is_alumni()) and public.is_conversation_participant(id));
drop policy if exists "participants read membership" on public.conversation_participants;
create policy "participants read membership" on public.conversation_participants
  for select to authenticated using ((select public.is_alumni()) and public.is_conversation_participant(conversation_id));
drop policy if exists "participants read messages" on public.messages;
create policy "participants read messages" on public.messages
  for select to authenticated using ((select public.is_alumni()) and public.is_conversation_participant(conversation_id));

-- Reports are created by report_user() and read by admins.
drop policy if exists "users create reports" on public.reports;
drop policy if exists "reporter or admin reads reports" on public.reports;
drop policy if exists "admins read reports" on public.reports;
create policy "admins read reports" on public.reports
  for select to authenticated using ((select public.is_admin()));

-- Presence ("online") and typing channels: alumni only.
create or replace function public.can_use_channel(p_topic text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_alumni() and case
    when p_topic = 'online-users' then true
    when p_topic ~ '^chat-[0-9a-f-]{36}$' then public.is_conversation_participant(substr(p_topic, 6)::uuid)
    else false end;
$$;
drop policy if exists "alumni use chat channels" on realtime.messages;
create policy "alumni use chat channels" on realtime.messages
  for select to authenticated using (public.can_use_channel(realtime.topic()));
drop policy if exists "alumni send on chat channels" on realtime.messages;
create policy "alumni send on chat channels" on realtime.messages
  for insert to authenticated with check (public.can_use_channel(realtime.topic()));

-- -----------------------------------------------------------------------------
-- GRANTS
-- -----------------------------------------------------------------------------
revoke all on public.faculties, public.departments, public.batch_departments, public.graduation_policies,
  public.student_invites, public.user_blocks, public.audit_logs, public.graduation_runs,
  public.alumni_directory, public.family_directory from anon, authenticated;
grant select, insert, update, delete on public.faculties, public.departments,
  public.batch_departments, public.graduation_policies to authenticated;
grant select on public.alumni_directory, public.family_directory, public.audit_logs,
  public.graduation_runs, public.user_blocks to authenticated;
grant select, delete on public.student_invites to authenticated;

revoke insert, update on public.reports from authenticated;
grant update (status, admin_note, resolved_by) on public.reports to authenticated;
revoke insert on public.messages from authenticated;
grant insert (conversation_id, sender_id, body) on public.messages to authenticated;

revoke update on public.profiles from authenticated;
grant update (full_name, avatar_url, batch_id, department_id, registration_number, current_job, company,
              city, linkedin_url, bio, skills, contact_email, contact_phone, onboarding_completed, last_seen_at)
  on public.profiles to authenticated;

-- Internal functions: only the database itself may call them.
revoke execute on function
  public.compute_academic(public.profiles), public.refresh_academic_states(), public.run_graduation_job(text),
  public.write_audit(text, text, text, jsonb), public.changed_fields(jsonb, jsonb, text[]), public.audit_row(),
  public.sync_academic_state(), public.on_student_changed(), public.refresh_after_rule_change(),
  public.copy_batch_programs(), public.guard_new_message(), public.on_report_updated(),
  public.assert_can_manage(uuid), public.assert_program_offered(uuid, uuid), public.is_blocked_pair(uuid, uuid)
from public, anon, authenticated;

revoke execute on function
  public.university_today(), public.policy_graduation_date(uuid, uuid), public.ordinal_year(int),
  public.is_verified(uuid), public.is_alumni(uuid), public.can_use_channel(text), public.get_community_tree(text),
  public.search_people(text, uuid, uuid, uuid, int, int, text, int, int),
  public.set_user_block(uuid, boolean), public.report_user(uuid, text, uuid, uuid),
  public.admin_update_student(uuid, text, text, uuid, uuid, date, int, date, boolean),
  public.admin_confirm_graduation(uuid[], date), public.admin_confirm_group(uuid, uuid),
  public.admin_set_graduation_hold(uuid, boolean, text), public.admin_run_graduation_job(),
  public.admin_add_student(text, text, text, uuid, uuid, date), public.admin_delete_user(uuid, text),
  public.admin_log_view(uuid), public.public_overview()
from public, anon;
grant execute on function
  public.university_today(), public.policy_graduation_date(uuid, uuid), public.ordinal_year(int),
  public.is_verified(uuid), public.is_alumni(uuid), public.can_use_channel(text), public.get_community_tree(text),
  public.search_people(text, uuid, uuid, uuid, int, int, text, int, int),
  public.set_user_block(uuid, boolean), public.report_user(uuid, text, uuid, uuid),
  public.admin_update_student(uuid, text, text, uuid, uuid, date, int, date, boolean),
  public.admin_confirm_graduation(uuid[], date), public.admin_confirm_group(uuid, uuid),
  public.admin_set_graduation_hold(uuid, boolean, text), public.admin_run_graduation_job(),
  public.admin_add_student(text, text, text, uuid, uuid, date), public.admin_delete_user(uuid, text),
  public.admin_log_view(uuid), public.public_overview()
to authenticated;
grant execute on function public.public_overview() to anon;

-- Deleting an account also removes its picture.
drop policy if exists "super admins delete avatars" on storage.objects;
create policy "super admins delete avatars" on storage.objects
  for delete to authenticated using (bucket_id = 'avatars' and public.is_super_admin());

select public.run_graduation_job('setup');
notify pgrst, 'reload schema';
