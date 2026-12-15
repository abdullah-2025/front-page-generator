import React from 'react';
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';

jest.mock('./trackingApi', () => ({ trackVisit: jest.fn(), trackGpa: jest.fn() }));

const mockNavigate = jest.fn();

jest.mock('react-router-dom', () => ({
  Routes: ({ children }) => <div>{children}</div>,
  Route: ({ path, element }) => (path === '/' ? <div>{element}</div> : null),
  useInRouterContext: () => false,
  useNavigate: () => mockNavigate,
  useLocation: () => ({ pathname: '/' }),
  MemoryRouter: ({ children }) => <div>{children}</div>,
  BrowserRouter: ({ children }) => <div>{children}</div>,
}));

import App, { AssignmentPage, ProjectPage, TaskPage } from './App';

// Minimal stand-in for the fetch Response the generate flow reads.
const fileResponse = (body) => ({
  ok: true,
  status: 200,
  blob: () => Promise.resolve(new Blob([body])),
});

const generateRequest = (call) => {
  const [url, init] = global.fetch.mock.calls[call];
  return { url, init, payload: JSON.parse(init.body) };
};

const expectJsonPost = (init) => {
  expect(init.method).toBe('POST');
  expect(init.headers).toEqual({ 'Content-Type': 'application/json' });
};

beforeEach(() => {
  jest.clearAllMocks();
  global.fetch = jest.fn();
  localStorage.clear();
  sessionStorage.clear();
  jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

function fillRequiredCoverDetails(container) {
  fireEvent.change(container.querySelector('input[name="semester"]'), {
    target: { value: '1' },
  });
  fireEvent.change(container.querySelector('select[name="section"]'), {
    target: { value: 'A' },
  });
  fireEvent.change(container.querySelector('input[name="date"]'), {
    target: { value: '2026-10-19' },
  });
}

test('renders the home page tools', () => {
  render(<App />);
  expect(screen.getByRole('heading', {
    level: 1,
    name: 'Your cover page, ready before the deadline.',
  })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Pick a tool and get it done' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Create assignment cover' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Create project cover' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Create lab task cover' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Calculate my GPA' })).toBeInTheDocument();
});

test.each([
  ['Create assignment cover', '/assignment'],
  ['Create project cover', '/project'],
  ['Create lab task cover', '/task'],
  ['Calculate my GPA', '/gpa'],
])('"%s" opens %s', (buttonName, path) => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: buttonName }));
  expect(mockNavigate).toHaveBeenCalledWith(path);
});

test('hero and nav links route within the app', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('link', { name: 'Calculate GPA' }));
  expect(mockNavigate).toHaveBeenCalledWith('/gpa');
  fireEvent.click(screen.getByRole('link', { name: 'Assignment' }), { button: 0 });
  expect(mockNavigate).toHaveBeenCalledWith('/assignment');
});

test('home page swaps the body to the full-bleed layout and restores it on leave', () => {
  const { unmount } = render(<App />);
  expect(document.body).toHaveClass('home-body');
  unmount();
  expect(document.body).not.toHaveClass('home-body');
});

test('does not show a What\'s New popup on app start', () => {
  jest.useFakeTimers();
  render(<App />);
  act(() => jest.advanceTimersByTime(5000));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  jest.useRealTimers();
});

