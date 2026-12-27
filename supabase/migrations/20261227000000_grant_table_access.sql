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

notify pgrst, 'reload schema';
