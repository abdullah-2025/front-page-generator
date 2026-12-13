import os
import sys
from pathlib import Path
from unittest import TestCase
from unittest.mock import patch

from flask import Flask, jsonify

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import app, configure_cors, get_allowed_origins

PRODUCTION_FRONTEND = 'https://szabist-front-page.vercel.app'
EVIL = 'https://evil.example.com'


def env(**values):
    """Patch the environment with only the CORS-related variables given."""
    base = {'VERCEL_ENV': '', 'APP_ENV': '', 'ALLOWED_ORIGINS': ''}
    return patch.dict(os.environ, {**base, **values})


def make_app(**values):
    """Build a throwaway app configured the same way app.py configures itself."""
    with env(**values):
        test_app = Flask(__name__)

        @test_app.route('/api/ping', methods=['GET', 'POST', 'PATCH'])
        def ping():
            return jsonify(ok=True)

        @test_app.route('/not-api')
        def not_api():
            return jsonify(ok=True)

        configure_cors(test_app, get_allowed_origins())
    return test_app.test_client()


def preflight(client, origin, method='POST', headers='content-type', path='/api/ping'):
    return client.options(path, headers={
        'Origin': origin,
        'Access-Control-Request-Method': method,
        'Access-Control-Request-Headers': headers,
    })


class AllowedOriginsTests(TestCase):
    def test_reads_exact_origins_from_env_and_normalises_them(self):
        with env(VERCEL_ENV='production',
                 ALLOWED_ORIGINS=' https://Szabist-Front-Page.vercel.app/ , https://cover.example.pk '):
            self.assertEqual(get_allowed_origins(), [PRODUCTION_FRONTEND, 'https://cover.example.pk'])

    def test_invalid_entries_are_dropped_with_a_warning(self):
        bad = ['*', 'https://*.vercel.app', 'szabist-front-page.vercel.app',
               'https://site.com/path', 'ftp://site.com', 'https://site.com$', 'null']
        with env(VERCEL_ENV='production', ALLOWED_ORIGINS=','.join([PRODUCTION_FRONTEND, *bad])), \
                self.assertLogs(level='WARNING') as logs:
            self.assertEqual(get_allowed_origins(), [PRODUCTION_FRONTEND])
        self.assertEqual(len(logs.output), len(bad))

    def test_development_defaults_to_local_frontend(self):
        for values in ({}, {'VERCEL_ENV': 'development'}, {'VERCEL_ENV': 'preview'},
                       {'APP_ENV': 'development'}):
            with self.subTest(values=values), env(**values):
                self.assertEqual(get_allowed_origins(),
                                 ['http://localhost:3000', 'http://127.0.0.1:3000'])

    def test_explicit_list_replaces_development_defaults(self):
        with env(ALLOWED_ORIGINS='http://localhost:4000'):
            self.assertEqual(get_allowed_origins(), ['http://localhost:4000'])

    def test_production_without_config_allows_nothing_and_logs_error(self):
        for values in ({'VERCEL_ENV': 'production'}, {'APP_ENV': 'production'}):
            with self.subTest(values=values), env(**values), self.assertLogs(level='ERROR') as logs:
                self.assertEqual(get_allowed_origins(), [])
            self.assertIn('ALLOWED_ORIGINS', logs.output[0])


class CorsBehaviourTests(TestCase):
    def setUp(self):
        self.client = make_app(VERCEL_ENV='production', ALLOWED_ORIGINS=PRODUCTION_FRONTEND)

    def test_own_frontend_is_allowed(self):
        response = self.client.post('/api/ping', headers={'Origin': PRODUCTION_FRONTEND})
        self.assertEqual(response.headers.get('Access-Control-Allow-Origin'), PRODUCTION_FRONTEND)

    def test_other_sites_and_lookalikes_are_not_allowed(self):
        for origin in (EVIL, 'https://szabist-front-page.vercel.app.evil.com',
                       'https://evil-szabist-front-page.vercel.app',
                       'http://szabist-front-page.vercel.app', 'null'):
            with self.subTest(origin=origin):
                response = self.client.post('/api/ping', headers={'Origin': origin})
                self.assertIsNone(response.headers.get('Access-Control-Allow-Origin'))
                pre = preflight(self.client, origin)
                self.assertIsNone(pre.headers.get('Access-Control-Allow-Origin'))

    def test_admin_preflight_allows_patch_with_authorization(self):
        response = preflight(self.client, PRODUCTION_FRONTEND, method='PATCH',
                             headers='authorization, content-type')
        self.assertEqual(response.headers.get('Access-Control-Allow-Origin'), PRODUCTION_FRONTEND)
        self.assertIn('PATCH', response.headers.get('Access-Control-Allow-Methods', ''))
        allowed_headers = response.headers.get('Access-Control-Allow-Headers', '').lower()
        self.assertIn('authorization', allowed_headers)
        self.assertIn('content-type', allowed_headers)

    def test_unexpected_methods_are_not_advertised(self):
        response = preflight(self.client, PRODUCTION_FRONTEND, method='DELETE')
        self.assertNotIn('DELETE', response.headers.get('Access-Control-Allow-Methods', ''))

    def test_cookies_are_not_shared_cross_origin(self):
        response = self.client.post('/api/ping', headers={'Origin': PRODUCTION_FRONTEND})
        self.assertIsNone(response.headers.get('Access-Control-Allow-Credentials'))

    def test_only_api_routes_get_cors_headers(self):
        response = self.client.get('/not-api', headers={'Origin': PRODUCTION_FRONTEND})
        self.assertIsNone(response.headers.get('Access-Control-Allow-Origin'))

    def test_requests_without_origin_still_work(self):
        # Same-origin calls, curl and server-to-server calls send no Origin header.
        self.assertEqual(self.client.post('/api/ping').status_code, 200)

    def test_production_without_config_blocks_every_site(self):
        with self.assertLogs(level='ERROR'):
            client = make_app(VERCEL_ENV='production')
        response = client.post('/api/ping', headers={'Origin': PRODUCTION_FRONTEND})
        self.assertIsNone(response.headers.get('Access-Control-Allow-Origin'))


class RealAppCorsTests(TestCase):
    """The real app (configured at import in the test environment) must not be wide open."""

    def test_real_app_does_not_echo_unknown_origins(self):
        response = app.test_client().get('/api/health', headers={'Origin': EVIL})
        self.assertEqual(response.status_code, 200)
        self.assertNotIn(response.headers.get('Access-Control-Allow-Origin'), ('*', EVIL))
