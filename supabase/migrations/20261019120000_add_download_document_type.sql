-- Distinguish assignment and project cover-page downloads in analytics.
-- Existing rows predate the project generator, so they are backfilled as assignments.

ALTER TABLE public.downloads
  ADD COLUMN IF NOT EXISTS document_type text NOT NULL DEFAULT 'assignment';

UPDATE public.downloads
SET document_type = 'assignment'
WHERE document_type IS NULL;

DO $$
BEGIN
  ALTER TABLE public.downloads
    ADD CONSTRAINT downloads_document_type_check
    CHECK (document_type IN ('assignment', 'project'));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_downloads_document_type
  ON public.downloads (document_type);
