-- Live, per-visit consultation state shared by doctor and patient dashboards.
alter table public.patient_shares
  add column if not exists queue_status text not null default 'waiting',
  add column if not exists consultation_started_at timestamptz,
  add column if not exists consultation_ended_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'patient_shares_queue_status_check'
      and conrelid = 'public.patient_shares'::regclass
  ) then
    alter table public.patient_shares
      add constraint patient_shares_queue_status_check
      check (queue_status in ('waiting', 'in_consultation', 'completed'));
  end if;
end $$;

create index if not exists patient_shares_doctor_queue_idx
  on public.patient_shares (doctor_id, granted_at, id)
  where revoked_at is null and queue_status in ('waiting', 'in_consultation');

create or replace function public.start_doctor_consultation(p_doctor_id uuid, p_share_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_share public.patient_shares%rowtype;
  v_active_id uuid;
  v_first_waiting_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_doctor_id::text, 0));

  if not exists (select 1 from public.users where id = p_doctor_id and role = 'doctor') then
    raise exception 'Doctor account required.';
  end if;

  select id into v_active_id
  from public.patient_shares
  where doctor_id = p_doctor_id
    and revoked_at is null
    and expires_at > now()
    and queue_status = 'in_consultation'
  limit 1;

  if v_active_id is not null then
    raise exception 'End the current consultation before starting another.';
  end if;

  select id into v_first_waiting_id
  from public.patient_shares
  where doctor_id = p_doctor_id
    and revoked_at is null
    and expires_at > now()
    and queue_status = 'waiting'
  order by granted_at asc, id asc
  limit 1;

  if v_first_waiting_id is distinct from p_share_id then
    raise exception 'Start the next waiting patient in queue order.';
  end if;

  update public.patient_shares
  set queue_status = 'in_consultation',
      consultation_started_at = now(),
      consultation_ended_at = null
  where id = p_share_id
    and doctor_id = p_doctor_id
    and revoked_at is null
    and expires_at > now()
    and queue_status = 'waiting'
  returning * into v_share;

  if not found then
    raise exception 'This visit is not waiting in the active queue.';
  end if;

  return to_jsonb(v_share);
end;
$$;

create or replace function public.end_doctor_consultation(p_doctor_id uuid, p_share_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_share public.patient_shares%rowtype;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_doctor_id::text, 0));

  if not exists (select 1 from public.users where id = p_doctor_id and role = 'doctor') then
    raise exception 'Doctor account required.';
  end if;

  update public.patient_shares
  set queue_status = 'completed',
      consultation_ended_at = now()
  where id = p_share_id
    and doctor_id = p_doctor_id
    and revoked_at is null
    and queue_status = 'in_consultation'
  returning * into v_share;

  if not found then
    raise exception 'This visit does not have an active consultation.';
  end if;

  return to_jsonb(v_share);
end;
$$;

revoke all on function public.start_doctor_consultation(uuid, uuid) from public, anon, authenticated;
revoke all on function public.end_doctor_consultation(uuid, uuid) from public, anon, authenticated;
grant execute on function public.start_doctor_consultation(uuid, uuid) to service_role;
grant execute on function public.end_doctor_consultation(uuid, uuid) to service_role;

notify pgrst, 'reload schema';
