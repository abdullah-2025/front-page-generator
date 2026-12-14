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

const article = () => screen.getByRole('article');

test('shows the privacy policy with nav and footer', () => {
  renderAt('/privacy');
  expect(screen.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeInTheDocument();
  expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
  const legal = screen.getByRole('navigation', { name: 'Legal' });
  expect(within(legal).getByRole('link', { name: 'Terms of Service' })).toHaveAttribute('href', '/terms');
  expect(document.title).toContain('Privacy Policy');
});

test('lists what is stored, matching the code', () => {
  renderAt('/privacy');
  const text = article().textContent;
  expect(text).toContain('registration number');
  expect(text).toContain('not saved');
  expect(text).toContain('session ID');
  expect(text).toContain('hash of your IP address');
  expect(text).toContain('number of courses');
  expect(text).not.toMatch(/masked|first 3 digits/i);
});

test('opening a legal page from the bottom of home starts at the top', () => {
  const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {});
  renderAt('/');
  scrollTo.mockClear();
  const legal = screen.getByRole('navigation', { name: 'Legal' });
  fireEvent.click(within(legal).getByRole('link', { name: 'Privacy Policy' }), { button: 0 });
  expect(screen.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeInTheDocument();
  expect(scrollTo).toHaveBeenCalledWith(0, 0);
  scrollTo.mockRestore();
});

test('describes the IP hash and hosting logs honestly', () => {
  renderAt('/privacy');
  const text = article().textContent;
  expect(text).not.toMatch(/can.t be turned back/i);
  expect(text).toContain('not the address itself');
  expect(text).toContain('10 minutes');
  expect(text).toContain('server logs');
  expect(text).toContain('the topic you pick');
});

test('no floating feedback bubble on legal pages', () => {
  renderAt('/privacy');
  expect(screen.queryByRole('button', { name: 'Share Feedback or Suggestions' })).toBeNull();
});

test('nav links navigate from the privacy page', () => {
  renderAt('/privacy');
  fireEvent.click(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: 'Assignment' }), { button: 0 });
  expect(screen.getByTestId('location').textContent).toBe('/assignment');
});

test('the home page footer links to the privacy policy', () => {
  renderAt('/');
  const legal = screen.getByRole('navigation', { name: 'Legal' });
  expect(within(legal).getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy');
});
