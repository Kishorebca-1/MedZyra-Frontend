-- Add Cloudinary metadata while retaining Supabase Storage support for existing files.
begin;

alter table public.documents
    add column if not exists storage_provider text not null default 'supabase';
alter table public.documents add column if not exists cloudinary_asset_id text;
alter table public.documents add column if not exists cloudinary_public_id text;
alter table public.documents add column if not exists cloudinary_resource_type text;
alter table public.documents add column if not exists cloudinary_format text;

do $$
begin
    if not exists (
        select 1
        from pg_constraint
        where conname = 'documents_storage_provider_check'
          and conrelid = 'public.documents'::regclass
    ) then
        alter table public.documents
            add constraint documents_storage_provider_check
            check (storage_provider in ('supabase', 'cloudinary'));
    end if;
end $$;

create unique index if not exists documents_cloudinary_asset_id_unique
    on public.documents (cloudinary_asset_id)
    where cloudinary_asset_id is not null;

notify pgrst, 'reload schema';
commit;
