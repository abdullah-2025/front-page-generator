-- Aggregate visit analytics inside Postgres so dashboard results are not
-- limited by the Data API's maximum number of rows per response.
-- This migration is additive and does not modify existing page_visits rows.
BEGIN;

CREATE OR REPLACE FUNCTION public.visit_summary()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'total_visits', count(DISTINCT session_id),
    'total_page_views', count(*)
  )
  FROM public.page_visits;
$$;

CREATE OR REPLACE FUNCTION public.visit_analytics(lookback_days integer DEFAULT 30)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = ''
AS $$
  WITH filtered_visits AS MATERIALIZED (
    SELECT created_at, route, session_id
    FROM public.page_visits
    WHERE created_at >= (
      (timezone('utc', now())::date - greatest(lookback_days, 0))
      AT TIME ZONE 'UTC'
    )
  ), daily AS (
    SELECT
      (created_at AT TIME ZONE 'UTC')::date AS visit_date,
      count(DISTINCT session_id) AS visits,
      count(*) AS page_views
    FROM filtered_visits
    GROUP BY 1
  ), routes AS (
    SELECT
      route,
      count(*) AS visit_count,
      min(created_at) AS first_seen
    FROM filtered_visits
    GROUP BY route
  )
  SELECT jsonb_build_object(
    'daily_visits', coalesce(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'date', visit_date::text,
            'visits', visits,
            'page_views', page_views
          )
          ORDER BY visit_date
        )
        FROM daily
      ),
      '[]'::jsonb
    ),
    'route_popularity', coalesce(
      (
        SELECT jsonb_agg(
          jsonb_build_object('route', route, 'count', visit_count)
          ORDER BY visit_count DESC, first_seen, route
        )
        FROM routes
      ),
      '[]'::jsonb
    )
  );
$$;

REVOKE ALL ON FUNCTION public.visit_summary() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.visit_analytics(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.visit_summary() TO service_role;
GRANT EXECUTE ON FUNCTION public.visit_analytics(integer) TO service_role;

COMMIT;
