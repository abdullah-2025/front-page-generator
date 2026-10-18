-- Track the selected assignment program on generated front-page downloads.
-- Historical rows remain NULL because their original selection is unknown.

ALTER TABLE public.downloads
  ADD COLUMN IF NOT EXISTS department text;

UPDATE public.downloads
SET department = 'cs'
WHERE department = 'cs_se';

DO $$
BEGIN
  ALTER TABLE public.downloads
    ADD CONSTRAINT downloads_department_check
    CHECK (department IS NULL OR department IN ('cs', 'se', 'ai'));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_downloads_department
  ON public.downloads (department);
