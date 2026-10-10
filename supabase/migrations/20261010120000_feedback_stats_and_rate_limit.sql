-- Apply before deploying the backend changes. RPCs are service-role only.
BEGIN;

CREATE OR REPLACE FUNCTION public.feedback_stats()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = ''
AS $$
  WITH ratings AS (
    SELECT rating, count(*) AS n FROM public.user_feedback GROUP BY rating
  ), features AS (
    SELECT coalesce(nullif(feature, ''), 'general') AS feature, count(*) AS n
    FROM public.user_feedback GROUP BY 1
  )
  SELECT jsonb_build_object(
    'total_count', (SELECT count(*) FROM public.user_feedback),
    'average_rating', (SELECT coalesce(round(avg(rating), 1), 0) FROM public.user_feedback),
    'unread_count', (SELECT count(*) FROM public.user_feedback WHERE status = 'unread'),
    'rating_distribution', (SELECT jsonb_object_agg(r::text, coalesce(n, 0))
      FROM generate_series(1, 5) AS r LEFT JOIN ratings ON rating = r),
    'feature_distribution', coalesce((SELECT jsonb_object_agg(feature, n) FROM features), '{}'::jsonb)
  );
$$;

CREATE TABLE public.feedback_rate_limits (
  client_key text PRIMARY KEY,
  window_start timestamptz NOT NULL,
  attempts integer NOT NULL
);
CREATE INDEX feedback_rate_limits_window_idx ON public.feedback_rate_limits (window_start);
ALTER TABLE public.feedback_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.feedback_rate_limits FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.feedback_rate_limits TO service_role;

CREATE OR REPLACE FUNCTION public.consume_feedback_attempt(client_key text)
RETURNS integer
LANGUAGE plpgsql SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  current_time_value timestamptz := clock_timestamp();
  bucket public.feedback_rate_limits%ROWTYPE;
BEGIN
  -- Expire inactive keys so stored IP hashes do not accumulate indefinitely.
  DELETE FROM public.feedback_rate_limits
    WHERE window_start <= current_time_value - interval '10 minutes';

  -- Atomic upsert serializes simultaneous attempts from the same IP.
  INSERT INTO public.feedback_rate_limits AS limits (client_key, window_start, attempts)
    VALUES (client_key, current_time_value, 1)
    ON CONFLICT ON CONSTRAINT feedback_rate_limits_pkey DO UPDATE
      SET attempts = least(limits.attempts + 1, 6)
    RETURNING * INTO bucket;

  IF bucket.attempts <= 5 THEN
    RETURN 0;
  END IF;
  RETURN greatest(1, ceil(extract(epoch FROM
    (bucket.window_start + interval '10 minutes' - current_time_value)))::integer);
END;
$$;

REVOKE ALL ON FUNCTION public.feedback_stats() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.consume_feedback_attempt(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.feedback_stats() TO service_role;
GRANT EXECUTE ON FUNCTION public.consume_feedback_attempt(text) TO service_role;

-- Prevent clients from bypassing the throttled Flask endpoint via the Data API.
DROP POLICY IF EXISTS anon_insert_user_feedback ON public.user_feedback;
REVOKE INSERT ON public.user_feedback FROM anon, authenticated;
COMMIT;
