-- Adds patient-approved, time-limited doctor access for a completed visit.
create table if not exists public.patient_shares (
    id uuid primary key default gen_random_uuid(),
    patient_id uuid not null references public.users(id) on delete cascade,
    doctor_id uuid not null references public.users(id) on delete cascade,
    interview_id uuid not null unique references public.health_interviews(id) on delete cascade,
    granted_at timestamptz not null default now(),
    expires_at timestamptz not null,
    revoked_at timestamptz,
    constraint patient_shares_different_users check (patient_id <> doctor_id)
);

create index if not exists patient_shares_doctor_active_idx
    on public.patient_shares (doctor_id, expires_at)
    where revoked_at is null;

alter table public.patient_shares enable row level security;
