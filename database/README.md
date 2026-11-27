# Supabase database setup

For a new project, run `schema.sql` in the Supabase SQL Editor first, then run
the files in `migrations/` in filename order. For an existing project, compare
the schema with its current tables before applying any SQL. These files change
database structure; they do not deploy the app or delete patient records.

The backend uses the Supabase service key. Keep it in `server/.env` locally or
in the backend service's secret environment settings. Never put it in `client`.
