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

export default function LazyFeedbackModal(props) {
  if (!props.isOpen) return null;
  return <FeedbackModal {...props} />;
}
