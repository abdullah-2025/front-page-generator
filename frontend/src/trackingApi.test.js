import { trackVisit, trackGpa } from './trackingApi';
import { getSessionId } from './sessionId';

jest.mock('./sessionId', () => ({ getSessionId: jest.fn(() => 'visitor-session') }));

describe('visit and GPA tracking environments', () => {
  const originalEnvironment = process.env.NODE_ENV;
  const originalFetch = global.fetch;
  let locationSpy;

  beforeEach(() => {
    process.env.NODE_ENV = 'production';
    global.fetch = jest.fn().mockResolvedValue({ ok: true });
    getSessionId.mockReturnValue('visitor-session');
    locationSpy = jest.spyOn(window, 'location', 'get');
    locationSpy.mockReturnValue({ hostname: 'cover.example.com' });
  });

  afterEach(() => {
    process.env.NODE_ENV = originalEnvironment;
    global.fetch = originalFetch;
    locationSpy.mockRestore();
  });

  test.each(['development', 'test'])('skips requests in %s', (environment) => {
    process.env.NODE_ENV = environment;
    trackVisit('/');
    trackGpa('grade', 5, 3.5);
    expect(global.fetch).not.toHaveBeenCalled();
    expect(getSessionId).not.toHaveBeenCalled();
  });

  test.each(['localhost', 'app.localhost', '127.0.0.1', '127.0.0.2', '0.0.0.0', '[::1]', '::1'])(
    'skips a production build served on %s', (hostname) => {
      locationSpy.mockReturnValue({ hostname });
      trackVisit('/');
      trackGpa('grade', 5, 3.5);
      expect(global.fetch).not.toHaveBeenCalled();
      expect(getSessionId).not.toHaveBeenCalled();
    }
  );

  test('tracks production visits and still deduplicates rapid renders', () => {
    trackVisit('/assignment');
    trackVisit('/assignment');
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/api/track/visit'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session_id: 'visitor-session', route: '/assignment', referrer: null, device_type: 'desktop',
      }),
    });
  });

  test('tracks GPA calculations in production', () => {
    trackGpa('grade', 5, 3.5);
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/api/track/gpa'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'grade', courses_count: 5, calculated_gpa: 3.5 }),
    });
  });
});
