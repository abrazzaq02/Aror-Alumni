-- Verified members may open the profile of every verified student and alumnus.
-- Still private: a student's email, phone and registration number (owner and
-- admins only), and chat (alumni only). Safe to run more than once.

create or replace view public.alumni_directory with (security_barrier = true) as
select
  p.id, p.full_name, p.avatar_url, p.batch_id,
  b.name as batch_name, b.slug as batch_slug, b.color as batch_color,
  p.degree, p.department, p.graduation_year,
  p.current_job, p.company, p.city, p.linkedin_url, p.bio, p.skills,
  -- contact details: the owner and admins; alumni also see those of other alumni
  case when p.id = auth.uid() or v.admin or (v.alumni and p.academic_status = 'alumni') then p.email end as email,
  case when p.id = auth.uid() or v.admin or (v.alumni and p.academic_status = 'alumni') then p.contact_email end as contact_email,
  case when p.id = auth.uid() or v.admin or (v.alumni and p.academic_status = 'alumni') then p.contact_phone end as contact_phone,
  p.status, p.last_seen_at, p.created_at,
  p.department_id, d.faculty_id, f.name as faculty, d.duration_years,
  b.year as enrollment_year,
  case when p.academic_status = 'graduation_eligible' and p.id is distinct from auth.uid() and not v.admin
       then 'active' else p.academic_status end as academic_status,
  p.academic_year,
  p.expected_graduation_date, p.graduation_date,
  case when p.id = auth.uid() or v.admin then p.registration_number end as registration_number
from public.profiles p
cross join (select public.is_admin() as admin, public.is_alumni() as alumni, public.is_verified() as verified) v
left join public.batches b on b.id = p.batch_id
left join public.departments d on d.id = p.department_id
left join public.faculties f on f.id = d.faculty_id
where p.onboarding_completed
  and (p.id = auth.uid() or v.admin
       or (v.verified and p.status = 'approved' and p.academic_status in ('active', 'graduation_eligible', 'alumni')));

revoke all on public.alumni_directory from anon;
grant select on public.alumni_directory to authenticated;

-- Everyone a member can find can now be opened, so results carry no "can_open".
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
        to_jsonb(hits) - 'total' - 'rank' order by rank, full_name, id), '[]'))
    from hits
  );
end;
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
    'open_profiles', true,
    'graduation_job', v_job,
    'batches', (select count(*) from public.batches),
    'admins', (select count(*) from public.admin_roles),
    'avatars_bucket', exists (select 1 from storage.buckets where id = 'avatars'));
end;
$$;

notify pgrst, 'reload schema';
