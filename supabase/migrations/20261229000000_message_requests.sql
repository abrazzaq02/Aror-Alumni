-- Message requests: enrolled students may write to alumni, and alumni to each
-- other. Nothing opens until the receiver accepts; the request text then becomes
-- the first message. Students cannot message students, and alumni do not write
-- to students first. Safe to run more than once.

-- Who may use chat at all: verified members who are enrolled or graduated.
create or replace function public.can_chat(p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles
                  where id = p_user and status = 'approved' and onboarding_completed
                    and academic_status in ('active', 'graduation_eligible', 'alumni'));
$$;

-- A chat always has at least one alumnus in it.
create or replace function public.can_chat_pair(p_a uuid, p_b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.can_chat(p_a) and public.can_chat(p_b)
     and (public.is_alumni(p_a) or public.is_alumni(p_b))
     and not public.is_blocked_pair(p_a, p_b);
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
      and public.can_chat_pair(cr.sender_id, cr.receiver_id)
  );
$$;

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
  if not public.can_chat(v_uid) then raise exception 'Messages are for verified students and alumni'; end if;
  if not public.is_alumni(p_receiver) or public.is_blocked_pair(v_uid, p_receiver) then
    raise exception 'You can send message requests to alumni only, and this person is not available';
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
      raise exception 'This person already sent you a request. Check your message requests.';
    elsif v_existing.status = 'rejected' and v_existing.sender_id = v_uid
          and v_existing.responded_at > now() - interval '30 days' then
      raise exception 'Your previous request was declined. You can try again after 30 days.';
    end if;
  end if;

  -- One request per day. A single UPDATE, so two requests sent at the same
  -- moment cannot both pass.
  update public.profiles set last_request_on = public.university_today()
   where id = v_uid and last_request_on is distinct from public.university_today();
  if not found then
    raise exception 'You can send only one message request per day. Please try again tomorrow.';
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
          coalesce(nullif(v_name, ''), 'A member') || ' sent you a message request',
          nullif(trim(p_message), ''), '/requests');
  return v_id;
end;
$$;

create or replace function public.respond_connection_request(p_request uuid, p_accept boolean)
returns uuid language plpgsql security definer set search_path = public as $$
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
  if p_accept and not public.can_chat_pair(v_req.sender_id, v_uid) then
    raise exception 'This person is no longer available for chat';
  end if;

  update public.connection_requests
     set status = case when p_accept then 'accepted'::public.connection_status
                       else 'rejected'::public.connection_status end,
         responded_at = now()
   where id = p_request;
  if not p_accept then return null; end if;

  insert into public.conversations (connection_id) values (p_request)
  on conflict (connection_id) do update set updated_at = now()
  returning id into v_conv;
  insert into public.conversation_participants (conversation_id, user_id)
  values (v_conv, v_req.sender_id), (v_conv, v_req.receiver_id)
  on conflict (conversation_id, user_id) do nothing;

  -- The request text opens the chat, with the time it was really sent.
  if v_req.message is not null then
    insert into public.messages (conversation_id, sender_id, body, created_at)
    values (v_conv, v_req.sender_id, v_req.message, v_req.created_at);
  end if;
  update public.conversation_participants set last_read_at = now()
   where conversation_id = v_conv and user_id = v_uid;

  select full_name into v_name from public.profiles where id = v_uid;
  insert into public.notifications (user_id, actor_id, type, title, body, link)
  values (v_req.sender_id, v_uid, 'connection_accepted',
          coalesce(nullif(v_name, ''), 'A member') || ' accepted your message request',
          'You can now message each other.', '/messages/' || v_conv);
  return v_conv;
end;
$$;

create or replace function public.set_user_block(p_user uuid, p_block boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if not public.can_chat(v_uid) then raise exception 'Not allowed'; end if;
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
  -- Only respond_connection_request() adds a message for somebody else.
  if new.sender_id is distinct from auth.uid() then return new; end if;
  new.created_at := now(); -- never trust a client timestamp
  new.updated_at := now();
  if (select count(*) from public.messages
       where sender_id = new.sender_id and created_at > now() - interval '1 minute') >= 30 then
    raise exception 'You are sending messages too quickly. Please wait a moment.';
  end if;
  return new;
end;
$$;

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
     set last_read_at = greatest(last_read_at, new.created_at)
   where conversation_id = new.conversation_id and user_id = new.sender_id;

  -- One unread notification per conversation, without the message text.
  select coalesce(nullif(full_name, ''), 'A member') into v_name from public.profiles where id = new.sender_id;
  insert into public.notifications (user_id, actor_id, type, title, link)
  select cp.user_id, new.sender_id, 'new_message', 'New message from ' || v_name, v_link
    from public.conversation_participants cp
   where cp.conversation_id = new.conversation_id and cp.user_id <> new.sender_id
     and cp.user_id is distinct from auth.uid()
     and not exists (select 1 from public.notifications n
                      where n.user_id = cp.user_id and n.type = 'new_message' and n.link = v_link and n.read_at is null);
  return new;
end;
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
  where me.user_id = auth.uid() and public.can_chat()
  order by coalesce(c.last_message_at, c.created_at) desc;
$$;

-- Presence ("online") for members who can chat; each chat channel for its two people only.
create or replace function public.can_use_channel(p_topic text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.can_chat() and case
    when p_topic = 'online-users' then true
    when p_topic ~ '^chat-[0-9a-f-]{36}$' then public.is_conversation_participant(substr(p_topic, 6)::uuid)
    else false end;
$$;

drop policy if exists "participants read conversations" on public.conversations;
create policy "participants read conversations" on public.conversations
  for select to authenticated using ((select public.can_chat()) and public.is_conversation_participant(id));
drop policy if exists "participants read membership" on public.conversation_participants;
create policy "participants read membership" on public.conversation_participants
  for select to authenticated using ((select public.can_chat()) and public.is_conversation_participant(conversation_id));
drop policy if exists "participants read messages" on public.messages;
create policy "participants read messages" on public.messages
  for select to authenticated using ((select public.can_chat()) and public.is_conversation_participant(conversation_id));

revoke execute on function public.can_chat(uuid), public.can_chat_pair(uuid, uuid) from public, anon, authenticated;
grant execute on function public.can_chat(uuid) to authenticated;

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
    'open_profiles', true,
    'message_requests', true,
    'graduation_job', v_job,
    'batches', (select count(*) from public.batches),
    'admins', (select count(*) from public.admin_roles),
    'avatars_bucket', exists (select 1 from storage.buckets where id = 'avatars'));
end;
$$;

notify pgrst, 'reload schema';