test('home feedback buttons (top bar and feedback band) open the form, with no floating trigger', async () => {
  render(<App />);
  expect(screen.queryByRole('button', { name: 'Share Feedback or Suggestions' })).not.toBeInTheDocument();
  const feedbackButtons = screen.getAllByRole('button', { name: 'Send feedback' });
  expect(feedbackButtons).toHaveLength(2);
  for (const button of feedbackButtons) {
    fireEvent.click(button);
    // The modal is lazy-loaded, so it appears after its chunk resolves.
    expect(await screen.findByRole('dialog', { name: /share your feedback/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /close feedback modal/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  }
});

test('assignment form defaults to CS and allows switching programs', () => {
  const { container } = render(<AssignmentPage />);
  const departmentSelect = container.querySelector('select[name="department"]');

  expect(departmentSelect).toHaveValue('cs');
  expect(departmentSelect.options).toHaveLength(3);
  expect(departmentSelect.options[0]).toHaveTextContent('Computer Science');
  expect(departmentSelect.options[1]).toHaveTextContent('Software Engineering');
  expect(departmentSelect.options[2]).toHaveTextContent('Artificial Intelligence');

  fireEvent.change(departmentSelect, { target: { value: 'se' } });
  expect(departmentSelect).toHaveValue('se');

  fireEvent.change(departmentSelect, { target: { value: 'ai' } });
  expect(departmentSelect).toHaveValue('ai');

  fireEvent.change(departmentSelect, { target: { value: 'cs' } });
  expect(departmentSelect).toHaveValue('cs');
});

test.each([
  ['assignment', AssignmentPage, 'Generate Assignment Cover Page'],
  ['project', ProjectPage, 'Generate Project Cover Page'],
  ['lab task', TaskPage, 'Generate Lab Task Cover Page'],
])('%s requires semester, section, and date before generation', (_type, Page, buttonName) => {
  const { container } = render(<Page />);
  const semester = screen.getByLabelText(/^Semester/);
  const section = screen.getByLabelText(/^Section/);
  const date = screen.getByLabelText(/^Date/);

  expect(semester).toBeRequired();
  expect(section).toBeRequired();
  expect(date).toBeRequired();
  expect(semester.validity.valueMissing).toBe(true);
  expect(section.validity.valueMissing).toBe(true);
  expect(date.validity.valueMissing).toBe(true);
  expect(container.querySelectorAll('.required-indicator')).toHaveLength(3);

  fireEvent.click(screen.getByRole('button', { name: buttonName }));
  expect(global.fetch).not.toHaveBeenCalled();
  expect(screen.getByText('Semester is required.')).toBeInTheDocument();
  expect(screen.getByText('Section is required.')).toBeInTheDocument();
  expect(screen.getByText('Date is required.')).toBeInTheDocument();
});

test('project form adds and removes member fields dynamically', () => {
  render(<ProjectPage />);

  expect(screen.getAllByLabelText('Student Name')).toHaveLength(1);
  expect(screen.getAllByLabelText('Registration Number')).toHaveLength(1);

  fireEvent.click(screen.getByRole('button', { name: 'Add Member' }));
  expect(screen.getAllByLabelText('Student Name')).toHaveLength(2);
  expect(screen.getAllByLabelText('Registration Number')).toHaveLength(2);

  fireEvent.change(screen.getAllByLabelText('Student Name')[1], {
    target: { value: 'Second Student' },
  });
  fireEvent.change(screen.getAllByLabelText('Registration Number')[1], {
    target: { value: '0234567' },
  });

  fireEvent.click(screen.getByRole('button', { name: 'Remove member 2' }));
  expect(screen.getAllByLabelText('Student Name')).toHaveLength(1);
  expect(screen.queryByDisplayValue('Second Student')).not.toBeInTheDocument();
  expect(screen.queryByDisplayValue('0234567')).not.toBeInTheDocument();
});

test('project form allows at most 6 members', () => {
  render(<ProjectPage />);

  for (let i = 0; i < 5; i += 1) {
    fireEvent.click(screen.getByRole('button', { name: 'Add Member' }));
  }

  expect(screen.getAllByLabelText('Student Name')).toHaveLength(6);
  expect(screen.queryByRole('button', { name: 'Add Member' })).not.toBeInTheDocument();
  expect(screen.getByText('Maximum of 6 members reached.')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Remove member 6' }));
  expect(screen.getAllByLabelText('Student Name')).toHaveLength(5);
  expect(screen.getByRole('button', { name: 'Add Member' })).toBeInTheDocument();
  expect(screen.queryByText('Maximum of 6 members reached.')).not.toBeInTheDocument();
});

test('project form submits ordered members to the project endpoint', async () => {
  global.fetch.mockResolvedValue(fileResponse('project'));
  Object.defineProperty(window.URL, 'createObjectURL', {
    configurable: true,
    value: jest.fn(() => 'blob:project-cover'),
  });
  jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

  const { container } = render(<ProjectPage />);
  fireEvent.change(screen.getByLabelText('Student Name'), {
    target: { value: 'First Student' },
  });
  fireEvent.change(screen.getByLabelText('Registration Number'), {
    target: { value: '0123456' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Add Member' }));
  fireEvent.change(screen.getAllByLabelText('Student Name')[1], {
    target: { value: 'Second Student' },
  });
  fireEvent.change(screen.getAllByLabelText('Registration Number')[1], {
    target: { value: '7654321' },
  });
  fireEvent.change(container.querySelector('input[name="teacherName"]'), {
    target: { value: 'Test Teacher' },
  });
  fireEvent.change(container.querySelector('input[name="subjectName"]'), {
    target: { value: 'Programming Fundamentals' },
  });
  fireEvent.change(container.querySelector('input[name="assignmentNumber"]'), {
    target: { value: '2' },
  });
  fillRequiredCoverDetails(container);

  fireEvent.submit(container.querySelector('form'));

  await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1));
  const { url, init, payload } = generateRequest(0);
  expect(url).toMatch(/\/api\/generate\/project$/);
  expectJsonPost(init);
  expect(payload.members).toEqual([
    { studentName: 'First Student', regNumber: '0123456' },
    { studentName: 'Second Student', regNumber: '7654321' },
  ]);
  expect(payload.studentName).toBeUndefined();
  expect(payload.regNumber).toBeUndefined();
});

test('task form has one student and keeps the existing number limits', () => {
  render(<TaskPage />);
  expect(screen.getByRole('heading', { name: 'Lab Task Cover Page' })).toBeInTheDocument();
  expect(screen.getByText('Create lab task cover page in seconds.')).toBeInTheDocument();
  expect(screen.getAllByLabelText('Student Name')).toHaveLength(1);
  expect(screen.getAllByLabelText('Registration Number')).toHaveLength(1);
  expect(screen.queryByRole('button', { name: 'Add Member' })).not.toBeInTheDocument();
  const number = screen.getByLabelText('Lab Task Number');
  expect(number).toHaveAttribute('min', '1');
  expect(number).toHaveAttribute('max', '10');
  fireEvent.change(number, { target: { value: '10' } });
  expect(number).toHaveValue(10);
  fireEvent.change(number, { target: { value: '11' } });
  expect(number).toHaveValue(10);
  fireEvent.change(screen.getByLabelText('Registration Number'), { target: { value: 'ABC' } });
  expect(screen.getByLabelText('Registration Number')).toHaveValue('');
});

test('task form submits single-student fields and downloads a Task file', async () => {
  global.fetch.mockResolvedValueOnce(fileResponse('task'));
  Object.defineProperty(window.URL, 'createObjectURL', {
    configurable: true, value: jest.fn(() => 'blob:task-cover'),
  });
  const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  const { container } = render(<TaskPage />);
  fireEvent.change(screen.getByLabelText('Student Name'), { target: { value: 'Test Student' } });
  fireEvent.change(screen.getByLabelText('Registration Number'), { target: { value: '0123456' } });
  fireEvent.change(screen.getByLabelText('Lab Task Number'), { target: { value: '2' } });
  fireEvent.change(container.querySelector('input[name="teacherName"]'), { target: { value: 'Test Teacher' } });
  fireEvent.change(container.querySelector('input[name="subjectName"]'), { target: { value: 'Algorithms' } });
  fillRequiredCoverDetails(container);
  fireEvent.submit(container.querySelector('form'));
  await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
  const { url, init, payload } = generateRequest(0);
  expect(url).toMatch(/\/api\/generate\/task$/);
  expectJsonPost(init);
  expect(payload).toEqual(expect.objectContaining({
    studentName: 'Test Student', regNumber: '0123456', taskNumber: '2',
    date: '19 October, 2026', department: 'cs',
  }));
  expect(payload.members).toBeUndefined();
  expect(payload.assignmentNumber).toBeUndefined();
  expect(click.mock.instances[0].download).toBe('0123456_Lab Task_2.docx');
  expect(screen.getByRole('button', { name: 'Generate Lab Task Cover Page' })).toBeEnabled();
  click.mockRestore();
});

test.each([
  ['assignment', AssignmentPage, 'Assignment', '/api/generate/assignment'],
  ['project', ProjectPage, 'Project', '/api/generate/project'],
  ['task', TaskPage, 'Lab Task', '/api/generate/task'],
])('%s confirms successful downloads, preserves values, and supports another download', async (type, Page, label, endpoint) => {
  global.fetch.mockResolvedValue(fileResponse('document'));
  Object.defineProperty(window.URL, 'createObjectURL', {
    configurable: true, value: jest.fn(() => 'blob:cover'),
  });
  const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  const { container } = render(<Page />);
  fireEvent.change(screen.getByLabelText('Student Name'), { target: { value: 'Test Student' } });
  fireEvent.change(screen.getByLabelText('Registration Number'), { target: { value: '0123456' } });
  fireEvent.change(container.querySelector('input[name="assignmentNumber"]'), { target: { value: '2' } });
  fillRequiredCoverDetails(container);
  const generate = screen.getByRole('button', { name: `Generate ${label} Cover Page` });
  for (let attempt = 0; attempt < 2; attempt += 1) {
    fireEvent.submit(container.querySelector('form'));
    const pageName = label.toLowerCase();
    const dialog = await screen.findByRole('dialog', { name: `Your ${pageName} cover page is ready!` });
    expect(dialog).toHaveAccessibleDescription(`Thanks for downloading. Find your ${pageName} cover page in your browser’s Downloads section.`);
    expect(screen.getByText(`${label} cover page generated`)).toBeInTheDocument();
    expect(click.mock.instances[attempt].download).toBe(`0123456_${label}_2.docx`);
    expect(generateRequest(attempt).url).toMatch(new RegExp(`${endpoint}$`));
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(generate).toHaveFocus();
    expect(screen.getByLabelText('Student Name')).toHaveValue('Test Student');
  }
  expect(click).toHaveBeenCalledTimes(2);
  click.mockRestore();
});

test('pending and failed requests do not show a success confirmation', async () => {
  let rejectRequest;
  global.fetch.mockReturnValueOnce(new Promise((resolve, reject) => { rejectRequest = reject; }));
  const alert = jest.spyOn(window, 'alert').mockImplementation(() => {});
  const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
  const { container } = render(<AssignmentPage />);
  fillRequiredCoverDetails(container);
  fireEvent.submit(container.querySelector('form'));
  expect(screen.getByRole('button', { name: 'Generating...' })).toBeDisabled();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  rejectRequest(new Error('Request failed'));
  await waitFor(() => expect(alert).toHaveBeenCalledWith('Failed to generate assignment cover page. Please try again.'));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Generate Assignment Cover Page' })).toBeEnabled();
  alert.mockRestore();
  consoleError.mockRestore();
});

test('a server error response shows the failure alert, not a download', async () => {
  // The body is still a readable blob, so only the status check stops a download.
  global.fetch.mockResolvedValueOnce({ ...fileResponse('{"error":"boom"}'), ok: false, status: 500 });
  Object.defineProperty(window.URL, 'createObjectURL', {
    configurable: true, value: jest.fn(() => 'blob:error'),
  });
  const alert = jest.spyOn(window, 'alert').mockImplementation(() => {});
  const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
  const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  const { container } = render(<AssignmentPage />);
  fillRequiredCoverDetails(container);
  fireEvent.click(screen.getByRole('button', { name: 'Generate Assignment Cover Page' }));
  await waitFor(() => expect(alert).toHaveBeenCalledWith('Failed to generate assignment cover page. Please try again.'));
  expect(click).not.toHaveBeenCalled();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Generate Assignment Cover Page' })).toBeEnabled();
  alert.mockRestore();
  consoleError.mockRestore();
  click.mockRestore();
});
