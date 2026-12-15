import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import FeedbackModal, { feedbackPreloadHandlers } from './LazyFeedbackModal';
import { LOGO_SRC, LOGO_SRCSET, LOGO_SIZES } from './logoImage';

// Past this scroll offset the bar gets a solid backdrop so its links stay
// readable over the light sections below the hero.
const SCROLLED_OFFSET = 12;
// Must match the breakpoint in HomePage.css where the links collapse into the menu.
const DESKTOP_MIN_WIDTH = 1024;

export const NAV_LINKS = [
  { label: 'Assignment', href: '/assignment' },
  { label: 'Project', href: '/project' },
  { label: 'Lab task', href: '/task' },
  { label: 'GPA calculator', href: '/gpa' },
];

// Cmd/Ctrl/Shift/Alt-click and middle-click open new tabs or windows: leave those
// to the browser and only handle a plain left click inside the app.
export function isPlainLeftClick(event) {
  return event.button === 0
    && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

function MenuIcon({ open }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
      {open ? (
        <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      ) : (
        <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      )}
    </svg>
  );
}

function FeedbackIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <path
        d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Floating top bar shared by the home page and the legal pages: every tool,
 * plus a feedback button that opens the feedback form in place.
 * `onLogoClick` replaces the logo's default "go to /" (the home page scrolls to top).
 */
export default function HomeNav({ onLogoClick }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const navRef = useRef(null);
  const toggleRef = useRef(null);

  useEffect(() => {
    const update = () => setIsScrolled(window.scrollY > SCROLLED_OFFSET);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);

  // Close the mobile menu on Escape, on a tap outside the bar, or when the
  // viewport grows back to the desktop layout.
  useEffect(() => {
    if (!isMenuOpen) return undefined;

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsMenuOpen(false);
        toggleRef.current?.focus();
      }
    };
    const onPointerDown = (event) => {
      if (!navRef.current?.contains(event.target)) setIsMenuOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth >= DESKTOP_MIN_WIDTH) setIsMenuOpen(false);
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('resize', onResize);
    };
  }, [isMenuOpen]);

  const goTo = (href) => (event) => {
    setIsMenuOpen(false);
    if (!isPlainLeftClick(event)) return;
    event.preventDefault();
    navigate(href);
  };

  const handleLogoClick = (event) => {
    setIsMenuOpen(false);
    if (onLogoClick) {
      onLogoClick(event);
      return;
    }
    goTo('/')(event);
  };

  const openFeedback = () => {
    setIsMenuOpen(false);
    setIsFeedbackOpen(true);
  };

  const barClass = [
    'home-nav',
    isScrolled && 'home-nav--scrolled',
    isMenuOpen && 'home-nav--open',
  ].filter(Boolean).join(' ');

  return (
    <>
      <nav className={barClass} aria-label="Main" ref={navRef}>
        <div className="home-nav-inner">
          <a className="home-nav-logo" href="/" onClick={handleLogoClick}>
            <img src={LOGO_SRC} srcSet={LOGO_SRCSET} sizes={LOGO_SIZES.nav} alt="SZABIST home" />
          </a>

          <button
            type="button"
            className="home-nav-toggle"
            aria-expanded={isMenuOpen}
            aria-controls="home-nav-menu"
            aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setIsMenuOpen((open) => !open)}
            ref={toggleRef}
          >
            <MenuIcon open={isMenuOpen} />
          </button>

          <div className="home-nav-menu" id="home-nav-menu">
            <ul className="home-nav-links">
              {NAV_LINKS.map((link) => (
                <li key={link.href}>
                  <a
                    className="home-nav-link"
                    href={link.href}
                    onClick={goTo(link.href)}
                    aria-current={pathname === link.href ? 'page' : undefined}
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="home-nav-action"
              onClick={openFeedback}
              aria-haspopup="dialog"
              {...feedbackPreloadHandlers}
            >
              <FeedbackIcon />
              Send feedback
            </button>
          </div>
        </div>
      </nav>

      <FeedbackModal
        isOpen={isFeedbackOpen}
        onClose={() => setIsFeedbackOpen(false)}
        defaultFeature="general"
      />
    </>
  );
}
