from flask import Flask, request, send_file, jsonify
from flask_cors import CORS
from docxtpl import DocxTemplate
import io
import os
import re
import zipfile

app = Flask(__name__)
CORS(app)  # Enable cross-origin requests from React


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


# ─── ROUTES ──────────────────────────────────────────────────────────────────

@app.route('/api/generate', methods=['POST'])
def generate_cover():
    try:
        data = request.get_json()

        # Load the template using absolute path relative to this script
        base_dir = os.path.dirname(os.path.abspath(__file__))
        template_path = os.path.join(base_dir, 'templates', 'template.docx')

        if not os.path.exists(template_path):
            return jsonify({'error': f'Template file not found at {template_path}'}), 404

        doc = DocxTemplate(template_path)

        # Prepare the context (data to fill)
        context = {
            'student_name': data.get('studentName', ''),
            'reg_number': data.get('regNumber', ''),
            'assignment_number': data.get('assignmentNumber', ''),
            'teacher_name': data.get('teacherName', ''),
            'section': data.get('section', ''),
            'semester': data.get('semester', ''),
            'date': data.get('date', ''),
            'subject_name': data.get('subjectName', ''),
            'total_marks': data.get('totalMarks', '')
        }

        # Render the template with data
        doc.render(context, autoescape=True)

        # Save to in-memory bytes
        raw = io.BytesIO()
        doc.save(raw)

        # Post-process: remove XML schema violations that cause Word warnings
        clean_bytes = sanitise_docx(raw.getvalue())

        # Return as downloadable file
        filename = f"{data.get('regNumber', '')}_Assignment_{data.get('assignmentNumber', '')}.docx"

        return send_file(
            io.BytesIO(clean_bytes),
            as_attachment=True,
            download_name=filename,
            mimetype='application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        )

    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/health', methods=['GET'])
def health_check():
    return jsonify({'status': 'ok'})


if __name__ == '__main__':
    app.run(debug=True, port=5000)
