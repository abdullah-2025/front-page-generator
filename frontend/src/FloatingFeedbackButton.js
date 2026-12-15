import React, { useState } from 'react';
import { useInRouterContext, useLocation } from 'react-router-dom';
import FeedbackModal, { feedbackPreloadHandlers } from './LazyFeedbackModal';
import './FloatingFeedbackButton.css';

export default function FloatingFeedbackButton() {
  const inRouter = useInRouterContext();
  return inRouter ? <RoutedFeedbackButton /> : <FeedbackButton pathname={
    typeof window === 'undefined' ? '/' : window.location.pathname
  } />;
}

function RoutedFeedbackButton() {
  const { pathname } = useLocation();
  return <FeedbackButton pathname={pathname} />;
}

function FeedbackButton({ pathname }) {
  const [isOpen, setIsOpen] = useState(false);

  // These pages already have a feedback button in the site nav.
  const hasNavFeedback = pathname === '/' || pathname === '/privacy' || pathname === '/terms';
  if (hasNavFeedback || pathname.startsWith('/admin') || /^\/feedback(?:\/|$)/i.test(pathname)) {
    return null;
  }

  // Derive feature from route
  let defaultFeature = 'general';
  if (pathname === '/assignment') {
    defaultFeature = 'assignment_cover';
  } else if (pathname === '/project') {
    defaultFeature = 'project_cover';
  } else if (pathname === '/task') {
    defaultFeature = 'task_cover';
  } else if (pathname === '/gpa') {
    defaultFeature = 'gpa_calculator';
  }

  return (
    <>
      <button
        type="button"
        className="floating-feedback-trigger"
        onClick={() => setIsOpen(true)}
        {...feedbackPreloadHandlers}
        aria-label="Share Feedback or Suggestions"
        title="Share Feedback or Suggestions"
        aria-haspopup="dialog"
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
