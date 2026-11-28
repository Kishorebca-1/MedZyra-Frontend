# Supabase database setup

For a new project, run `schema.sql` in the Supabase SQL Editor first, then run
the files in `migrations/` in filename order. For an existing project, compare
the schema with its current tables before applying any SQL. These files change
database structure; they do not deploy the app or delete patient records.
To enable PDFs in an existing storage bucket, run
`migrations/20261128_enable_pdf_uploads.sql` in the Supabase SQL Editor.
To add separate patient and doctor profile tables and backfill existing users,
run `migrations/20261128_role_profiles.sql` after the PDF migration.
To enable Cloudinary-backed document storage metadata, run
`migrations/20261128_cloudinary_documents.sql` before configuring Cloudinary on the backend.

The backend uses the Supabase service key. Keep it in `server/.env` locally or
in the backend service's secret environment settings. Never put it in `client`.
