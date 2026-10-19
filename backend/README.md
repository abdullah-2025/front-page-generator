# Backend feedback setup

## Task front pages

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

Database regression checks are in `supabase/tests/feedback.sql`. Run them against
a local/test database after applying the migrations:

```sh
psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/feedback.sql
```
