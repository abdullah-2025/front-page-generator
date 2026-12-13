import React from 'react';
import { createEvent, fireEvent, render, screen, within } from '@testing-library/react';
import HomePage from './HomePage';

jest.mock('./trackingApi', () => ({ trackVisit: jest.fn() }));

const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
}));

const nav = () => screen.getByRole('navigation', { name: 'Main' });

// fireEvent returns false when a handler called preventDefault().
function click(element, init = {}) {
  const event = createEvent.click(element, { button: 0, ...init });
  fireEvent(element, event);
  return event;
}

beforeEach(() => {
  mockNavigate.mockClear();
});

describe('in-app links', () => {
  const links = () => [
    within(nav()).getByRole('link', { name: 'GPA calculator' }),
    within(nav()).getByRole('link', { name: 'Send feedback' }),
    screen.getByRole('link', { name: 'Calculate GPA' }),
  ];

  test('a plain click navigates inside the app', () => {
    render(<HomePage />);
    const [gpa, feedback, heroGpa] = links();

    expect(click(gpa).defaultPrevented).toBe(true);
    expect(click(feedback).defaultPrevented).toBe(true);
    expect(click(heroGpa).defaultPrevented).toBe(true);
    expect(mockNavigate.mock.calls).toEqual([['/gpa'], ['/feedback'], ['/gpa']]);
  });

  test.each([
    ['Cmd-click', { metaKey: true }],
    ['Ctrl-click', { ctrlKey: true }],
    ['Shift-click', { shiftKey: true }],
    ['Alt-click', { altKey: true }],
    ['middle-click', { button: 1 }],
  ])('%s is left to the browser so it can open a new tab or window', (_name, init) => {
    render(<HomePage />);
    links().forEach((link) => {
      expect(click(link, init).defaultPrevented).toBe(false);
    });
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  test('links keep real hrefs so the browser has somewhere to open', () => {
    render(<HomePage />);
    const [gpa, feedback, heroGpa] = links();
    expect(gpa).toHaveAttribute('href', '/gpa');
    expect(feedback).toHaveAttribute('href', '/feedback');
    expect(heroGpa).toHaveAttribute('href', '/gpa');
  });
});
