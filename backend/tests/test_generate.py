import io
import sys
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path
from unittest import TestCase
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import app

GENERATION_ERROR = 'Could not generate the cover page. Please try again.'


def document_xml(response_data):
    with zipfile.ZipFile(io.BytesIO(response_data)) as archive:
        return '\n'.join(
            archive.read(name).decode('utf-8')
            for name in archive.namelist()
            if name.startswith('word/') and name.endswith('.xml')
        )


def document_paragraphs(response_data):
    with zipfile.ZipFile(io.BytesIO(response_data)) as archive:
        root = ET.fromstring(archive.read('word/document.xml'))
    namespace = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
    return [
        ''.join(node.text or '' for node in paragraph.findall('.//w:t', namespace))
        for paragraph in root.findall('.//w:p', namespace)
    ]


def assert_required_cover_fields(test_case, client, endpoint, valid_payload, tracker):
    for field, label in (
        ('semester', 'Semester'),
        ('section', 'Section'),
        ('date', 'Date'),
    ):
        for invalid_value in (None, '', '   '):
            with test_case.subTest(field=field, invalid_value=invalid_value):
                payload = {**valid_payload, field: invalid_value}
                response = client.post(endpoint, json=payload)
                test_case.assertEqual(response.status_code, 400)
                test_case.assertEqual(response.get_json(), {'error': f'{label} is required.'})

        missing_payload = valid_payload.copy()
        missing_payload.pop(field)
        with test_case.subTest(field=field, invalid_value='missing'):
            response = client.post(endpoint, json=missing_payload)
            test_case.assertEqual(response.status_code, 400)
            test_case.assertEqual(response.get_json(), {'error': f'{label} is required.'})

    tracker.assert_not_called()


W_NS = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'


def section_properties(response_data):
    with zipfile.ZipFile(io.BytesIO(response_data)) as archive:
        root = ET.fromstring(archive.read('word/document.xml'))
    return root.find(f'{W_NS}body/{W_NS}sectPr')


class CoverPageBorderTests(TestCase):
    """Every cover type gets the same page border without moving any content."""

    COMMON = {
        'teacherName': 'Test Teacher', 'subjectName': 'Test Subject',
        'department': 'cs', 'semester': '1', 'section': 'A', 'date': '19 October, 2026',
    }
    REQUESTS = {
        '/api/generate/assignment': {
            'studentName': 'Test Student', 'regNumber': '1234567', 'assignmentNumber': '1'},
        '/api/generate/project': {
            'assignmentNumber': '1',
            'members': [{'studentName': 'Test Student', 'regNumber': '1234567'}]},
        '/api/generate/task': {
            'studentName': 'Test Student', 'regNumber': '1234567', 'taskNumber': '1'},
    }
    # Page layout the border must not disturb (twips).
    EXPECTED_MARGINS = {
        'top': '1149', 'right': '1350', 'bottom': '810', 'left': '1440',
        'header': '720', 'footer': '450', 'gutter': '0',
    }

    def setUp(self):
        app.config['TESTING'] = True
        self.client = app.test_client()
        self.enterContext(patch('app.track_download'))

    def generated_section(self, endpoint):
        response = self.client.post(endpoint, json={**self.COMMON, **self.REQUESTS[endpoint]})
        self.assertEqual(response.status_code, 200)
        return section_properties(response.data)

    def test_all_four_sides_have_a_border_measured_from_the_page_edge(self):
        for endpoint in self.REQUESTS:
            with self.subTest(endpoint=endpoint):
                borders = self.generated_section(endpoint).find(f'{W_NS}pgBorders')
                self.assertIsNotNone(borders)
                self.assertEqual(borders.get(f'{W_NS}offsetFrom'), 'page')
                for side in ('top', 'left', 'bottom', 'right'):
                    edge = borders.find(f'{W_NS}{side}')
                    self.assertIsNotNone(edge, side)
                    self.assertEqual(edge.get(f'{W_NS}val'), 'single', side)
                    self.assertEqual(edge.get(f'{W_NS}sz'), '12', side)
                    self.assertEqual(edge.get(f'{W_NS}space'), '24', side)
                    self.assertEqual(edge.get(f'{W_NS}color'), '000000', side)

    def test_border_keeps_page_size_and_margins_unchanged(self):
        for endpoint in self.REQUESTS:
            with self.subTest(endpoint=endpoint):
                section = self.generated_section(endpoint)
                size = section.find(f'{W_NS}pgSz')
                self.assertEqual((size.get(f'{W_NS}w'), size.get(f'{W_NS}h')), ('12240', '15840'))
                margins = section.find(f'{W_NS}pgMar')
                self.assertEqual(
                    {key: margins.get(f'{W_NS}{key}') for key in self.EXPECTED_MARGINS},
                    self.EXPECTED_MARGINS,
                )

    def test_department_name_is_centered_without_indent(self):
        for endpoint in self.REQUESTS:
            with self.subTest(endpoint=endpoint):
                response = self.client.post(endpoint, json={**self.COMMON, **self.REQUESTS[endpoint]})
                self.assertEqual(response.status_code, 200)
                with zipfile.ZipFile(io.BytesIO(response.data)) as archive:
                    header = ET.fromstring(archive.read('word/header1.xml'))
                paragraph = next(
                    p for p in header.iter(f'{W_NS}p')
                    if 'COMPUTER SCIENCE DEPARTMENT' in ''.join(t.text or '' for t in p.iter(f'{W_NS}t'))
                )
                props = paragraph.find(f'{W_NS}pPr')
                self.assertEqual(props.find(f'{W_NS}jc').get(f'{W_NS}val'), 'center')
                indent = props.find(f'{W_NS}ind')
                if indent is not None:
                    for attr in ('left', 'right', 'start', 'end', 'firstLine', 'hanging'):
                        self.assertIn(indent.get(f'{W_NS}{attr}', '0'), ('0',), attr)


