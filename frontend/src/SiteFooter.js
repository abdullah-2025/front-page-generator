import React from 'react';
import { useNavigate } from 'react-router-dom';
import { isPlainLeftClick } from './HomeNav';
import './SiteFooter.css';

export const SOCIAL_LINKS = [
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/abdullah-ak2025/' },
  { label: 'GitHub', href: 'https://github.com/abdullah-2025' },
  { label: 'Portfolio', href: 'https://iam-abdullah.vercel.app/' },
  { label: 'Email', href: 'mailto:abdulllah.develop@gmail.com' },
  {
    label: 'WhatsApp',
    href: 'https://wa.me/923165314019?text=Hi%20Abdullah%2C%20I%27m%20contacting%20you%20about%20the%20Cover%20Page%20Generator.',
  },
];

function HeartIcon() {
  return (
    <svg className="site-footer-heart" viewBox="0 0 24 24" width="14" height="14" role="img" aria-label="love">
      <path
        d="M12 20.5s-7.5-4.6-9.4-9.3C1.3 7.9 3.4 4.5 6.8 4.5c2 0 3.5 1.1 5.2 3.1 1.7-2 3.2-3.1 5.2-3.1 3.4 0 5.5 3.4 4.2 6.7-1.9 4.7-9.4 9.3-9.4 9.3z"
        fill="currentColor"
      />
    </svg>
  );
}

/**
 * Site-wide footer: product identity, the developer credit and contact links.
 * `legalLinks` are { label, href } in-app links (privacy policy, terms).
 */
export default function SiteFooter({ legalLinks = [] }) {
  const navigate = useNavigate();

  const goTo = (href) => (event) => {
    if (!isPlainLeftClick(event)) return;
    event.preventDefault();
    navigate(href);
  };

  return (
    <footer className="site-footer">
      <div className="site-footer-top">
        <div className="site-footer-brand">
          <p className="site-footer-name">SZABIST Cover Page Generator</p>
          <p className="site-footer-tagline">
            Free cover pages and a GPA calculator for SZABIST Islamabad students.
          </p>
        </div>
        <nav className="site-footer-social" aria-label="Connect with the developer">
          {SOCIAL_LINKS.map((link) => {
            const isExternal = link.href.startsWith('http');
            return (
              <a
                key={link.label}
                href={link.href}
                {...(isExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              >
                {link.label}
              </a>
            );
          })}
        </nav>
      </div>

      <div className="site-footer-bottom">
        <p className="site-footer-credit">
          Built with <HeartIcon /> by Abdullah Khan · Full-Stack Developer
        </p>
        {legalLinks.length > 0 && (
          <nav className="site-footer-legal" aria-label="Legal">
            {legalLinks.map((link) => (
              <a key={link.href} href={link.href} onClick={goTo(link.href)}>
                {link.label}
              </a>
            ))}
          </nav>
        )}
      </div>
    </footer>
  );
}
