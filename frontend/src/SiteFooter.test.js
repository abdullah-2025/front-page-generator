import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import SiteFooter from './SiteFooter';

// Same CRA resolver workaround as FloatingFeedbackButton.test.js.
jest.mock('react-router-dom', () => {
  global.TextEncoder = require('util').TextEncoder;
  return jest.requireActual('react-router');
});

// The footer links exactly as they were in HomePage.js before the move.
const ORIGINAL_SOCIAL_LINKS = [
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/abdullah-ak2025/' },
  { label: 'GitHub', href: 'https://github.com/abdullah-2025' },
  { label: 'Portfolio', href: 'https://iam-abdullah.vercel.app/' },
  { label: 'Email', href: 'mailto:abdulllah.develop@gmail.com' },
  {
    label: 'WhatsApp',
    href: 'https://wa.me/923165314019?text=Hi%20Abdullah%2C%20I%27m%20contacting%20you%20about%20the%20Cover%20Page%20Generator.',
  },
];

function LocationProbe() {
  return <output data-testid="location">{useLocation().pathname}</output>;
}

function renderFooter(props) {
  render(
    <MemoryRouter initialEntries={['/']}>
      <SiteFooter {...props} />
      <Routes>
        <Route path="*" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

test('keeps every social link and the email address unchanged', () => {
  renderFooter();
  ORIGINAL_SOCIAL_LINKS.forEach(({ label, href }) => {
    expect(screen.getByRole('link', { name: label })).toHaveAttribute('href', href);
  });
});

test('external links open in a new tab safely; the email link does not', () => {
  renderFooter();
  ORIGINAL_SOCIAL_LINKS.filter(({ href }) => href.startsWith('http')).forEach(({ label }) => {
    const link = screen.getByRole('link', { name: label });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });
  expect(screen.getByRole('link', { name: 'Email' })).not.toHaveAttribute('target');
});

test('shows the product name and the developer credit', () => {
  renderFooter();
  expect(screen.getByText('SZABIST Cover Page Generator')).toBeInTheDocument();
  expect(screen.getByRole('img', { name: 'love' })).toBeInTheDocument();
  expect(screen.getByText(/Abdullah Khan/)).toBeInTheDocument();
  expect(document.body.textContent).not.toContain('❤️');
});

test('renders legal links when given and navigates inside the app', () => {
  renderFooter({ legalLinks: [{ label: 'Privacy Policy', href: '/privacy' }] });
  const link = screen.getByRole('link', { name: 'Privacy Policy' });
  expect(link).toHaveAttribute('href', '/privacy');
  fireEvent.click(link, { button: 0 });
  expect(screen.getByTestId('location').textContent).toBe('/privacy');
});

test('renders no legal nav when no legal links are given', () => {
  renderFooter();
  expect(screen.queryByRole('navigation', { name: 'Legal' })).toBeNull();
});
