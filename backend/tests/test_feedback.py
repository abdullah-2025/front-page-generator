import os
import sys
from pathlib import Path
from unittest import TestCase
from unittest.mock import MagicMock, call, patch

# Both unittest discovery and pytest work from the repository root.
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import app
from supabase_client import (
    _get_visit_analytics, _get_visit_summary, _sanitise_text,
    check_feedback_rate_limit, get_department_distribution,
    get_document_type_distribution, get_downloads_data, get_feedback_stats,
    get_semester_distribution, get_subject_distribution, get_summary,
    get_visits_data, is_download_tracking_enabled, track_download, track_visit,
    track_gpa,
)


class FeedbackTests(TestCase):
    def setUp(self):
        app.config['TESTING'] = True
        self.client = app.test_client()
        self.limiter = self.enterContext(patch('app.check_feedback_rate_limit', return_value=0))

    def test_invalid_feedback(self):
        cases = [
            ({'message': 'Great tool!'}, 'Rating is required'),
            ({'rating': 10, 'message': 'Great tool!'}, 'between 1 and 5'),
            ({'rating': 5, 'message': '   '}, 'message is required'),
            ({'rating': 5, 'message': 'Love it!', 'user_email': 'invalid-email'}, 'valid email'),
        ]
        for payload, error in cases:
            with self.subTest(payload=payload), patch('app.submit_feedback') as submit:
                response = self.client.post('/api/feedback', json=payload)
                self.assertEqual(response.status_code, 400)
                self.assertIn(error, response.get_json()['error'])
                submit.assert_not_called()

    @patch('app.submit_feedback')
    def test_submit_feedback_success(self, submit):
        submit.return_value = {'success': True, 'data': {'id': 1}}
        response = self.client.post('/api/feedback', json={
            'rating': 5, 'message': 'Works perfectly!', 'feature': 'assignment_cover',
            'user_name': 'Ali', 'user_email': 'ali@example.com',
        })
        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.get_json()['ok'])
        submit.assert_called_once()

    @patch('app.submit_feedback')
    def test_submit_project_feedback_category(self, submit):
        submit.return_value = {'success': True, 'data': {'id': 2}}
        response = self.client.post('/api/feedback', json={
            'rating': 5,
            'message': 'Group project cover works well.',
            'feature': 'project_cover',
        })

        self.assertEqual(response.status_code, 201)
        self.assertEqual(submit.call_args.kwargs['feature'], 'project_cover')

    def test_admin_feedback_unauthorized(self):
        self.assertEqual(self.client.get('/api/admin/feedback').status_code, 401)

    @patch('app.submit_feedback')
    def test_submit_task_feedback_category(self, submit):
        submit.return_value = {'success': True, 'data': {'id': 3}}
        response = self.client.post('/api/feedback', json={
            'rating': 5, 'message': 'The lab task cover is helpful.', 'feature': 'task_cover',
        })
        self.assertEqual(response.status_code, 201)
        self.assertEqual(submit.call_args.kwargs['feature'], 'task_cover')

    @patch('supabase_client._admin_email', 'admin@test.com')
    @patch('supabase_client._verify_admin_token')
    @patch('app.get_feedback_data')
    @patch('app.get_feedback_stats')
    def test_admin_feedback_authorized(self, stats, feedback, verify):
        verify.return_value = ({'email': 'admin@test.com', 'id': 'admin123'}, None)
        feedback.return_value = [{'id': 1, 'rating': 5, 'status': 'archived'}]
        stats.return_value = {'total_count': 1, 'average_rating': 5.0}
        response = self.client.get('/api/admin/feedback?status=archived',
                                   headers={'Authorization': 'Bearer test-admin-token'})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()['stats']['average_rating'], 5.0)
        self.assertEqual(feedback.call_args.kwargs['status_filter'], 'archived')

    @patch('app.submit_feedback')
    def test_throttled_requests_do_not_write_feedback(self, submit):
        self.limiter.return_value = 120
        response = self.client.post('/api/feedback', json={'rating': 5, 'message': 'Hi!'},
                                    headers={'X-Forwarded-For': 'forged-address'},
                                    environ_overrides={'REMOTE_ADDR': '192.0.2.1'})
        self.assertEqual(response.status_code, 429)
        self.assertEqual(response.headers['Retry-After'], '120')
        self.assertIn('error', response.get_json())
        self.limiter.assert_called_once_with('192.0.2.1')
        submit.assert_not_called()

    @patch('app.submit_feedback')
    def test_limiter_failure_is_closed(self, submit):
        self.limiter.side_effect = RuntimeError('Database unavailable')
        response = self.client.post('/api/feedback', json={'rating': 5, 'message': 'Hi!'})
        self.assertEqual(response.status_code, 503)
        submit.assert_not_called()


