-- Addresses outside @aror.edu.pk that may have an account, for admin-only logins.
-- No client can read or write this list; add rows in the SQL editor.
create table if not exists public.email_exceptions (
  email text primary key check (email = lower(trim(email))),
  created_at timestamptz not null default now()
);
alter table public.email_exceptions enable row level security;
revoke all on public.email_exceptions from anon, authenticated;

-- The trigger on auth.users now decides which addresses are allowed.
alter table public.profiles drop constraint if exists profiles_email_check;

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
