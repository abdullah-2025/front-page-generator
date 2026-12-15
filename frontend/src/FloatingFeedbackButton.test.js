import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import FloatingFeedbackButton from './FloatingFeedbackButton';

// CRA's Jest resolver predates package exports; use the same real router hooks
// through the core package to avoid react-router-dom's /dom export resolution.
jest.mock('react-router-dom', () => {
  global.TextEncoder = require('util').TextEncoder;
  return jest.requireActual('react-router');
});

jest.mock('./FeedbackModal', () => ({ isOpen, defaultFeature }) => (
  isOpen ? <div role="dialog">{defaultFeature}</div> : null
));

test.each(['/', '/admin', '/admin/reports', '/feedback', '/feedback/'])('hides on %s', (route) => {
  render(<MemoryRouter initialEntries={[route]}><FloatingFeedbackButton /></MemoryRouter>);
  expect(screen.queryByRole('button', { name: /share feedback/i })).not.toBeInTheDocument();
});

test('responds to route changes and opens with the route feature', async () => {
  function Navigate() {
    const navigate = useNavigate();
    return <button onClick={() => navigate('/feedback')}>Go to feedback page</button>;
  }
  render(<MemoryRouter initialEntries={['/gpa']}><Navigate /><FloatingFeedbackButton /></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: /share feedback/i }));
  expect(await screen.findByRole('dialog')).toHaveTextContent('gpa_calculator');
  fireEvent.click(screen.getByRole('button', { name: /go to feedback page/i }));
  expect(screen.queryByRole('button', { name: /share feedback/i })).not.toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('renders safely without a Router', async () => {
  window.history.replaceState({}, '', '/assignment');
  render(<FloatingFeedbackButton />);
  expect(screen.getByRole('button', { name: /share feedback/i })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /share feedback/i }));
  expect(await screen.findByRole('dialog')).toHaveTextContent('assignment_cover');
  window.history.replaceState({}, '', '/');
});

test('opens project feedback with the project category selected', async () => {
  render(<MemoryRouter initialEntries={['/project']}><FloatingFeedbackButton /></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: /share feedback/i }));
  expect(await screen.findByRole('dialog')).toHaveTextContent('project_cover');
});

test('opens task feedback with the task category selected', async () => {
  render(<MemoryRouter initialEntries={['/task']}><FloatingFeedbackButton /></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: /share feedback/i }));
  expect(await screen.findByRole('dialog')).toHaveTextContent('task_cover');
});