class FeedbackErrorResponseTests(TestCase):
    def setUp(self):
        app.config['TESTING'] = True
        self.client = app.test_client()
        self.enterContext(patch('app.check_feedback_rate_limit', return_value=0))

    @patch('app.submit_feedback')
    def test_storage_failure_hides_database_error(self, submit):
        internal = 'relation "public.feedback" does not exist (SQLSTATE 42P01)'
        submit.return_value = {'success': False, 'error': internal}
        with self.assertLogs(level='ERROR') as logs:
            response = self.client.post('/api/feedback', json={'rating': 5, 'message': 'Hi!'})
        self.assertEqual(response.status_code, 500)
        self.assertEqual(response.get_json(), {'error': 'Failed to store feedback. Please try again.'})
        self.assertNotIn('feedback" does not exist', response.get_data(as_text=True))
        self.assertIn(internal, '\n'.join(logs.output))


class FeedbackStorageTests(TestCase):
    def setUp(self):
        self.enterContext(patch.dict(os.environ, {'VERCEL_ENV': 'production'}))

    def test_plain_language_is_preserved(self):
        for message in ['The CSRF token failed', 'Where do I reset my password?',
                        'The secret to success', 'service_role permissions failed']:
            self.assertEqual(_sanitise_text(message), message)

    def test_actual_secrets_are_redacted(self):
        for value in ['password=hunter2', 'token: abc123', '"secret": "two words"',
                      'SUPABASE_SERVICE_ROLE_KEY=abc123', 'Bearer abc.def.ghi',
                      'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.signature', 'sk_live_abc123']:
            with self.subTest(value=value):
                self.assertIn('[REDACTED]', _sanitise_text(value))
                self.assertNotIn(value, _sanitise_text(value))
        self.assertEqual(_sanitise_text('hello', 3), 'hel')
        self.assertIsNone(_sanitise_text(None))

    @patch('supabase_client._get_client')
    def test_download_tracking_stores_canonical_department(self, get_client):
        client = get_client.return_value
        track_download(
            session_id='session-1', subject='Algorithms', semester='3', section='A',
            assignment_number='1', teacher_name='Teacher', student_name='Student',
            registration_number='1234567', department='se',
        )
        payload = client.table.return_value.insert.call_args.args[0]
        self.assertEqual(payload['department'], 'se')
        self.assertEqual(payload['document_type'], 'assignment')

    @patch('supabase_client._get_client')
    def test_download_tracking_falls_back_before_migration(self, get_client):
        client = get_client.return_value
        execute = client.table.return_value.insert.return_value.execute
        execute.side_effect = [
            RuntimeError("Could not find the 'department' column in the schema cache"),
            MagicMock(),
        ]

        with self.assertLogs('supabase_client', level='WARNING') as logs:
            track_download(
                session_id='session-1', subject='Algorithms', semester='3', section='A',
                assignment_number='1', teacher_name='Teacher', student_name='Student',
                registration_number='1234567', department='ai',
            )

        self.assertIn("'department'", logs.output[0])
        self.assertIn('migration', logs.output[0])
        self.assertEqual(client.table.return_value.insert.call_count, 2)
        fallback_payload = client.table.return_value.insert.call_args_list[1].args[0]
        self.assertNotIn('department', fallback_payload)
        self.assertEqual(fallback_payload['document_type'], 'assignment')

    @patch('supabase_client._get_client')
    def test_download_tracking_handles_both_pending_analytics_migrations(self, get_client):
        client = get_client.return_value
        execute = client.table.return_value.insert.return_value.execute
        execute.side_effect = [
            RuntimeError("Could not find the 'department' column in the schema cache"),
            RuntimeError("Could not find the 'document_type' column in the schema cache"),
            MagicMock(),
        ]

        track_download(
            session_id='session-1', subject='Algorithms', semester='3', section='A',
            assignment_number='1', teacher_name='Teacher', student_name='Student',
            registration_number='1234567', department='ai', document_type='project',
        )

        self.assertEqual(client.table.return_value.insert.call_count, 3)
        final_payload = client.table.return_value.insert.call_args_list[2].args[0]
        self.assertNotIn('department', final_payload)
        self.assertNotIn('document_type', final_payload)

    def test_document_type_distribution_separates_all_cover_types(self):
        distribution = get_document_type_distribution([
            {'document_type': 'assignment'},
            {'document_type': 'project'},
            {'document_type': 'project'},
            {'document_type': 'task'},
            {},
        ])

        self.assertEqual(distribution, [
            {'document_type': 'assignment', 'label': 'Assignment Cover Pages', 'count': 2},
            {'document_type': 'project', 'label': 'Project Cover Pages', 'count': 2},
            {'document_type': 'task', 'label': 'Task Cover Pages', 'count': 1},
        ])

    @patch('supabase_client._get_client')
    def test_task_tracking_keeps_type_and_number(self, get_client):
        track_download(
            session_id='session-task', subject='Algorithms(Lab)', semester='3', section='A',
            assignment_number='2', teacher_name='Teacher', student_name='Student',
            registration_number='0123456', department='cs', document_type='task',
        )
        payload = get_client.return_value.table.return_value.insert.call_args.args[0]
        self.assertEqual(payload['document_type'], 'task')
        self.assertEqual(payload['assignment_number'], '2')

    @patch('supabase_client._get_client')
    def test_department_distribution_normalises_legacy_values(self, get_client):
        client = get_client.return_value
        query = client.table.return_value.select.return_value.not_.is_.return_value.order.return_value
        query.range.return_value = query
        query.execute.return_value = MagicMock(data=[
            {'department': 'cs'}, {'department': 'cs_se'},
            {'department': 'se'}, {'department': 'ai'}, {'department': 'ai'},
            {'department': 'unknown'},
        ], count=6)

        self.assertEqual(get_department_distribution(), [
            {'department': 'cs', 'label': 'Computer Science', 'count': 2},
            {'department': 'se', 'label': 'Software Engineering', 'count': 1},
            {'department': 'ai', 'label': 'Artificial Intelligence', 'count': 2},
        ])
    @patch('supabase_client._get_client')
    def test_downloads_read_falls_back_and_warns_before_migration(self, get_client):
        client = get_client.return_value
        query = client.table.return_value.select.return_value.order.return_value.order.return_value
        query.range.return_value = query
        query.execute.side_effect = [
            RuntimeError("Could not find the 'department' column in the schema cache"),
            MagicMock(data=[{'id': 1}], count=1),
        ]

        with self.assertLogs('supabase_client', level='WARNING') as logs:
            downloads = get_downloads_data()

        self.assertEqual(downloads, [{'id': 1, 'document_type': 'assignment'}])
        self.assertNotIn('department', client.table.return_value.select.call_args_list[1].args[0])
        self.assertIn("'department'", logs.output[0])
        self.assertIn('migration', logs.output[0])

    @patch('supabase_client._get_client')
    def test_department_distribution_warns_when_column_is_missing(self, get_client):
        query = get_client.return_value.table.return_value.select.return_value.not_.is_.return_value.order.return_value
        query.range.return_value = query
        query.execute.side_effect = RuntimeError(
            "Could not find the 'department' column in the schema cache")

        with self.assertLogs('supabase_client', level='WARNING') as logs:
            self.assertEqual(get_department_distribution(), [])

        self.assertIn("'department'", logs.output[0])
        self.assertIn('migration', logs.output[0])

    @patch('supabase_client._get_client')
    def test_downloads_are_fetched_in_pages_without_a_hundred_row_cap(self, get_client):
        client = get_client.return_value
        query = client.table.return_value.select.return_value.order.return_value.order.return_value
        query.range.return_value = query
        first_page = [{'id': row_id} for row_id in range(1000)]
        second_page = [{'id': 1000}, {'id': 1001}]
        query.execute.side_effect = [
            MagicMock(data=first_page, count=1002),
            MagicMock(data=second_page, count=1002),
        ]

        downloads = get_downloads_data()

        self.assertEqual(len(downloads), 1002)
        self.assertEqual(downloads[0]['id'], 0)
        self.assertEqual(downloads[-1]['id'], 1001)
        self.assertEqual(
            query.range.call_args_list,
            [call(0, 999), call(1000, 1999)],
        )

    @patch('supabase_client._get_client')
    def test_stats_and_summary_use_database_aggregate(self, get_client):
        client = MagicMock()
        get_client.return_value = client
        stats = {'total_count': 1501, 'average_rating': 4.2, 'unread_count': 1001,
                 'rating_distribution': {'4': 1201, '5': 300},
                 'feature_distribution': {'general': 1501}}
        client.rpc.return_value.execute.return_value.data = stats
        client.table.return_value.select.return_value.execute.return_value.data = []
        self.assertEqual(get_feedback_stats(), stats)
        summary = get_summary()
        self.assertEqual(summary['total_feedback'], 1501)
        self.assertEqual(summary['average_rating'], 4.2)
        client.rpc.assert_called_with('feedback_stats', {})
        self.assertNotIn(('user_feedback',), [call.args for call in client.table.call_args_list])

    @patch('supabase_client._get_client')
    def test_limiter_uses_shared_storage_and_hashes_address(self, get_client):
        client = get_client.return_value
        client.rpc.return_value.execute.return_value.data = 42
        self.assertEqual(check_feedback_rate_limit('192.0.2.1'), 42)
        name, args = client.rpc.call_args.args
        self.assertEqual(name, 'consume_feedback_attempt')
        self.assertEqual(len(args['client_key']), 64)
        self.assertNotIn('192.0.2.1', args['client_key'])


