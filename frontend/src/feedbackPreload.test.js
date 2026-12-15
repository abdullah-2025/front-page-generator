import React from 'react';
import { createEvent, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FloatingFeedbackButton from './FloatingFeedbackButton';

// Same router workaround as FloatingFeedbackButton.test.js.
jest.mock('react-router-dom', () => {
  global.TextEncoder = require('util').TextEncoder;
  return jest.requireActual('react-router');
});

// Counts real imports of the lazy modal chunk. Each test file gets a fresh
// module registry, so the chunk starts out unloaded here.
const mockFeedbackModuleLoads = jest.fn();
jest.mock('./FeedbackModal', () => {
  mockFeedbackModuleLoads();
  return {
    __esModule: true,
    default: ({ isOpen }) => (isOpen ? <div role="dialog">feedback</div> : null),
  };
});

// jsdom has no PointerEvent, so fireEvent drops pointerType; set it by hand.
// React derives onPointerEnter from pointerover, so tests fire that.
const firePointer = (type, element, pointerType) => {
  const event = createEvent[type](element);
  Object.defineProperty(event, 'pointerType', { value: pointerType });
  fireEvent(element, event);
};

const setupFeedbackButton = () => {
  render(<MemoryRouter initialEntries={['/assignment']}><FloatingFeedbackButton /></MemoryRouter>);
  return screen.getByRole('button', { name: /share feedback/i });
};

// Order matters: the first tests must run before anything loads the chunk.
test('touch contact does not preload (a finger may just be scrolling past)', async () => {
  const button = setupFeedbackButton();

  firePointer('pointerOver', button, 'touch');
  firePointer('pointerDown', button, 'touch');
  fireEvent.focus(button); // tap focus is not :focus-visible

  await Promise.resolve();
  expect(mockFeedbackModuleLoads).not.toHaveBeenCalled();
});

test('mouse hover preloads, so the click opens the modal without waiting', async () => {
  const button = setupFeedbackButton();

  firePointer('pointerOver', button, 'mouse');
  await waitFor(() => expect(mockFeedbackModuleLoads).toHaveBeenCalled());
  await waitFor(() => Promise.resolve());

  fireEvent.click(button);

  // Synchronous query: rendered in the same pass, no Suspense delay.
  expect(screen.getByRole('dialog')).toHaveTextContent('feedback');
});
