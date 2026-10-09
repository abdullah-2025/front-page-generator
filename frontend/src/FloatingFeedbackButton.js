import React, { useState } from 'react';
import * as router from 'react-router-dom';
import FeedbackModal from './FeedbackModal';

export default function FloatingFeedbackButton() {
  const [isOpen, setIsOpen] = useState(false);

  let pathname = '/';
  try {
    if (typeof router.useLocation === 'function') {
      const loc = router.useLocation();
      pathname = loc?.pathname || '/';
    } else {
      pathname = window.location.pathname || '/';
    }
  } catch {
    pathname = window.location.pathname || '/';
  }

  // Do not show floating button on admin routes
  if (pathname.startsWith('/admin')) {
    return null;
  }

  // Derive feature from route
  let defaultFeature = 'general';
  if (pathname === '/assignment') {
    defaultFeature = 'assignment_cover';
  } else if (pathname === '/gpa') {
    defaultFeature = 'gpa_calculator';
  }

  return (
    <>
      <button
        type="button"
        className="floating-feedback-trigger"
        onClick={() => setIsOpen(true)}
        aria-label="Share Feedback or Suggestions"
        title="Share Feedback or Suggestions"
      >
        <span className="floating-feedback-icon" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
        </span>
        <span>Feedback</span>
      </button>

      <FeedbackModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        defaultFeature={defaultFeature}
      />
    </>
  );
}