class VisitAnalyticsTests(TestCase):
    @staticmethod
    def rpc_response(data):
        response = MagicMock()
        response.execute.return_value = MagicMock(data=data)
        return response

    @patch('supabase_client._get_client')
    def test_summary_uses_database_aggregate_beyond_row_limit(self, get_client):
        client = MagicMock()
        get_client.return_value = client

        def rpc(function_name, _arguments):
            if function_name == 'visit_summary':
                return self.rpc_response({
                    'total_visits': 775,
                    'total_page_views': 1939,
                })
            if function_name == 'feedback_stats':
                return self.rpc_response({
                    'total_count': 0, 'average_rating': 0.0, 'unread_count': 0,
                    'rating_distribution': {}, 'feature_distribution': {},
                })
            raise AssertionError(f'Unexpected RPC: {function_name}')

        client.rpc.side_effect = rpc
        client.table.return_value.select.return_value.execute.return_value = MagicMock(count=0)

        summary = get_summary()

        self.assertEqual(summary['total_visits'], 775)
        self.assertEqual(summary['total_page_views'], 1939)
        self.assertIn(call('visit_summary', {}), client.rpc.call_args_list)
        self.assertNotIn(call('page_visits'), client.table.call_args_list)

    @patch('supabase_client._get_client')
    def test_thirty_day_analytics_use_complete_database_aggregate(self, get_client):
        expected = {
            'daily_visits': [
                {'date': '2026-10-20', 'visits': 400, 'page_views': 1000},
                {'date': '2026-10-21', 'visits': 375, 'page_views': 939},
            ],
            'route_popularity': [
                {'route': '/', 'count': 1200},
                {'route': '/assignment', 'count': 739},
            ],
        }
        client = get_client.return_value
        client.rpc.return_value = self.rpc_response(expected)

        analytics = get_visits_data()

        self.assertEqual(analytics, expected)
        self.assertEqual(
            sum(row['page_views'] for row in analytics['daily_visits']),
            1939,
        )
        self.assertEqual(
            sum(row['count'] for row in analytics['route_popularity']),
            1939,
        )
        client.rpc.assert_called_once_with('visit_analytics', {'lookback_days': 30})
        client.table.assert_not_called()

    def test_missing_summary_rpc_falls_back_to_every_page(self):
        client = MagicMock()
        client.rpc.return_value.execute.side_effect = RuntimeError(
            'Could not find the function public.visit_summary in the schema cache'
        )
        query = client.table.return_value.select.return_value.order.return_value
        query.range.return_value = query
        first_page = [
            {'session_id': f'session-{index % 419}'}
            for index in range(1000)
        ]
        second_page = [
            {'session_id': f'session-{419 + (index % 356)}'}
            for index in range(939)
        ]
        query.execute.side_effect = [
            MagicMock(data=first_page, count=1939),
            MagicMock(data=second_page, count=1939),
        ]

        summary = _get_visit_summary(client)

        self.assertEqual(summary, {'total_visits': 775, 'total_page_views': 1939})
        self.assertEqual(
            query.range.call_args_list,
            [call(0, 999), call(1000, 1999)],
        )

    def test_missing_analytics_rpc_falls_back_to_every_page(self):
        client = MagicMock()
        client.rpc.return_value.execute.side_effect = RuntimeError(
            'Could not find the function public.visit_analytics in the schema cache'
        )
        query = (
            client.table.return_value.select.return_value.gte.return_value
            .order.return_value.order.return_value
        )
        query.range.return_value = query
        first_page = [
            {
                'created_at': '2026-10-20T12:00:00+00:00',
                'route': '/',
                'session_id': f'session-{index % 400}',
            }
            for index in range(1000)
        ]
        second_page = [
            {
                'created_at': '2026-10-21T12:00:00+00:00',
                'route': '/assignment',
                'session_id': f'session-{400 + (index % 375)}',
            }
            for index in range(939)
        ]
        query.execute.side_effect = [
            MagicMock(data=first_page, count=1939),
            MagicMock(data=second_page, count=1939),
        ]

        analytics = _get_visit_analytics(client)

        self.assertEqual(analytics['daily_visits'], [
            {'date': '2026-10-20', 'visits': 400, 'page_views': 1000},
            {'date': '2026-10-21', 'visits': 375, 'page_views': 939},
        ])
        self.assertEqual(analytics['route_popularity'], [
            {'route': '/', 'count': 1000},
            {'route': '/assignment', 'count': 939},
        ])
        self.assertEqual(
            query.range.call_args_list,
            [call(0, 999), call(1000, 1999)],
        )


