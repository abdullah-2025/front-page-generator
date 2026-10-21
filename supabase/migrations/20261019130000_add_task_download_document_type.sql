-- Extend the existing constraint without changing historical download records.
BEGIN;

ALTER TABLE public.downloads
  DROP CONSTRAINT IF EXISTS downloads_document_type_check;

ALTER TABLE public.downloads
  ADD CONSTRAINT downloads_document_type_check
  CHECK (document_type IN ('assignment', 'project', 'task'));

COMMIT;
