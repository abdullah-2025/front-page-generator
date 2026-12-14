import React, { useEffect, useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';
import HomeNav from './HomeNav';
import SiteFooter from './SiteFooter';
import { trackVisit } from './trackingApi';
import './HomePage.css';
import './LegalPage.css';

export const LEGAL_LINKS = [
  { label: 'Privacy Policy', href: '/privacy' },
  { label: 'Terms of Service', href: '/terms' },
];

const SITE_NAME = 'SZABIST Cover Page Generator';

/**
 * Shared layout for the privacy policy and terms: the site nav, a navy title
 * band, the document as a readable article, and the site footer.
 */
export default function LegalPage({ title, updated, children }) {
  const { pathname } = useLocation();

  // The router keeps the old scroll position; a document should open at its title.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    trackVisit(pathname);
  }, [pathname]);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${title} · ${SITE_NAME}`;
    return () => {
      document.title = previousTitle;
    };
  }, [title]);

  // Same full-bleed body as the home page, instead of the form pages' centred card.
  useEffect(() => {
    document.body.classList.add('home-body');
    return () => document.body.classList.remove('home-body');
  }, []);

  return (
    <div className="home legal">
      <HomeNav />
      <header className="legal-hero">
        <div className="legal-hero-inner">
          <h1>{title}</h1>
          <p>Last updated {updated}</p>
        </div>
      </header>
      <main className="legal-main">
        <article className="legal-article">{children}</article>
      </main>
      <SiteFooter legalLinks={LEGAL_LINKS} />
    </div>
  );
}
