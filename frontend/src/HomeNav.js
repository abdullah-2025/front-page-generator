import React, { useEffect, useRef, useState } from 'react';
import logo from './szabist-new-logo.png';

// Past this scroll offset the bar gets a solid backdrop so its links stay
// readable over the light sections below the hero.
const SCROLLED_OFFSET = 12;
// Must match the breakpoint in HomePage.css where the links collapse into the menu.
const DESKTOP_MIN_WIDTH = 861;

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

/**
 * Top bar of the home page. `links` are { label, href, onClick } items;
 * `cta` is the same shape and renders as the primary action on the right.
 */
export default function HomeNav({ links, cta, onLogoClick }) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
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

  const withClose = (handler) => (event) => {
    setIsMenuOpen(false);
    handler(event);
  };

  const barClass = [
    'home-nav',
    isScrolled && 'home-nav--scrolled',
    isMenuOpen && 'home-nav--open',
  ].filter(Boolean).join(' ');

  return (
    <nav className={barClass} aria-label="Main" ref={navRef}>
      <div className="home-nav-inner">
        <a className="home-nav-logo" href="/" onClick={withClose(onLogoClick)}>
          <img src={logo} alt="SZABIST home" />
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
            {links.map((link) => (
              <li key={link.href}>
                <a className="home-nav-link" href={link.href} onClick={withClose(link.onClick)}>
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
          <a className="home-nav-cta" href={cta.href} onClick={withClose(cta.onClick)}>
            {cta.label}
          </a>
        </div>
      </div>
    </nav>
  );
}