class GenerateCoverDepartmentTests(TestCase):
    def setUp(self):
        app.config['TESTING'] = True
        self.client = app.test_client()
        self.tracker = self.enterContext(patch('app.track_download'))

    def generate(self, department=None, endpoint='/api/generate/assignment'):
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
        return self.client.post(endpoint, json=payload)

    def test_default_department_is_computer_science(self):
        response = self.generate()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.tracker.call_args.kwargs['department'], 'cs')
        xml = document_xml(response.data)
        self.assertIn('COMPUTER SCIENCE DEPARTMENT', xml)
        self.assertIn('BSCS', xml)
        self.assertNotIn('{{ program_code }}', xml)
        self.assertNotIn('{{ department_name }}', xml)

    def test_software_engineering_uses_computer_science_department(self):
        response = self.generate('se')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.tracker.call_args.kwargs['department'], 'se')
        xml = document_xml(response.data)
        self.assertIn('COMPUTER SCIENCE DEPARTMENT', xml)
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
        self.assertIn('COMPUTER SCIENCE DEPARTMENT', xml)
        self.assertIn('BSCS', xml)

    def test_assignment_output_keeps_existing_subject_and_marks(self):
        response = self.generate()
        self.assertEqual(response.status_code, 200)
        xml = document_xml(response.data)
        self.assertIn('Test Subject', xml)
        self.assertNotIn('Test Subject(Lab)', xml)
        self.assertIn('03', xml)
        self.assertEqual(self.tracker.call_args.kwargs['document_type'], 'assignment')

    def test_legacy_generate_path_is_removed(self):
        response = self.generate(endpoint='/api/generate')
        self.assertEqual(response.status_code, 404)
        self.tracker.assert_not_called()

    def test_rejects_missing_required_cover_fields_without_tracking(self):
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
        assert_required_cover_fields(
            self, self.client, '/api/generate/assignment', payload, self.tracker
        )


