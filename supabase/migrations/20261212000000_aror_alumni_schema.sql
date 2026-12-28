-- =============================================================================
-- AROR ALUMNI — Database schema, functions, triggers and Row Level Security
-- =============================================================================
-- Run this whole file once in the Supabase SQL editor (or via `supabase db push`).
-- It is written to be idempotent where practical.
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- ENUM TYPES
-- -----------------------------------------------------------------------------
do $$ begin
  create type public.account_status as enum ('pending', 'approved', 'rejected', 'suspended');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.connection_status as enum ('pending', 'accepted', 'rejected', 'cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.profile_visibility as enum ('everyone', 'batch', 'connections');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.admin_role as enum ('admin', 'super_admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.report_status as enum ('open', 'resolved', 'dismissed');
exception when duplicate_object then null; end $$;

-- -----------------------------------------------------------------------------
-- GENERIC HELPERS
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.is_university_email(p_email text)
returns boolean
language sql
immutable
as $$
  select p_email is not null
     and lower(trim(p_email)) ~ '^[a-z0-9._%+\-]+@aror\.edu\.pk$';
$$;

-- -----------------------------------------------------------------------------
-- TABLES
-- -----------------------------------------------------------------------------

-- Platform-wide settings (single row, id = 1)
create table if not exists public.app_settings (
  id smallint primary key default 1 check (id = 1),
  require_admin_approval boolean not null default true,
  updated_at timestamptz not null default now()
);
insert into public.app_settings (id) values (1) on conflict (id) do nothing;

-- Graduation batches
create table if not exists public.batches (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 2 and 60),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  season text not null check (season in ('Spring', 'Fall', 'Summer', 'Winter')),
  year int not null check (year between 1990 and 2100),
  color text not null default '#F59E0B' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  description text check (char_length(description) <= 500),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (season, year)
);
create index if not exists batches_year_idx on public.batches (year desc);

-- Alumni profiles (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique, -- restricted by the enforce_university_email trigger on auth.users
  full_name text not null default '' check (char_length(full_name) <= 100),
  avatar_url text check (char_length(avatar_url) <= 500),
  batch_id uuid references public.batches (id) on delete set null,
  degree text check (char_length(degree) <= 120),
  department text check (char_length(department) <= 120),
  graduation_year int check (graduation_year between 1990 and 2100),
  current_job text check (char_length(current_job) <= 120),
  company text check (char_length(company) <= 120),
  city text check (char_length(city) <= 80),
  linkedin_url text check (linkedin_url is null or linkedin_url ~* '^https://([a-z]{2,3}\.)?linkedin\.com/.+'),
  bio text check (char_length(bio) <= 600),
  skills text[] not null default '{}' check (cardinality(skills) <= 20),
  contact_email text check (char_length(contact_email) <= 120),
  contact_phone text check (char_length(contact_phone) <= 30),
  status public.account_status not null default 'pending',
  status_reason text check (char_length(status_reason) <= 300),
  registration_completed boolean not null default false,
  onboarding_completed boolean not null default false,
  last_seen_at timestamptz,
  last_request_on date, -- day (Pakistan time) of the last chat request sent
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists profiles_batch_idx on public.profiles (batch_id);
create index if not exists profiles_status_idx on public.profiles (status);
create index if not exists profiles_department_idx on public.profiles (department);
create index if not exists profiles_grad_year_idx on public.profiles (graduation_year);
create index if not exists profiles_created_idx on public.profiles (created_at desc);
create index if not exists profiles_name_idx on public.profiles (lower(full_name));

-- Privacy preferences (1:1 with profiles)
create table if not exists public.user_privacy (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  show_avatar boolean not null default true,
  show_contact boolean not null default false,
  show_workplace boolean not null default true,
  show_linkedin boolean not null default true,
  profile_visibility public.profile_visibility not null default 'everyone',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Addresses outside @aror.edu.pk that may have an account, for admin-only logins.
-- No client can read or write this list; add rows in the SQL editor.
create table if not exists public.email_exceptions (
  email text primary key check (email = lower(trim(email))),
  created_at timestamptz not null default now()
);
alter table public.email_exceptions enable row level security;
revoke all on public.email_exceptions from anon, authenticated;

-- Admin roles
create table if not exists public.admin_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  role public.admin_role not null default 'admin',
  granted_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Connection (chat) requests. One row per pair of users.
create table if not exists public.connection_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles (id) on delete cascade,
  receiver_id uuid not null references public.profiles (id) on delete cascade,
  status public.connection_status not null default 'pending',
  message text check (char_length(message) <= 300),
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (sender_id <> receiver_id)
);
create unique index if not exists connection_requests_pair_uidx
  on public.connection_requests (least(sender_id, receiver_id), greatest(sender_id, receiver_id));
create index if not exists connection_requests_receiver_idx on public.connection_requests (receiver_id, status);
create index if not exists connection_requests_sender_idx on public.connection_requests (sender_id, status);

-- Conversations
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  connection_id uuid not null unique references public.connection_requests (id) on delete cascade,
  last_message_at timestamptz,
  last_message_preview text,
  last_message_sender uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists conversations_last_msg_idx on public.conversations (last_message_at desc nulls last);

create table if not exists public.conversation_participants (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  last_read_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (conversation_id, user_id)
);
create index if not exists conversation_participants_user_idx on public.conversation_participants (user_id);

-- Messages
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists messages_conversation_idx on public.messages (conversation_id, created_at desc);
create index if not exists messages_sender_idx on public.messages (sender_id);

-- Notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  type text not null check (type in (
    'connection_request', 'connection_accepted', 'connection_rejected',
    'account_approved', 'account_rejected', 'account_suspended', 'account_reactivated', 'system'
  )),
  title text not null check (char_length(title) <= 160),
  body text check (char_length(body) <= 500),
  link text check (char_length(link) <= 300),
  read_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);
