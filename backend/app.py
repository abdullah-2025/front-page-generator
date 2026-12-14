from flask import Flask, request, send_file, jsonify
from flask_cors import CORS
from werkzeug.middleware.proxy_fix import ProxyFix
from docxtpl import DocxTemplate
import io
import logging
import os
import re
import zipfile

from supabase_client import (
    track_visit, track_error, track_gpa, track_download,
    require_admin, get_summary, get_visits_data,
    get_downloads_data, get_errors_data,
    get_subject_distribution, get_semester_distribution,
    get_department_distribution, get_document_type_distribution,
    submit_feedback, get_feedback_data, get_feedback_stats,
    update_feedback_status, check_feedback_rate_limit,
    is_production_environment,
)

logging.basicConfig(level=logging.INFO)

app = Flask(__name__)
# Enable only behind a trusted proxy that overwrites/appends X-Forwarded-For.
trusted_proxy_hops = int(os.environ.get('TRUSTED_PROXY_HOPS', '0'))
if trusted_proxy_hops > 0:
    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=trusted_proxy_hops, x_proto=0, x_host=0, x_port=0, x_prefix=0)

# ─── CORS ────────────────────────────────────────────────────────────────────
# Browsers only let a page on another site call this API if its origin is
# listed here. Requests without an Origin header (same-origin, curl, servers)
# are unaffected: CORS is a browser rule, not authentication.

DEV_ALLOWED_ORIGINS = ['http://localhost:3000', 'http://127.0.0.1:3000']
# scheme://host[:port] only. Rejecting anything else also keeps Flask-Cors from
# reading an entry such as "*" or "https://*.vercel.app" as a pattern.
ORIGIN_PATTERN = re.compile(r'^https?://[a-z0-9-]+(\.[a-z0-9-]+)*(:\d{1,5})?$')


def get_allowed_origins() -> list[str]:
    """Return the browser origins allowed to call the API, from ALLOWED_ORIGINS."""
    origins = []
    for entry in os.environ.get('ALLOWED_ORIGINS', '').split(','):
        origin = entry.strip().rstrip('/').lower()
        if not origin:
            continue
        if ORIGIN_PATTERN.match(origin):
            origins.append(origin)
        else:
            logging.warning('Ignoring invalid ALLOWED_ORIGINS entry: %r', entry.strip())
    if origins:
        return origins

    if is_production_environment():
        logging.error('ALLOWED_ORIGINS is not set in production; '
                      'browsers on every other site will be blocked from the API.')
        return []
    return list(DEV_ALLOWED_ORIGINS)


def configure_cors(flask_app: Flask, origins: list[str]) -> None:
    """Allow only the given origins, and only the methods and headers the frontend uses."""
    CORS(
        flask_app,
        resources={r'/api/*': {'origins': origins}},
        methods=['GET', 'POST', 'PATCH'],
        allow_headers=['Content-Type', 'Authorization'],
    )


configure_cors(app, get_allowed_origins())

DEPARTMENT_NAMES = {
    'cs': 'COMPUTER SCIENCE DEPARTMENT',
    'se': 'COMPUTER SCIENCE DEPARTMENT',
    'ai': 'DEPARTMENT OF ROBOTICS AND ARTIFICIAL INTELLIGENCE',
    'cs_se': 'COMPUTER SCIENCE DEPARTMENT',
}

PROGRAM_CODES = {
    'cs': 'BSCS',
    'se': 'BSSE',
    'ai': 'BSAI',
    'cs_se': 'BSCS',
}


def normalise_department(value):
    if value == 'cs_se':
        return 'cs'
    return value if value in DEPARTMENT_NAMES else 'cs'


