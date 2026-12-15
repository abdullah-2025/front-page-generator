import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import HomeNav from './HomeNav';

// Same CRA resolver workaround as FloatingFeedbackButton.test.js.
jest.mock('react-router-dom', () => {
  global.TextEncoder = require('util').TextEncoder;
  return jest.requireActual('react-router');
});
jest.mock('./feedbackApi', () => ({ submitUserFeedback: jest.fn() }));

function LocationProbe() {
  const { pathname } = useLocation();
  return <output data-testid="location">{pathname}</output>;
}

function setupNav({ path = '/gpa', onLogoClick } = {}) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <HomeNav onLogoClick={onLogoClick} />
      <Routes>
        <Route path="*" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

const nav = () => screen.getByRole('navigation', { name: 'Main' });
const toggle = () => screen.getByRole('button', { name: /menu/i });
const location = () => screen.getByTestId('location').textContent;

afterEach(() => {
  window.scrollY = 0;
});

test('shows every tool as a link and a feedback button', () => {
  setupNav();
  expect(screen.getByRole('link', { name: 'SZABIST home' })).toHaveAttribute('href', '/');
  expect(screen.getByRole('link', { name: 'Assignment' })).toHaveAttribute('href', '/assignment');
  expect(screen.getByRole('link', { name: 'Project' })).toHaveAttribute('href', '/project');
  expect(screen.getByRole('link', { name: 'Lab task' })).toHaveAttribute('href', '/task');
  expect(screen.getByRole('link', { name: 'GPA calculator' })).toHaveAttribute('href', '/gpa');
  expect(screen.getByRole('button', { name: 'Send feedback' })).toHaveAttribute('type', 'button');
  expect(screen.queryByRole('link', { name: 'Make a cover page' })).toBeNull();
  expect(screen.queryByRole('link', { name: 'Cover pages' })).toBeNull();
});

test('marks the current page', () => {
  setupNav({ path: '/gpa' });
  expect(screen.getByRole('link', { name: 'GPA calculator' })).toHaveAttribute('aria-current', 'page');
  expect(screen.getByRole('link', { name: 'Assignment' })).not.toHaveAttribute('aria-current');
});

test('a plain click on a link navigates inside the app', () => {
  setupNav({ path: '/' });
  fireEvent.click(screen.getByRole('link', { name: 'Project' }), { button: 0 });
  expect(location()).toBe('/project');
});

test('a modifier-click on a link is left to the browser', () => {
  setupNav({ path: '/' });
  const link = screen.getByRole('link', { name: 'Project' });
  const notPrevented = fireEvent.click(link, { button: 0, metaKey: true });
  expect(notPrevented).toBe(true);
  expect(location()).toBe('/');
});

test('feedback button opens the feedback dialog and closes the menu', async () => {
  setupNav();
  fireEvent.click(toggle());
  fireEvent.click(screen.getByRole('button', { name: 'Send feedback' }));
  expect(await screen.findByRole('dialog', { name: 'Share Your Feedback' })).toBeInTheDocument();
  expect(toggle()).toHaveAttribute('aria-expanded', 'false');
});

test('logo goes home when no onLogoClick is given', () => {
  setupNav({ path: '/terms' });
  fireEvent.click(screen.getByRole('link', { name: 'SZABIST home' }), { button: 0 });
  expect(location()).toBe('/');
});

test('logo uses onLogoClick when given', () => {
  const onLogoClick = jest.fn((event) => event.preventDefault());
  setupNav({ path: '/', onLogoClick });
  fireEvent.click(screen.getByRole('link', { name: 'SZABIST home' }), { button: 0 });
  expect(onLogoClick).toHaveBeenCalledTimes(1);
});

test('menu toggle opens and closes the menu and reports its state', () => {
  setupNav();
  expect(toggle()).toHaveAttribute('aria-expanded', 'false');
  expect(toggle()).toHaveAccessibleName('Open menu');

  fireEvent.click(toggle());
  expect(toggle()).toHaveAttribute('aria-expanded', 'true');
  expect(toggle()).toHaveAccessibleName('Close menu');
  expect(nav()).toHaveClass('home-nav--open');

  fireEvent.click(toggle());
  expect(toggle()).toHaveAttribute('aria-expanded', 'false');
});

test('choosing a link closes the menu', () => {
  setupNav();
  fireEvent.click(toggle());
  fireEvent.click(screen.getByRole('link', { name: 'Lab task' }), { button: 0 });
  expect(toggle()).toHaveAttribute('aria-expanded', 'false');
  expect(location()).toBe('/task');
});

test('Escape closes the menu and returns focus to the toggle', () => {
  setupNav();
  fireEvent.click(toggle());
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(toggle()).toHaveAttribute('aria-expanded', 'false');
  expect(toggle()).toHaveFocus();
});

test('pointer down outside the bar closes the menu', () => {
  setupNav();
  fireEvent.click(toggle());
  fireEvent.pointerDown(document.body);
  expect(toggle()).toHaveAttribute('aria-expanded', 'false');
});

test('gets a solid backdrop once the page scrolls', () => {
  setupNav();
  expect(nav()).not.toHaveClass('home-nav--scrolled');
  act(() => {
    window.scrollY = 200;
    window.dispatchEvent(new Event('scroll'));
  });
  expect(nav()).toHaveClass('home-nav--scrolled');
});
