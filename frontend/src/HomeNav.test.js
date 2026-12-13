import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import HomeNav from './HomeNav';

function setupNav() {
  const handlers = {
    logo: jest.fn((event) => event.preventDefault()),
    covers: jest.fn((event) => event.preventDefault()),
    gpa: jest.fn((event) => event.preventDefault()),
    cta: jest.fn((event) => event.preventDefault()),
  };
  render(
    <HomeNav
      onLogoClick={handlers.logo}
      links={[
        { label: 'Cover pages', href: '#tools', onClick: handlers.covers },
        { label: 'GPA calculator', href: '/gpa', onClick: handlers.gpa },
      ]}
      cta={{ label: 'Make a cover page', href: '#tools', onClick: handlers.cta }}
    />,
  );
  return handlers;
}

const nav = () => screen.getByRole('navigation', { name: 'Main' });
const toggle = () => screen.getByRole('button', { name: /menu/i });

afterEach(() => {
  window.scrollY = 0;
});

test('renders the logo, links and primary action', () => {
  setupNav();
  expect(screen.getByRole('link', { name: 'SZABIST home' })).toHaveAttribute('href', '/');
  expect(screen.getByRole('link', { name: 'Cover pages' })).toHaveAttribute('href', '#tools');
  expect(screen.getByRole('link', { name: 'GPA calculator' })).toHaveAttribute('href', '/gpa');
  expect(screen.getByRole('link', { name: 'Make a cover page' })).toBeInTheDocument();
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

test('choosing a link runs its handler and closes the menu', () => {
  const handlers = setupNav();
  fireEvent.click(toggle());
  fireEvent.click(screen.getByRole('link', { name: 'GPA calculator' }));
  expect(handlers.gpa).toHaveBeenCalledTimes(1);
  expect(toggle()).toHaveAttribute('aria-expanded', 'false');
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
