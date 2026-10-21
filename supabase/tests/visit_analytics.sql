-- Run only against a local/test database after applying all migrations.
-- Fixture rows are created inside a transaction and rolled back.
BEGIN;

DO $$
DECLARE
  session_prefix text := 'visit-analytics-test-' || txid_current()::text || '-';
  home_route text := '/__visit_analytics_test_home__/' || txid_current()::text;
  assignment_route text := '/__visit_analytics_test_assignment__/' || txid_current()::text;
  today_utc text := timezone('utc', now())::date::text;
  before_summary jsonb := public.visit_summary();
  before_analytics jsonb := public.visit_analytics(30);
  after_summary jsonb;
  after_analytics jsonb;
  before_daily_visits bigint;
  before_daily_views bigint;
  after_daily_visits bigint;
  after_daily_views bigint;
  home_count bigint;
  assignment_count bigint;
BEGIN
  INSERT INTO public.page_visits (session_id, route, device_type, created_at)
  SELECT
    session_prefix || CASE
      WHEN row_number <= 1000 THEN ((row_number - 1) % 419)::text
      ELSE (419 + ((row_number - 1001) % 356))::text
    END,
    CASE WHEN row_number <= 1200 THEN home_route ELSE assignment_route END,
    'test',
    now()
  FROM generate_series(1, 1939) AS rows(row_number);

  after_summary := public.visit_summary();
  after_analytics := public.visit_analytics(30);

  IF (after_summary->>'total_page_views')::bigint
      - (before_summary->>'total_page_views')::bigint <> 1939 THEN
    RAISE EXCEPTION 'visit_summary did not count all 1,939 page views';
  END IF;

  IF (after_summary->>'total_visits')::bigint
      - (before_summary->>'total_visits')::bigint <> 775 THEN
    RAISE EXCEPTION 'visit_summary did not count all 775 unique sessions';
  END IF;

  SELECT
    coalesce((entry->>'visits')::bigint, 0),
    coalesce((entry->>'page_views')::bigint, 0)
  INTO before_daily_visits, before_daily_views
  FROM jsonb_array_elements(before_analytics->'daily_visits') AS entry
  WHERE entry->>'date' = today_utc;
  before_daily_visits := coalesce(before_daily_visits, 0);
  before_daily_views := coalesce(before_daily_views, 0);

  SELECT
    coalesce((entry->>'visits')::bigint, 0),
    coalesce((entry->>'page_views')::bigint, 0)
  INTO after_daily_visits, after_daily_views
  FROM jsonb_array_elements(after_analytics->'daily_visits') AS entry
  WHERE entry->>'date' = today_utc;
  after_daily_visits := coalesce(after_daily_visits, 0);
  after_daily_views := coalesce(after_daily_views, 0);

  IF after_daily_visits - before_daily_visits <> 775 THEN
    RAISE EXCEPTION 'visit_analytics daily graph did not count all unique sessions';
  END IF;

  IF after_daily_views - before_daily_views <> 1939 THEN
    RAISE EXCEPTION 'visit_analytics daily graph did not count all fixture rows';
  END IF;

  SELECT (entry->>'count')::bigint
  INTO home_count
  FROM jsonb_array_elements(after_analytics->'route_popularity') AS entry
  WHERE entry->>'route' = home_route;

  SELECT (entry->>'count')::bigint
  INTO assignment_count
  FROM jsonb_array_elements(after_analytics->'route_popularity') AS entry
  WHERE entry->>'route' = assignment_route;

  IF home_count <> 1200 OR assignment_count <> 739 THEN
    RAISE EXCEPTION 'visit_analytics route counts are incomplete: %, %',
      home_count, assignment_count;
  END IF;
END;
$$;

ROLLBACK;
