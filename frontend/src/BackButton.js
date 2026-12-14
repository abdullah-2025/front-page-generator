import React from 'react';
import { useNavigate } from 'react-router-dom';
import './BackButton.css';

// One back button for every sub-screen, pinned to the same top-left spot so
// it never jumps around between pages. Pages that render it add
// `has-page-back-button` to their root so their content clears it.
export default function BackButton({ to = '/', label = 'Back' }) {
  const navigate = useNavigate();

  return (
    <button type="button" className="page-back-button" onClick={() => navigate(to)}>
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M19 12H5M12 19l-7-7 7-7" />
      </svg>
      <span>{label}</span>
    </button>
  );
}
