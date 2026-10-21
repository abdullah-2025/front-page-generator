import React, { useState, useEffect, useRef } from 'react';
import { submitUserFeedback } from './feedbackApi';
import SuccessTick from './SuccessTick';
import './FeedbackModal.css';

const RATING_CAPTIONS = {
  1: '★☆☆☆☆ Poor',
  2: '★★☆☆☆ Needs Improvement',
  3: '★★★☆☆ Good',
  4: '★★★★☆ Very Good',
  5: '★★★★★ Excellent!',
};

const FEATURE_OPTIONS = [
  { id: 'general', label: 'Overall Website' },
  { id: 'assignment_cover', label: 'Assignment Cover Page' },
  { id: 'project_cover', label: 'Project Cover Page' },
  { id: 'task_cover', label: 'Lab Task Cover Page' },
  { id: 'gpa_calculator', label: 'GPA Calculator' },
];

function FeatureIcon({ feature }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {feature === 'general' ? (
        <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a18 18 0 0 1 0 18 18 18 0 0 1 0-18Z" /></>
      ) : feature === 'assignment_cover' ? (
        <><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z" /><path d="M14 3v6h6M8 13h8M8 17h5" /></>
      ) : feature === 'project_cover' ? (
        <><path d="M4 19V7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" /><path d="M8 13h8M8 17h5" /></>
      ) : feature === 'task_cover' ? (
        <><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z" /><path d="M14 3v6h6m-12 7 2 2 5-5" /></>
      ) : (
        <><path d="M4 4v16h16M8 16v-4M12 16V8M16 16V5" /></>
      )}
    </svg>
  );
}

