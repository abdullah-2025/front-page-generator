-- Run after migrations in a local/test database. Fixture rows roll back.
BEGIN;
DO $$
DECLARE
  original_count bigint := (SELECT count(*) FROM public.downloads);
  fixture_id bigint;
  rejected boolean := false;
BEGIN
  INSERT INTO public.downloads (document_type) VALUES ('task') RETURNING id INTO fixture_id;
  ASSERT (SELECT document_type FROM public.downloads WHERE id = fixture_id) = 'task';
  INSERT INTO public.downloads (document_type) VALUES ('assignment'), ('project');
  INSERT INTO public.downloads DEFAULT VALUES RETURNING id INTO fixture_id;
  ASSERT (SELECT document_type FROM public.downloads WHERE id = fixture_id) = 'assignment';
  BEGIN
    INSERT INTO public.downloads (document_type) VALUES ('unsupported');
  EXCEPTION WHEN check_violation THEN
    rejected := true;
  END;
  ASSERT rejected, 'Unknown document types must be rejected';
  ASSERT (SELECT count(*) FROM public.downloads) = original_count + 4;
END;
$$;
ROLLBACK;
