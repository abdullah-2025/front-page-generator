from flask import Flask, request, send_file, jsonify
from flask_cors import CORS
from docxtpl import DocxTemplate
import io
import os

app = Flask(__name__)
CORS(app)  # Enable cross-origin requests from React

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
            # Including subject_name and total_marks in case the templates require them
            'subject_name': data.get('subjectName', ''),
            'total_marks': data.get('totalMarks', '')
        }
        
        # Render the template with data
        doc.render(context)
        
        # Save to in-memory bytes
        output = io.BytesIO()
        doc.save(output)
        output.seek(0)
        
        # Return as downloadable file
        return send_file(
            output,
            as_attachment=True,
            download_name='Assignment_Cover.docx',
            mimetype='application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        )
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/health', methods=['GET'])
def health_check():
    return jsonify({'status': 'ok'})

if __name__ == '__main__':
    app.run(debug=True, port=5000)
