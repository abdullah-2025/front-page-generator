import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import App from './App';

// Same CRA resolver workaround as FloatingFeedbackButton.test.js.
jest.mock('react-router-dom', () => {
  global.TextEncoder = require('util').TextEncoder;
  return jest.requireActual('react-router');
});
jest.mock('axios', () => ({ post: jest.fn() }));
jest.mock('./trackingApi', () => ({ trackVisit: jest.fn(), trackGpa: jest.fn() }));

function LocationProbe() {
  return <output data-testid="location">{useLocation().pathname}</output>;
}

function renderAt(path) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
      <Routes>
        <Route path="*" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

test('shows the terms with nav and footer', () => {
  renderAt('/terms');
  expect(screen.getByRole('heading', { level: 1, name: 'Terms of Service' })).toBeInTheDocument();
  const legal = screen.getByRole('navigation', { name: 'Legal' });
  expect(within(legal).getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy');
  expect(document.title).toContain('Terms of Service');
});

test('states the key limits', () => {
  renderAt('/terms');
  const text = screen.getByRole('article').textContent;
  expect(text).toContain('not an official SZABIST service');
  expect(text).toContain('estimate');
  expect(text).toContain('Privacy Policy');
});

test('the in-text privacy link navigates inside the app', () => {
  renderAt('/terms');
  fireEvent.click(within(screen.getByRole('article')).getByRole('link', { name: 'Privacy Policy' }), { button: 0 });
  expect(screen.getByTestId('location').textContent).toBe('/privacy');
});

test('no floating feedback bubble on the terms page', () => {
  renderAt('/terms');
  expect(screen.queryByRole('button', { name: 'Share Feedback or Suggestions' })).toBeNull();
});
