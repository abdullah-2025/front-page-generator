import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';

const mockGetSession = jest.fn();
const mockUnsubscribe = jest.fn();
let mockAuthCallback = null;

jest.mock('./supabaseClient', () => ({
  supabase: {
    auth: {
      getSession: (...args) => mockGetSession(...args),
      onAuthStateChange: (callback) => {
        mockAuthCallback = callback;
        return { data: { subscription: { unsubscribe: mockUnsubscribe } } };
      },
    },
  },
}));

jest.mock('./env', () => ({
  getAdminEmail: () => 'admin@example.com',
  getApiUrl: () => 'http://api.test',
}));

jest.mock('./AdminLogin', () => () => <div>Admin login form</div>);
jest.mock('./AdminDashboard', () => ({ session }) => (
  <div>Dashboard for {session.user.email}</div>
));

const AdminPage = require('./AdminPage').default;

const sessionFor = (email) => ({ user: { email } });

beforeEach(() => {
  jest.clearAllMocks();
  mockAuthCallback = null;
});

test('shows the auth check while the session is loading', () => {
  mockGetSession.mockReturnValue(new Promise(() => {}));
  render(<AdminPage />);
  expect(screen.getByText('Checking authentication…')).toBeInTheDocument();
});

test('shows the login form when there is no session', async () => {
  mockGetSession.mockResolvedValue({ data: { session: null } });
  render(<AdminPage />);
  expect(await screen.findByText('Admin login form')).toBeInTheDocument();
});

test('shows the dashboard for the admin email, case-insensitively', async () => {
  mockGetSession.mockResolvedValue({ data: { session: sessionFor('Admin@Example.com') } });
  render(<AdminPage />);
  expect(await screen.findByText('Dashboard for Admin@Example.com')).toBeInTheDocument();
});

test('denies access to a signed-in user who is not the admin', async () => {
  mockGetSession.mockResolvedValue({ data: { session: sessionFor('student@example.com') } });
  render(<AdminPage />);
  expect(await screen.findByRole('heading', { name: 'Access Denied' })).toBeInTheDocument();
});

test('stops loading and offers a retry when the session check fails', async () => {
  const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
  mockGetSession
    .mockRejectedValueOnce(new Error('Failed to fetch'))
    .mockResolvedValueOnce({ data: { session: null } });

  render(<AdminPage />);

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'We couldn’t check your sign-in. Check your connection and try again.'
  );
  expect(screen.queryByText('Checking authentication…')).not.toBeInTheDocument();
  expect(consoleError).toHaveBeenCalledWith(
    'Admin session check failed:',
    expect.any(Error)
  );

  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

  expect(await screen.findByText('Admin login form')).toBeInTheDocument();
  expect(mockGetSession).toHaveBeenCalledTimes(2);
  consoleError.mockRestore();
});

test('clears the failure screen when the auth listener later reports a session', async () => {
  const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
  mockGetSession.mockRejectedValueOnce(new Error('Failed to fetch'));

  render(<AdminPage />);
  await screen.findByRole('alert');

  act(() => mockAuthCallback('SIGNED_IN', sessionFor('admin@example.com')));

  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByText('Dashboard for admin@example.com')).toBeInTheDocument();
  consoleError.mockRestore();
});

test('reacts to auth changes and unsubscribes on unmount', async () => {
  mockGetSession.mockResolvedValue({ data: { session: null } });
  const { unmount } = render(<AdminPage />);
  await screen.findByText('Admin login form');

  act(() => mockAuthCallback('SIGNED_IN', sessionFor('admin@example.com')));
  expect(screen.getByText('Dashboard for admin@example.com')).toBeInTheDocument();

  act(() => mockAuthCallback('SIGNED_OUT', null));
  expect(screen.getByText('Admin login form')).toBeInTheDocument();

  unmount();
  expect(mockUnsubscribe).toHaveBeenCalledTimes(1);
});

test('App does not load the admin panel module until /admin is visited', () => {
  jest.isolateModules(() => {
    const adminPageFactory = jest.fn(() => () => null);
    jest.doMock('./AdminPage', adminPageFactory);
    jest.doMock('axios', () => ({ post: jest.fn() }));
    // CRA's Jest can't resolve react-router v7's package exports; the other
    // App tests mock it the same way.
    jest.doMock('react-router-dom', () => ({
      Routes: () => null,
      Route: () => null,
      useNavigate: () => jest.fn(),
      useLocation: () => ({ pathname: '/' }),
    }));
    require('./App');
    expect(adminPageFactory).not.toHaveBeenCalled();
  });
});
