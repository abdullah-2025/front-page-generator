# SZABIST Cover Page Generator & GPA Calculator

Make a ready-to-print SZABIST cover page in seconds. Fill a short form and download a Word (`.docx`) file for an assignment, a group project or a lab task. A GPA calculator on the SZABIST grade scale is included.

**Live app:** https://szabist-front-page.vercel.app/

## Features

- **Assignment cover:** single student, assignment number, course and teacher details.
- **Project cover:** several group members on one cover.
- **Lab task cover:** task number 1–10, with the `(Lab)` suffix added to the subject.
- **GPA calculator:** semester GPA from marks, using the SZABIST grade scale.
- **Feedback:** a feedback form, rate-limited per visitor.
- **Admin dashboard** (`/admin`): visits, downloads, GPA usage, errors and feedback. Only the configured admin account can sign in, and the backend checks this on every request.

## Tech stack

| Part | Built with |
|---|---|
| Frontend | React 19, React Router, Create React App |
| Backend | Python, Flask, docxtpl (fills the Word templates) |
| Database & auth | Supabase (Postgres, Auth) |
| Hosting | Vercel (frontend and backend are separate projects) |

## Project structure

```
.
├── frontend/          React app (pages, forms, admin dashboard)
├── backend/           Flask API that renders the .docx files
│   └── templates/     Word templates for each cover type
├── supabase/
│   ├── migrations/    Database schema, in order
│   └── tests/         SQL regression checks
└── start.sh           Runs backend and frontend together for local development
```

## Run it locally

You need Python 3, Node.js with npm, and a Supabase project.

1. **Install dependencies**

   ```sh
   cd backend
   python3 -m venv .venv && source .venv/bin/activate
   pip install -r requirements.txt
   cd ../frontend
   npm ci
   cd ..
   ```

2. **Set up environment variables**

   ```sh
   cp backend/.env.example backend/.env
   ```

   Fill in every value in `backend/.env`. `start.sh` passes only the public values (Supabase URL, anon key, admin email) to the browser. The service-role key stays on the backend.

3. **Apply the database migrations** from `supabase/migrations/` to your Supabase project, in filename order (for example with `supabase db push`).

4. **Start both servers**

   ```sh
   ./start.sh
   ```

   - Frontend: http://localhost:3000
   - Backend: http://localhost:5001
   - Admin: http://localhost:3000/admin

   Analytics are never recorded in local development, even if your `.env` points at the production database.

## Tests

```sh
# Frontend
cd frontend && npm test

# Backend (from the repository root)
python3 -m unittest discover backend/tests
```

SQL checks for the database live in `supabase/tests/`. See the [backend README](backend/README.md) for how to run them.

## API

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/api/generate/assignment` | Assignment cover (`.docx`) |
| `POST` | `/api/generate/project` | Group project cover (`.docx`) |
| `POST` | `/api/generate/task` | Lab task cover (`.docx`) |
| `POST` | `/api/feedback` | Submit feedback (rate-limited) |
| `GET` | `/api/health` | Health check |
| `GET` | `/api/admin/*` | Admin data (admin sign-in required) |

## Deployment

The frontend and backend deploy as two Vercel projects: `frontend/` and `backend/`. Set each project's environment variables using the names in its `.env.example` file. Before you deploy a backend change that needs a new migration, apply that migration first.

The [backend README](backend/README.md) covers CORS (`ALLOWED_ORIGINS`), production-only analytics, migration order and rate limiting.

## Contributing

Issues and pull requests are welcome. Before opening a PR, make sure the frontend tests, the backend tests and `npm run build` all pass.
