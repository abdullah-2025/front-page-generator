import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import AdminLogin from './AdminLogin';
import AdminDashboard from './AdminDashboard';

// Mock Recharts ResponsiveContainer to avoid size calculation errors in jsdom
jest.mock('recharts', () => {
  const Original = jest.requireActual('recharts');
  return {
    ...Original,
    ResponsiveContainer: ({ children }) => <div className="recharts-mock">{children}</div>,
  };
});

describe('AdminLogin Component', () => {
  test('renders login header, inputs, and action buttons', () => {
    render(<AdminLogin onLoginSuccess={jest.fn()} />);

    expect(screen.getByRole('heading', { name: /admin portal/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/admin email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^password/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /return to main app/i })).toBeInTheDocument();
  });

  test('toggles password visibility when eye button is clicked', () => {
    render(<AdminLogin onLoginSuccess={jest.fn()} />);

    const passwordInput = screen.getByLabelText(/^password/i);
    const toggleButton = screen.getByRole('button', { name: /show password/i });

    expect(passwordInput).toHaveAttribute('type', 'password');
    fireEvent.click(toggleButton);
    expect(passwordInput).toHaveAttribute('type', 'text');
    fireEvent.click(toggleButton);
    expect(passwordInput).toHaveAttribute('type', 'password');
  });

  test('identifies missing browser Supabase variables on sign in', () => {
    render(<AdminLogin onLoginSuccess={jest.fn()} />);

    fireEvent.change(screen.getByLabelText(/admin email/i), {
      target: { value: 'admin@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^password/i), {
      target: { value: 'password' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    expect(screen.getByRole('alert')).toHaveTextContent('REACT_APP_SUPABASE_URL');
    expect(screen.getByRole('alert')).toHaveTextContent('REACT_APP_SUPABASE_ANON_KEY');
  });
});

describe('AdminDashboard Component', () => {
  const mockSession = {
    access_token: 'fake-token-123',
    user: { email: 'admin@szabist.pk' },
  };

  const mockSummary = {
    total_visits: 1250,
    total_page_views: 4500,
    total_downloads: 320,
    total_gpa_calculations: 85,
    total_errors: 2,
  };

  const mockVisits = {
    daily_visits: [
      { date: '2026-10-01', visits: 40, page_views: 120 },
      { date: '2026-10-02', visits: 55, page_views: 180 },
    ],
    route_popularity: [
      { route: '/', count: 250 },
      { route: '/assignment', count: 180 },
      { route: '/task', count: 20 },
      { route: '/gpa', count: 65 },
    ],
  };

  const mockDownloads = {
    downloads: [
      {
        id: 1,
        student_name: 'Muhammad Ali',
        registration_number: '2012100',
        subject: 'Data Structures',
        document_type: 'assignment',
        department: 'cs',
        semester: '3',
        section: 'A',
        assignment_number: '1',
        created_at: '2026-10-04T10:00:00Z',
      },
      {
        id: 2,
        student_name: 'Sara Khan',
        registration_number: '2012101',
        subject: 'Calculus',
        document_type: 'project',
        department: 'ai',
        semester: '1',
        section: 'B',
        assignment_number: '2',
        created_at: '2026-10-04T11:30:00Z',
      },
      {
        id: 3,
        student_name: 'Zara Malik',
        registration_number: '2012102',
        subject: 'Computer Networks(Lab)',
        document_type: 'task',
        department: 'se',
        semester: '5',
        section: 'C',
        assignment_number: '3',
        created_at: '2026-10-04T12:00:00Z',
      },
    ],
    document_type_distribution: [
      { document_type: 'assignment', label: 'Assignment Cover Pages', count: 1 },
      { document_type: 'project', label: 'Project Cover Pages', count: 1 },
      { document_type: 'task', label: 'Task Cover Pages', count: 1 },
    ],
    subject_distribution: [
      { subject: 'Data Structures', count: 45 },
      { subject: 'Calculus', count: 30 },
    ],
    semester_distribution: [
      { semester: '1', count: 60 },
      { semester: '3', count: 80 },
    ],
    department_distribution: [
      { department: 'cs', label: 'Computer Science', count: 190 },
      { department: 'se', label: 'Software Engineering', count: 80 },
      { department: 'ai', label: 'Artificial Intelligence', count: 50 },
    ],
  };

  const mockErrors = {
    errors: [
      {
        id: 101,
        source: 'frontend',
        error_message: 'TypeError: Cannot read property of undefined',
        stack_trace: 'TypeError: Cannot read property\n    at Component.render (App.js:10)',
        created_at: '2026-10-04T12:00:00Z',
      },
      {
        id: 102,
        source: 'backend',
        error_message: 'DocxGenerationError: Template missing key',
        stack_trace: 'Traceback (most recent call last):\n  File "app.py", line 45',
        created_at: '2026-10-04T13:00:00Z',
      },
    ],
  };

  const mockFeedback = {
    feedback: [
      {
        id: 1,
        rating: 5,
        message: 'The assignment generator is extremely useful!',
        feature: 'assignment_cover',
        user_name: 'Usman Tariq',
        user_email: 'usman@szabist.pk',
        page_route: '/assignment',
        status: 'unread',
        created_at: '2026-10-04T14:00:00Z',
      },
      {
        id: 2,
        rating: 4,
        message: 'GPA calculator works accurately. Great job!',
        feature: 'gpa_calculator',
        user_name: 'Ayesha Khan',
        user_email: 'ayesha@szabist.pk',
        page_route: '/gpa',
        status: 'reviewed',
        created_at: '2026-10-04T15:00:00Z',
      },
      {
        id: 3,
        rating: 5,
        message: 'The project cover handles our group perfectly.',
        feature: 'project_cover',
        user_name: 'Hamza Ahmed',
        user_email: 'hamza@szabist.pk',
        page_route: '/project',
        status: 'reviewed',
        created_at: '2026-10-04T16:00:00Z',
      },
      {
        id: 4,
        rating: 5,
        message: 'The lab task cover works perfectly.',
        feature: 'task_cover',
        user_name: 'Zara Malik',
        page_route: '/task',
        status: 'reviewed',
        created_at: '2026-10-04T17:00:00Z',
      },
    ],
    stats: {
      total_count: 4,
      average_rating: 4.8,
      rating_distribution: { '5': 3, '4': 1 },
      unread_count: 1,
    },
  };

  beforeEach(() => {
    global.fetch = jest.fn((url) => {
      if (url.includes('/api/admin/summary')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(mockSummary) });
      }
      if (url.includes('/api/admin/visits')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(mockVisits) });
      }
      if (url.includes('/api/admin/downloads')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(mockDownloads) });
      }
      if (url.includes('/api/admin/errors')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(mockErrors) });
      }
      if (url.includes('/api/admin/feedback')) {
        const feature = new URL(url, 'http://localhost').searchParams.get('feature');
        const feedback = feature && feature !== 'all'
          ? mockFeedback.feedback.filter((row) => row.feature === feature)
          : mockFeedback.feedback;
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ ...mockFeedback, feedback }) });
      }
      return Promise.reject(new Error(`Unhandled URL: ${url}`));
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('renders header with email badge, refresh, and logout buttons', async () => {
    render(<AdminDashboard session={mockSession} onLogout={jest.fn()} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /dashboard/i })).toBeInTheDocument();
    });

    expect(screen.getByText('admin@szabist.pk')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /refresh/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /log out/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /main app/i })).toBeInTheDocument();
  });

  test('renders all 5 summary metric cards with formatted numbers', async () => {
    render(<AdminDashboard session={mockSession} onLogout={jest.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('1,250')).toBeInTheDocument();
      expect(screen.getByText('4,500')).toBeInTheDocument();
      expect(screen.getByText('320')).toBeInTheDocument();
      expect(screen.getByText('85')).toBeInTheDocument();
    });

    expect(screen.getByText('Unique Visits')).toBeInTheDocument();
    expect(screen.getByText('Page Views')).toBeInTheDocument();
    expect(screen.getByText('System Health')).toBeInTheDocument();
  });

  test('filters downloads by search query and toggles views', async () => {
    render(<AdminDashboard session={mockSession} onLogout={jest.fn()} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /all downloads/i })).toBeInTheDocument();
      expect(screen.getByText('Muhammad Ali')).toBeInTheDocument();
      expect(screen.getByText('Sara Khan')).toBeInTheDocument();
    });

    // Filter by student name
    const searchInput = screen.getByPlaceholderText(/filter student, roll, subject, department/i);
    fireEvent.change(searchInput, { target: { value: 'Sara' } });

    expect(screen.getByText('Sara Khan')).toBeInTheDocument();
    expect(screen.queryByText('Muhammad Ali')).not.toBeInTheDocument();

    // Clear search
    const clearBtn = screen.getByRole('button', { name: /clear search/i });
    fireEvent.click(clearBtn);

    expect(screen.getByText('Muhammad Ali')).toBeInTheDocument();
    expect(screen.getByText('Sara Khan')).toBeInTheDocument();

    // Switch view mode to Table
    const tableToggle = screen.getByRole('button', { name: /table view/i });
    fireEvent.click(tableToggle);
    expect(screen.getAllByRole('table').length).toBeGreaterThanOrEqual(1);

    // Switch back to Cards
    const cardToggle = screen.getByRole('button', { name: /card view/i });
    fireEvent.click(cardToggle);
    expect(document.querySelector('.admin-download-cards-list')).toBeInTheDocument();
  });

  test('shows department analytics and filters downloads by department', async () => {
    render(<AdminDashboard session={mockSession} onLogout={jest.fn()} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /department distribution/i })).toBeInTheDocument();
      expect(screen.getAllByText('Computer Science').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Artificial Intelligence').length).toBeGreaterThan(0);
    });

    const searchInput = screen.getByPlaceholderText(/filter student, roll, subject, department/i);
    fireEvent.change(searchInput, { target: { value: 'Artificial Intelligence' } });

    expect(screen.getByText('Sara Khan')).toBeInTheDocument();
    expect(screen.queryByText('Muhammad Ali')).not.toBeInTheDocument();
  });

  test('segments download records and analytics by cover page type', async () => {
    render(<AdminDashboard session={mockSession} onLogout={jest.fn()} />);

    const assignmentFilter = await screen.findByRole('button', {
      name: /assignment cover pages: 1 download/i,
    });
    const projectFilter = screen.getByRole('button', {
      name: /project cover pages: 1 download/i,
    });

    expect(screen.getByRole('heading', { name: /cover page types/i })).toBeInTheDocument();
    expect(screen.getByText('Muhammad Ali')).toBeInTheDocument();
    expect(screen.getByText('Sara Khan')).toBeInTheDocument();

    fireEvent.click(projectFilter);
    expect(screen.getByRole('heading', { name: /project cover page downloads/i })).toBeInTheDocument();
    expect(screen.getByText('Sara Khan')).toBeInTheDocument();
    expect(screen.queryByText('Muhammad Ali')).not.toBeInTheDocument();
    expect(screen.getAllByText(/project cover pages/i).length).toBeGreaterThan(0);

    fireEvent.click(assignmentFilter);
    expect(screen.getByRole('heading', { name: /assignment cover page downloads/i })).toBeInTheDocument();
    expect(screen.getByText('Muhammad Ali')).toBeInTheDocument();
    expect(screen.queryByText('Sara Khan')).not.toBeInTheDocument();
  });

  test('keeps task downloads separate in counts, records, and analytics', async () => {
    render(<AdminDashboard session={mockSession} onLogout={jest.fn()} />);
    const taskFilter = await screen.findByRole('button', { name: /lab task cover pages: 1 download/i });
    expect(screen.getByRole('button', { name: /all cover pages: 3 download/i })).toBeInTheDocument();
    expect(screen.getByText('Lab Task Cover')).toBeInTheDocument();
    fireEvent.click(taskFilter);
    expect(taskFilter).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('heading', { name: 'Lab Task Cover Page Downloads' })).toBeInTheDocument();
    expect(screen.getByText('2012102')).toBeInTheDocument();
    expect(screen.getByText('Computer Networks(Lab)')).toBeInTheDocument();
    expect(screen.queryByText('2012100')).not.toBeInTheDocument();
    expect(screen.queryByText('2012101')).not.toBeInTheDocument();
    const departmentChart = screen.getByRole('heading', { name: 'Department Distribution' }).closest('.admin-chart-card');
    expect(within(departmentChart).getByText('Software Engineering')).toBeInTheDocument();
    expect(within(departmentChart).queryByText('Computer Science')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /table view/i }));
    expect(screen.getByText('2012102')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /all cover pages: 3 download/i }));
    expect(screen.getByText('2012100')).toBeInTheDocument();
    expect(screen.getByText('2012101')).toBeInTheDocument();
    expect(screen.getByText('2012102')).toBeInTheDocument();
  });

  test('opens and closes error inspection modal dialog', async () => {
    render(<AdminDashboard session={mockSession} onLogout={jest.fn()} />);

    await waitFor(() => {
      expect(screen.getByText(/TypeError: Cannot read property of undefined/i)).toBeInTheDocument();
    });

    // Click the Inspect button for the error
    const inspectButtons = screen.getAllByRole('button', { name: /inspect/i });
    fireEvent.click(inspectButtons[0]);

    // Modal should be open
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /incident details/i })).toBeInTheDocument();
    expect(screen.getByText(/Stack Trace/i)).toBeInTheDocument();

    // Close modal
    const closeBtn = screen.getByRole('button', { name: /close dialog/i });
    fireEvent.click(closeBtn);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('renders mobile swipe hint and maintains table container when toggling table view on mobile', async () => {
    window.innerWidth = 375;
    window.dispatchEvent(new Event('resize'));

    render(<AdminDashboard session={mockSession} onLogout={jest.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Muhammad Ali')).toBeInTheDocument();
    });

    // On mobile, default view mode is cards
    expect(document.querySelector('.admin-download-cards-list')).toBeInTheDocument();

    // Toggle to Table view
    const tableToggle = screen.getByRole('button', { name: /table view/i });
    fireEvent.click(tableToggle);

    // Table wrapper is rendered with mobile scroll hint
    const tableWrap = document.querySelector('.admin-table-wrap');
    expect(tableWrap).toBeInTheDocument();
    expect(screen.getAllByText(/swipe horizontally to view full table/i).length).toBeGreaterThanOrEqual(1);

    // Switch back to Cards
    const cardToggle = screen.getByRole('button', { name: /card view/i });
    fireEvent.click(cardToggle);
    expect(document.querySelector('.admin-download-cards-list')).toBeInTheDocument();
  });

  test('renders user feedback section with ratings, student names, and messages', async () => {
    render(<AdminDashboard session={mockSession} onLogout={jest.fn()} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /user feedback/i })).toBeInTheDocument();
    });

    expect(screen.getByText('Usman Tariq')).toBeInTheDocument();
    expect(screen.getByText('Ayesha Khan')).toBeInTheDocument();
    expect(screen.getByText('Hamza Ahmed')).toBeInTheDocument();
    expect(screen.getByText('The assignment generator is extremely useful!')).toBeInTheDocument();
    expect(screen.getByText('GPA calculator works accurately. Great job!')).toBeInTheDocument();
    expect(screen.getByText('The project cover handles our group perfectly.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Project' })).toBeInTheDocument();
  });

  test('filters feedback by search query and opens feedback inspect modal', async () => {
    render(<AdminDashboard session={mockSession} onLogout={jest.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Usman Tariq')).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText(/filter message, student, email/i);
    fireEvent.change(searchInput, { target: { value: 'Usman' } });

    expect(screen.getByText('Usman Tariq')).toBeInTheDocument();
    expect(screen.queryByText('Ayesha Khan')).not.toBeInTheDocument();

    // Clear search
    const clearBtn = screen.getByRole('button', { name: /clear feedback search/i });
    fireEvent.click(clearBtn);

    expect(screen.getByText('Usman Tariq')).toBeInTheDocument();
    expect(screen.getByText('Ayesha Khan')).toBeInTheDocument();

    // Click view details on first feedback item
    const viewDetailsButtons = screen.getAllByRole('button', { name: /view details/i });
    fireEvent.click(viewDetailsButtons[0]);

    // Check dialog opens
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /feedback details/i })).toBeInTheDocument();
  });

  test('filters task feedback and shows its category in the inspection dialog', async () => {
    render(<AdminDashboard session={mockSession} onLogout={jest.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Lab Task', exact: true }));
    await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('feature=task_cover'), expect.any(Object)
    ));
    await waitFor(() => expect(screen.queryByText('Usman Tariq')).not.toBeInTheDocument());
    expect(screen.getByText('The lab task cover works perfectly.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /view details/i }));
    expect(within(screen.getByRole('dialog')).getByText('Lab Task Cover Page')).toBeInTheDocument();
  });
  test('offers the archived filter and updates unread counts across status transitions', async () => {
    render(<AdminDashboard session={mockSession} onLogout={jest.fn()} />);
    await screen.findByText('Usman Tariq');
    expect(screen.getByRole('button', { name: 'Unread (1)' })).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /view details/i })[0]);
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Mark Reviewed' }));
    await screen.findByRole('button', { name: 'Unread (0)' });
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Mark Unread' }));
    await screen.findByRole('button', { name: 'Unread (1)' });
    fireEvent.click(screen.getByRole('button', { name: 'Archive' }));
    await screen.findByRole('button', { name: 'Unread (0)' });
    fireEvent.click(screen.getByRole('button', { name: 'Archived' }));
    await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('status=archived'), expect.any(Object)
    ));
  });

});