export function FeedbackFormContent({
  defaultFeature = 'general',
  onClose,
  isStandalone = false,
  onSubmissionChange,
}) {
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [feature, setFeature] = useState(defaultFeature);
  const [message, setMessage] = useState('');
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [messageError, setMessageError] = useState(false);
  const [ratingError, setRatingError] = useState(false);
  const messageSectionRef = useRef(null);
  const messageInputRef = useRef(null);
  const ratingSectionRef = useRef(null);
  const firstRatingButtonRef = useRef(null);
  const submissionPendingRef = useRef(false);

  useEffect(() => {
    onSubmissionChange?.(isSubmitted);
  }, [isSubmitted, onSubmissionChange]);

  useEffect(() => {
    if (defaultFeature) {
      setFeature(defaultFeature);
    }
  }, [defaultFeature]);

  useEffect(() => {
    if (!ratingError || messageError) return;

    if (typeof ratingSectionRef.current?.scrollIntoView === 'function') {
      ratingSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    firstRatingButtonRef.current?.focus({ preventScroll: true });
  }, [ratingError, messageError]);

  useEffect(() => {
    if (!messageError) return;

    if (typeof messageSectionRef.current?.scrollIntoView === 'function') {
      messageSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    messageInputRef.current?.focus({ preventScroll: true });
  }, [messageError]);

  const activeRating = hoverRating || rating;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submissionPendingRef.current) return;
    setErrorMessage('');
    const hasRatingError = !rating;
    const hasMessageError = message.trim().length < 2;
    setRatingError(hasRatingError);
    setMessageError(hasMessageError);

    if (hasRatingError || hasMessageError) {
      return;
    }

    submissionPendingRef.current = true;
    setIsSubmitting(true);

    try {
      await submitUserFeedback({
        rating,
        message,
        feature,
        userName,
        userEmail,
        pageRoute: window.location.pathname,
      });

      setIsSubmitted(true);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to submit feedback. Please try again.');
    } finally {
      submissionPendingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setRating(0);
    setHoverRating(0);
    setFeature(defaultFeature);
    setMessage('');
    setUserName('');
    setUserEmail('');
    setErrorMessage('');
    setMessageError(false);
    setRatingError(false);
    setIsSubmitted(false);
  };

  if (isSubmitted) {
    return (
      <div className="feedback-success-card">
        <SuccessTick className="feedback-success-icon" />
        <h3>Thank you for your feedback!</h3>
        <p>
          Your feedback has been submitted successfully. Your suggestions help us improve the experience for everyone at SZABIST.
        </p>
        <div className="feedback-success-actions">
          <button
            type="button"
            className="feedback-cancel-btn"
            onClick={handleReset}
          >
            Submit Another
          </button>
          {onClose && (
            <button
              type="button"
              className="feedback-submit-btn"
              onClick={onClose}
            >
              Done
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <form className="feedback-modal-form" onSubmit={handleSubmit} noValidate>
      <div className="feedback-modal-body">
        {errorMessage && (
          <div className="feedback-error-banner" role="alert">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Feature selector */}
        <div className="feedback-field-group">
          <label className="feedback-field-label">
            <span>Regarding feature / tool:</span>
          </label>
          <div className="feedback-feature-pills" role="radiogroup" aria-label="Feedback category">
            {FEATURE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`feedback-feature-pill ${feature === opt.id ? 'active' : ''}`}
                onClick={() => setFeature(opt.id)}
                role="radio"
                aria-checked={feature === opt.id}
              >
                <span className="feedback-feature-icon" aria-hidden="true"><FeatureIcon feature={opt.id} /></span>
                <span className="feedback-feature-name">{opt.label}</span>
                <span className="feedback-feature-check" aria-hidden="true">
                  {feature === opt.id && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4 4 10-10" /></svg>}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Optional User info */}
        <div className="feedback-inputs-row">
          <div className="feedback-field-group">
            <label htmlFor="feedback-name-input" className="feedback-field-label">
              <span>Your Name</span>
              <span className="feedback-label-hint">Optional</span>
            </label>
            <input
              id="feedback-name-input"
              type="text"
              className="feedback-text-input"
              placeholder="e.g. Ali (or leave blank)"
              value={userName}
              onChange={(e) => setUserName(e.target.value.slice(0, 100))}
            />
          </div>

          <div className="feedback-field-group">
            <label htmlFor="feedback-email-input" className="feedback-field-label">
              <span>Email Address</span>
              <span className="feedback-label-hint">Optional</span>
            </label>
            <input
              id="feedback-email-input"
              type="email"
              className="feedback-text-input"
              placeholder="e.g. student@szabist.pk"
              value={userEmail}
              onChange={(e) => setUserEmail(e.target.value.slice(0, 150))}
            />
          </div>
        </div>

        {/* Feedback Message */}
        <div className="feedback-field-group" ref={messageSectionRef}>
          <label htmlFor="feedback-message-input" className="feedback-field-label">
            <span>Your Feedback & Suggestions <strong style={{ color: '#ef4444' }}>*</strong></span>
            <span className="feedback-chars-count">{message.length} / 2000</span>
          </label>
          {messageError && (
            <span id="feedback-message-error" style={{ color: '#ef4444', fontSize: '12px', fontWeight: '500' }}>
              Please enter a feedback message (at least 2 characters).
            </span>
          )}
          <textarea
            ref={messageInputRef}
            id="feedback-message-input"
            className="feedback-textarea"
            placeholder="Tell us what you like, what needs improvement, or suggestions for new features…"
            value={message}
            onChange={(e) => {
              setMessage(e.target.value.slice(0, 2000));
              setMessageError(false);
            }}
            aria-invalid={messageError}
            aria-describedby={messageError ? 'feedback-message-error' : undefined}
            required
            rows={4}
          />
        </div>

        {/* Star Rating */}
        <div className="feedback-field-group" ref={ratingSectionRef}>
          <label className="feedback-field-label">
            <span>Overall Rating <strong style={{ color: '#ef4444' }}>*</strong></span>
            {ratingError && (
              <span id="feedback-rating-error" style={{ color: '#ef4444', fontSize: '12px', fontWeight: '500' }}>
                Please select a rating
              </span>
            )}
          </label>

          <div className={`feedback-rating-box ${ratingError ? 'has-error' : ''}`}>
            <div
              className="feedback-stars-row"
              role="radiogroup"
              aria-label="Star rating from 1 to 5"
              aria-invalid={ratingError}
              aria-describedby={ratingError ? 'feedback-rating-error' : undefined}
            >
              {[1, 2, 3, 4, 5].map((starValue) => {
                const isFilled = starValue <= activeRating;
                return (
                  <button
                    key={starValue}
                    ref={starValue === 1 ? firstRatingButtonRef : undefined}
                    type="button"
                    className="feedback-star-btn"
                    onClick={() => {
                      setRating(starValue);
                      setRatingError(false);
                    }}
                    onMouseEnter={() => setHoverRating(starValue)}
                    onMouseLeave={() => setHoverRating(0)}
                    aria-label={`${starValue} of 5 stars`}
                    aria-checked={rating === starValue}
                    role="radio"
                  >
                    <svg
                      className={`feedback-star-icon ${isFilled ? 'filled' : 'empty'}`}
                      viewBox="0 0 24 24"
                      strokeWidth="1.5"
                    >
                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                    </svg>
                  </button>
                );
              })}
            </div>
            <div className="feedback-star-caption">
              {activeRating ? RATING_CAPTIONS[activeRating] : 'Select a rating'}
            </div>
          </div>
        </div>
      </div>

      <div className="feedback-modal-footer">
        {!isStandalone && onClose && (
          <button
            type="button"
            className="feedback-cancel-btn"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          className="feedback-submit-btn"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <span className="feedback-spinner" aria-hidden="true" />
              <span>Submitting…</span>
            </>
          ) : (
            <span>Submit</span>
          )}
        </button>
      </div>
    </form>
  );
}

export default function FeedbackModal({
  isOpen,
  onClose,
  defaultFeature = 'general',
}) {
  const [isSubmitted, setIsSubmitted] = useState(false);

  useEffect(() => {
    if (!isOpen) setIsSubmitted(false);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const root = document.documentElement;
    const previousScrollStyles = {
      bodyOverflow: document.body.style.overflow,
      bodyOverscrollBehavior: document.body.style.overscrollBehavior,
      rootOverflow: root.style.overflow,
      rootOverscrollBehavior: root.style.overscrollBehavior,
    };
    document.body.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';
    root.style.overflow = 'hidden';
    root.style.overscrollBehavior = 'none';

    return () => {
      document.body.style.overflow = previousScrollStyles.bodyOverflow;
      document.body.style.overscrollBehavior = previousScrollStyles.bodyOverscrollBehavior;
      root.style.overflow = previousScrollStyles.rootOverflow;
      root.style.overscrollBehavior = previousScrollStyles.rootOverscrollBehavior;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="feedback-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="feedback-dialog-title"
    >
      <div className="feedback-modal-card">
        <header className="feedback-modal-header">
          <div className="feedback-header-title-wrap">
            <div className="feedback-header-icon" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </div>
            <div className="feedback-header-text">
              <h2 id="feedback-dialog-title">{isSubmitted ? 'Feedback Submitted' : 'Share Your Feedback'}</h2>
              {!isSubmitted && <p>Your thoughts help us improve these tools</p>}
            </div>
          </div>
          <button
            type="button"
            className="feedback-close-btn"
            onClick={onClose}
            aria-label="Close feedback modal"
          >
            ✕
          </button>
        </header>

        <FeedbackFormContent
          defaultFeature={defaultFeature}
          onClose={onClose}
          onSubmissionChange={setIsSubmitted}
        />
      </div>
    </div>
  );
}