class GenerateProjectCoverTests(TestCase):
    def setUp(self):
        app.config['TESTING'] = True
        self.client = app.test_client()
        self.tracker = self.enterContext(patch('app.track_download'))

    def payload(self):
        return {
            'members': [
                {'studentName': 'Test Student', 'regNumber': '0123456'},
                {'studentName': 'Second Student', 'regNumber': '7654321'},
            ],
            'assignmentNumber': '2',
            'teacherName': 'Test Teacher',
            'subjectName': 'Programming Fundamentals',
            'semester': '1',
            'section': 'A',
            'department': 'cs',
            'date': '19 October, 2026',
        }

    def generate(self, **updates):
        payload = self.payload()
        payload.update(updates)
        return self.client.post('/api/generate/project', json=payload)

    def test_generates_project_with_all_members_and_lab_subject(self):
        response = self.generate()

        self.assertEqual(response.status_code, 200)
        self.assertIn(
            'filename=0123456_Project_2.docx',
            response.headers['Content-Disposition'],
        )
        xml = document_xml(response.data)
        self.assertEqual(xml.count('Programming Fundamentals(Lab)'), 2)
        self.assertIn('COMPUTER SCIENCE DEPARTMENT', xml)
        self.assertIn('Project # 2', xml)
        self.assertIn('7.5', xml)
        self.assertIn('Test Student', xml)
        self.assertIn('0123456', xml)
        self.assertIn('Second Student', xml)
        self.assertIn('7654321', xml)
        self.assertNotIn('{%p', xml)
        self.assertNotIn('{{', xml)

        paragraphs = document_paragraphs(response.data)
        self.assertIn(
            'Student Names:Test Student, Second Student',
            paragraphs,
        )
        self.assertIn(
            'Reg Number:0123456, 7654321',
            paragraphs,
        )

        self.assertEqual(self.tracker.call_args.kwargs['subject'], 'Programming Fundamentals(Lab)')
        self.assertEqual(self.tracker.call_args.kwargs['student_name'], 'Test Student')
        self.assertEqual(self.tracker.call_args.kwargs['registration_number'], '0123456')
        self.assertEqual(self.tracker.call_args.kwargs['document_type'], 'project')

    def test_single_member_is_rendered_without_a_comma(self):
        response = self.generate(members=[self.payload()['members'][0]])

        self.assertEqual(response.status_code, 200)
        paragraphs = document_paragraphs(response.data)
        student_paragraph = next(
            paragraph for paragraph in paragraphs
            if paragraph.startswith('Student Names:')
        )
        registration_paragraph = next(
            paragraph for paragraph in paragraphs
            if paragraph.startswith('Reg Number:')
        )
        self.assertEqual(student_paragraph, 'Student Names:Test Student')
        self.assertEqual(registration_paragraph, 'Reg Number:0123456')
        self.assertNotIn(',', student_paragraph)
        self.assertNotIn(',', registration_paragraph)

    def test_normalises_existing_lab_suffix_without_duplication(self):
        for subject in ('Programming Fundamentals(Lab)', 'Programming Fundamentals (Lab)'):
            with self.subTest(subject=subject):
                response = self.generate(subjectName=subject)
                self.assertEqual(response.status_code, 200)
                xml = document_xml(response.data)
                self.assertEqual(xml.count('Programming Fundamentals(Lab)'), 2)
                self.assertNotIn('(Lab)(Lab)', xml)

    def test_uses_existing_ai_department_mapping(self):
        response = self.generate(department='ai')
        self.assertEqual(response.status_code, 200)
        xml = document_xml(response.data)
        self.assertIn('DEPARTMENT OF ROBOTICS AND ARTIFICIAL INTELLIGENCE', xml)
        self.assertIn('BSAI', xml)

    def test_rejects_missing_or_incomplete_members(self):
        invalid_members = (
            None,
            [],
            [{'studentName': '', 'regNumber': '1234567'}],
            [{'studentName': 'Test Student', 'regNumber': ''}],
            [{'studentName': 'Test Student', 'regNumber': '12A4567'}],
        )
        for members in invalid_members:
            with self.subTest(members=members):
                response = self.generate(members=members)
                self.assertEqual(response.status_code, 400)
                self.assertIn('error', response.get_json())

    def test_accepts_six_members_and_rejects_more(self):
        def make_members(count):
            return [{'studentName': f'Student {chr(65 + i)}', 'regNumber': f'{1000000 + i}'}
                    for i in range(count)]

        response = self.generate(members=make_members(6))
        self.assertEqual(response.status_code, 200)

        response = self.generate(members=make_members(7))
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.get_json(),
                         {'error': 'A project can have at most 6 members.'})

    def test_rejects_missing_required_cover_fields_without_tracking(self):
        assert_required_cover_fields(
            self, self.client, '/api/generate/project', self.payload(), self.tracker
        )


