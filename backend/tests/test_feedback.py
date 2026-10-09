import pytest
from unittest.mock import patch, MagicMock
from app import app

@pytest.fixture
def client():
    app.config['TESTING'] = True
    with app.test_client() as client:
        yield client

def test_submit_feedback_missing_rating(client):
    res = client.post('/api/feedback', json={
        'message': 'Great tool!',
    })
    assert res.status_code == 400
    data = res.get_json()
    assert 'Rating is required' in data['error']

def test_submit_feedback_invalid_rating(client):
    res = client.post('/api/feedback', json={
        'rating': 10,
        'message': 'Great tool!',
    })
    assert res.status_code == 400
    data = res.get_json()
    assert 'between 1 and 5' in data['error']

def test_submit_feedback_empty_message(client):
    res = client.post('/api/feedback', json={
        'rating': 5,
        'message': '   ',
    })
    assert res.status_code == 400
    data = res.get_json()
    assert 'message is required' in data['error']

def test_submit_feedback_invalid_email(client):
    res = client.post('/api/feedback', json={
        'rating': 5,
        'message': 'Love it!',
        'user_email': 'invalid-email',
    })
    assert res.status_code == 400
    data = res.get_json()
    assert 'valid email' in data['error']

@patch('app.submit_feedback')
def test_submit_feedback_success(mock_submit, client):
    mock_submit.return_value = {
        'success': True,
        'data': {
            'id': 1,
            'rating': 5,
            'message': 'Works perfectly!',
            'feature': 'assignment_cover',
        }
    }
    res = client.post('/api/feedback', json={
        'rating': 5,
        'message': 'Works perfectly!',
        'feature': 'assignment_cover',
        'user_name': 'Ali',
        'user_email': 'ali@example.com',
    })
    assert res.status_code == 201
    data = res.get_json()
    assert data['ok'] is True
    assert 'received' in data['message'].lower()

def test_admin_feedback_unauthorized(client):
    # Without Authorization header
    res = client.get('/api/admin/feedback')
    assert res.status_code == 401

@patch('supabase_client._verify_admin_token')
@patch('app.get_feedback_data')
@patch('app.get_feedback_stats')
def test_admin_feedback_authorized(mock_stats, mock_feedback, mock_verify, client):
    mock_verify.return_value = ({'email': 'admin@test.com', 'id': 'admin123'}, None)
    mock_feedback.return_value = [
        {'id': 1, 'rating': 5, 'message': 'Superb!', 'feature': 'gpa_calculator', 'status': 'unread'}
    ]
    mock_stats.return_value = {
        'total_count': 1,
        'average_rating': 5.0,
        'rating_distribution': {'5': 1},
    }

    with patch('supabase_client._admin_email', 'admin@test.com'):
        res = client.get(
            '/api/admin/feedback',
            headers={'Authorization': 'Bearer test-admin-token'}
        )
        assert res.status_code == 200
        data = res.get_json()
        assert len(data['feedback']) == 1
        assert data['stats']['average_rating'] == 5.0
