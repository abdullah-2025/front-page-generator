# Backend feedback setup

## Task cover pages

Rebuild the single-student template with `python3 backend/create_task_template.py`
from the repository root. `POST /api/generate/task` accepts the existing
single-student cover fields with `taskNumber` (1–10) instead of
`assignmentNumber`. It returns `<registration>_Task_<number>.docx`, uses `03`
marks, and adds exactly one `(Lab)` suffix to the subject.

Before deploying Task generation, apply
`supabase/migrations/20261019130000_add_task_download_document_type.sql` after
the existing download-type migration. Task numbers are stored in the existing
`downloads.assignment_number` column with `document_type = 'task'`.
Run `supabase/tests/download_document_type.sql` against a local/test database
to check the supported types and the historical assignment default. Database
fixture changes roll back.

## Local environment

Create `backend/.env` from `backend/.env.example` and replace every placeholder.
`./start.sh` uses that file for both processes and only exposes `SUPABASE_URL`,
`SUPABASE_ANON_KEY`, and `ADMIN_EMAIL` to the browser under Create React App's
required `REACT_APP_` names. It never exposes `SUPABASE_SERVICE_ROLE_KEY`.

You can instead create `frontend/.env` from `frontend/.env.example` when running
the frontend by itself. Environment values are embedded at frontend startup or
build time, so restart `npm start` after changing them and rebuild/redeploy after
changing hosted environment variables.

For hosted deployments, configure the backend and frontend environments
separately using the exact names in their respective `.env.example` files.

## Allowed origins (CORS)

Browsers may call the API only from origins listed in `ALLOWED_ORIGINS`
(comma-separated, exact `scheme://host[:port]`; wildcards and paths are rejected
and logged). Set it on the hosted backend to the production frontend URL
**before** deploying a backend that includes this setting: if it is empty in
production, every other site, including the frontend, is blocked and an error is
logged at startup. Locally, leave it empty to allow `http://localhost:3000` and
`http://127.0.0.1:3000`. Requests without an `Origin` header (curl, server-side
calls) are not affected; CORS is a browser rule, not authentication.

## Production-only visit, GPA, and download tracking

Document generation and GPA calculations work in every environment, but inserts into
Supabase `downloads`, `page_visits`, and `gpa_calculations` are production-only. Both unique
visitor and page-view counts use `page_visits`. The backend determines the
environment at request time using these rules:

- On Vercel, `VERCEL_ENV=production` enables visit, GPA, and download tracking.
- Vercel `preview` and `development` deployments do not track these events.
- Outside Vercel, `APP_ENV=production` enables tracking. Missing, development,
  or unrecognised values keep tracking disabled.
- `VERCEL_ENV` takes precedence over `APP_ENV`, so a preview cannot be made to
  write analytics by an inherited `APP_ENV=production` value.

Vercel provides `VERCEL_ENV` at build and runtime with `production`, `preview`,
or `development` values. In the backend Vercel project, keep **Enable access to
System Environment Variables** selected under Settings → Environment Variables.
If system variables are intentionally disabled, set `APP_ENV=production` only
for the Production environment and leave it unset for Preview and Development.

The repository `start.sh` explicitly runs the backend with development values,
so local visits, GPA calculations, and downloads never write those analytics even when local Supabase
credentials point at the production project. The frontend also skips visit and GPA tracking requests
in development and on localhost or loopback hosts, including when a local frontend
points at the production API or serves a production build. Tracking is non-blocking:
generation and download behavior does not depend on Supabase availability.

### Visit analytics deployment

Apply `supabase/migrations/20261022120000_visit_analytics.sql` before deploying
the backend version that calls the `visit_summary` and `visit_analytics` RPCs.
The migration only creates service-role-only aggregate functions: it does not
update, delete, or reset any `page_visits` records. The functions calculate
unique sessions, total page views, daily visits, and route popularity inside
Postgres, so Supabase's per-request row limit does not affect the results.

Safe production order:

1. Apply the migration with `supabase db push` for the linked project, or paste
   the complete migration into the Supabase SQL Editor and run it once.
2. Verify `select public.visit_summary();` returns the current totals.
3. Deploy the backend.
4. Refresh the admin dashboard and compare its unique/page-view totals with the
   RPC result.

The backend has a paginated compatibility fallback if it is deployed before
PostgREST sees the new functions. That fallback remains accurate above 1,000
rows, but the RPC migration should still be applied first because database-side
aggregation is the scalable production path.

Apply `supabase/migrations/20261010120000_feedback_stats_and_rate_limit.sql`
after the feedback table migration and **before deploying this backend**. It
adds service-role-only RPCs for full-table statistics and shared rate limiting,
and removes direct anonymous/authenticated feedback inserts. The frontend
already submits through `/api/feedback`.

Each IP can make five feedback attempts per ten-minute window. Further attempts
receive JSON HTTP 429 with `Retry-After`. If the limiter is unavailable (including
an unapplied migration), submissions return HTTP 503 without writing feedback.
The database stores SHA-256 address hashes and expires inactive buckets on the
next submission. Limits are shared across workers and serverless instances.

The limiter uses Flask's `request.remote_addr`. For a backend behind trusted
reverse proxies, set `TRUSTED_PROXY_HOPS` to the actual number of proxies adding
`X-Forwarded-For`, and block direct access to the backend. Leave it at `0` for
direct connections. A wrong proxy count can group visitors under one address or
allow spoofed addresses.

Run from the repository root after installing `backend/requirements.txt`:

```sh
python3 -m unittest discover backend/tests
python3 -m pytest backend/tests  # requires pytest
```

Both commands execute the same backend regression tests; no `PYTHONPATH` override
is needed. Database calls are mocked in these unit tests.

Database regression checks are in `supabase/tests/feedback.sql` and
`supabase/tests/visit_analytics.sql`. Run them against a local/test database
after applying the migrations:

```sh
psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/feedback.sql
psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/visit_analytics.sql
```

The visit analytics check inserts 1,939 fixture rows representing 775 sessions,
verifies all aggregates, and rolls the transaction back.