create index if not exists notifications_unread_idx on public.notifications (user_id) where read_at is null;

-- User reports (moderation)
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reported_user_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null check (char_length(reason) between 5 and 1000),
  status public.report_status not null default 'open',
  admin_note text check (char_length(admin_note) <= 1000),
  resolved_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (reporter_id <> reported_user_id)
);
create index if not exists reports_status_idx on public.reports (status, created_at desc);

-- Server-side rate limiting log (service role only, no RLS policies)
create table if not exists public.auth_rate_limits (
  id uuid primary key default gen_random_uuid(),
  action text not null,
  key text not null,
  created_at timestamptz not null default now()
);
create index if not exists auth_rate_limits_lookup_idx on public.auth_rate_limits (action, key, created_at desc);

-- updated_at triggers
do $$
declare t text;
begin
  foreach t in array array['app_settings','batches','profiles','user_privacy','admin_roles',
    'connection_requests','conversations','conversation_participants','messages','notifications','reports']
  loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format('create trigger set_updated_at before update on public.%I
                    for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- AUTHORIZATION HELPER FUNCTIONS (SECURITY DEFINER, fixed search_path)
-- -----------------------------------------------------------------------------
create or replace function public.is_admin(p_user uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admin_roles where user_id = p_user);
$$;

create or replace function public.is_super_admin(p_user uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admin_roles where user_id = p_user and role = 'super_admin');
$$;

-- Community access: approved by an admin AND graduated. Students can register
-- and be approved, but wait until their graduation year. Admins are exempt.
create or replace function public.is_approved(p_user uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_user and p.status = 'approved' and p.onboarding_completed
      and (
        p.graduation_year <= extract(year from now() at time zone 'Asia/Karachi')
        or exists (select 1 from public.admin_roles a where a.user_id = p.id)
      )
  );
$$;

create or replace function public.my_batch_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select batch_id from public.profiles where id = auth.uid();
$$;

create or replace function public.are_connected(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.connection_requests
    where status = 'accepted'
      and least(sender_id, receiver_id) = least(p_a, p_b)
      and greatest(sender_id, receiver_id) = greatest(p_a, p_b)
  );
$$;

create or replace function public.is_conversation_participant(p_conversation uuid, p_user uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.conversation_participants
    where conversation_id = p_conversation and user_id = p_user
  );
$$;

-- A conversation is writable only while its connection is accepted and both users are approved.
create or replace function public.can_message_in(p_conversation uuid, p_user uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.conversations c
    join public.connection_requests cr on cr.id = c.connection_id
    where c.id = p_conversation
      and cr.status = 'accepted'
      and p_user in (cr.sender_id, cr.receiver_id)
      and public.is_approved(cr.sender_id)
      and public.is_approved(cr.receiver_id)
  );
$$;

-- -----------------------------------------------------------------------------
-- AUTH TRIGGERS: domain enforcement + automatic profile creation
-- -----------------------------------------------------------------------------

-- Reject any auth user whose email is not an @aror.edu.pk address.
-- This runs inside the database, so it cannot be bypassed from the client.
create or replace function public.enforce_university_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_university_email(new.email)
     and not exists (select 1 from public.email_exceptions where email = lower(trim(new.email))) then
    raise exception 'Only @aror.edu.pk university email addresses can register.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_university_email on auth.users;
create trigger enforce_university_email
  before insert or update of email on auth.users
  for each row execute function public.enforce_university_email();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_require boolean;
begin
  select require_admin_approval into v_require from public.app_settings where id = 1;

  insert into public.profiles (id, email, full_name, status)
  values (
    new.id,
    lower(new.email),
    left(coalesce(trim(new.raw_user_meta_data ->> 'full_name'), ''), 100),
    case when coalesce(v_require, true) then 'pending'::public.account_status
         else 'approved'::public.account_status end
  )
  on conflict (id) do nothing;

  insert into public.user_privacy (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- PROFILE GUARD: users may edit their own profile but never protected columns
-- -----------------------------------------------------------------------------
-- NOTE: deliberately SECURITY INVOKER so current_user reflects the real caller.
create or replace function public.protect_profile_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- service_role (server-side admin client) and SECURITY DEFINER RPCs run as
  -- a privileged role; only end users ("authenticated") are restricted here.
  if current_user = 'authenticated' then
    new.id := old.id;
    new.email := old.email;
    new.status := old.status;
    new.status_reason := old.status_reason;
    new.registration_completed := old.registration_completed;
    new.created_at := old.created_at;
    -- onboarding can be completed once, never reverted by the user
    new.onboarding_completed := old.onboarding_completed or new.onboarding_completed;
    -- the graduation year decides access, so changing it needs a new approval
    if old.status = 'approved' and old.onboarding_completed
       and new.graduation_year is distinct from old.graduation_year
       and not public.is_admin()
       and (select require_admin_approval from public.app_settings where id = 1) then
      new.status := 'pending';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_columns on public.profiles;
create trigger protect_profile_columns
  before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- -----------------------------------------------------------------------------
-- MESSAGE TRIGGER: keep conversation preview fresh
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.conversations
     set last_message_at = new.created_at,
         last_message_preview = left(new.body, 140),
         last_message_sender = new.sender_id
   where id = new.conversation_id;

  update public.conversation_participants
     set last_read_at = new.created_at
   where conversation_id = new.conversation_id and user_id = new.sender_id;
  return new;
end;
$$;

drop trigger if exists on_message_created on public.messages;
create trigger on_message_created
  after insert on public.messages
  for each row execute function public.handle_new_message();

-- -----------------------------------------------------------------------------
-- ALUMNI DIRECTORY VIEW
-- -----------------------------------------------------------------------------
-- Other users' profiles are only ever read through this view. It runs with the
-- owner's rights (so it can read profiles) and filters rows with auth.uid().
-- Members with community access see every other member's full profile,
-- including contact details. public.user_privacy is no longer used.
drop view if exists public.alumni_directory;
create view public.alumni_directory
with (security_barrier = true)
as
select
  p.id,
  p.full_name,
  p.avatar_url,
  p.batch_id,
  b.name as batch_name,
  b.slug as batch_slug,
  b.color as batch_color,
  p.degree,
  p.department,
  p.graduation_year,
  p.current_job,
  p.company,
  p.city,
  p.linkedin_url,
  p.bio,
  p.skills,
  p.email,
  p.contact_email,
  p.contact_phone,
  'everyone'::public.profile_visibility as profile_visibility, -- no longer configurable
  p.status,
  p.last_seen_at,
  p.created_at
from public.profiles p
left join public.batches b on b.id = p.batch_id
where p.onboarding_completed
  and (
    p.id = auth.uid()
    or public.is_admin()
    or (public.is_approved() and public.is_approved(p.id))
  );

-- -----------------------------------------------------------------------------
-- RPC: STATISTICS
-- -----------------------------------------------------------------------------
create or replace function public.get_platform_stats()
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  return json_build_object(
    'total_alumni', (select count(*) from public.profiles where onboarding_completed),
    'verified_alumni', (select count(*) from public.profiles where public.is_approved(id)),
    'batches', (select count(*) from public.batches where is_active),
    'pending_requests', (select count(*) from public.connection_requests where receiver_id = v_uid and status = 'pending'),
    'connections', (select count(*) from public.connection_requests
                    where status = 'accepted' and v_uid in (sender_id, receiver_id))
  );
end;
$$;

create or replace function public.get_batches_with_counts()
returns table (
  id uuid, name text, slug text, season text, year int, color text,
  description text, is_active boolean, member_count bigint
)
language sql
stable
security definer
set search_path = public
as $$
  select b.id, b.name, b.slug, b.season, b.year, b.color, b.description, b.is_active,
         (select count(*) from public.profiles p
           where p.batch_id = b.id and public.is_approved(p.id)) as member_count
  from public.batches b
  where auth.uid() is not null and (b.is_active or public.is_admin())
  order by b.year desc, case b.season when 'Fall' then 1 when 'Summer' then 2 when 'Spring' then 3 else 4 end;
$$;

create or replace function public.get_admin_stats()
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  return json_build_object(
    'total_users', (select count(*) from public.profiles),
    'onboarded', (select count(*) from public.profiles where onboarding_completed),
    'pending', (select count(*) from public.profiles where status = 'pending' and onboarding_completed),
    'approved', (select count(*) from public.profiles where status = 'approved'),
    'suspended', (select count(*) from public.profiles where status = 'suspended'),
    'rejected', (select count(*) from public.profiles where status = 'rejected'),
    'batches', (select count(*) from public.batches),
    'open_reports', (select count(*) from public.reports where status = 'open'),
    'connections', (select count(*) from public.connection_requests where status = 'accepted'),
    'messages', (select count(*) from public.messages)
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- RPC: CONNECTIONS
-- -----------------------------------------------------------------------------
create or replace function public.send_connection_request(p_receiver uuid, p_message text default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_existing public.connection_requests%rowtype;
  v_id uuid;
  v_name text;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  if p_receiver = v_uid then raise exception 'You cannot send a request to yourself'; end if;
  if not public.is_approved(v_uid) then raise exception 'Your account must be approved first'; end if;
  if not public.is_approved(p_receiver) then raise exception 'This alumni account is not available'; end if;
  if p_message is not null and char_length(p_message) > 300 then
    raise exception 'Message is too long (max 300 characters)';
  end if;
  -- receiver must be visible to the sender
  if not exists (select 1 from public.alumni_directory where id = p_receiver) then
    raise exception 'This alumni profile is not available';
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

  -- One chat request per day (Pakistan time). A single UPDATE, so two requests
  -- sent at the same moment cannot both pass.
  update public.profiles set last_request_on = (now() at time zone 'Asia/Karachi')::date
   where id = v_uid
     and last_request_on is distinct from (now() at time zone 'Asia/Karachi')::date;
  if not found then
    raise exception 'You can send only one chat request per day. Please try again tomorrow.';
  end if;

  if v_existing.id is not null then
    update public.connection_requests
       set sender_id = v_uid, receiver_id = p_receiver, status = 'pending',
           message = nullif(trim(p_message), ''), responded_at = null, created_at = now()
     where id = v_existing.id
    returning id into v_id;
  else
    insert into public.connection_requests (sender_id, receiver_id, message)
    values (v_uid, p_receiver, nullif(trim(p_message), ''))
    returning id into v_id;
  end if;

  select full_name into v_name from public.profiles where id = v_uid;
  insert into public.notifications (user_id, actor_id, type, title, body, link)
  values (p_receiver, v_uid, 'connection_request',
          coalesce(nullif(v_name, ''), 'An alumnus') || ' sent you a chat request',
          nullif(trim(p_message), ''), '/requests');
  return v_id;
end;
$$;

create or replace function public.respond_connection_request(p_request uuid, p_accept boolean)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_req public.connection_requests%rowtype;
  v_conv uuid;
  v_name text;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  select * into v_req from public.connection_requests where id = p_request for update;
  if not found or v_req.receiver_id <> v_uid then raise exception 'Request not found'; end if;
  if v_req.status <> 'pending' then raise exception 'This request was already handled'; end if;
  if p_accept and not public.is_approved(v_uid) then raise exception 'Your account must be approved first'; end if;

  update public.connection_requests
     set status = case when p_accept then 'accepted'::public.connection_status
                       else 'rejected'::public.connection_status end,
         responded_at = now()
   where id = p_request;

  select full_name into v_name from public.profiles where id = v_uid;

  if p_accept then
    insert into public.conversations (connection_id) values (p_request)
    on conflict (connection_id) do update set updated_at = now()
    returning id into v_conv;

    insert into public.conversation_participants (conversation_id, user_id)
    values (v_conv, v_req.sender_id), (v_conv, v_req.receiver_id)
    on conflict (conversation_id, user_id) do nothing;

    insert into public.notifications (user_id, actor_id, type, title, body, link)
    values (v_req.sender_id, v_uid, 'connection_accepted',
            coalesce(nullif(v_name, ''), 'An alumnus') || ' accepted your chat request',
            'You can now message each other privately.', '/messages/' || v_conv);
  else
    insert into public.notifications (user_id, actor_id, type, title, body, link)
    values (v_req.sender_id, v_uid, 'connection_rejected',
            'Your chat request was declined', null, '/alumni');
  end if;
  return v_conv;
end;
$$;

-- Sender cancels a pending request, or either side removes an accepted connection.
create or replace function public.cancel_connection(p_request uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_req public.connection_requests%rowtype;
begin
  select * into v_req from public.connection_requests where id = p_request for update;
  if not found or v_uid not in (v_req.sender_id, v_req.receiver_id) then
    raise exception 'Request not found';
  end if;
  if v_req.status = 'pending' and v_req.sender_id <> v_uid then
    raise exception 'Only the sender can cancel a pending request';
  end if;
  if v_req.status not in ('pending', 'accepted') then
    raise exception 'Nothing to cancel';
  end if;
  update public.connection_requests set status = 'cancelled', responded_at = now() where id = p_request;
end;
$$;

create or replace function public.get_connection_status(p_other uuid)
returns json
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select json_build_object(
      'id', cr.id, 'status', cr.status, 'sender_id', cr.sender_id, 'receiver_id', cr.receiver_id,
      'responded_at', cr.responded_at,
      'conversation_id', (select c.id from public.conversations c where c.connection_id = cr.id)
    )
    from public.connection_requests cr
    where least(cr.sender_id, cr.receiver_id) = least(auth.uid(), p_other)
      and greatest(cr.sender_id, cr.receiver_id) = greatest(auth.uid(), p_other)
  ), 'null'::json);
$$;

-- -----------------------------------------------------------------------------
-- RPC: MESSAGING
-- -----------------------------------------------------------------------------
create or replace function public.get_my_conversations()
returns table (
  conversation_id uuid,
  other_user_id uuid,
  other_full_name text,
  other_avatar_url text,
  other_last_seen_at timestamptz,
  last_message_at timestamptz,
  last_message_preview text,
  last_message_sender uuid,
  unread_count bigint,
  can_message boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    c.id,
    o.user_id,
    op.full_name,
    case when opr.show_avatar then op.avatar_url end,
    op.last_seen_at,
    c.last_message_at,
    c.last_message_preview,
    c.last_message_sender,
    (select count(*) from public.messages m
      where m.conversation_id = c.id and m.sender_id <> auth.uid() and m.created_at > me.last_read_at),
    public.can_message_in(c.id, auth.uid())
  from public.conversation_participants me
  join public.conversations c on c.id = me.conversation_id
  join public.conversation_participants o on o.conversation_id = c.id and o.user_id <> me.user_id
  join public.profiles op on op.id = o.user_id
  join public.user_privacy opr on opr.user_id = op.id
  where me.user_id = auth.uid()
  order by coalesce(c.last_message_at, c.created_at) desc;
$$;

create or replace function public.get_unread_message_count()
returns bigint
language sql
stable
security definer
set search_path = public
as $$
  select count(*)
  from public.conversation_participants me
  join public.messages m on m.conversation_id = me.conversation_id
  where me.user_id = auth.uid()
    and m.sender_id <> auth.uid()
    and m.created_at > me.last_read_at;
$$;

create or replace function public.mark_conversation_read(p_conversation uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.conversation_participants
     set last_read_at = now()
   where conversation_id = p_conversation and user_id = auth.uid();
$$;

create or replace function public.touch_last_seen()
returns void
language sql
security definer
set search_path = public
as $$
  update public.profiles set last_seen_at = now() where id = auth.uid();
$$;

-- -----------------------------------------------------------------------------
-- RPC: ADMINISTRATION
-- -----------------------------------------------------------------------------
create or replace function public.admin_set_user_status(
  p_user uuid, p_status public.account_status, p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old public.account_status;
  v_type text;
  v_title text;
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  if p_user = auth.uid() then raise exception 'You cannot change your own status'; end if;
  if public.is_admin(p_user) and not public.is_super_admin() then
    raise exception 'Only a super admin can change another admin''s status';
  end if;

  select status into v_old from public.profiles where id = p_user for update;
  if not found then raise exception 'User not found'; end if;

  update public.profiles
     set status = p_status, status_reason = nullif(trim(p_reason), '')
   where id = p_user;

  v_type := case
    when p_status = 'approved' and v_old = 'suspended' then 'account_reactivated'
    when p_status = 'approved' then 'account_approved'
    when p_status = 'rejected' then 'account_rejected'
    when p_status = 'suspended' then 'account_suspended'
    else null end;
  v_title := case v_type
    when 'account_reactivated' then 'Your account has been reactivated'
    when 'account_approved' then 'Welcome! Your alumni account has been approved'
    when 'account_rejected' then 'Your alumni verification was not approved'
    when 'account_suspended' then 'Your account has been suspended'
    else null end;

  if v_type is not null and v_old is distinct from p_status then
    insert into public.notifications (user_id, actor_id, type, title, body, link)
    values (p_user, auth.uid(), v_type, v_title, nullif(trim(p_reason), ''), '/dashboard');
  end if;
end;
$$;

create or replace function public.admin_set_role(p_user uuid, p_role public.admin_role)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_super_admin() then raise exception 'Super admin access required'; end if;
  if p_role is null then
    if p_user = auth.uid() then raise exception 'You cannot remove your own admin role'; end if;
    delete from public.admin_roles where user_id = p_user;
  else
    insert into public.admin_roles (user_id, role, granted_by)
    values (p_user, p_role, auth.uid())
    on conflict (user_id) do update set role = excluded.role, granted_by = excluded.granted_by;
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- ROW LEVEL SECURITY
-- -----------------------------------------------------------------------------
alter table public.app_settings enable row level security;
alter table public.batches enable row level security;
alter table public.profiles enable row level security;
alter table public.user_privacy enable row level security;
alter table public.admin_roles enable row level security;
alter table public.connection_requests enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_participants enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.reports enable row level security;
alter table public.auth_rate_limits enable row level security;

-- Drop existing policies so the file can be re-run safely
do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public' loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- app_settings
create policy "settings readable by signed-in users" on public.app_settings
  for select to authenticated using (true);
create policy "settings editable by admins" on public.app_settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- batches
create policy "active batches readable" on public.batches
  for select to authenticated using (is_active or public.is_admin());
create policy "admins insert batches" on public.batches
  for insert to authenticated with check (public.is_admin());
create policy "admins update batches" on public.batches
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins delete batches" on public.batches
  for delete to authenticated using (public.is_admin());

-- profiles: the raw table is only readable by its owner and admins.
-- Everyone else reads through the privacy-aware alumni_directory view.
create policy "own profile readable" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "own profile editable" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- user_privacy
create policy "own privacy readable" on public.user_privacy
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "own privacy editable" on public.user_privacy
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- admin_roles: users can see their own role, admins see all. Writes go through admin_set_role().
create policy "admin roles readable" on public.admin_roles
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- connection_requests: participants can read; writes go through RPCs.
create policy "participants read requests" on public.connection_requests
  for select to authenticated using (auth.uid() in (sender_id, receiver_id) or public.is_admin());

-- conversations
create policy "participants read conversations" on public.conversations
  for select to authenticated using (public.is_conversation_participant(id));

-- conversation_participants
create policy "participants read membership" on public.conversation_participants
  for select to authenticated using (public.is_conversation_participant(conversation_id));

-- messages: only participants can read; only participants of an active connection can send.
create policy "participants read messages" on public.messages
  for select to authenticated using (public.is_conversation_participant(conversation_id));
create policy "participants send messages" on public.messages
  for insert to authenticated
  with check (sender_id = auth.uid() and public.can_message_in(conversation_id));

-- notifications: own only. Created by SECURITY DEFINER functions.
create policy "own notifications readable" on public.notifications
  for select to authenticated using (user_id = auth.uid());
create policy "own notifications updatable" on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own notifications deletable" on public.notifications
  for delete to authenticated using (user_id = auth.uid());

-- reports
create policy "users create reports" on public.reports
  for insert to authenticated
  with check (reporter_id = auth.uid() and public.is_approved() and status = 'open');
create policy "reporter or admin reads reports" on public.reports
  for select to authenticated using (reporter_id = auth.uid() or public.is_admin());
create policy "admins update reports" on public.reports
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- auth_rate_limits: intentionally no policies (service role only).

-- -----------------------------------------------------------------------------
-- GRANTS
-- -----------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke all on public.alumni_directory from anon;
revoke all on public.auth_rate_limits from authenticated;
grant select on public.alumni_directory to authenticated;

-- Table access for signed-in users.
-- New Supabase projects no longer grant table privileges automatically, so
-- they are listed here. Row Level Security still decides which rows are visible.
grant usage on schema public to authenticated;
grant select on
  public.app_settings, public.batches, public.profiles, public.user_privacy,
  public.admin_roles, public.connection_requests, public.conversations,
  public.conversation_participants, public.messages, public.notifications,
  public.reports
to authenticated;
grant insert, update, delete on public.batches to authenticated;
grant update on public.app_settings to authenticated;
grant insert on public.messages to authenticated;
grant delete on public.notifications to authenticated;
grant insert, update on public.reports to authenticated;

-- Column-level restriction: authenticated users may only update these profile columns.
revoke update on public.profiles from authenticated;
grant update (full_name, avatar_url, batch_id, degree, department, graduation_year, current_job,
              company, city, linkedin_url, bio, skills, contact_email, contact_phone,
              onboarding_completed, last_seen_at)
  on public.profiles to authenticated;

revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;

revoke update on public.user_privacy from authenticated;
grant update (show_avatar, show_contact, show_workplace, show_linkedin, profile_visibility)
  on public.user_privacy to authenticated;

-- Functions: revoke from public/anon, grant to authenticated only.
revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.is_admin(uuid), public.is_super_admin(uuid), public.is_approved(uuid), public.my_batch_id(),
  public.are_connected(uuid, uuid), public.is_conversation_participant(uuid, uuid),
  public.can_message_in(uuid, uuid), public.is_university_email(text),
  public.get_platform_stats(), public.get_batches_with_counts(), public.get_admin_stats(),
  public.send_connection_request(uuid, text), public.respond_connection_request(uuid, boolean),
  public.cancel_connection(uuid), public.get_connection_status(uuid),
  public.get_my_conversations(), public.get_unread_message_count(),
  public.mark_conversation_read(uuid), public.touch_last_seen(),
  public.admin_set_user_status(uuid, public.account_status, text),
  public.admin_set_role(uuid, public.admin_role)
to authenticated;
-- trigger functions must stay executable by the auth service
grant execute on function public.enforce_university_email(), public.handle_new_user(),
  public.set_updated_at(), public.protect_profile_columns(), public.handle_new_message()
to supabase_auth_admin, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- REALTIME
-- -----------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['messages', 'notifications', 'connection_requests', 'conversation_participants'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- STORAGE: avatars bucket (public read, owner-only write in own folder)
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatar images are publicly readable" on storage.objects;
drop policy if exists "users upload own avatar" on storage.objects;
drop policy if exists "users update own avatar" on storage.objects;
drop policy if exists "users delete own avatar" on storage.objects;

create policy "avatar images are publicly readable" on storage.objects
  for select using (bucket_id = 'avatars');
create policy "users upload own avatar" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users update own avatar" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users delete own avatar" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- -----------------------------------------------------------------------------
-- SEED: initial batches
-- -----------------------------------------------------------------------------
insert into public.batches (name, slug, season, year, color, description) values
  ('Spring 2022', 'spring-2022', 'Spring', 2022, '#22C55E', 'Graduating class of Spring 2022.'),
  ('Fall 2022',   'fall-2022',   'Fall',   2022, '#F59E0B', 'Graduating class of Fall 2022.'),
  ('Fall 2023',   'fall-2023',   'Fall',   2023, '#8B5CF6', 'Graduating class of Fall 2023.'),
  ('Fall 2024',   'fall-2024',   'Fall',   2024, '#3B82F6', 'Graduating class of Fall 2024.')
on conflict (slug) do nothing;

-- -----------------------------------------------------------------------------
-- SERVER HELPERS CALLABLE WITH THE PUBLIC (ANON) KEY
-- These let the app run with only NEXT_PUBLIC_SUPABASE_URL + the anon /
-- publishable key; no service-role key is needed in the deployment.
-- -----------------------------------------------------------------------------

-- Rate limiting: read recent attempts (count + newest) inside a window.
create or replace function public.rate_limit_status(p_action text, p_key text, p_window_sec int)
returns table (attempts int, last_at timestamptz)
language sql stable security definer set search_path = public as $$
  select count(*)::int, max(created_at)
  from public.auth_rate_limits
  where action = p_action
    and key = lower(left(p_key, 320))
    and created_at >= now() - make_interval(secs => least(greatest(p_window_sec, 1), 86400));
$$;

-- Rate limiting: record one attempt (whitelisted actions only).
create or replace function public.rate_limit_record(p_action text, p_key text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_action not in ('login','login-ip','otp','otp-ip','otp-verify','reset','reset-ip','change-password') then
    raise exception 'unknown rate limit action';
  end if;
  insert into public.auth_rate_limits (action, key) values (p_action, lower(left(p_key, 320)));
  if random() < 0.05 then
    delete from public.auth_rate_limits where created_at < now() - interval '1 day';
  end if;
end;
$$;

-- Rate limiting: clear after success. Only the signed-in owner of the key
-- (their own email) can clear it, so attackers cannot reset their counters.
create or replace function public.rate_limit_clear(p_action text)
returns void
language plpgsql security definer set search_path = public as $$
declare v_email text;
begin
  if p_action not in ('login','otp-verify') then return; end if;
  select lower(email) into v_email from auth.users where id = auth.uid();
  if v_email is null then return; end if;
  delete from public.auth_rate_limits where action = p_action and key = v_email;
end;
$$;

-- Has this email already completed registration? (boolean only)
create or replace function public.email_registered(p_email text)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where lower(email) = lower(trim(p_email)) and registration_completed
  );
$$;

-- Finish registration for the signed-in user once the email is verified.
-- (The app sets the password first; skipping that step gains nothing, since
-- a verified user can always set one through "Forgot password".)
create or replace function public.complete_registration(p_full_name text default null)
returns void
language plpgsql security definer set search_path = public as $$
declare v_ok boolean;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select email_confirmed_at is not null into v_ok from auth.users where id = auth.uid();
  if not coalesce(v_ok, false) then
    raise exception 'email not verified';
  end if;
  update public.profiles
     set registration_completed = true,
         full_name = coalesce(nullif(left(trim(p_full_name), 120), ''), full_name)
   where id = auth.uid();
end;
$$;

-- Deployment health summary (no personal data).
create or replace function public.app_health()
returns jsonb
language sql stable security definer set search_path = public, storage as $$
  select jsonb_build_object(
    'schema', true,
    'batches', (select count(*) from public.batches),
    'admins', (select count(*) from public.admin_roles),
    'avatars_bucket', exists (select 1 from storage.buckets where id = 'avatars')
  );
$$;

revoke execute on function public.rate_limit_status(text, text, int), public.rate_limit_record(text, text),
  public.rate_limit_clear(text), public.email_registered(text), public.complete_registration(text),
  public.app_health() from public, anon;
grant execute on function public.rate_limit_status(text, text, int), public.rate_limit_record(text, text),
  public.email_registered(text), public.app_health() to anon, authenticated;
grant execute on function public.rate_limit_clear(text), public.complete_registration(text) to authenticated;
revoke execute on function public.rate_limit_clear(text), public.complete_registration(text) from anon;

-- Make PostgREST pick up the new functions immediately.
notify pgrst, 'reload schema';
