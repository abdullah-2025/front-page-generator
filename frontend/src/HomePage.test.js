import React from 'react';
import { createEvent, fireEvent, render, screen, within } from '@testing-library/react';
import HomePage from './HomePage';

jest.mock('./trackingApi', () => ({ trackVisit: jest.fn() }));

const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
  useLocation: () => ({ pathname: '/' }),
}));
jest.mock('./feedbackApi', () => ({ submitUserFeedback: jest.fn() }));

const nav = () => screen.getByRole('navigation', { name: 'Main' });

// fireEvent returns false when a handler called preventDefault().
function click(element, init = {}) {
  const event = createEvent.click(element, { button: 0, ...init });
  fireEvent(element, event);
  return event;
}

beforeEach(() => {
  mockNavigate.mockClear();
});

describe('in-app links', () => {
  const links = () => [
    within(nav()).getByRole('link', { name: 'GPA calculator' }),
    within(nav()).getByRole('link', { name: 'Assignment' }),
    screen.getByRole('link', { name: 'Calculate GPA' }),
  ];

  test('a plain click navigates inside the app', () => {
    render(<HomePage />);
    const [gpa, assignment, heroGpa] = links();

    expect(click(gpa).defaultPrevented).toBe(true);
    expect(click(assignment).defaultPrevented).toBe(true);
    expect(click(heroGpa).defaultPrevented).toBe(true);
    expect(mockNavigate.mock.calls).toEqual([['/gpa'], ['/assignment'], ['/gpa']]);
  });

  test.each([
    ['Cmd-click', { metaKey: true }],
    ['Ctrl-click', { ctrlKey: true }],
    ['Shift-click', { shiftKey: true }],
    ['Alt-click', { altKey: true }],
    ['middle-click', { button: 1 }],
  ])('%s is left to the browser so it can open a new tab or window', (_name, init) => {
    render(<HomePage />);
    links().forEach((link) => {
      expect(click(link, init).defaultPrevented).toBe(false);
    });
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  test('links keep real hrefs so the browser has somewhere to open', () => {
    render(<HomePage />);
    const [gpa, assignment, heroGpa] = links();
    expect(gpa).toHaveAttribute('href', '/gpa');
    expect(assignment).toHaveAttribute('href', '/assignment');
    expect(heroGpa).toHaveAttribute('href', '/gpa');
  });
});

describe('top bar', () => {
  test('ends with a feedback button instead of a cover-page link', () => {
    render(<HomePage />);
    expect(within(nav()).getByRole('button', { name: 'Send feedback' })).toBeInTheDocument();
    expect(within(nav()).queryByRole('link', { name: 'Make a cover page' })).toBeNull();
    expect(within(nav()).queryByRole('link', { name: 'Send feedback' })).toBeNull();
  });

  test('the feedback button opens the feedback dialog without leaving the page', async () => {
    render(<HomePage />);
    fireEvent.click(within(nav()).getByRole('button', { name: 'Send feedback' }));
    expect(await screen.findByRole('dialog', { name: 'Share Your Feedback' })).toBeInTheDocument();
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});

describe('scrolling respects the reduced-motion setting', () => {
  const originalMatchMedia = window.matchMedia;

  function setReducedMotion(reduce) {
    window.matchMedia = jest.fn((query) => ({
      matches: reduce && query === '(prefers-reduced-motion: reduce)',
      media: query,
    }));
  }

  beforeEach(() => {
    Element.prototype.scrollIntoView = jest.fn();
    window.scrollTo = jest.fn();
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    delete Element.prototype.scrollIntoView;
  });

  const scrollTriggers = () => [
    screen.getByRole('link', { name: 'Make a cover page' }), // hero CTA
  ];

  test.each([
    ['reduce motion on', true, 'auto'],
    ['reduce motion off', false, 'smooth'],
  ])('%s: cover-page links scroll with the matching behavior', (_name, reduce, behavior) => {
    setReducedMotion(reduce);
    render(<HomePage />);
    scrollTriggers().forEach((link) => {
      expect(click(link).defaultPrevented).toBe(true);
    });
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
    Element.prototype.scrollIntoView.mock.calls.forEach(([options]) => {
      expect(options).toEqual({ behavior, block: 'start' });
    });
  });

  test.each([
    ['reduce motion on', true, 'auto'],
    ['reduce motion off', false, 'smooth'],
  ])('%s: the logo scrolls to the top with the matching behavior', (_name, reduce, behavior) => {
    setReducedMotion(reduce);
    render(<HomePage />);
    click(screen.getByRole('link', { name: 'SZABIST home' }));
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior });
  });

  test('browsers without matchMedia still scroll smoothly', () => {
    window.matchMedia = undefined;
    render(<HomePage />);
    click(screen.getByRole('link', { name: 'Make a cover page' }));
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
  });
});

describe('cover-page links move focus to the tools section', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = jest.fn();
  });

  afterEach(() => {
    delete Element.prototype.scrollIntoView;
    jest.restoreAllMocks();
  });

  const toolsHeading = () => screen.getByRole('heading', { name: 'Pick a tool and get it done' });
  const triggers = () => [
    ['hero CTA', screen.getByRole('link', { name: 'Make a cover page' })],
  ];

  test('the heading can take focus but is not a Tab stop', () => {
    render(<HomePage />);
    expect(toolsHeading()).toHaveAttribute('tabindex', '-1');
  });

  test('each cover-page link focuses the tools heading without fighting the scroll', () => {
    render(<HomePage />);
    const focus = jest.spyOn(HTMLElement.prototype, 'focus');
    triggers().forEach(([, link]) => {
      link.focus();
      focus.mockClear();
      click(link);
      expect(toolsHeading()).toHaveFocus();
      expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    });
  });

  test('a modifier-click leaves focus where it was', () => {
    render(<HomePage />);
    const [[, heroCta]] = triggers();
    heroCta.focus();
    click(heroCta, { metaKey: true });
    expect(heroCta).toHaveFocus();
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
  });
});

