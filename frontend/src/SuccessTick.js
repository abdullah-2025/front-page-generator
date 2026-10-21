import React from 'react';
import './SuccessTick.css';

export default function SuccessTick({ className = '' }) {
  return (
    <svg className={`success-tick ${className}`} viewBox="0 0 144 144" fill="none" aria-hidden="true">
      <circle cx="72" cy="72" r="70" fill="#EFFAF4" />
      <circle cx="72" cy="72" r="60" stroke="#CCEBD8" />
      <circle className="success-tick__disc" cx="72" cy="72" r="46" fill="#16A36A" />
      <path className="success-tick__mark" pathLength="1" d="m51 72 14 14 28-29" stroke="white" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
