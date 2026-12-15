import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { LOGO_SRC, LOGO_SRCSET, LOGO_SIZES } from './logoImage';
import { trackVisit } from './trackingApi';
import BackButton from './BackButton';
import lazyWithPreload from './lazyWithPreload';
import './FeedbackPage.css';

// The form lives in the lazy FeedbackModal chunk, shared with the modal.
const FeedbackFormContent = lazyWithPreload(
  () => import('./FeedbackModal').then((module) => ({ default: module.FeedbackFormContent })),
  {
    fallback: <p className="feedback-form-loading" role="status">Loading feedback form…</p>,
    errorFallback: (
      <p className="feedback-form-loading" role="alert">
        The feedback form could not load. Check your connection and reload the page.
      </p>
    ),
  }
);

export default function FeedbackPage() {
  const navigate = useNavigate();

  useEffect(() => {
    trackVisit('/feedback');
  }, []);

  return (
    <main className="feedback-standalone-page has-page-back-button">
      <BackButton />

      <header className="main-screen-header" style={{ marginBottom: 16 }}>
        <img src={LOGO_SRC} srcSet={LOGO_SRCSET} sizes={LOGO_SIZES.gpaHero} alt="SZABIST Logo" className="gpa-logo" />
        <p className="main-screen-eyebrow">User Voice & Suggestions</p>
        <h1 style={{ fontSize: 'clamp(26px, 4vw, 36px)' }}>Share Your Feedback</h1>
        <p className="subtitle">
          Have an idea, found an issue, or want to share your experience? We would love to hear from you.
        </p>
      </header>

      <div className="feedback-standalone-card">
        <FeedbackFormContent
          defaultFeature="general"
          isStandalone={true}
          onClose={() => navigate('/')}
        />
      </div>
    </main>
  );
}
