import React, { useEffect, useRef } from 'react';
import './WhatsNewModal.css';

function FeatureIcon({ name }) {
  if (name === 'project') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3.5 9.5 12 5l8.5 4.5L12 14 3.5 9.5Z" />
        <path d="M6.5 11.2V16c2.9 2.2 8.1 2.2 11 0v-4.8M20.5 9.5V15" />
      </svg>
    );
  }

  if (name === 'task') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M7 3.5h7l4 4V20a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z" />
        <path d="M14 3.5V8h4M9 12h6M9 16h4" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20 15a2 2 0 0 1-2 2H8l-4 3.5V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9Z" />
      <path d="M8 9h8M8 13h5" />
    </svg>
  );
}

export default function WhatsNewModal({ isOpen, announcement, onDismiss, onExplore }) {
  const dialogRef = useRef(null);
  const exploreButtonRef = useRef(null);
  const actionRef = useRef('dismiss');
  const pointerDownOnBackdrop = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !isOpen) return undefined;

    const previouslyFocused = document.activeElement;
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
    actionRef.current = 'dismiss';

    if (!dialog.open) dialog.showModal();
    exploreButtonRef.current?.focus();

    return () => {
      document.body.style.overflow = previousScrollStyles.bodyOverflow;
      document.body.style.overscrollBehavior = previousScrollStyles.bodyOverscrollBehavior;
      root.style.overflow = previousScrollStyles.rootOverflow;
      root.style.overscrollBehavior = previousScrollStyles.rootOverscrollBehavior;
      if (dialog.open) dialog.close();
      if (previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, [isOpen]);

  const closeDialog = (action = 'dismiss') => {
    actionRef.current = action;
    dialogRef.current?.close();
  };

  const handleDialogClose = () => {
    if (!isOpen) return;
    if (actionRef.current === 'explore') onExplore();
    else onDismiss();
  };

  const handlePointerDown = (event) => {
    pointerDownOnBackdrop.current = event.target === dialogRef.current;
  };

  const handlePointerUp = (event) => {
    if (pointerDownOnBackdrop.current && event.target === dialogRef.current) {
      closeDialog();
    }
    pointerDownOnBackdrop.current = false;
  };

  return (
    <dialog
      ref={dialogRef}
      className="whats-new-dialog"
      aria-modal="true"
      aria-labelledby="whats-new-title"
      aria-describedby="whats-new-description"
      onClose={handleDialogClose}
      onCancel={() => { actionRef.current = 'dismiss'; }}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
    >
      <div className="whats-new-card">
        <header className="whats-new-header">
          <span className="whats-new-kicker">
            <span aria-hidden="true" /> Latest updates
          </span>
          <button
            type="button"
            className="whats-new-close"
            aria-label="Close what's new"
            onClick={() => closeDialog()}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
          <h2 id="whats-new-title">
            {announcement.heading} <span aria-hidden="true">🚀</span>
          </h2>
          <p id="whats-new-description">{announcement.subtitle}</p>
          <div className="whats-new-header-orb whats-new-header-orb-one" aria-hidden="true" />
          <div className="whats-new-header-orb whats-new-header-orb-two" aria-hidden="true" />
        </header>

        <div className="whats-new-content">
          <div className="whats-new-feature-list" aria-label="New features">
            {announcement.features.map((feature, index) => (
              <article className={`whats-new-feature whats-new-feature-${feature.id}`} key={feature.id}>
                <div className="whats-new-feature-icon">
                  <FeatureIcon name={feature.icon} />
                </div>
                <div>
                  <span className="whats-new-number" aria-hidden="true">0{index + 1}</span>
                  <h3>{feature.title}</h3>
                  <p>{feature.description}</p>
                </div>
              </article>
            ))}
          </div>

          <div className="whats-new-actions">
            <button type="button" className="whats-new-later" onClick={() => closeDialog()}>
              Maybe Later
            </button>
            <button
              ref={exploreButtonRef}
              type="button"
              className="whats-new-explore"
              onClick={() => closeDialog('explore')}
            >
              Explore New Features
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