# ─── OOXML SANITISATION ──────────────────────────────────────────────────────
# The original sample document (and python-docx / docxtpl render output) carries
# several XML issues that cause Microsoft Word on Windows to display
# "unreadable content" and "Styles 1" repair warnings. Google Docs silently
# ignores these, but Word's validator is strict. We patch the rendered docx
# in-memory before streaming it to the client.
#
# Issues fixed here:
#   1. Wrong default XML namespace on every word/*.xml root element:
#         xmlns="http://schemas.microsoft.com/office/tasks/2019/documenttasks"
#      All OOXML elements use prefixed namespaces (w:, r:, etc.) — a stray
#      default xmlns confuses Word's schema validator.
#   2. Wrong xmlns:cp redeclaration in docProps/core.xml (added by python-docx):
#         xmlns:cp="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties"
#      should not override the root-declared core-properties URI.
#   3. Float w:w values (e.g. "100.0") — OOXML requires integers.
#   4. Embedded Arial Narrow / Tahoma font binaries with zeroed-out GUIDs
#      cause "Styles 1" repair. They are not needed (only Times New Roman is
#      used) and are stripped from the template via fix_template.py.

BAD_DEFAULT_NS_PATTERN = re.compile(
    r'\s*xmlns="http://schemas\.microsoft\.com/office/tasks/2019/documenttasks"'
)

BAD_CP_NS_PATTERN = re.compile(
    r'\s*xmlns:cp="http://schemas\.openxmlformats\.org/officeDocument/2006/custom-properties"'
)

FLOAT_W_W_PATTERN = re.compile(r'w:w="(\d+\.\d+)"')

WORD_XML_FILES = {
    "word/document.xml",
    "word/header1.xml",
    "word/footer1.xml",
    "word/styles.xml",
    "word/settings.xml",
    "word/fontTable.xml",
    "word/numbering.xml",
    "word/theme/theme1.xml",
}


def _fix_float_w(text: str) -> str:
    def _replace(m):
        try:
            return f'w:w="{int(float(m.group(1)))}"'
        except ValueError:
            return m.group(0)
    return FLOAT_W_W_PATTERN.sub(_replace, text)


def sanitise_docx(raw_bytes: bytes) -> bytes:
    """
    Post-process a rendered docx (bytes) to remove XML schema violations
    that cause Microsoft Word on Windows to show repair/unreadable warnings.
    Returns cleaned docx bytes.
    """
    output = io.BytesIO()

    with zipfile.ZipFile(io.BytesIO(raw_bytes), "r") as zin, \
         zipfile.ZipFile(output, "w", compression=zipfile.ZIP_DEFLATED) as zout:

        for item in zin.infolist():
            name = item.filename
            data = zin.read(name)

            if name.endswith(".xml") or name.endswith(".rels"):
                try:
                    text = data.decode("utf-8")
                except UnicodeDecodeError:
                    zout.writestr(item, data)
                    continue

                # Fix 1: Remove wrong default namespace from all word XML files
                if name in WORD_XML_FILES:
                    text = BAD_DEFAULT_NS_PATTERN.sub("", text)

                # Fix 2: Float w:w values in structural XML
                if name in ("word/styles.xml", "word/document.xml",
                            "word/header1.xml", "word/footer1.xml"):
                    text = _fix_float_w(text)

                # Fix 3: Wrong xmlns:cp redeclaration in core.xml
                if name == "docProps/core.xml":
                    text = BAD_CP_NS_PATTERN.sub("", text)

                zout.writestr(item, text.encode("utf-8"))
            else:
                zout.writestr(item, data)

    output.seek(0)
    return output.read()


TEMPLATE_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'templates')

# Shown to users when generation fails on the server. The real error goes to the
# server log and the admin error tracker, never to the client.
GENERATION_ERROR_MESSAGE = 'Could not generate the cover page. Please try again.'


def get_template_path(filename: str) -> str:
    """Return the absolute path of a bundled template, or raise if it is missing."""
    path = os.path.join(TEMPLATE_DIR, filename)
    if not os.path.exists(path):
        raise FileNotFoundError(f'Template file not found: {path}')
    return path


def get_json_object() -> dict:
    """Return the request's JSON body if it is an object; anything else counts as empty."""
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else {}


