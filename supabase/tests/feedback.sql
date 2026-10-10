-- Regression checks after applying migrations in a local/test database.
-- All fixture changes roll back. Run with psql -v ON_ERROR_STOP=1 -f this-file.sql.
BEGIN;
DO $$
DECLARE
  before_stats jsonb := public.feedback_stats();
  after_stats jsonb;
  expected_average numeric;
  retry integer;
  test_key text := 'feedback-test-' || gen_random_uuid()::text;
BEGIN
  INSERT INTO public.user_feedback (rating, message, feature, status)
    SELECT CASE WHEN i <= 1000 THEN 5 ELSE 1 END, 'Regression fixture',
      'regression_fixture', CASE WHEN i <= 1000 THEN 'unread' ELSE 'archived' END
    FROM generate_series(1, 1500) i;
  after_stats := public.feedback_stats();
  SELECT round(avg(rating), 1) INTO expected_average FROM public.user_feedback;
  ASSERT (after_stats->>'total_count')::bigint = (before_stats->>'total_count')::bigint + 1500;
  ASSERT (after_stats->>'unread_count')::bigint = (before_stats->>'unread_count')::bigint + 1000;
  ASSERT (after_stats->>'average_rating')::numeric = expected_average;
  ASSERT (after_stats->'rating_distribution'->>'1')::bigint =
    (before_stats->'rating_distribution'->>'1')::bigint + 500;
  ASSERT (after_stats->'feature_distribution'->>'regression_fixture')::bigint =
    coalesce((before_stats->'feature_distribution'->>'regression_fixture')::bigint, 0) + 1500;

  FOR i IN 1..5 LOOP
    ASSERT public.consume_feedback_attempt(test_key) = 0;
  END LOOP;
  retry := public.consume_feedback_attempt(test_key);
  ASSERT retry BETWEEN 1 AND 600;
  ASSERT public.consume_feedback_attempt(test_key || '-other') = 0;
  UPDATE public.feedback_rate_limits SET window_start = now() - interval '11 minutes'
    WHERE client_key = test_key;
  ASSERT public.consume_feedback_attempt(test_key) = 0;

  ASSERT NOT has_function_privilege('anon', 'public.feedback_stats()', 'EXECUTE');
  ASSERT NOT has_function_privilege('authenticated', 'public.feedback_stats()', 'EXECUTE');
  ASSERT NOT has_function_privilege('anon', 'public.consume_feedback_attempt(text)', 'EXECUTE');
  ASSERT NOT has_function_privilege('authenticated', 'public.consume_feedback_attempt(text)', 'EXECUTE');
  ASSERT NOT has_table_privilege('anon', 'public.user_feedback', 'INSERT');
  ASSERT NOT has_table_privilege('authenticated', 'public.user_feedback', 'INSERT');
  ASSERT has_function_privilege('service_role', 'public.feedback_stats()', 'EXECUTE');
  ASSERT has_function_privilege('service_role', 'public.consume_feedback_attempt(text)', 'EXECUTE');
END;
$$;
ROLLBACK;
