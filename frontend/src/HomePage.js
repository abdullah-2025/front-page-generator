import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import logo from './szabist-new-logo.png';
import heroGlowLarge from './assets/home/hero-glow-large.svg';
import heroGlowSmall from './assets/home/hero-glow-small.svg';
import flaskIcon from './assets/home/icon-flask.svg';
import dotAssignment from './assets/home/dot-assignment.svg';
import dotProject from './assets/home/dot-project.svg';
import dotLab from './assets/home/dot-lab.svg';
import dotGpa from './assets/home/dot-gpa.svg';
import FeedbackModal from './FeedbackModal';
import HomeNav from './HomeNav';
import { trackVisit } from './trackingApi';
import './HomePage.css';

const HERO_SHEETS = [
  {
    id: 'lab',
    title: 'LAB TASK',
    accent: '#8b5cf6',
    fields: [
      ['Student', 'Ali Raza'],
      ['Reg. no.', '2312280'],
      ['Lab task', '05'],
      ['Course', 'Computer Networks'],
      ['Date', '14 Dec 2026'],
    ],
  },
  {
    id: 'project',
    title: 'PROJECT',
    accent: '#10b27c',
    fields: [
      ['Group', '4 members'],
      ['Lead', 'Sana Malik'],
      ['Course', 'Software Engineering'],
      ['Instructor', 'Dr. Kamran'],
      ['Section', 'B'],
    ],
  },
  {
    id: 'assignment',
    title: 'ASSIGNMENT',
    accent: '#2f6bff',
    fields: [
      ['Student', 'Ali Raza'],
      ['Reg. no.', '2312280'],
      ['Subject', 'Technical Writing'],
      ['Teacher', 'Mr. Nadeem Khokhar'],
      ['Assignment', '02'],
      ['Date', '12 Dec 2026'],
    ],
  },
];

const TOOLS = [
  {
    id: 'assignment',
    name: 'Assignment',
    description: 'A cover page for a single assignment, in the official format.',
    cta: 'Create assignment cover',
    path: '/assignment',
    dot: dotAssignment,
  },
  {
    id: 'project',
    name: 'Project',
    description: 'Group projects with every member listed on the cover.',
    cta: 'Create project cover',
    path: '/project',
    dot: dotProject,
  },
  {
    id: 'lab',
    name: 'Lab task',
    description: 'Lab task cover pages with lab number and course details.',
    cta: 'Create lab task cover',
    path: '/task',
    dot: dotLab,
  },
  {
    id: 'gpa',
    name: 'GPA calculator',
    description: 'Enter grades or percentages and see your semester GPA.',
    cta: 'Calculate my GPA',
    path: '/gpa',
    dot: dotGpa,
  },
];

const SOCIAL_LINKS = [
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/abdullah-ak2025/' },
  { label: 'GitHub', href: 'https://github.com/abdullah-2025' },
  { label: 'Portfolio', href: 'https://iam-abdullah.vercel.app/' },
  { label: 'Email', href: 'mailto:abdulllah.develop@gmail.com' },
  {
    label: 'WhatsApp',
    href: 'https://wa.me/923165314019?text=Hi%20Abdullah%2C%20I%27m%20contacting%20you%20about%20the%20Cover%20Page%20Generator.',
  },
];

