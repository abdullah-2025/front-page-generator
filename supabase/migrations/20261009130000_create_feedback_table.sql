-- ============================================================================
-- SZABIST Front Page Generator — Feedback System Migration
-- Creates user_feedback table with RLS, public anon insert policy, and indexes.
-- Run this in the Supabase SQL Editor (Dashboard → SQL Editor → New Query).
-- ============================================================================

-- ─── 1. user_feedback table ──────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS user_feedback (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  rating      integer     NOT NULL CHECK (rating >= 1 AND rating <= 5),
  message     text        NOT NULL,
  feature     text        NOT NULL DEFAULT 'general',
  user_name   text,
  user_email  text,
  page_route  text,
  session_id  text,
  device_type text,
  status      text        NOT NULL DEFAULT 'unread' CHECK (status IN ('unread', 'reviewed', 'archived')),
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- ═══════════════════════════════════════════════════════════════════════════
-- ROW LEVEL SECURITY
-- ═══════════════════════════════════════════════════════════════════════════

-- Enable RLS on user_feedback
ALTER TABLE user_feedback ENABLE ROW LEVEL SECURITY;

-- ─── Anonymous INSERT policy ────────────────────────────────────────────────
-- The anon key (used by public visitors) may ONLY insert feedback records.
-- SELECT, UPDATE, and DELETE are denied by default for the anon role.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'user_feedback' AND policyname = 'anon_insert_user_feedback'
  ) THEN
    CREATE POLICY "anon_insert_user_feedback"
      ON user_feedback FOR INSERT
      TO anon
      WITH CHECK (true);
  END IF;
END $$;

-- ─── Notes on admin access ──────────────────────────────────────────────────
-- Admin read, search, and status update operations are performed server-side
-- via the Flask backend using the Supabase service role key, which bypasses
-- RLS entirely. No additional public SELECT / UPDATE policy is exposed.
-- This ensures unauthenticated visitors cannot read other users' feedback.

-- ═══════════════════════════════════════════════════════════════════════════
-- INDEXES
-- ═══════════════════════════════════════════════════════════════════════════

CREATE INDEX IF NOT EXISTS idx_user_feedback_created_at ON user_feedback (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_feedback_rating     ON user_feedback (rating);
CREATE INDEX IF NOT EXISTS idx_user_feedback_feature    ON user_feedback (feature);
CREATE INDEX IF NOT EXISTS idx_user_feedback_status     ON user_feedback (status);