def cover_generation_failed(error: Exception, details: dict | None = None):
    """Log and track a generation failure, then return a response with no internals.

    Must be called from inside an ``except`` block so the traceback is logged.
    """
    logging.exception('Cover generation failed on %s', request.path)
    try:
        track_error(
            source='backend',
            error_message=str(error),
            stack_trace=None,
            input_params={'endpoint': request.path, **(details or {})},
        )
    except Exception:
        logging.exception('Error tracking failed (non-blocking)')
    return jsonify({'error': GENERATION_ERROR_MESSAGE}), 500


def render_cover_document(template_path: str, context: dict) -> bytes:
    """Render and sanitise one cover-page template."""
    doc = DocxTemplate(template_path)
    doc.render(context, autoescape=True)

    raw = io.BytesIO()
    doc.save(raw)
    return sanitise_docx(raw.getvalue())


def normalise_lab_subject(value) -> str:
    """Return a subject with exactly one compact ``(Lab)`` suffix."""
    subject = value.strip() if isinstance(value, str) else ''
    subject = re.sub(r'(?:\s*\(\s*lab\s*\))+\s*$', '', subject, flags=re.IGNORECASE)
    return f'{subject}(Lab)' if subject else ''


MAX_PROJECT_MEMBERS = 6


def normalise_project_members(value) -> list[dict]:
    """Validate and normalise the ordered project-member payload."""
    if not isinstance(value, list) or not value:
        raise ValueError('At least one project member is required.')
    if len(value) > MAX_PROJECT_MEMBERS:
        raise ValueError(f'A project can have at most {MAX_PROJECT_MEMBERS} members.')

    members = []
    for index, member in enumerate(value, start=1):
        if not isinstance(member, dict):
            raise ValueError(f'Project member {index} is invalid.')

        student_name = member.get('studentName')
        reg_number = member.get('regNumber')
        if not isinstance(student_name, str) or not student_name.strip():
            raise ValueError(f'Student name is required for project member {index}.')
        if any(character.isdigit() for character in student_name):
            raise ValueError(f'Student name for project member {index} cannot contain numbers.')
        if not isinstance(reg_number, str) or not reg_number.strip():
            raise ValueError(f'Registration number is required for project member {index}.')
        if not reg_number.strip().isdigit():
            raise ValueError(f'Registration number for project member {index} must contain digits only.')

        members.append({
            'student_name': student_name.strip(),
            'reg_number': reg_number.strip(),
        })

    return members


REQUIRED_COVER_FIELDS = (
    ('semester', 'Semester'),
    ('section', 'Section'),
    ('date', 'Date'),
)


def get_required_cover_field_error(data: dict) -> str | None:
    """Return a client-safe error for the first missing shared cover field."""
    for field, label in REQUIRED_COVER_FIELDS:
        value = data.get(field)
        if not isinstance(value, str) or not value.strip():
            return f'{label} is required.'
    return None


# ─── ROUTES ──────────────────────────────────────────────────────────────────

