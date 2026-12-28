-- Community rules: full profiles for members, students wait until graduation,
-- one chat request per day.
alter table public.profiles add column if not exists last_request_on date;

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

notify pgrst, 'reload schema';

revoke all on public.alumni_directory from anon;
grant select on public.alumni_directory to authenticated;
