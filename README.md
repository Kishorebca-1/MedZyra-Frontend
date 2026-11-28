# MedZyra

MedZyra is a React 19 and Vite patient/doctor web app with an Express API and
Supabase data storage.

## Project structure

```text
client/       React app, Vite configuration, and frontend environment template
server/       Express API, service code, OCR language data, and backend template
database/     Supabase schema and ordered SQL migrations
render.yaml   Optional Render Blueprint for the client and API services
```

## Run locally

Use Node.js 22.3 or newer. Copy `client/.env.example` to `client/.env` and
`server/.env.example` to `server/.env`, then fill in the required server values.
Keep all secrets in `server/.env`; only public browser values belong in the
client environment.

In two terminals, run:

```sh
cd server
npm ci
npm run dev
```

```sh
cd client
npm ci
npm run dev
```

The client opens at `http://localhost:5173` and proxies API requests to
`http://localhost:5000`. The API health check is `http://localhost:5000/health`.

## Prepare for hosting

Build the client with `cd client && npm ci && npm run build`. Start the API with
`cd server && npm ci && npm start`. The root `render.yaml` describes a Render
static site and API service; set the prompted values in the hosting dashboard,
including the API origin for `VITE_API_BASE_URL` and the client URL for
`FRONTEND_URL`.

Apply `database/schema.sql` and then the SQL migrations as described in
`database/README.md`. Medical documents may be JPG, PNG, WEBP, or PDF (up to 10 MB;
the first 10 pages of a PDF are analyzed). Database schema changes should be reviewed against the
target Supabase project before applying them.

No deployment is performed by these local build or setup steps.
