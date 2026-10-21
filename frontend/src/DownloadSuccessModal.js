import React, { useEffect, useId, useRef } from 'react';
import './DownloadSuccessModal.css';
import ConfettiEngine from './ConfettiEngine';

const PAGE_NAMES = {
  assignment: 'Assignment cover page',
  project: 'Project cover page',
  task: 'Lab Task cover page',
};

export default function DownloadSuccessModal({ isOpen, onClose, pageType }) {
  const pageName = PAGE_NAMES[pageType] || 'Cover page';
  const heading = `Your ${pageName.toLowerCase()} is ready!`;
  const description = PAGE_NAMES[pageType]
    ? `Thanks for downloading. Find your ${pageName.toLowerCase()} in your browser’s Downloads section.`
    : 'Thanks for downloading. Find your file in your browser’s Downloads section.';
  const dialogRef = useRef(null);
  const cardRef = useRef(null);
  const canvasRef = useRef(null);
  const confettiRef = useRef(null);
  const doneButtonRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();
  const pointerStartedOnBackdrop = useRef(false);

  useEffect(() => {
    if (!isOpen) return undefined;
    const dialog = dialogRef.current;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    doneButtonRef.current?.focus();
    document.body.style.overflow = 'hidden';
    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!motion?.matches) {
      const engine = new ConfettiEngine(canvasRef.current);
      confettiRef.current = engine;
      engine.fireMega();
    }
    const stopForReducedMotion = (event) => { if (event.matches) confettiRef.current?.stop(); };
    motion?.addEventListener('change', stopForReducedMotion);
    return () => {
      confettiRef.current?.destroy();
      confettiRef.current = null;
      motion?.removeEventListener('change', stopForReducedMotion);
      if (dialog.open) dialog.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  const isBackdrop = (event) => {
    const bounds = cardRef.current.getBoundingClientRect();
    return event.target === dialogRef.current && (
      event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom
    );
  };

  return (
    <dialog
      ref={dialogRef}
      className="download-success"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onClose={() => {
        confettiRef.current?.stop();
        if (isOpen) onClose();
      }}
      onPointerDown={(event) => { pointerStartedOnBackdrop.current = isBackdrop(event); }}
      onClick={(event) => {
        if (pointerStartedOnBackdrop.current && isBackdrop(event)) dialogRef.current.close();
        pointerStartedOnBackdrop.current = false;
      }}
    >
      <div ref={cardRef} className="download-success__card">
        <canvas ref={canvasRef} className="download-success__canvas" aria-hidden="true" />
          <button
            type="button"
            className="download-success__close"
            aria-label="Close download confirmation"
            onClick={() => dialogRef.current.close()}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
          </button>

        <div className="download-success__content">
          <svg className="download-success__tick" viewBox="0 0 144 144" fill="none" aria-hidden="true">
            <circle cx="72" cy="72" r="70" fill="#EFFAF4" />
            <circle cx="72" cy="72" r="60" stroke="#CCEBD8" />
            <circle className="download-success__tick-disc" cx="72" cy="72" r="46" fill="#16A36A" />
            <path className="download-success__tick-mark" pathLength="1" d="m51 72 14 14 28-29" stroke="white" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="download-success__status">{pageName} generated</span>
          <h2 id={titleId}>{heading}</h2>
          <p id={descriptionId} className="download-success__description">{description}</p>

          <button ref={doneButtonRef} type="button" className="download-success__done" onClick={() => dialogRef.current.close()}>
            Done
          </button>
        </div>
      </div>
    </dialog>
  );
}
