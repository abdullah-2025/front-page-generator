import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import logo from './szabist-new-logo.png';
import { FeedbackFormContent } from './FeedbackModal';
import { trackVisit } from './trackingApi';

export default function FeedbackPage() {
  const navigate = useNavigate();

  useEffect(() => {
    trackVisit('/feedback');
  }, []);

  return (
    <main className="feedback-standalone-page">
      <div className="gpa-hero-actions" style={{ width: '100%', marginBottom: 16 }}>
        <button
          type="button"
          className="gpa-back-button"
          onClick={() => navigate('/')}
        >
          <span aria-hidden="true">←</span>
          <span>Back to Home</span>
        </button>
      </div>

      <header className="main-screen-header" style={{ marginBottom: 16 }}>
        <img src={logo} alt="SZABIST Logo" className="gpa-logo" />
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
