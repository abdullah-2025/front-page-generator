import React from 'react';
import lazyWithPreload from './lazyWithPreload';

// FeedbackModal (and its CSS) is only needed once someone opens it, so it is
// split out of the main bundle. FeedbackModal renders nothing while closed and
// mounts a fresh form on every open, so mounting it only while open behaves
// the same.
// If its chunk cannot load, the modal closes so the next click retries.
const FeedbackModal = lazyWithPreload(() => import('./FeedbackModal'), {
  onError: (props) => props.onClose(),
});

// Start downloading the modal when the user shows intent to open it, so it is
// usually ready by the click and opens without the lazy-loading delay.
// Failures are ignored here: opening the modal retries the import.
export function preloadFeedbackModal() {
  FeedbackModal.preload().catch(() => {});
}

// Only a hovering mouse or pen counts. On touch screens a finger reaches the
// button only a moment before the tap (too late to help) and also while just
// scrolling past it, which would download the modal for nothing.
export const isHoverIntent = (event) =>
  event.pointerType === 'mouse' || event.pointerType === 'pen';

// Keyboard focus shows as :focus-visible; focus from a tap or click does not.
export const isKeyboardFocus = (event) => {
  try {
    return event.target.matches(':focus-visible');
  } catch {
    return false; // browser without :focus-visible support
  }
};

export const feedbackPreloadHandlers = {
  onPointerEnter: (event) => {
    if (isHoverIntent(event)) preloadFeedbackModal();
  },
  onFocus: (event) => {
    if (isKeyboardFocus(event)) preloadFeedbackModal();
  },
};

export default function LazyFeedbackModal(props) {
  if (!props.isOpen) return null;
  return <FeedbackModal {...props} />;
}