class DownloadTrackingEnvironmentTests(TestCase):
    def test_environment_detection_is_safe_by_default(self):
        cases = (
            ({}, False),
            ({'APP_ENV': 'development'}, False),
            ({'APP_ENV': 'production'}, True),
            ({'VERCEL_ENV': 'preview', 'APP_ENV': 'production'}, False),
            ({'VERCEL_ENV': 'development', 'APP_ENV': 'production'}, False),
            ({'VERCEL_ENV': 'production', 'APP_ENV': 'development'}, True),
        )

        for environment, expected in cases:
            with self.subTest(environment=environment), patch.dict(
                os.environ, environment, clear=True
            ):
                self.assertEqual(is_download_tracking_enabled(), expected)

    @patch('supabase_client._get_client')
    def test_non_production_downloads_never_reach_supabase(self, get_client):
        for environment in ({}, {'VERCEL_ENV': 'preview'}, {'APP_ENV': 'development'}):
            with self.subTest(environment=environment), patch.dict(
                os.environ, environment, clear=True
            ):
                track_download(
                    session_id='session-1', subject='Algorithms', semester='3', section='A',
                    assignment_number='1', teacher_name='Teacher', student_name='Student',
                    registration_number='1234567', department='cs',
                )

        get_client.assert_not_called()

    @patch('supabase_client._get_client')
    def test_vercel_production_downloads_still_insert(self, get_client):
        with patch.dict(os.environ, {'VERCEL_ENV': 'production'}, clear=True):
            track_download(
                session_id='session-1', subject='Algorithms', semester='3', section='A',
                assignment_number='1', teacher_name='Teacher', student_name='Student',
                registration_number='1234567', department='cs',
            )

        get_client.assert_called_once()
        get_client.return_value.table.assert_called_once_with('downloads')
        get_client.return_value.table.return_value.insert.return_value.execute.assert_called_once()


