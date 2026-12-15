import React from 'react';
import { render, screen } from '@testing-library/react';
import LazyFeedbackModal, { isHoverIntent, isKeyboardFocus, preloadFeedbackModal } from './LazyFeedbackModal';

// Jest runs a mock factory the first time the module is required, so this
// counts how often the lazy import actually happens.
const mockFeedbackModuleLoads = jest.fn();
jest.mock('./FeedbackModal', () => {
  mockFeedbackModuleLoads();
  return {
    __esModule: true,
    default: ({ isOpen, defaultFeature }) => (
      <div role="dialog" aria-label="Feedback">{`open=${isOpen} feature=${defaultFeature}`}</div>
    ),
  };
});

test('does not load the feedback modal module until it is opened', async () => {
  const { rerender } = render(
    <LazyFeedbackModal isOpen={false} onClose={() => {}} defaultFeature="general" />
  );
  expect(mockFeedbackModuleLoads).not.toHaveBeenCalled();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  rerender(<LazyFeedbackModal isOpen onClose={() => {}} defaultFeature="general" />);

  expect(await screen.findByRole('dialog', { name: 'Feedback' })).toHaveTextContent(
    'open=true feature=general'
  );
  expect(mockFeedbackModuleLoads).toHaveBeenCalledTimes(1);
});

test('closing renders nothing and reopening does not import again', async () => {
  const { rerender } = render(
    <LazyFeedbackModal isOpen onClose={() => {}} defaultFeature="general" />
  );
  expect(await screen.findByRole('dialog')).toBeInTheDocument();

  rerender(<LazyFeedbackModal isOpen={false} onClose={() => {}} defaultFeature="general" />);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  rerender(<LazyFeedbackModal isOpen onClose={() => {}} defaultFeature="gpa_calculator" />);
  // Already loaded, so it renders without suspending. CRA resets mock call
  // counts between tests, and the module stays cached, so no new import runs.
  expect(screen.getByRole('dialog')).toHaveTextContent('feature=gpa_calculator');
  expect(mockFeedbackModuleLoads).not.toHaveBeenCalled();
});

test('preloadFeedbackModal never throws, so it is safe in event handlers', () => {
  expect(() => preloadFeedbackModal()).not.toThrow();
});

describe('which interactions count as intent to open', () => {
  const focusEvent = (focusVisible) => ({
    target: { matches: (selector) => selector === ':focus-visible' && focusVisible },
  });

  test.each([
    ['mouse', true],
    ['pen', true],
    ['touch', false],
    ['', false],
  ])('pointer type %p preloads: %p', (pointerType, expected) => {
    expect(isHoverIntent({ pointerType })).toBe(expected);
  });

  test('keyboard focus (focus-visible) preloads; tap or click focus does not', () => {
    expect(isKeyboardFocus(focusEvent(true))).toBe(true);
    expect(isKeyboardFocus(focusEvent(false))).toBe(false);
  });

  test('a browser without :focus-visible support does not preload on focus', () => {
    const event = { target: { matches: () => { throw new SyntaxError('unknown pseudo-class'); } } };
    expect(isKeyboardFocus(event)).toBe(false);
  });
});