class GenerateTaskCoverTests(TestCase):
    def setUp(self):
        app.config['TESTING'] = True
        self.client = app.test_client()
        self.tracker = self.enterContext(patch('app.track_download'))
        self.error_tracker = self.enterContext(patch('app.track_error'))

    def generate(self, **updates):
        payload = {
            'studentName': 'Test Student', 'regNumber': '0123456',
            'taskNumber': '2', 'teacherName': 'Test Teacher',
            'subjectName': 'Programming Fundamentals', 'department': 'cs',
            'semester': '1', 'section': 'A', 'date': '19 October, 2026',
        }
        payload.update(updates)
        return self.client.post('/api/generate/task', json=payload)

    def test_generates_single_student_task_with_lab_subject_and_assignment_marks(self):
        response = self.generate()
        self.assertEqual(response.status_code, 200)
        self.assertIn('filename=0123456_Task_2.docx', response.headers['Content-Disposition'])
        paragraphs = document_paragraphs(response.data)
        self.assertIn('Student Name:Test Student', paragraphs)
        self.assertIn('Reg Number:0123456', paragraphs)
        xml = document_xml(response.data)
        self.assertIn('Lab Task # 2', xml)
        self.assertIn('>03<', xml)
        self.assertNotIn('>7.5<', xml)
        self.assertNotIn('Student Names:', xml)
        self.assertNotIn('{{', xml)
        self.assertEqual(xml.count('Programming Fundamentals(Lab)'), 2)
        tracked = self.tracker.call_args.kwargs
        self.assertEqual(tracked['document_type'], 'task')
        self.assertEqual(tracked['assignment_number'], '2')
        self.assertEqual(tracked['registration_number'], '0123456')
        self.assertEqual(tracked['subject'], 'Programming Fundamentals(Lab)')

    def test_existing_lab_suffixes_are_not_duplicated(self):
        for subject in ('Algorithms (Lab)', 'Algorithms(lab)', 'Algorithms (Lab) (LAB) '):
            with self.subTest(subject=subject):
                response = self.generate(subjectName=subject)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(document_xml(response.data).count('Algorithms(Lab)'), 2)

    def test_department_mapping_and_escaping_are_preserved(self):
        response = self.generate(department='ai', studentName='Ali & Ahmed')
        self.assertEqual(response.status_code, 200)
        xml = document_xml(response.data)
        self.assertIn('BSAI', xml)
        self.assertIn('DEPARTMENT OF ROBOTICS AND ARTIFICIAL INTELLIGENCE', xml)
        self.assertIn('Student Name:Ali & Ahmed', document_paragraphs(response.data))

    def test_invalid_single_student_payloads_are_rejected_without_tracking(self):
        for updates in (
            {'studentName': ''}, {'studentName': 'Student 2'},
            {'regNumber': ''}, {'regNumber': 'ABC'}, {'subjectName': ''},
            {'taskNumber': None}, {'taskNumber': '0'}, {'taskNumber': '11'},
            {'taskNumber': '1.5'}, {'taskNumber': True},
        ):
            with self.subTest(updates=updates):
                self.assertEqual(self.generate(**updates).status_code, 400)
        self.assertEqual(self.client.post('/api/generate/task', json=['invalid']).status_code, 400)
        self.tracker.assert_not_called()

    def test_rejects_missing_required_cover_fields_without_tracking(self):
        payload = {
            'studentName': 'Test Student', 'regNumber': '0123456',
            'taskNumber': '2', 'teacherName': 'Test Teacher',
            'subjectName': 'Programming Fundamentals', 'department': 'cs',
            'semester': '1', 'section': 'A', 'date': '19 October, 2026',
        }
        assert_required_cover_fields(
            self, self.client, '/api/generate/task', payload, self.tracker
        )

    def test_tracking_failure_does_not_prevent_download(self):
        self.tracker.side_effect = RuntimeError('Database unavailable')
        self.assertEqual(self.generate().status_code, 200)

    def test_generation_failure_is_reported(self):
        with patch('app.render_cover_document', side_effect=RuntimeError('Render failed')):
            response = self.generate()
        self.assertEqual(response.status_code, 500)
        self.assertEqual(response.get_json()['error'], GENERATION_ERROR)
        self.error_tracker.assert_called_once()
        self.tracker.assert_not_called()


