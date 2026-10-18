import io
import sys
import zipfile
from pathlib import Path
from unittest import TestCase
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import app


def document_xml(response_data):
    with zipfile.ZipFile(io.BytesIO(response_data)) as archive:
        return '\n'.join(
            archive.read(name).decode('utf-8')
            for name in archive.namelist()
            if name.startswith('word/') and name.endswith('.xml')
        )


class GenerateCoverDepartmentTests(TestCase):
    def setUp(self):
        app.config['TESTING'] = True
        self.client = app.test_client()
        self.tracker = self.enterContext(patch('app.track_download'))

    def generate(self, department=None):
        payload = {
            'studentName': 'Test Student',
            'regNumber': '1234567',
            'assignmentNumber': '1',
            'teacherName': 'Test Teacher',
            'subjectName': 'Test Subject',
            'semester': '1',
            'section': 'A',
            'date': '18 October, 2026',
        }
        if department is not None:
            payload['department'] = department
        return self.client.post('/api/generate', json=payload)

    def test_default_department_is_computer_science(self):
        response = self.generate()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.tracker.call_args.kwargs['department'], 'cs')
        xml = document_xml(response.data)
        self.assertIn('DEPARTMENT OF COMPUTER SCIENCE', xml)
        self.assertIn('BSCS', xml)
        self.assertNotIn('{{ program_code }}', xml)
        self.assertNotIn('{{ department_name }}', xml)

    def test_software_engineering_uses_computer_science_department(self):
        response = self.generate('se')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.tracker.call_args.kwargs['department'], 'se')
        xml = document_xml(response.data)
        self.assertIn('DEPARTMENT OF COMPUTER SCIENCE', xml)
        self.assertIn('BSSE', xml)

    def test_ai_department_is_robotics_and_artificial_intelligence(self):
        response = self.generate('ai')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.tracker.call_args.kwargs['department'], 'ai')
        xml = document_xml(response.data)
        self.assertIn('DEPARTMENT OF ROBOTICS AND ARTIFICIAL INTELLIGENCE', xml)
        self.assertIn('BSAI', xml)
        self.assertNotIn('{{ department_name }}', xml)

    def test_unknown_department_falls_back_to_computer_science(self):
        response = self.generate('unknown')
        self.assertEqual(response.status_code, 200)
        xml = document_xml(response.data)
        self.assertIn('DEPARTMENT OF COMPUTER SCIENCE', xml)
        self.assertIn('BSCS', xml)