describe('hero cover pages', () => {
  const coverPages = (options) =>
    screen
      .queryAllByRole('presentation', options)
      .filter((img) => img.classList.contains('home-sheet-page'));

  it('shows a real generated cover page for each service', () => {
    render(<HomePage />);
    const pages = coverPages({ hidden: true });

    // CRA's Jest transform turns an image import into its file name.
    expect(pages.map((img) => img.getAttribute('src'))).toEqual([
      'lab-cover.webp',
      'project-cover.webp',
      'assignment-cover.webp',
    ]);
    pages.forEach((img) => {
      expect(img).toHaveAttribute('alt', '');
      expect(img).toHaveAttribute('width', '280');
      expect(img).toHaveAttribute('height', '362');
    });
    expect(screen.queryByText('Cover page')).toBeNull();
  });

  it('shows the cover pages without coloured top stripes', () => {
    render(<HomePage />);
    expect(document.body.innerHTML).not.toContain('home-sheet-stripe');
  });

  it('keeps the decorative cover pages away from screen readers', () => {
    render(<HomePage />);
    expect(coverPages({ hidden: true })).toHaveLength(3);
    expect(coverPages()).toHaveLength(0);
  });
});

describe('tool card previews', () => {
  const shots = () =>
    screen
      .queryAllByRole('presentation', { hidden: true })
      .filter((img) => img.classList.contains('home-cover--shot'));

  it('shows a real screenshot in every tool card, the GPA calculator included', () => {
    render(<HomePage />);
    expect(shots().map((img) => img.getAttribute('src'))).toEqual([
      'assignment-cover.webp',
      'project-cover.webp',
      'lab-cover.webp',
      'gpa-result.webp',
    ]);
    shots().forEach((img) => {
      expect(img).toHaveAttribute('alt', '');
      expect(img).toHaveAttribute('width', '176');
      expect(img).toHaveAttribute('height', '228');
    });
  });

  it('no longer draws a made-up GPA sheet', () => {
    render(<HomePage />);
    expect(screen.queryByText('Semester GPA')).toBeNull();
    expect(screen.queryByText('Data Structures')).toBeNull();
  });

  it('no longer draws the placeholder miniature covers', () => {
    render(<HomePage />);
    expect(screen.queryByText('Project Report')).toBeNull();
    expect(screen.queryByText('Lab Task # 05')).toBeNull();
  });

  it('shows only the cover in the lab task card, with no flask stamp', () => {
    render(<HomePage />);
    expect(document.body.innerHTML).not.toContain('home-lab-stamp');
    expect(document.body.innerHTML).not.toContain('icon-flask');
  });

  it('shows only the cover in the project card, with no blank sheet or member initials', () => {
    render(<HomePage />);
    expect(document.body.innerHTML).not.toContain('home-cover--behind');
    ['SM', 'AR', 'HK', 'ZF'].forEach((initials) => {
      expect(screen.queryByText(initials)).toBeNull();
    });
  });
});
