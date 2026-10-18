import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';

jest.mock('react-router-dom', () => ({
  Routes: ({ children }) => <div>{children}</div>,
  Route: ({ path, element }) => (path === '/' ? <div>{element}</div> : null),
  useInRouterContext: () => false,
  useNavigate: () => jest.fn(),
  MemoryRouter: ({ children }) => <div>{children}</div>,
  BrowserRouter: ({ children }) => <div>{children}</div>,
}));

import App, { AssignmentPage } from './App';

test('renders the main screen feature cards', () => {
  render(<App />);
  expect(screen.getByRole('button', { name: /assignment front page/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /gpa calculator/i })).toBeInTheDocument();
});

test('home has one feedback entry point that opens the form', () => {
  render(<App />);
  const feedbackButtons = screen.getAllByRole('button', { name: /feedback/i });
  expect(feedbackButtons).toHaveLength(1);
  fireEvent.click(feedbackButtons[0]);
  expect(screen.getByRole('dialog', { name: /share your feedback/i })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /close feedback modal/i }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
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