@app.route('/api/generate/assignment', methods=['POST'])
def generate_assignment_cover():
    data = None
    try:
        data = get_json_object()

        validation_error = get_required_cover_field_error(data)
        if validation_error:
            return jsonify({'error': validation_error}), 400

        # Prepare the context (data to fill)
        department = normalise_department(data.get('department', 'cs'))
        context = {
            'student_name': data.get('studentName', ''),
            'reg_number': data.get('regNumber', ''),
            'assignment_number': data.get('assignmentNumber', ''),
            'teacher_name': data.get('teacherName', ''),
            'section': data.get('section', ''),
            'semester': data.get('semester', ''),
            'date': data.get('date', ''),
            'subject_name': data.get('subjectName', ''),
            'department_name': DEPARTMENT_NAMES[department],
            'program_code': PROGRAM_CODES[department],
            'total_marks': data.get('totalMarks', '')
        }

        clean_bytes = render_cover_document(get_template_path('template.docx'), context)

        # Track the successful download (fire-and-forget)
        try:
            track_download(
                session_id=data.get('sessionId'),
                subject=data.get('subjectName'),
                semester=data.get('semester'),
                section=data.get('section'),
                assignment_number=data.get('assignmentNumber'),
                teacher_name=data.get('teacherName'),
                student_name=data.get('studentName'),
                registration_number=data.get('regNumber'),
                department=department,
                document_type='assignment',
            )
        except Exception:
            logging.exception("Download tracking failed (non-blocking)")

        # Return as downloadable file
        filename = f"{data.get('regNumber', '')}_Assignment_{data.get('assignmentNumber', '')}.docx"

        return send_file(
            io.BytesIO(clean_bytes),
            as_attachment=True,
            download_name=filename,
            mimetype='application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        )

    except Exception as e:
        return cover_generation_failed(e, data and {
            'subject': data.get('subjectName'),
            'semester': data.get('semester'),
        })


@app.route('/api/generate/project', methods=['POST'])
def generate_project_cover():
    data = None
    try:
        data = get_json_object()

        validation_error = get_required_cover_field_error(data)
        if validation_error:
            return jsonify({'error': validation_error}), 400

        subject_name = normalise_lab_subject(data.get('subjectName'))
        if not subject_name:
            return jsonify({'error': 'Subject name is required.'}), 400

        try:
            members = normalise_project_members(data.get('members'))
        except ValueError as error:
            return jsonify({'error': str(error)}), 400

        department = normalise_department(data.get('department', 'cs'))
        student_names = ', '.join(member['student_name'] for member in members)
        registration_numbers = ', '.join(member['reg_number'] for member in members)
        context = {
            'assignment_number': data.get('assignmentNumber', ''),
            'teacher_name': data.get('teacherName', ''),
            'section': data.get('section', ''),
            'semester': data.get('semester', ''),
            'date': data.get('date', ''),
            'subject_name': subject_name,
            'department_name': DEPARTMENT_NAMES[department],
            'program_code': PROGRAM_CODES[department],
            'student_name': student_names,
            'reg_number': registration_numbers,
        }

        clean_bytes = render_cover_document(get_template_path('project_template.docx'), context)

        first_member = members[0]
        try:
            track_download(
                session_id=data.get('sessionId'),
                subject=subject_name,
                semester=data.get('semester'),
                section=data.get('section'),
                assignment_number=data.get('assignmentNumber'),
                teacher_name=data.get('teacherName'),
                student_name=first_member['student_name'],
                registration_number=first_member['reg_number'],
                department=department,
                document_type='project',
            )
        except Exception:
            logging.exception("Project download tracking failed (non-blocking)")

        filename = (
            f"{first_member['reg_number']}_Project_"
            f"{data.get('assignmentNumber', '')}.docx"
        )
        return send_file(
            io.BytesIO(clean_bytes),
            as_attachment=True,
            download_name=filename,
            mimetype='application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        )

    except Exception as e:
        return cover_generation_failed(e, data and {
            'subject': data.get('subjectName'),
            'semester': data.get('semester'),
        })


@app.route('/api/generate/task', methods=['POST'])
def generate_task_cover():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({'error': 'A task cover payload is required.'}), 400

    validation_error = get_required_cover_field_error(data)
    if validation_error:
        return jsonify({'error': validation_error}), 400

    student_name = data.get('studentName')
    reg_number = data.get('regNumber')
    if not isinstance(student_name, str) or not student_name.strip():
        return jsonify({'error': 'Student name is required.'}), 400
    if any(character.isdigit() for character in student_name):
        return jsonify({'error': 'Student name cannot contain numbers.'}), 400
    if not isinstance(reg_number, str) or not reg_number.strip().isdigit():
        return jsonify({'error': 'Registration number must contain digits only.'}), 400

    subject_name = normalise_lab_subject(data.get('subjectName'))
    if not subject_name:
        return jsonify({'error': 'Subject name is required.'}), 400
    task_number = str(data.get('taskNumber', '')).strip()
    if not task_number.isascii() or not task_number.isdigit() or not 1 <= int(task_number) <= 10:
        return jsonify({'error': 'Task number must be an integer between 1 and 10.'}), 400

    student_name = student_name.strip()
    reg_number = reg_number.strip()
    try:
        department = normalise_department(data.get('department', 'cs'))
        context = {
            'student_name': student_name,
            'reg_number': reg_number,
            'assignment_number': task_number,
            'teacher_name': data.get('teacherName', ''),
            'section': data.get('section', ''),
            'semester': data.get('semester', ''),
            'date': data.get('date', ''),
            'subject_name': subject_name,
            'department_name': DEPARTMENT_NAMES[department],
            'program_code': PROGRAM_CODES[department],
        }
        clean_bytes = render_cover_document(get_template_path('task_template.docx'), context)

        try:
            track_download(
                session_id=data.get('sessionId'),
                subject=subject_name,
                semester=data.get('semester'),
                section=data.get('section'),
                assignment_number=task_number,
                teacher_name=data.get('teacherName'),
                student_name=student_name,
                registration_number=reg_number,
                department=department,
                document_type='task',
            )
        except Exception:
            logging.exception('Task download tracking failed (non-blocking)')

        return send_file(
            io.BytesIO(clean_bytes),
            as_attachment=True,
            download_name=f'{reg_number}_Task_{task_number}.docx',
            mimetype='application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        )
    except Exception as error:
        return cover_generation_failed(error, {
            'subject': subject_name,
            'semester': data.get('semester'),
        })


@app.route('/api/health', methods=['GET'])
def health_check():
    return jsonify({'status': 'ok'})


# ─── TRACKING API ENDPOINTS (public, fire-and-forget) ────────────────────────

@app.route('/api/track/visit', methods=['POST'])
def api_track_visit():
    try:
        data = request.get_json(force=True)
        track_visit(
            session_id=data.get('session_id', ''),
            route=data.get('route', '/'),
            referrer=data.get('referrer'),
            device_type=data.get('device_type'),
        )
    except Exception:
        logging.exception("Visit tracking endpoint failed")
    return jsonify({'ok': True})


@app.route('/api/track/error', methods=['POST'])
def api_track_error():
    try:
        data = request.get_json(force=True)
        track_error(
            source=data.get('source', 'frontend'),
            error_message=data.get('error_message', 'Unknown error'),
            stack_trace=data.get('stack_trace'),
            input_params=data.get('input_params'),
        )
    except Exception:
        logging.exception("Error tracking endpoint failed")
    return jsonify({'ok': True})


@app.route('/api/track/gpa', methods=['POST'])
def api_track_gpa():
    try:
        data = request.get_json(force=True)
        track_gpa(
            mode=data.get('mode', 'percentage'),
            courses_count=data.get('courses_count', 0),
            calculated_gpa=data.get('calculated_gpa', 0),
        )
    except Exception:
        logging.exception("GPA tracking endpoint failed")
    return jsonify({'ok': True})


# ─── ADMIN API ENDPOINTS (protected) ────────────────────────────────────────

@app.route('/api/admin/summary', methods=['GET'])
@require_admin
def api_admin_summary():
    return jsonify(get_summary())


@app.route('/api/admin/visits', methods=['GET'])
@require_admin
def api_admin_visits():
    return jsonify(get_visits_data())


@app.route('/api/admin/downloads', methods=['GET'])
@require_admin
def api_admin_downloads():
    data = get_downloads_data()
    return jsonify({
        'downloads': data,
        'document_type_distribution': get_document_type_distribution(data),
        'subject_distribution': get_subject_distribution(data),
        'semester_distribution': get_semester_distribution(data),
        'department_distribution': get_department_distribution(data),
    })


@app.route('/api/admin/errors', methods=['GET'])
@require_admin
def api_admin_errors():
    source_filter = request.args.get('source', 'all')
    return jsonify({'errors': get_errors_data(source_filter)})


# ─── FEEDBACK API ENDPOINTS ─────────────────────────────────────────────────

@app.route('/api/feedback', methods=['POST'])
def api_submit_feedback():
    """Public endpoint for submitting user feedback (no authentication required)."""
    try:
        # Use the server-provided peer address, never an untrusted forwarded header.
        retry_after = check_feedback_rate_limit(request.remote_addr or 'unknown')
    except Exception:
        logging.exception("Feedback rate limiter unavailable")
        return jsonify({'error': 'Feedback is temporarily unavailable. Please try again later.'}), 503
    if retry_after:
        return jsonify({'error': 'Too many feedback submissions. Please try again later.'}), 429, {
            'Retry-After': str(retry_after),
        }
    try:
        data = request.get_json(silent=True) or {}
        rating = data.get('rating')
        message = data.get('message', '')
        if isinstance(message, str):
            message = message.strip()
        else:
            message = ''

        feature = data.get('feature', 'general')
        user_name = data.get('user_name')
        user_email = data.get('user_email')
        page_route = data.get('page_route')
        session_id = data.get('session_id')
        device_type = data.get('device_type')

        # Validation
        if rating is None or rating == '':
            return jsonify({'error': 'Rating is required.'}), 400

        try:
            rating_int = int(rating)
            if rating_int < 1 or rating_int > 5:
                return jsonify({'error': 'Rating must be between 1 and 5 stars.'}), 400
        except (ValueError, TypeError):
            return jsonify({'error': 'Rating must be a valid number between 1 and 5.'}), 400

        if not message or len(message) < 2:
            return jsonify({'error': 'Feedback message is required (at least 2 characters).'}), 400

        if len(message) > 2000:
            return jsonify({'error': 'Feedback message exceeds maximum length of 2000 characters.'}), 400

        if user_email:
            email_str = str(user_email).strip()
            if email_str and not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email_str):
                return jsonify({'error': 'Please provide a valid email address.'}), 400

        res = submit_feedback(
            rating=rating_int,
            message=message,
            feature=feature,
            user_name=user_name,
            user_email=user_email,
            page_route=page_route,
            session_id=session_id,
            device_type=device_type,
        )

        if not res.get('success', False):
            # The storage error can contain database details; keep it server-side.
            logging.error('Feedback storage failed: %s', res.get('error'))
            return jsonify({'error': 'Failed to store feedback. Please try again.'}), 500

        return jsonify({
            'ok': True,
            'message': 'Thank you! Your feedback has been received.',
            'data': res.get('data')
        }), 201

    except Exception as e:
        logging.exception("Error in /api/feedback")
        return jsonify({'error': 'An unexpected error occurred while processing feedback.'}), 500


@app.route('/api/admin/feedback', methods=['GET'])
@require_admin
def api_admin_feedback():
    """Admin-only endpoint to view all feedback dynamically with filters."""
    feature = request.args.get('feature', 'all')
    rating = request.args.get('rating', 'all')
    status = request.args.get('status', 'all')
    search = request.args.get('search')

    items = get_feedback_data(
        feature_filter=feature,
        rating_filter=rating,
        status_filter=status,
        search_query=search,
    )
    stats = get_feedback_stats()
    return jsonify({
        'feedback': items,
        'stats': stats,
    })


@app.route('/api/admin/feedback/<int:feedback_id>/status', methods=['PATCH', 'POST'])
@require_admin
def api_admin_feedback_status(feedback_id):
    """Admin-only endpoint to update feedback status (e.g. unread, reviewed, archived)."""
    data = request.get_json(silent=True) or {}
    new_status = data.get('status')
    if not new_status:
        return jsonify({'error': 'New status is required.'}), 400

    res = update_feedback_status(feedback_id, new_status)
    if not res.get('success', False):
        return jsonify({'error': res.get('error', 'Failed to update feedback status.')}), 400

    return jsonify({
        'ok': True,
        'id': feedback_id,
        'status': new_status,
    })


if __name__ == '__main__':
    port = int(os.environ.get('PORT', os.environ.get('BACKEND_PORT', '5001')))
    app.run(debug=True, port=port)