class GenerationErrorResponseTests(TestCase):
    """Server failures must reach the logs and the admin tracker, never the client."""

    COMMON = {
        'teacherName': 'Test Teacher', 'subjectName': 'Algorithms',
        'semester': '1', 'section': 'A', 'date': '19 October, 2026',
    }
    CASES = (
        ('/api/generate/assignment', {'studentName': 'Test Student', 'regNumber': '0123456',
                                      'assignmentNumber': '1'}),
        ('/api/generate/project', {'assignmentNumber': '1', 'members': [
            {'studentName': 'Test Student', 'regNumber': '0123456'}]}),
        ('/api/generate/task', {'studentName': 'Test Student', 'regNumber': '0123456',
                                'taskNumber': '1'}),
    )
    INTERNAL_DETAIL = 'boom at /var/task/backend/templates/secret.docx'

    def setUp(self):
        app.config['TESTING'] = True
        self.client = app.test_client()
        self.tracker = self.enterContext(patch('app.track_download'))
        self.error_tracker = self.enterContext(patch('app.track_error'))

    def assert_safe_failure(self, endpoint, payload, internal_text):
        with self.assertLogs(level='ERROR') as logs:
            response = self.client.post(endpoint, json={**self.COMMON, **payload})
        self.assertEqual(response.status_code, 500)
        self.assertEqual(response.get_json(), {'error': GENERATION_ERROR})
        self.assertNotIn(internal_text, response.get_data(as_text=True))
        self.assertNotIn('/var/task', response.get_data(as_text=True))
        # Developers still get the real error: in the server log (with traceback) ...
        self.assertIn(internal_text, '\n'.join(logs.output))
        self.assertIn('Traceback', '\n'.join(logs.output))
        # ... and in the admin error tracker.
        self.assertIn(internal_text, self.error_tracker.call_args.kwargs['error_message'])
        self.assertEqual(self.error_tracker.call_args.kwargs['input_params']['endpoint'], endpoint)
        self.tracker.assert_not_called()

    def test_render_failure_hides_internal_error_text(self):
        for endpoint, payload in self.CASES:
            with self.subTest(endpoint=endpoint):
                self.error_tracker.reset_mock()
                with patch('app.render_cover_document', side_effect=RuntimeError(self.INTERNAL_DETAIL)):
                    self.assert_safe_failure(endpoint, payload, self.INTERNAL_DETAIL)

    def test_missing_template_hides_server_path(self):
        missing_dir = '/var/task/backend/missing-templates'
        for endpoint, payload in self.CASES:
            with self.subTest(endpoint=endpoint):
                self.error_tracker.reset_mock()
                with patch('app.TEMPLATE_DIR', missing_dir):
                    self.assert_safe_failure(endpoint, payload, missing_dir)

    def test_error_tracking_failure_is_logged_not_swallowed(self):
        self.error_tracker.side_effect = RuntimeError('Supabase is down')
        for endpoint, payload in self.CASES:
            with self.subTest(endpoint=endpoint):
                with patch('app.render_cover_document', side_effect=RuntimeError(self.INTERNAL_DETAIL)), \
                        self.assertLogs(level='ERROR') as logs:
                    response = self.client.post(endpoint, json={**self.COMMON, **payload})
                output = '\n'.join(logs.output)
                self.assertEqual(response.status_code, 500)
                self.assertEqual(response.get_json(), {'error': GENERATION_ERROR})
                self.assertIn(self.INTERNAL_DETAIL, output)  # the original failure
                self.assertIn('Error tracking failed', output)  # and the tracking failure
                self.assertIn('Supabase is down', output)

    def test_non_object_json_is_a_client_error_not_a_crash(self):
        for endpoint, _ in self.CASES:
            for body in ([1], 'text', 5):
                with self.subTest(endpoint=endpoint, body=body):
                    response = self.client.post(endpoint, json=body)
                    self.assertEqual(response.status_code, 400)
                    self.assertIn('error', response.get_json())
        self.error_tracker.assert_not_called()

    def test_validation_errors_still_return_their_helpful_message(self):
        response = self.client.post('/api/generate/project', json={
            **self.COMMON, 'assignmentNumber': '1',
            'members': [{'studentName': 'Student 2', 'regNumber': '0123456'}]})
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.get_json(),
                         {'error': 'Student name for project member 1 cannot contain numbers.'})
        self.error_tracker.assert_not_called()
