import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axios from 'axios';

jest.mock('axios');

let mockPath = '/';

jest.mock('react-router-dom', () => ({
  Routes: ({ children }) => <div>{children}</div>,
  Route: ({ path, element }) => (path === mockPath ? <div>{element}</div> : null),
  useNavigate: () => jest.fn(),
  MemoryRouter: ({ children }) => <div>{children}</div>,
  BrowserRouter: ({ children }) => <div>{children}</div>,
}));

import App from './App';

test('renders the main screen feature cards', () => {
  render(<App />);
  expect(screen.getByRole('button', { name: /assignment front page/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /gpa calculator/i })).toBeInTheDocument();
});

const renderAssignmentPage = () => {
  mockPath = '/assignment';
  return render(<App />);
};

const fillRequiredFields = () => {
  userEvent.type(screen.getByLabelText('Teacher Name'), 'Jane Doe');
  userEvent.type(screen.getByLabelText('Subject Name'), 'Programming');
  userEvent.type(screen.getByLabelText('Assignment Number'), '1');
  userEvent.selectOptions(screen.getByLabelText('Section'), 'A');
};

beforeEach(() => {
  axios.post.mockResolvedValue({ data: new Blob(['document']) });
  window.URL.createObjectURL = jest.fn(() => 'blob:assignment');
  window.fetch = jest.fn(() => Promise.resolve());
  HTMLAnchorElement.prototype.click = jest.fn();
});

afterEach(() => {
  jest.clearAllMocks();
  HTMLAnchorElement.prototype.click = HTMLElement.prototype.click;
  mockPath = '/';
});

test('submits with blank Student Name and Registration Number', async () => {
  renderAssignmentPage();
  fillRequiredFields();

  await userEvent.click(screen.getByRole('button', { name: /generate cover page/i }));

  await waitFor(() => expect(axios.post).toHaveBeenCalledWith(
      expect.stringContaining('/api/generate'),
      expect.objectContaining({
        studentName: '',
        regNumber: '',
        teacherName: 'Jane Doe',
        subjectName: 'Programming',
        assignmentNumber: '1',
        section: 'A',
      }),
      { responseType: 'blob' }
    ));
});

test.each(['Student Name', 'Teacher Name', 'Subject Name'])(
  'rejects special characters in %s',
  (label) => {
    renderAssignmentPage();
    const input = screen.getByLabelText(label);

    fireEvent.change(input, { target: { value: 'Valid Name&' } });

    expect(input).toHaveValue('');
  }
);

test('limits Registration Number to 12 numeric digits', async () => {
  renderAssignmentPage();
  const input = screen.getByLabelText('Registration Number');

  await userEvent.type(input, '1234567890123');

  expect(input).toHaveValue('123456789012');
  expect(input).toHaveAttribute('maxLength', '12');

  fireEvent.change(input, { target: { value: '1234A' } });
  expect(input).toHaveValue('123456789012');
});

test.each([
  ['Semester', '1', '8', '0', '9'],
  ['Assignment Number', '1', '4', '0', '5'],
])('%s accepts only its documented boundaries', (label, minimum, maximum, below, above) => {
  renderAssignmentPage();
  const input = screen.getByLabelText(label);

  fireEvent.change(input, { target: { value: minimum } });
  expect(input).toHaveValue(Number(minimum));
  fireEvent.change(input, { target: { value: maximum } });
  expect(input).toHaveValue(Number(maximum));
  fireEvent.change(input, { target: { value: below } });
  expect(input).toHaveValue(Number(maximum));
  fireEvent.change(input, { target: { value: above } });
  expect(input).toHaveValue(Number(maximum));
});

test('accepts a valid date and formats it in the submission payload', async () => {
  renderAssignmentPage();
  fillRequiredFields();
  fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-10-03' } });

  await userEvent.click(screen.getByRole('button', { name: /generate cover page/i }));

  await waitFor(() => expect(axios.post).toHaveBeenCalledWith(
      expect.stringContaining('/api/generate'),
      expect.objectContaining({ date: '3 October, 2026' }),
      { responseType: 'blob' }
    ));
});

test('requires a valid Section option', async () => {
  renderAssignmentPage();
  const form = screen.getByRole('button', { name: /generate cover page/i }).form;
  fillRequiredFields();
  fireEvent.change(screen.getByLabelText('Section'), { target: { value: '' } });

  await userEvent.click(screen.getByRole('button', { name: /generate cover page/i }));

  expect(form).not.toBeValid();
  expect(axios.post).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText('Section'), { target: { value: 'F' } });
  expect(form).toBeValid();
});
