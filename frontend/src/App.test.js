import React from 'react';
import { render, screen } from '@testing-library/react';

jest.mock('react-router-dom', () => ({
  Routes: ({ children }) => <div>{children}</div>,
  Route: ({ path, element }) => (path === '/' ? <div>{element}</div> : null),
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
