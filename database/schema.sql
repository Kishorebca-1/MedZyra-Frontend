-- MedZyra database schema for Supabase.
-- Run this in the Supabase SQL Editor for a new project.
-- The backend uses SUPABASE_SECRET_KEY; keep it server-side and never expose it in the browser.

create extension if not exists pgcrypto;

-- Application users are linked to Supabase Auth users created by the backend.
create table if not exists public.users (
    id uuid primary key default gen_random_uuid(),
    auth_user_id uuid not null unique references auth.users(id) on delete cascade,
    full_name text not null,
    role text not null default 'patient' check (role in ('patient', 'doctor', 'admin')),
    phone text unique,
    email text unique,
    date_of_birth date,
    gender text,
    blood_group text,
    city text,
    emergency_contact text,
    terms_accepted boolean not null default false,
    created_at timestamptz not null default now(),
    constraint users_phone_e164 check (phone is null or phone ~ '^[+][1-9][0-9]{7,14}$')
);

create table if not exists public.health_profiles (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null unique references public.users(id) on delete cascade,
    height_cm numeric(5,2),
    weight_kg numeric(6,2),
    allergies text,
    smoking text,
    drinking text,
    exercise text,
    chronic_conditions text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint health_profiles_height_range check (height_cm is null or height_cm between 30 and 250),
    constraint health_profiles_weight_range check (weight_kg is null or weight_kg between 2 and 400)
);

create table if not exists public.patient_profiles (
    user_id uuid primary key references public.users(id) on delete cascade,
    date_of_birth date,
    gender text,
    blood_group text,
    city text,
    emergency_contact text,
    created_at timestamptz not null default now()
);

create table if not exists public.doctor_profiles (
    user_id uuid primary key references public.users(id) on delete cascade,
    specialty text,
    license_number text,
    clinic_name text,
    room_number text,
    created_at timestamptz not null default now()
);

-- Email OTPs are hashed in the backend. This table is private to the server.
create table if not exists public.email_otps (
    id uuid primary key default gen_random_uuid(),
    email text not null,
    otp_hash text not null,
    expires_at timestamptz not null,
    attempts integer not null default 0 check (attempts >= 0),
    created_at timestamptz not null default now()
);

create index if not exists email_otps_email_created_idx
    on public.email_otps (email, created_at desc);

create table if not exists public.health_interviews (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users(id) on delete cascade,
    language text not null default 'en' check (language in ('en', 'hi', 'bn', 'ne')),
    status text not null default 'active'
        check (status in ('active', 'completed')),
    current_question text,
    created_at timestamptz not null default now(),
    completed_at timestamptz
);

create index if not exists health_interviews_user_created_idx
    on public.health_interviews (user_id, created_at desc);

create table if not exists public.health_interview_answers (
    id uuid primary key default gen_random_uuid(),
    interview_id uuid not null references public.health_interviews(id) on delete cascade,
    question_id text not null,
    question_text text not null,
    answer text not null,
    created_at timestamptz not null default now()
);

create index if not exists health_interview_answers_interview_created_idx
    on public.health_interview_answers (interview_id, created_at asc);

create table if not exists public.health_assessments (
    id uuid primary key default gen_random_uuid(),
    interview_id uuid not null unique references public.health_interviews(id) on delete cascade,
    summary text not null,
    possible_conditions jsonb not null default '[]'::jsonb,
    recommended_doctor text,
    next_step text,
    created_at timestamptz not null default now()
);

create table if not exists public.documents (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users(id) on delete cascade,
    file_name text not null,
    file_type text not null,
    file_size bigint not null check (file_size >= 0),
    file_path text not null unique,
    storage_provider text not null default 'supabase' check (storage_provider in ('supabase', 'cloudinary')),
    cloudinary_asset_id text,
    cloudinary_public_id text,
    cloudinary_resource_type text,
    cloudinary_format text,
    status text not null default 'uploaded' check (status in ('uploaded', 'analyzed')),
    uploaded_at timestamptz not null default now()
);

create index if not exists documents_user_uploaded_idx
    on public.documents (user_id, uploaded_at desc);

create table if not exists public.document_analysis (
    id uuid primary key default gen_random_uuid(),
    document_id uuid not null unique references public.documents(id) on delete cascade,
    extracted_text text,
    document_type text,
    -- Kept as text because the AI may return values such as "Not mentioned".
    document_date text,
    overview text,
    diagnosis text,
    medicines text,
    investigations text,
    tests text,
    summary text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- Patient-approved, time-limited access for a single doctor and visit.
create table if not exists public.patient_shares (
    id uuid primary key default gen_random_uuid(),
    patient_id uuid not null references public.users(id) on delete cascade,
    doctor_id uuid not null references public.users(id) on delete cascade,
    interview_id uuid not null unique references public.health_interviews(id) on delete cascade,
    granted_at timestamptz not null default now(),
    expires_at timestamptz not null,
    revoked_at timestamptz,
    queue_status text not null default 'waiting'
        check (queue_status in ('waiting', 'in_consultation', 'completed')),
    consultation_started_at timestamptz,
    consultation_ended_at timestamptz,
    constraint patient_shares_different_users check (patient_id <> doctor_id)
);

create index if not exists patient_shares_doctor_active_idx
    on public.patient_shares (doctor_id, expires_at)
    where revoked_at is null;

-- The application server uses the Supabase secret key and accesses these tables
-- on behalf of authenticated users. Do not create anon/authenticated policies
-- unless you intentionally add direct browser-to-database access.
alter table public.users enable row level security;
alter table public.health_profiles enable row level security;
alter table public.patient_profiles enable row level security;
alter table public.doctor_profiles enable row level security;
alter table public.email_otps enable row level security;
alter table public.health_interviews enable row level security;
alter table public.health_interview_answers enable row level security;
alter table public.health_assessments enable row level security;
alter table public.documents enable row level security;
alter table public.document_analysis enable row level security;
alter table public.patient_shares enable row level security;

-- Private object bucket used by controllers/document.controller.js.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
    'medical-documents',
    'medical-documents',
    false,
    10485760,
    array['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update set
    name = excluded.name,
    public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;
