"""
Supabase client module for the backend.

Provides:
  - A shared Supabase client initialised with the SERVICE ROLE key.
  - Helper functions for inserting tracking records (fire-and-forget).
  - An admin-auth decorator that validates Supabase JWTs and checks
    the caller's email against ADMIN_EMAIL.

Environment variables required:
  SUPABASE_URL              — e.g. https://xxxx.supabase.co
  SUPABASE_SERVICE_ROLE_KEY — the secret service-role key (NEVER expose to frontend)
  ADMIN_EMAIL               — the single admin email address

Visit, GPA calculation, and download tracking require production.
"""

import os
import re
import logging
import functools
import hashlib
from datetime import datetime, timedelta, timezone

import jwt
from flask import request, jsonify
from supabase import create_client, Client

logger = logging.getLogger(__name__)

# ─── Client initialisation ──────────────────────────────────────────────────

def _load_env():
    """Load backend/.env if SUPABASE_URL is not set."""
    if os.environ.get("SUPABASE_URL") and os.environ.get("SUPABASE_SERVICE_ROLE_KEY"):
        return
    env_path = os.path.join(os.path.dirname(__file__), ".env")
    if os.path.exists(env_path):
        try:
            with open(env_path, "r", encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if line and not line.startswith("#") and "=" in line:
                        k, _, v = line.partition("=")
                        k = k.strip()
                        v = v.strip().strip("'\"")
                        if k and k not in os.environ:
                            os.environ[k] = v
        except Exception as e:
            logger.warning("Failed to load .env file: %s", e)

_load_env()

_supabase_url: str = os.environ.get("SUPABASE_URL", "")
_supabase_key: str = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
_admin_email:  str = os.environ.get("ADMIN_EMAIL", "")

_client: Client | None = None


def _get_client() -> Client | None:
    """Lazily initialise and return the Supabase client."""
    global _client, _supabase_url, _supabase_key, _admin_email
    if _client is not None:
        return _client
    if not _supabase_url:
        _supabase_url = os.environ.get("SUPABASE_URL", "")
    if not _supabase_key:
        _supabase_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    if not _admin_email:
        _admin_email = os.environ.get("ADMIN_EMAIL", "")

    if not _supabase_url or not _supabase_key:
        logger.warning("SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not set; "
                       "tracking and admin features are disabled.")
        return None
    _client = create_client(_supabase_url, _supabase_key)
    return _client


# ─── Sanitisation helpers ───────────────────────────────────────────────────

# Patterns that should never be persisted
_SECRET_PATTERNS = re.compile(
    r"\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b"  # complete JWT
    r"|\bsk_live_[A-Za-z0-9]+\b"
    r"|\bBearer\s+[A-Za-z0-9._~+/-]+=*"
    r"|\b(?:password|passwd|secret|token|SUPABASE_SERVICE_ROLE_KEY|service_role)"
    r"[\"']?\s*[:=]\s*(?:\"[^\"]*\"|'[^']*'|[^\s,;}&]+)",
    re.IGNORECASE,
)


def _sanitise_text(value: str | None, max_len: int = 2000) -> str | None:
    """Strip secrets and truncate."""
    if not value:
        return value
    cleaned = _SECRET_PATTERNS.sub("[REDACTED]", value)
    return cleaned[:max_len]


def _sanitise_params(params: dict | None) -> dict | None:
    """Remove sensitive keys from an input-params dict."""
    if not params or not isinstance(params, dict):
        return params
    blocked = {"password", "passwd", "secret", "token", "authorization",
               "cookie", "supabase_service_role_key", "service_role"}
    return {
        k: ("[REDACTED]" if k.lower() in blocked else v)
        for k, v in params.items()
    }


def mask_registration_number(reg: str | None) -> str | None:
    """Truncate a registration number to first 3 chars + '****'."""
    if not reg:
        return reg
    reg = str(reg).strip()
    if len(reg) <= 3:
        return "****"
    return reg[:3] + "****"


def _is_missing_column(error: Exception, column: str) -> bool:
    """Detect a PostgREST schema-cache error for an optional analytics column."""
    message = str(error).lower()
    return column in message and ("schema cache" in message or "column" in message)


def _is_missing_department_column(error: Exception) -> bool:
    return _is_missing_column(error, "department")


def _warn_missing_column(table: str, column: str, action: str) -> None:
    """Record that an analytics fallback ran, so a pending migration is noticed."""
    logger.warning(
        "%s.%s column is missing; %s. Apply the pending Supabase migration.",
        table, repr(column), action,
    )


# ─── Tracking helpers (fire-and-forget) ─────────────────────────────────────

def is_production_environment() -> bool:
    """True only in a confirmed production deployment (Vercel, or APP_ENV elsewhere)."""
    vercel_environment = os.environ.get("VERCEL_ENV", "").strip().lower()
    if vercel_environment:
        return vercel_environment == "production"

    return os.environ.get("APP_ENV", "development").strip().lower() == "production"


def is_production_tracking_enabled() -> bool:
    """Enable analytics inserts only in a confirmed production environment."""
    return is_production_environment()


def is_download_tracking_enabled() -> bool:
    return is_production_tracking_enabled()


def track_visit(session_id: str, route: str, referrer: str | None,
                device_type: str | None) -> None:
    if not is_production_tracking_enabled():
        return

    client = _get_client()
    if not client:
        return
    try:
        client.table("page_visits").insert({
            "session_id":  session_id or "unknown",
            "route":       route or "/",
            "referrer":    _sanitise_text(referrer, 500),
            "device_type": _sanitise_text(device_type, 100),
        }).execute()
    except Exception:
        logger.exception("Failed to track visit")


def track_error(source: str, error_message: str, stack_trace: str | None,
                input_params: dict | None) -> None:
    client = _get_client()
    if not client:
        return
    try:
        client.table("error_logs").insert({
            "source":        source if source in ("frontend", "backend") else "backend",
            "error_message": _sanitise_text(error_message, 2000),
            "stack_trace":   _sanitise_text(stack_trace, 5000),
            "input_params":  _sanitise_params(input_params),
        }).execute()
    except Exception:
        logger.exception("Failed to track error")


def track_gpa(mode: str, courses_count: int, calculated_gpa: float) -> None:
    if not is_production_tracking_enabled():
        return

    client = _get_client()
    if not client:
        return
    try:
        client.table("gpa_calculations").insert({
            "mode":           mode if mode in ("percentage", "grade") else "percentage",
            "courses_count":  int(courses_count),
            "calculated_gpa": round(float(calculated_gpa), 2),
        }).execute()
    except Exception:
        logger.exception("Failed to track GPA calculation")


def track_download(session_id: str | None, subject: str | None,
                   semester: str | None, section: str | None,
                   assignment_number: str | None, teacher_name: str | None,
                   student_name: str | None,
                   registration_number: str | None,
                   department: str | None = None,
                   document_type: str = "assignment") -> None:
    if not is_download_tracking_enabled():
        return

    client = _get_client()
    if not client:
        return
    payload = {
        "session_id":          session_id or "unknown",
        "subject":             _sanitise_text(subject, 200),
        "semester":            _sanitise_text(semester, 10),
        "section":             _sanitise_text(section, 10),
        "assignment_number":   _sanitise_text(assignment_number, 10),
        "teacher_name":        _sanitise_text(teacher_name, 200),
        "student_name":        _sanitise_text(student_name, 200),
        "registration_number": _sanitise_text(registration_number, 50),
        "department":          _normalise_department(department),
        "document_type":       _normalise_document_type(document_type),
    }
    pending_payload = payload
    while True:
        try:
            client.table("downloads").insert(pending_payload).execute()
            return
        except Exception as error:
            missing_column = next(
                (
                    column for column in ("department", "document_type")
                    if column in pending_payload and _is_missing_column(error, column)
                ),
                None,
            )
            if missing_column:
                # Keep analytics working while an additive migration is pending.
                _warn_missing_column("downloads", missing_column,
                                     "saving the download without it")
                pending_payload = {
                    key: value for key, value in pending_payload.items()
                    if key != missing_column
                }
                continue
            logger.exception("Failed to track download")
            return


def submit_feedback(rating: int, message: str, feature: str = "general",
                    user_name: str | None = None, user_email: str | None = None,
                    page_route: str | None = None, session_id: str | None = None,
                    device_type: str | None = None) -> dict:
    """Insert a user feedback record into Supabase."""
    client = _get_client()
    if not client:
        return {"success": False, "error": "Database not configured"}

    try:
        clean_rating = max(1, min(5, int(rating)))
        clean_message = _sanitise_text(message, 2000)
        clean_feature = _sanitise_text(feature or "general", 50)
        clean_name = _sanitise_text(user_name, 100) if user_name else None
        clean_email = _sanitise_text(user_email, 150) if user_email else None
        clean_route = _sanitise_text(page_route, 100) if page_route else None
        clean_session = _sanitise_text(session_id, 100) if session_id else None
        clean_device = _sanitise_text(device_type, 50) if device_type else None

        row = {
            "rating": clean_rating,
            "message": clean_message,
            "feature": clean_feature,
            "user_name": clean_name,
            "user_email": clean_email,
            "page_route": clean_route,
            "session_id": clean_session,
            "device_type": clean_device,
            "status": "unread",
        }

        resp = client.table("user_feedback").insert(row).execute()
        return {"success": True, "data": resp.data[0] if resp.data else None}
    except Exception as e:
        logger.exception("Failed to submit feedback")
        return {"success": False, "error": str(e)}


# ─── Admin authorisation ────────────────────────────────────────────────────

def _get_jwt_secret() -> str | None:
    """Derive the JWT secret from the service-role key's payload."""
    # Supabase JWTs are signed with the project's JWT secret which is
    # available as SUPABASE_JWT_SECRET env var if set, otherwise we
    # verify via the Supabase auth.getUser() API using the service client.
    return os.environ.get("SUPABASE_JWT_SECRET", "")


def _verify_admin_token() -> tuple[dict | None, str | None]:
    """
    Extract and validate the Supabase access token from the Authorization
    header.  Returns (user_dict, None) on success or (None, error_message)
    on failure.
    """
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        return None, "Missing or malformed Authorization header"

    access_token = auth_header[7:]
    client = _get_client()
    if not client:
        return None, "Server is not configured for authentication"

    try:
        # Use Supabase's auth.getUser to validate the token server-side.
        # This calls Supabase's GoTrue API and verifies the JWT.
        user_response = client.auth.get_user(access_token)
        user = user_response.user
        if not user:
            return None, "Invalid or expired token"
        return {"email": user.email, "id": user.id}, None
    except Exception as exc:
        logger.warning("Token verification failed: %s", exc)
        return None, "Invalid or expired token"


def require_admin(fn):
    """
    Decorator for Flask route handlers that require admin authentication.
    Returns 401 for missing/invalid tokens, 403 for non-admin users.
    """
    @functools.wraps(fn)
    def wrapper(*args, **kwargs):
        user, error = _verify_admin_token()
        if error:
            return jsonify({"error": error}), 401

        admin_email = _admin_email or os.environ.get("ADMIN_EMAIL", "")
        if not admin_email:
            return jsonify({"error": "Admin email not configured"}), 500

        if user["email"].lower() != admin_email.lower():
            return jsonify({"error": "Access denied"}), 403

        return fn(*args, **kwargs)
    return wrapper


# ─── Admin data queries ─────────────────────────────────────────────────────

DOWNLOAD_PAGE_SIZE = 1000
VISIT_ANALYTICS_LOOKBACK_DAYS = 30


def _fetch_all_pages(query_factory) -> list:
    """Execute an ordered Supabase query in batches until every row is read."""
    rows = []
    start = 0
    total = None

    while total is None or start < total:
        response = query_factory() \
            .range(start, start + DOWNLOAD_PAGE_SIZE - 1) \
            .execute()
        page = response.data or []
        if not page:
            break

        rows.extend(page)
        start += len(page)
        total = response.count if response.count is not None else total

    return rows


def _is_missing_database_function(error: Exception, function_name: str) -> bool:
    """Return whether PostgREST has not loaded an expected RPC yet."""
    message = str(error).lower()
    return function_name.lower() in message and (
        "schema cache" in message
        or "could not find the function" in message
        or "pgrst202" in message
    )


def _empty_visit_summary() -> dict:
    return {"total_visits": 0, "total_page_views": 0}


def _empty_visit_analytics() -> dict:
    return {"daily_visits": [], "route_popularity": []}


def _aggregate_visit_rows(rows: list[dict]) -> dict:
    """Aggregate visit rows for the temporary pre-migration fallback."""
    daily_sessions = {}
    daily_views = {}
    route_counts = {}
    for row in rows:
        created_at = row.get("created_at") or ""
        if len(created_at) < 10:
            continue
        date_str = created_at[:10]
        session_id = row.get("session_id")
        if session_id:
            daily_sessions.setdefault(date_str, set()).add(session_id)
        daily_views[date_str] = daily_views.get(date_str, 0) + 1
        route = row.get("route") or "/"
        route_counts[route] = route_counts.get(route, 0) + 1

    all_dates = sorted(set(daily_sessions) | set(daily_views))
    return {
        "daily_visits": [
            {
                "date": date,
                "visits": len(daily_sessions.get(date, set())),
                "page_views": daily_views.get(date, 0),
            }
            for date in all_dates
        ],
        "route_popularity": [
            {"route": route, "count": count}
            for route, count in sorted(
                route_counts.items(), key=lambda item: item[1], reverse=True
            )
        ],
    }


def _get_visit_summary(client: Client) -> dict:
    """Return all-time visit totals from a database aggregate."""
    try:
        data = client.rpc("visit_summary", {}).execute().data or {}
        return {
            "total_visits": int(data.get("total_visits") or 0),
            "total_page_views": int(data.get("total_page_views") or 0),
        }
    except Exception as error:
        if not _is_missing_database_function(error, "visit_summary"):
            logger.exception("Failed to compute visit summary")
            return _empty_visit_summary()

        logger.warning("visit_summary RPC is not available; using paginated fallback")
        try:
            rows = _fetch_all_pages(
                lambda: client.table("page_visits")
                    .select("session_id", count="exact")
                    .order("id", desc=False)
            )
            return {
                "total_visits": len({
                    row["session_id"] for row in rows if row.get("session_id")
                }),
                "total_page_views": len(rows),
            }
        except Exception:
            logger.exception("Failed to compute paginated visit summary")
            return _empty_visit_summary()


def _get_visit_analytics(client: Client) -> dict:
    """Return 30-day visit analytics from a database aggregate."""
    try:
        data = client.rpc("visit_analytics", {
            "lookback_days": VISIT_ANALYTICS_LOOKBACK_DAYS,
        }).execute().data or {}
        return {
            "daily_visits": data.get("daily_visits") or [],
            "route_popularity": data.get("route_popularity") or [],
        }
    except Exception as error:
        if not _is_missing_database_function(error, "visit_analytics"):
            logger.exception("Failed to compute visit analytics")
            return _empty_visit_analytics()

        logger.warning("visit_analytics RPC is not available; using paginated fallback")
        try:
            thirty_days_ago = datetime.now(timezone.utc).replace(
                hour=0, minute=0, second=0, microsecond=0
            ) - timedelta(days=VISIT_ANALYTICS_LOOKBACK_DAYS)
            rows = _fetch_all_pages(
                lambda: client.table("page_visits")
                    .select("created_at, route, session_id", count="exact")
                    .gte("created_at", thirty_days_ago.isoformat())
                    .order("created_at", desc=False)
                    .order("id", desc=False)
            )
            return _aggregate_visit_rows(rows)
        except Exception:
            logger.exception("Failed to compute paginated visit analytics")
            return _empty_visit_analytics()


def get_summary() -> dict:
    """Return total counts for all tables and metrics.
    total_visits represents unique visitor sessions.
    total_page_views represents total route views.
    """
    client = _get_client()
    if not client:
        return {"total_visits": 0, "total_page_views": 0, "total_downloads": 0,
                "total_errors": 0, "total_gpa_calculations": 0, "total_feedback": 0,
                "average_rating": 0.0}

    def _count(table: str) -> int:
        try:
            resp = client.table(table).select("id", count="exact").execute()
            return resp.count or 0
        except Exception:
            logger.exception("Failed to count %s", table)
            return 0

    visit_summary = _get_visit_summary(client)
    feedback_stats = get_feedback_stats()
    fb_count = feedback_stats["total_count"]
    fb_avg = feedback_stats["average_rating"]

    return {
        "total_visits":           visit_summary["total_visits"],
        "total_page_views":       visit_summary["total_page_views"],
        "total_downloads":        _count("downloads"),
        "total_errors":           _count("error_logs"),
        "total_gpa_calculations": _count("gpa_calculations"),
        "total_feedback":         fb_count,
        "average_rating":         fb_avg,
    }


def get_visits_data() -> dict:
    """Return daily visits (unique sessions), daily page views (30 days), and route popularity."""
    client = _get_client()
    if not client:
        return _empty_visit_analytics()

    return _get_visit_analytics(client)


def get_downloads_data() -> list:
    """Return every download, newest first, with safe fields only."""
    client = _get_client()
    if not client:
        return []

    base_fields = ("id, created_at, student_name, registration_number, subject, semester, section, "
                   "assignment_number, teacher_name")
    optional_fields = ["department", "document_type"]

    while True:
        selected_fields = ", ".join((base_fields, *optional_fields))
        try:
            rows = _fetch_all_pages(
                lambda: client.table("downloads")
                    .select(selected_fields, count="exact")
                    .order("created_at", desc=True)
                    .order("id", desc=True)
            )
            for row in rows:
                row["document_type"] = _normalise_document_type(row.get("document_type"))
            return rows
        except Exception as error:
            missing_column = next(
                (
                    column for column in optional_fields
                    if _is_missing_column(error, column)
                ),
                None,
            )
            if missing_column:
                _warn_missing_column("downloads", missing_column,
                                     "reading downloads without it")
                optional_fields.remove(missing_column)
                continue
            logger.exception("Failed to fetch downloads data")
            return []


def get_errors_data(source_filter: str = "all") -> list:
    """Return recent error logs, optionally filtered by source."""
    client = _get_client()
    if not client:
        return []

    try:
        query = client.table("error_logs") \
            .select("id, source, error_message, stack_trace, created_at")

        if source_filter in ("frontend", "backend"):
            query = query.eq("source", source_filter)

        resp = query.order("created_at", desc=True).limit(100).execute()
        return resp.data or []
    except Exception:
        logger.exception("Failed to fetch errors data")
        return []


def get_subject_distribution(downloads: list | None = None) -> list:
    """Return subject counts for downloads."""
    try:
        rows = downloads
        if rows is None:
            client = _get_client()
            if not client:
                return []
            rows = _fetch_all_pages(
                lambda: client.table("downloads")
                    .select("id, subject", count="exact")
                    .not_.is_("subject", "null")
                    .order("id")
            )

        counts = {}
        for row in rows:
            subj = (row.get("subject") or "").strip()
            if not subj:
                continue
            counts[subj] = counts.get(subj, 0) + 1

        return sorted(
            [{"subject": s, "count": c} for s, c in counts.items()],
            key=lambda x: x["count"], reverse=True
        )[:15]  # Top 15
    except Exception:
        logger.exception("Failed to fetch subject distribution")
        return []


def get_semester_distribution(downloads: list | None = None) -> list:
    """Return semester counts for downloads."""
    try:
        rows = downloads
        if rows is None:
            client = _get_client()
            if not client:
                return []
            rows = _fetch_all_pages(
                lambda: client.table("downloads")
                    .select("id, semester", count="exact")
                    .not_.is_("semester", "null")
                    .order("id")
            )

        counts = {}
        for row in rows:
            sem = (row.get("semester") or "").strip()
            if not sem:
                continue
            counts[sem] = counts.get(sem, 0) + 1

        return sorted(
            [{"semester": f"Semester {s}", "count": c} for s, c in counts.items()],
            key=lambda x: x["semester"]
        )
    except Exception:
        logger.exception("Failed to fetch semester distribution")
        return []


DEPARTMENT_LABELS = {
    "cs": "Computer Science",
    "se": "Software Engineering",
    "ai": "Artificial Intelligence",
}

DOCUMENT_TYPE_LABELS = {
    "assignment": "Assignment Cover Pages",
    "project": "Project Cover Pages",
    "task": "Task Cover Pages",
}


def _normalise_department(value: str | None) -> str | None:
    """Return a canonical department code suitable for analytics storage."""
    if value == "cs_se":
        return "cs"
    return value if value in DEPARTMENT_LABELS else None


def _normalise_document_type(value: str | None) -> str:
    """Return a supported download type; historical rows are assignments."""
    return value if value in DOCUMENT_TYPE_LABELS else "assignment"


def get_document_type_distribution(downloads: list | None = None) -> list:
    """Return download totals for every supported cover-page type."""
    rows = downloads or []
    counts = {document_type: 0 for document_type in DOCUMENT_TYPE_LABELS}
    for row in rows:
        counts[_normalise_document_type(row.get("document_type"))] += 1

    return [
        {
            "document_type": document_type,
            "label": label,
            "count": counts[document_type],
        }
        for document_type, label in DOCUMENT_TYPE_LABELS.items()
    ]


def get_department_distribution(downloads: list | None = None) -> list:
    """Return download counts grouped by department selection."""
    try:
        rows = downloads
        if rows is None:
            client = _get_client()
            if not client:
                return []
            rows = _fetch_all_pages(
                lambda: client.table("downloads")
                    .select("id, department", count="exact")
                    .not_.is_("department", "null")
                    .order("id")
            )

        counts = {code: 0 for code in DEPARTMENT_LABELS}
        for row in rows:
            code = _normalise_department(row.get("department"))
            if code:
                counts[code] += 1

        return [
            {"department": code, "label": label, "count": counts[code]}
            for code, label in DEPARTMENT_LABELS.items()
            if counts[code] > 0
        ]
    except Exception as error:
        if _is_missing_department_column(error):
            _warn_missing_column("downloads", "department",
                                 "showing an empty department chart")
            return []
        logger.exception("Failed to fetch department distribution")
        return []


def get_feedback_data(feature_filter: str = "all", rating_filter: str = "all",
                      status_filter: str = "all", search_query: str | None = None) -> list:
    """Return feedback records with optional filters."""
    client = _get_client()
    if not client:
        return []

    try:
        query = client.table("user_feedback").select("*")

        if feature_filter and feature_filter != "all":
            query = query.eq("feature", feature_filter)

        if rating_filter and rating_filter != "all":
            try:
                query = query.eq("rating", int(rating_filter))
            except ValueError:
                pass

        if status_filter and status_filter != "all":
            query = query.eq("status", status_filter)

        resp = query.order("created_at", desc=True).limit(200).execute()
        rows = resp.data or []

        if search_query:
            term = search_query.strip().lower()
            rows = [
                r for r in rows
                if term in (r.get("message") or "").lower()
                or term in (r.get("user_name") or "").lower()
                or term in (r.get("user_email") or "").lower()
                or term in (r.get("feature") or "").lower()
            ]

        return rows
    except Exception:
        logger.exception("Failed to fetch feedback data")
        return []


def get_feedback_stats() -> dict:
    """Return aggregated stats on user feedback."""
    client = _get_client()
    if not client:
        return {
            "total_count": 0,
            "average_rating": 0.0,
            "rating_distribution": {"1": 0, "2": 0, "3": 0, "4": 0, "5": 0},
            "feature_distribution": {},
            "unread_count": 0,
        }

    try:
        # One database aggregate avoids PostgREST's row cap and raw-row transfer.
        return client.rpc("feedback_stats", {}).execute().data
    except Exception:
        logger.exception("Failed to compute feedback stats")
        return {
            "total_count": 0,
            "average_rating": 0.0,
            "rating_distribution": {"1": 0, "2": 0, "3": 0, "4": 0, "5": 0},
            "feature_distribution": {},
            "unread_count": 0,
        }


def check_feedback_rate_limit(remote_addr: str) -> int:
    """Consume one attempt; return retry seconds (0 means allowed).

    Shared database state enforces the limit across workers/serverless instances.
    Let errors propagate so callers fail closed if the limiter is unavailable.
    """
    client = _get_client()
    if not client:
        raise RuntimeError("Database not configured")
    client_key = hashlib.sha256(remote_addr.encode("utf-8")).hexdigest()
    retry_after = client.rpc("consume_feedback_attempt", {"client_key": client_key}).execute().data
    if type(retry_after) is not int or retry_after < 0:
        raise RuntimeError("Invalid rate limit response")
    return retry_after


def update_feedback_status(feedback_id: int, new_status: str) -> dict:
    """Update status of a feedback item (unread, reviewed, archived)."""
    client = _get_client()
    if not client:
        return {"success": False, "error": "Database not configured"}

    if new_status not in ("unread", "reviewed", "archived"):
        return {"success": False, "error": f"Invalid status: '{new_status}'"}

    try:
        resp = client.table("user_feedback").update({"status": new_status}).eq("id", feedback_id).execute()
        return {"success": True, "data": resp.data[0] if resp.data else None}
    except Exception as e:
        logger.exception("Failed to update feedback status")
        return {"success": False, "error": str(e)}