class VisitTrackingEnvironmentTests(TestCase):
    @patch('supabase_client._get_client')
    def test_non_production_visits_never_reach_supabase(self, get_client):
        environments = ({}, {'APP_ENV': 'development'},
                        {'VERCEL_ENV': 'preview', 'APP_ENV': 'production'},
                        {'VERCEL_ENV': 'development', 'APP_ENV': 'production'})
        for environment in environments:
            with self.subTest(environment=environment), patch.dict(
                os.environ, environment, clear=True
            ):
                track_visit('local-session', '/', None, 'desktop')
        get_client.assert_not_called()

    @patch('supabase_client._get_client')
    def test_production_visits_still_insert(self, get_client):
        for environment in ({'VERCEL_ENV': 'production'}, {'APP_ENV': 'production'}):
            with self.subTest(environment=environment), patch.dict(
                os.environ, environment, clear=True
            ):
                get_client.reset_mock()
                track_visit('visitor-session', '/assignment', None, 'mobile')
                get_client.return_value.table.assert_called_once_with('page_visits')
                get_client.return_value.table.return_value.insert.assert_called_once_with({
                    'session_id': 'visitor-session', 'route': '/assignment',
                    'referrer': None, 'device_type': 'mobile',
                })
                get_client.return_value.table.return_value.insert.return_value.execute.assert_called_once()