function HeroSheet({ sheet }) {
  return (
    <div className={`home-sheet home-sheet--${sheet.id}`}>
      <span className="home-sheet-stripe" style={{ background: sheet.accent }} />
      <span className="home-sheet-logo" />
      <p className="home-sheet-title">{sheet.title}</p>
      <p className="home-sheet-subtitle">Cover page</p>
      <dl className="home-sheet-fields">
        {sheet.fields.map(([label, value]) => (
          <div className="home-sheet-field" key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const PROJECT_MEMBERS = ['SM', 'AR', 'HK', 'ZF'];

const GPA_ROWS = [
  ['Calculus', 'A'],
  ['Data Structures', 'B+'],
  ['Physics', 'A-'],
];

/* A miniature of the real Word cover: logo, department rule, course title,
   the numbered document line and the signature rows. */
function CoverSheet({ course, docLine, className = '' }) {
  return (
    <div className={`home-cover ${className}`}>
      <div className="home-cover-head">
        <img src={logo} alt="" className="home-cover-logo" />
        <span className="home-cover-rule home-cover-rule--short" />
      </div>
      <span className="home-cover-rule" />
      <p className="home-cover-course">{course}</p>
      <p className="home-cover-doc">{docLine}</p>
      <span className="home-cover-row" />
      <span className="home-cover-row" />
      <span className="home-cover-row" />
    </div>
  );
}

function ToolPreview({ tool }) {
  return (
    <div className={`home-tool-preview home-tool-preview--${tool.id}`} aria-hidden="true">
      <div className="home-tool-preview-stage">
        {tool.id === 'assignment' && (
          <CoverSheet course="Technical Writing" docLine="Assignment # 02" />
        )}
        {tool.id === 'project' && (
          <>
            <CoverSheet className="home-cover--behind" course="" docLine="" />
            <CoverSheet course="Software Engineering" docLine="Project Report" />
            <div className="home-members">
              {PROJECT_MEMBERS.map((initials) => (
                <span key={initials}>{initials}</span>
              ))}
            </div>
          </>
        )}
        {tool.id === 'lab' && (
          <>
            <CoverSheet course="Computer Networks" docLine="Lab Task # 05" />
            <span className="home-lab-stamp">
              <img src={flaskIcon} alt="" width="26" height="26" />
            </span>
          </>
        )}
        {tool.id === 'gpa' && (
          <div className="home-gpa-sheet">
            <div className="home-gpa-result">
              <span>Semester GPA</span>
              <strong>3.47</strong>
            </div>
            <ul className="home-gpa-rows">
              {GPA_ROWS.map(([course, grade]) => (
                <li key={course}>
                  <span>{course}</span>
                  <b>{grade}</b>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

// Cmd/Ctrl/Shift/Alt and non-left clicks open new tabs or windows: leave those
// to the browser and only handle a plain left click inside the app.
function isPlainLeftClick(event) {
  return event.button === 0
    && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

// Jump instead of animating for people who asked their OS to reduce motion.
function scrollBehavior() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}

export default function HomePage() {
  const navigate = useNavigate();
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);

  useEffect(() => {
    trackVisit('/');
  }, []);

  // The rest of the app centres a card on a dark gradient body; the home page is full-bleed.
  useEffect(() => {
    document.body.classList.add('home-body');
    return () => document.body.classList.remove('home-body');
  }, []);

  const goTo = (path) => (event) => {
    if (!isPlainLeftClick(event)) return;
    event.preventDefault();
    navigate(path);
  };

  const scrollToTop = (event) => {
    if (!isPlainLeftClick(event)) return;
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: scrollBehavior() });
  };

  const scrollToTools = (event) => {
    if (!isPlainLeftClick(event)) return;
    event.preventDefault();
    document.getElementById('tools')?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
    // Move keyboard and screen-reader users along with the scroll. preventScroll
    // stops focus() from cutting the smooth scroll short with a jump.
    document.getElementById('home-tools-heading')?.focus({ preventScroll: true });
  };

  return (
    <div className="home">
      <HomeNav
        onLogoClick={scrollToTop}
        links={[
          { label: 'Cover pages', href: '#tools', onClick: scrollToTools },
          { label: 'GPA calculator', href: '/gpa', onClick: goTo('/gpa') },
          { label: 'Send feedback', href: '/feedback', onClick: goTo('/feedback') },
        ]}
        cta={{ label: 'Make a cover page', href: '#tools', onClick: scrollToTools }}
      />

      <header className="home-hero">
        <div className="home-hero-inner">
          <img className="home-hero-glow home-hero-glow--large" src={heroGlowLarge} alt="" width="1020" height="1020" />
          <img className="home-hero-glow home-hero-glow--small" src={heroGlowSmall} alt="" width="700" height="700" />

          <div className="home-hero-body">
            <div className="home-hero-copy">
              <p className="home-badge">
                <span className="home-badge-tag">New</span>
                Lab task cover pages are here
              </p>
              <h1>Your cover page, ready before the deadline.</h1>
              <p className="home-hero-lede">
                Fill in a short form and download a SZABIST-formatted Word file for your assignment,
                project or lab task. Or work out your semester GPA in under a minute.
              </p>
              <div className="home-hero-ctas">
                <a className="home-cta home-cta--primary" href="#tools" onClick={scrollToTools}>
                  Make a cover page
                </a>
                <a className="home-cta home-cta--secondary" href="/gpa" onClick={goTo('/gpa')}>
                  Calculate GPA
                </a>
              </div>
            </div>

            <div className="home-hero-visual" aria-hidden="true">
              {HERO_SHEETS.map((sheet) => (
                <HeroSheet sheet={sheet} key={sheet.id} />
              ))}
            </div>
          </div>
        </div>
      </header>

      <main>
        <section className="home-tools" id="tools" aria-labelledby="home-tools-heading">
          <div className="home-tools-heading">
            <h2 id="home-tools-heading" tabIndex={-1}>Pick a tool and get it done</h2>
            <p>Made for SZABIST Islamabad students</p>
          </div>
          <div className="home-tools-grid">
            {TOOLS.map((tool) => (
              <article className={`home-tool home-tool--${tool.id}`} key={tool.id}>
                <ToolPreview tool={tool} />
                <div className="home-tool-body">
                  <h3 className="home-tool-title">
                    <img src={tool.dot} alt="" width="10" height="10" />
                    {tool.name}
                  </h3>
                  <p>{tool.description}</p>
                  <button
                    type="button"
                    className="home-tool-cta"
                    onClick={() => navigate(tool.path)}
                  >
                    <span>{tool.cta}</span>
                    <svg
                      className="home-tool-cta-arrow"
                      viewBox="0 0 16 16"
                      width="16"
                      height="16"
                      aria-hidden="true"
                      focusable="false"
                    >
                      <path
                        d="M3 8h10M9 4l4 4-4 4"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="home-feedback" aria-labelledby="home-feedback-heading">
          <div className="home-feedback-band">
            <div className="home-feedback-text">
              <h2 id="home-feedback-heading">Something missing or broken?</h2>
              <p>Share what to fix or what tool to build next.</p>
            </div>
            <button
              type="button"
              className="home-feedback-btn"
              onClick={() => setIsFeedbackOpen(true)}
              aria-haspopup="dialog"
            >
              Send feedback
            </button>
          </div>
        </section>
      </main>

      <footer className="home-footer">
        <p className="home-footer-name">Built with <span role="img" aria-label="love">❤️</span> by Abdullah Khan · Full-Stack Developer</p>
        <nav className="home-footer-social" aria-label="Connect with the developer">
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
      </footer>

      <FeedbackModal
        isOpen={isFeedbackOpen}
        onClose={() => setIsFeedbackOpen(false)}
        defaultFeature="general"
      />
    </div>
  );
}
