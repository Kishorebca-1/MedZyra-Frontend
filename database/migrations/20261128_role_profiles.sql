-- Separate patient and doctor profile records while retaining public.users as
-- the shared account/auth identity referenced by visits and other app data.
begin;

create table if not exists public.patient_profiles (
    user_id uuid primary key references public.users(id) on delete cascade,
    date_of_birth date,
    gender text,
    blood_group text,
    city text,
    emergency_contact text,
    created_at timestamptz not null default now()
);

alter table public.patient_profiles add column if not exists date_of_birth date;
alter table public.patient_profiles add column if not exists gender text;
alter table public.patient_profiles add column if not exists blood_group text;
alter table public.patient_profiles add column if not exists city text;
alter table public.patient_profiles add column if not exists emergency_contact text;

create table if not exists public.doctor_profiles (
    user_id uuid primary key references public.users(id) on delete cascade,
    specialty text,
    license_number text,
    clinic_name text,
    room_number text,
    created_at timestamptz not null default now()
);

-- Preserve the selected role for older Google registrations that only stored
-- it in Supabase Auth metadata, then backfill each user's matching profile.
update public.users as u
set role = (a.raw_user_meta_data ->> 'role')
from auth.users as a
where a.id = u.auth_user_id
  and a.raw_user_meta_data ->> 'role' in ('patient', 'doctor')
  and u.role is distinct from (a.raw_user_meta_data ->> 'role');

insert into public.patient_profiles as existing (user_id, date_of_birth, gender, blood_group, city, emergency_contact)
select id, date_of_birth, gender, blood_group, city, emergency_contact
from public.users where role = 'patient'
on conflict (user_id) do update set
    date_of_birth = coalesce(existing.date_of_birth, excluded.date_of_birth),
    gender = coalesce(existing.gender, excluded.gender),
    blood_group = coalesce(existing.blood_group, excluded.blood_group),
    city = coalesce(existing.city, excluded.city),
    emergency_contact = coalesce(existing.emergency_contact, excluded.emergency_contact);

insert into public.doctor_profiles as existing (user_id, specialty, license_number, clinic_name, room_number)
select
    u.id,
    a.raw_user_meta_data ->> 'specialty',
    a.raw_user_meta_data ->> 'license_number',
    a.raw_user_meta_data ->> 'clinic_name',
    a.raw_user_meta_data ->> 'room_number'
from public.users as u
left join auth.users as a on a.id = u.auth_user_id
where u.role = 'doctor'
on conflict (user_id) do update set
    specialty = coalesce(existing.specialty, excluded.specialty),
    license_number = coalesce(existing.license_number, excluded.license_number),
    clinic_name = coalesce(existing.clinic_name, excluded.clinic_name),
    room_number = coalesce(existing.room_number, excluded.room_number);

alter table public.patient_profiles enable row level security;
alter table public.doctor_profiles enable row level security;

notify pgrst, 'reload schema';
commit;
