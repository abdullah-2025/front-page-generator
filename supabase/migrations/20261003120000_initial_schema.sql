-- ============================================================================
-- SZABIST Front Page Generator — Supabase Migration
-- Creates analytics/tracking tables with RLS and indexes.
-- Run this in the Supabase SQL Editor (Dashboard → SQL Editor → New Query).
-- ============================================================================

-- ─── 1. page_visits ─────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS page_visits (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_id  text        NOT NULL,
  route       text        NOT NULL,
  referrer    text,
  device_type text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- ─── 2. downloads ───────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS downloads (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_id          text,
  subject             text,
  semester            text,
  section             text,
  assignment_number   text,
  teacher_name        text,
  student_name        text,
  registration_number text,        -- stored truncated/masked (e.g. "231****")
  created_at          timestamptz NOT NULL DEFAULT now()
);

-- ─── 3. error_logs ──────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS error_logs (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source        text        NOT NULL CHECK (source IN ('frontend', 'backend')),
  error_message text        NOT NULL,
  stack_trace   text,
  input_params  jsonb,
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- ─── 4. gpa_calculations ───────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS gpa_calculations (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  mode           text NOT NULL CHECK (mode IN ('percentage', 'grade')),
  courses_count  integer NOT NULL,
  calculated_gpa numeric(3, 2) NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now()
);


-- ═══════════════════════════════════════════════════════════════════════════
-- ROW LEVEL SECURITY
-- ═══════════════════════════════════════════════════════════════════════════

-- Enable RLS on every table
ALTER TABLE page_visits      ENABLE ROW LEVEL SECURITY;
ALTER TABLE downloads        ENABLE ROW LEVEL SECURITY;
ALTER TABLE error_logs       ENABLE ROW LEVEL SECURITY;
ALTER TABLE gpa_calculations ENABLE ROW LEVEL SECURITY;

-- ─── Anonymous INSERT policies ──────────────────────────────────────────────
-- The anon key (used by the frontend and public tracking endpoints) may only
-- INSERT rows. SELECT / UPDATE / DELETE are denied by default once RLS is on.

CREATE POLICY "anon_insert_page_visits"
  ON page_visits FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "anon_insert_downloads"
  ON downloads FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "anon_insert_error_logs"
  ON error_logs FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "anon_insert_gpa_calculations"
  ON gpa_calculations FOR INSERT
  TO anon
  WITH CHECK (true);

-- ─── Notes on admin access ─────────────────────────────────────────────────
-- Admin reads are performed server-side using the Supabase service role key,
-- which bypasses RLS entirely. No additional SELECT policy is needed.
-- This is the most secure approach: the service role key never leaves the
-- backend, and even if someone obtains the anon key they cannot read data.


-- ═══════════════════════════════════════════════════════════════════════════
-- INDEXES
-- ═══════════════════════════════════════════════════════════════════════════

-- page_visits: dashboard queries group by date and route
CREATE INDEX idx_page_visits_created_at ON page_visits (created_at);
CREATE INDEX idx_page_visits_route      ON page_visits (route);
CREATE INDEX idx_page_visits_session    ON page_visits (session_id);

-- downloads: dashboard queries group by subject, semester; sort by recency
CREATE INDEX idx_downloads_created_at ON downloads (created_at);
CREATE INDEX idx_downloads_subject    ON downloads (subject);
CREATE INDEX idx_downloads_semester   ON downloads (semester);

-- error_logs: filter by source, sort by recency
CREATE INDEX idx_error_logs_created_at ON error_logs (created_at);
CREATE INDEX idx_error_logs_source     ON error_logs (source);

-- gpa_calculations: sort by recency
CREATE INDEX idx_gpa_calculations_created_at ON gpa_calculations (created_at);