class GpaTrackingEnvironmentTests(TestCase):
    @patch('supabase_client._get_client')
    def test_non_production_gpa_calculations_never_reach_supabase(self, get_client):
        environments = ({}, {'APP_ENV': 'development'},
                        {'VERCEL_ENV': 'preview', 'APP_ENV': 'production'},
                        {'VERCEL_ENV': 'development', 'APP_ENV': 'production'})
        for environment in environments:
            with self.subTest(environment=environment), patch.dict(
                os.environ, environment, clear=True
            ):
                track_gpa('grade', 5, 3.5)
        get_client.assert_not_called()

    @patch('supabase_client._get_client')
    def test_production_gpa_calculations_still_insert(self, get_client):
        for environment in ({'VERCEL_ENV': 'production'}, {'APP_ENV': 'production'}):
            with self.subTest(environment=environment), patch.dict(
                os.environ, environment, clear=True
            ):
                get_client.reset_mock()
                track_gpa('grade', 5, 3.5)
                get_client.return_value.table.assert_called_once_with('gpa_calculations')
                get_client.return_value.table.return_value.insert.assert_called_once_with({
                    'mode': 'grade', 'courses_count': 5, 'calculated_gpa': 3.5,
                })
                get_client.return_value.table.return_value.insert.return_value.execute.assert_called_once()


class DownloadDistributionTests(TestCase):
    def test_mixed_valid_and_null_values_keep_valid_counts(self):
        downloads = [
            {'subject': 'Algorithms', 'semester': '3'},
            {'subject': None, 'semester': None},
            {'subject': ' Algorithms ', 'semester': ' 3 '},
            {'subject': 'Databases', 'semester': '4'},
        ]

        self.assertEqual(get_subject_distribution(downloads), [
            {'subject': 'Algorithms', 'count': 2},
            {'subject': 'Databases', 'count': 1},
        ])
        self.assertEqual(get_semester_distribution(downloads), [
            {'semester': 'Semester 3', 'count': 2},
            {'semester': 'Semester 4', 'count': 1},
        ])

    def test_empty_and_whitespace_values_are_skipped(self):
        downloads = [
            {'subject': '', 'semester': ''},
            {'subject': '   ', 'semester': '   '},
            {'subject': 'Networks', 'semester': '5'},
        ]

        self.assertEqual(get_subject_distribution(downloads), [
            {'subject': 'Networks', 'count': 1},
        ])
        self.assertEqual(get_semester_distribution(downloads), [
            {'semester': 'Semester 5', 'count': 1},
        ])

    def test_each_distribution_skips_invalid_values_independently(self):
        downloads = [
            {'subject': None, 'semester': '3'},
            {'subject': 'Algorithms', 'semester': None},
        ]

        self.assertEqual(get_subject_distribution(downloads), [
            {'subject': 'Algorithms', 'count': 1},
        ])
        self.assertEqual(get_semester_distribution(downloads), [
            {'semester': 'Semester 3', 'count': 1},
        ])

    def test_only_valid_values_are_counted_as_before(self):
        downloads = [
            {'subject': 'Databases', 'semester': '4'},
            {'subject': 'Databases', 'semester': '4'},
            {'subject': 'Networks', 'semester': '5'},
        ]

        self.assertEqual(get_subject_distribution(downloads), [
            {'subject': 'Databases', 'count': 2},
            {'subject': 'Networks', 'count': 1},
        ])
        self.assertEqual(get_semester_distribution(downloads), [
            {'semester': 'Semester 4', 'count': 2},
            {'semester': 'Semester 5', 'count': 1},
        ])

    def test_only_null_or_empty_values_return_empty_distributions(self):
        downloads = [
            {'subject': None, 'semester': None},
            {'subject': '', 'semester': ''},
            {'subject': '   ', 'semester': '   '},
            {},
        ]

        self.assertEqual(get_subject_distribution(downloads), [])
        self.assertEqual(get_semester_distribution(downloads), [])
