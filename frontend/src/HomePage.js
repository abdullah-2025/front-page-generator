import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import heroGlowLarge from './assets/home/hero-glow-large.svg';
import heroGlowSmall from './assets/home/hero-glow-small.svg';
import dotAssignment from './assets/home/dot-assignment.svg';
import dotProject from './assets/home/dot-project.svg';
import dotLab from './assets/home/dot-lab.svg';
import dotGpa from './assets/home/dot-gpa.svg';
import assignmentCover from './assets/home/covers/assignment-cover.webp';
import assignmentCover200 from './assets/home/covers/assignment-cover-200.webp';
import assignmentCover360 from './assets/home/covers/assignment-cover-360.webp';
import assignmentCover440 from './assets/home/covers/assignment-cover-440.webp';
import projectCover from './assets/home/covers/project-cover.webp';
import projectCover200 from './assets/home/covers/project-cover-200.webp';
import projectCover360 from './assets/home/covers/project-cover-360.webp';
import projectCover440 from './assets/home/covers/project-cover-440.webp';
import labCover from './assets/home/covers/lab-cover.webp';
import labCover200 from './assets/home/covers/lab-cover-200.webp';
import labCover360 from './assets/home/covers/lab-cover-360.webp';
import labCover440 from './assets/home/covers/lab-cover-440.webp';
import gpaResult from './assets/home/covers/gpa-result.webp';
import gpaResult200 from './assets/home/covers/gpa-result-200.webp';
import gpaResult360 from './assets/home/covers/gpa-result-360.webp';
import gpaResult440 from './assets/home/covers/gpa-result-440.webp';
import FeedbackModal, { feedbackPreloadHandlers } from './LazyFeedbackModal';
import HomeNav, { isPlainLeftClick } from './HomeNav';
import SiteFooter from './SiteFooter';
import { LEGAL_LINKS } from './LegalPage';
import { trackVisit } from './trackingApi';
import './HomePage.css';

// srcset variants are built by scripts/build_responsive_images.py.
const coverSrcSet = (w200, w360, w440, w560) =>
  `${w200} 200w, ${w360} 360w, ${w440} 440w, ${w560} 560w`;

const COVER_SRCSET = {
  assignment: coverSrcSet(assignmentCover200, assignmentCover360, assignmentCover440, assignmentCover),
  project: coverSrcSet(projectCover200, projectCover360, projectCover440, projectCover),
  lab: coverSrcSet(labCover200, labCover360, labCover440, labCover),
  gpa: coverSrcSet(gpaResult200, gpaResult360, gpaResult440, gpaResult),
};

// Hero sheets are 280px wide; below 721px the hero is scaled to 0.52 (146px).
const HERO_SHEET_SIZES = '(max-width: 720px) 146px, 280px';
const COVER_SHOT_SIZES = '176px';

// Screenshots of real covers made by this generator (assignment, project, lab task).
// Order matters: the assignment card comes last so it paints on top.
const HERO_SHEETS = [
  { id: 'lab', image: labCover },
  { id: 'project', image: projectCover },
  { id: 'assignment', image: assignmentCover },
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

function HeroSheet({ sheet }) {
  return (
    <div className={`home-sheet home-sheet--${sheet.id}`}>
      <img
        className="home-sheet-page"
        src={sheet.image}
        srcSet={COVER_SRCSET[sheet.id]}
        sizes={HERO_SHEET_SIZES}
        alt=""
        width="280"
        height="362"
        decoding="async"
        draggable="false"
      />
    </div>
  );
}

/* The real cover this tool produces, rising out of the card so the
   bottom edge crops it. */
function CoverShot({ src, srcSet }) {
  return (
    <img
      className="home-cover home-cover--shot"
      src={src}
      srcSet={srcSet}
      sizes={COVER_SHOT_SIZES}
      alt=""
      width="176"
      height="228"
      decoding="async"
      draggable="false"
    />
  );
}

function ToolPreview({ tool }) {
  return (
    <div className={`home-tool-preview home-tool-preview--${tool.id}`} aria-hidden="true">
      <div className="home-tool-preview-stage">
        {tool.id === 'assignment' && (
          <CoverShot src={assignmentCover} srcSet={COVER_SRCSET.assignment} />
        )}
        {tool.id === 'project' && <CoverShot src={projectCover} srcSet={COVER_SRCSET.project} />}
        {tool.id === 'lab' && <CoverShot src={labCover} srcSet={COVER_SRCSET.lab} />}
        {tool.id === 'gpa' && <CoverShot src={gpaResult} srcSet={COVER_SRCSET.gpa} />}
      </div>
    </div>
  );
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
      <HomeNav onLogoClick={scrollToTop} />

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
                project or lab task. Or calculate your semester GPA in under a minute.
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
              {...feedbackPreloadHandlers}
              aria-haspopup="dialog"
            >
              Send feedback
            </button>
          </div>
        </section>
      </main>

      <SiteFooter legalLinks={LEGAL_LINKS} />

      <FeedbackModal
        isOpen={isFeedbackOpen}
        onClose={() => setIsFeedbackOpen(false)}
        defaultFeature="general"
      />
    </div>
  );
}
