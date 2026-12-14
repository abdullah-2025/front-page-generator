# Landing Page: Nav, Brand Colours, Footer and Legal Pages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the landing page a proper rounded nav with every tool, move the cards and glows onto the navy/amber brand with passing contrast, restyle the footer, and add Terms of Service and Privacy Policy pages.

**Architecture:** `HomeNav` becomes a self-contained site nav (owns its links, routing, feedback button and feedback modal) so it can be reused on the new legal pages. The footer moves out of `HomePage.js` into a shared `SiteFooter` component. The legal pages share one `LegalPage` layout (nav + article + footer) and use the home page's full-bleed visual language, not the centred-card shell of the form pages.

**Tech Stack:** React 19, react-router-dom 7, Create React App (`react-scripts` 5), plain CSS files, Jest + Testing Library. Package manager: npm (`package-lock.json`).

**Spec:** Critique snapshot `.impeccable/critique/2026-12-14T13-18-21Z__frontend-src-homepage-js.md` (steps 1–2: colours and contrast) plus the user's decisions in this session, copied into Global Constraints below.

## Global Constraints

- Brand: navy `#1E2A5A`, amber `#F29F05`. Darker navy for hover and gradients: `#141c3f`.
- Text colours stay as they are today (user decision). `--primary-text` (`#1e3a8a`) and the hero CTA text `#1d3fbf` are not changed.
- The footer Email link (`SOCIAL_LINKS` in `HomePage.js`) stays exactly as it is. All other social links keep their current URLs.
- The hero "Make a cover page" CTA stays as it is (user: "cta is good").
- Contrast: every text/background pair is ≥ 4.5:1 (≥ 3:1 only for text ≥ 24px, or ≥ 18.66px bold).
- Buttons inside `.home` need the `.home` prefix: `App.css` styles every `<button>` (full width, navy background, hover lift).
- Every new animation is disabled under `prefers-reduced-motion: reduce`.
- Commits: one per task, conventional message, staged by path, no AI attribution trailer, nothing pushed.
- Test command (from `frontend/`): `CI=true npx react-scripts test --watchAll=false`. Build: `CI=false npx react-scripts build`.
- The user's dev server runs on :3000. Never stop or restart it.

## Review Focus

1. **Nav on a non-home page:** the logo and links on `/privacy` and `/terms` must navigate (logo → `/`), not try to scroll a `#tools` section that isn't there. Pinned in Task 4.
2. **Mobile menu at 390px:** all 4 links plus the feedback button must fit in the dropdown panel and close it on choose, Escape and outside tap. Pinned in Task 1.
3. **Two feedback buttons on home (nav + band):** each opens the dialog, and there's no floating feedback bubble on `/`, `/privacy` or `/terms`. Pinned in Tasks 1 and 4.
4. **Hover contrast:** a card CTA must still pass 4.5:1 while hovered and pressed. Hover darkens, never lightens. Verified in Task 2 with the live detector.
5. **Privacy policy accuracy:** every data item listed must match what the code stores today (tables `page_visits`, `downloads`, `user_feedback`, `error_logs`, `gpa_calculations`, the feedback rate-limit hash, Vercel Analytics). Pinned by a content test in Task 4.

---

### Task 1: Rounded site nav with every tool

**Files:**
- Modify: `frontend/src/HomeNav.js`, `frontend/src/HomePage.js`, `frontend/src/HomePage.css`
- Test: `frontend/src/HomeNav.test.js`, `frontend/src/HomePage.test.js`, `frontend/src/App.test.js`

**Interfaces:**
- Produces: `export default function HomeNav({ onLogoClick?: (event) => void })`. With no `onLogoClick`, the logo navigates to `/`. The nav owns its links and its `FeedbackModal`.
- Produces: the nav's exported link list, `export const NAV_LINKS = [{ label: 'Assignment', href: '/assignment' }, { label: 'Project', href: '/project' }, { label: 'Lab task', href: '/task' }, { label: 'GPA calculator', href: '/gpa' }]`.

Design (desktop):
- **Bar:** floating pill, sticky, 16px from the top, lined up with `--home-gutter`, height 68px, `border-radius: 999px`.
  - Over the hero: `rgba(255,255,255,0.06)` background with a `rgba(255,255,255,0.14)` 1px border.
  - Scrolled or open: `rgba(30,42,90,0.9)`, `backdrop-filter: saturate(160%) blur(14px)`, shadow `0 12px 32px rgba(6,12,45,0.28)`.
- **Logo:** white pill chip, 148×46.
- **Links:** centred, text `#dce4ff`, pill hover `rgba(255,255,255,0.08)`. The current page gets `aria-current="page"` plus a white text colour and an amber 2px dot under the label.
- **Right:** amber "Send feedback" button, 46px tall, pill-shaped, with a speech-bubble SVG icon (stroke 2), `color: var(--home-amber-ink)`.

Design (≤ 860px):
- **Bar:** 60px tall, 12px from the top, 16px side gutters. Shows the logo and a round 44px menu toggle.
- **Panel:** drops down 8px below the bar, radius 28px, background `#1e2a5a`. Holds the 4 links (radius 20px, 17px text), then the full-width feedback button (52px, radius 20px).

- [ ] **Step 1: Write the failing tests**

In `HomeNav.test.js`, render inside `MemoryRouter` (initialEntries `['/gpa']`) and replace the old `cta`/`links` setup:
- `test('shows every tool as a link and a feedback button')`: links named Assignment, Project, Lab task, GPA calculator with hrefs `/assignment`, `/project`, `/task`, `/gpa`. A button named "Send feedback" with `type="button"`. No link named "Make a cover page" and none named "Cover pages".
- `test('marks the current page')`: "GPA calculator" has `aria-current="page"`; "Assignment" has none.
- `test('feedback button opens the feedback dialog and closes the menu')`: open the menu, click "Send feedback", then `getByRole('dialog', { name: 'Share Your Feedback' })` is present and the toggle reports `aria-expanded="false"`.
- `test('logo goes home when no onLogoClick is given')`: render at `/terms`, click "SZABIST home", and the location becomes `/` (read it with a `useLocation` probe component).
- Keep the existing toggle, Escape, outside-pointer and scrolled tests, adapted to the new setup.

In `HomePage.test.js`:
- Add `useLocation: () => ({ pathname: '/' })` to the router mock.
- Replace the `Cover pages` nav triggers with the hero CTA only. `scrollIntoView` is now called 1 time per run.
- Nav GPA link navigation stays: `mockNavigate` is called with `/gpa`.

In `App.test.js`:
- Replace the "Send feedback" link click with the "Assignment" nav link, expecting `/assignment`.
- The two-feedback-buttons test stays as is (nav + band, no floating bubble).

- [ ] **Step 2: Run to verify they fail**

Run: `CI=true npx react-scripts test --watchAll=false src/HomeNav.test.js src/HomePage.test.js src/App.test.js`
Expected: FAIL. The new link names and the feedback button are missing.

- [ ] **Step 3: Implement**

- **`HomeNav.js`:**
  - Use `useNavigate` and `useLocation`.
  - Links use the existing `isPlainLeftClick` rule: modifier-clicks are left to the browser, plain clicks `navigate(href)`. Move that helper into the nav file or a tiny shared module; don't duplicate it.
  - The feedback button sets local `isFeedbackOpen` state and renders `<FeedbackModal isOpen onClose defaultFeature="general" />`.
- **`HomePage.js`:** render `<HomeNav onLogoClick={scrollToTop} />`. Delete the `links`/`cta` props and the now-unused `scrollToTools` path in the nav. The hero CTA still uses `scrollToTools`.
- **`HomePage.css`:**
  - Replace the whole "Top bar" block, its ≤ 860px rules and its reduced-motion entries.
  - Remove `.home-nav-cta` and `.home-nav-link::after`.
  - Add `.home .home-nav-action`, `.home .home-nav-toggle` and the `[aria-current="page"]` style.

- [ ] **Step 4: Run tests to verify they pass**

Run: `CI=true npx react-scripts test --watchAll=false`
Expected: all suites pass.

- [ ] **Step 5: Look at it**

Screenshot `http://localhost:3000/` at 1440×900 and 390×844: top, scrolled, link hover, and the mobile menu open. Expected: pill visible over the hero, solid navy when scrolled, 4 links and the feedback button all visible, no console errors.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/HomeNav.js frontend/src/HomeNav.test.js frontend/src/HomePage.js frontend/src/HomePage.css frontend/src/HomePage.test.js frontend/src/App.test.js
git commit -m "feat(home): rounded site nav with every tool and a feedback button"
```

### Task 2: Brand colours and passing contrast on the tool cards

**Files:**
- Modify: `frontend/src/HomePage.css`, `frontend/src/assets/home/dot-assignment.svg`, `dot-project.svg`, `dot-lab.svg`, `hero-glow-large.svg`, `hero-glow-small.svg`, `frontend/public/index.html`

**Interfaces:** none (CSS and assets only).

Values:
- **Tokens:** in `.home`, replace `--home-blue`, `--home-green` and `--home-violet` with `--home-navy: #1e2a5a; --home-navy-2: #2e3f7f; --home-navy-3: #3b4f99`.
- **Cover-tool cards:** one navy family, told apart by shade.

  | Card | `--tool-color` | `--tool-tint` | `--tool-ink` |
  |---|---|---|---|
  | Assignment | `--home-navy` | `#eef1f8` | `#fff` |
  | Project | `--home-navy-2` | `#ebeef8` | `#fff` |
  | Lab | `--home-navy-3` | `#e8ecf8` | `#fff` |

  White on each is ≥ 7.5:1. GPA stays amber with `--home-amber-ink` (6.8:1).
- **Dots:** `dot-assignment.svg` `#1E2A5A`, `dot-project.svg` `#2E3F7F`, `dot-lab.svg` `#3B4F99`.
- **CTA hover:**
  - Hover (`HomePage.css` `.home .home-tool:hover .home-tool-cta`): `color-mix(in srgb, var(--tool-color) 85%, #000)`.
  - Active: `color-mix(in srgb, var(--tool-color) 75%, #000)`.
  - Never mix white in.
- **Glows:**
  - `hero-glow-large.svg` fill `#4A63C9` at opacity `0.4`.
  - `hero-glow-small.svg` fill `#F29F05` at opacity `0.22` (a warm glow behind the cover stack).
- **Theme colour:** `public/index.html` `<meta name="theme-color">` becomes `#1e2a5a`.
- **Footer focus:** `.home-footer-social a:focus-visible` uses `outline-color: var(--home-navy)` (the footer is restyled in Task 3).

- [ ] **Step 1: Record the failing check**

Run (from repo root, dev server up): `/Users/eapple/.claude/skills/impeccable/scripts/impeccable detect --json http://localhost:3000/`
Expected now: exit 2, 3 `low-contrast` findings on `.home-tool-cta`.

- [ ] **Step 2: Apply the values above**

- [ ] **Step 3: Re-run the check, plus a hover probe**

Run the same `detect` command. Expected: exit 0, or no `low-contrast` finding on `.home-tool-cta`.

Then, in a Playwright script, hover each `.home-tool` and compute the CTA text/background contrast from `getComputedStyle`. Expected: ≥ 4.5 for all four cards.

- [ ] **Step 4: Run tests and look at it**

`CI=true npx react-scripts test --watchAll=false`: all pass. Screenshot the hero and the tools section at 1440 and 390. Expected: no blue, green or violet left; a navy glow plus a warm amber glow near the covers.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/HomePage.css frontend/src/assets/home/dot-assignment.svg frontend/src/assets/home/dot-project.svg frontend/src/assets/home/dot-lab.svg frontend/src/assets/home/hero-glow-large.svg frontend/src/assets/home/hero-glow-small.svg frontend/public/index.html
git commit -m "style(home): move tool cards and hero glows to navy/amber with passing contrast"
```

### Task 3: Shared, brand-styled footer

**Files:**
- Create: `frontend/src/SiteFooter.js`, `frontend/src/SiteFooter.css`, `frontend/src/SiteFooter.test.js`
- Modify: `frontend/src/HomePage.js` (remove the footer markup and `SOCIAL_LINKS`; render `<SiteFooter />`), `frontend/src/HomePage.css` (remove the `.home-footer*` rules and their responsive and reduced-motion entries)

**Interfaces:**
- Produces: `export default function SiteFooter({ legalLinks = [] })`. `legalLinks` are `{ label, href }` items, rendered as in-app links. Task 4 passes Privacy and Terms.
- Produces: `export const SOCIAL_LINKS`, moved verbatim from `HomePage.js`. The Email entry is byte-for-byte unchanged.

Design:
- **Background:** full-bleed navy band, `background: #141c3f`, top border `1px solid rgba(255,255,255,0.08)`, padding `48px var(--home-gutter) 32px`.
- **Row 1:**
  - Left: product name "SZABIST Cover Page Generator" (Bricolage Grotesque 700, 18px, white), then one line, "Free cover pages and a GPA calculator for SZABIST Islamabad students." (14px, `#b8c3ea`).
  - Right: social links (14px, `#c9d4ff`, hover white, underline offset 4px).
- **Divider:** `rgba(255,255,255,0.1)`.
- **Row 2:**
  - Left: "Built with [heart SVG, amber fill] by Abdullah Khan · Full-Stack Developer" (13px, `#b8c3ea`). The ❤️ emoji is replaced by an inline SVG heart with `aria-label="love"` `role="img"`.
  - Right: `legalLinks` (13px, `#c9d4ff`).
- **≤ 720px:** rows stack; social links wrap with a 16px gap.
- **Focus:** `outline: 3px solid #ffd27a`, offset 3px.

- [ ] **Step 1: Write the failing tests (`SiteFooter.test.js`, wrapped in `MemoryRouter`)**

- `test('keeps every social link and the email address unchanged')`: for each entry in the old `SOCIAL_LINKS`, a link with that name and exact `href` exists. External links have `target="_blank"` and `rel="noopener noreferrer"`. The Email link has no `target`.
- `test('shows the product name and the developer credit')`: text "SZABIST Cover Page Generator", and an element with role `img` named "love". No ❤️ character in `document.body.textContent`.
- `test('renders legal links when given')`: `legalLinks=[{label:'Privacy Policy',href:'/privacy'}]` → a link with `href="/privacy"`.

- [ ] **Step 2: Run to verify failure**

Run: `CI=true npx react-scripts test --watchAll=false src/SiteFooter.test.js`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement `SiteFooter.js` and `SiteFooter.css`, then wire it into `HomePage.js`**

- [ ] **Step 4: Run all tests, then screenshot the footer at 1440 and 390**

Expected: everything passes; the footer is navy, both rows are aligned, and no orphaned word sits alone on "Developer" (use `text-wrap: pretty` on the credit).

- [ ] **Step 5: Commit**

```bash
git add frontend/src/SiteFooter.js frontend/src/SiteFooter.css frontend/src/SiteFooter.test.js frontend/src/HomePage.js frontend/src/HomePage.css
git commit -m "feat(footer): shared navy footer with product name and drawn heart"
```

### Task 4: Privacy Policy page

**Files:**
- Create: `frontend/src/LegalPage.js`, `frontend/src/LegalPage.css`, `frontend/src/PrivacyPage.js`, `frontend/src/PrivacyPage.test.js`
- Modify: `frontend/src/App.js` (route `/privacy`), `frontend/src/FloatingFeedbackButton.js` (hide on `/privacy` and `/terms`), `frontend/src/SiteFooter.js` (callers pass legal links), `frontend/src/HomePage.js` (pass `legalLinks`)

**Interfaces:**
- Consumes: `HomeNav` (Task 1, no `onLogoClick`), `SiteFooter({ legalLinks })` (Task 3).
- Produces: `export default function LegalPage({ title, updated, children })`. It adds the `home-body` class to `<body>`, sets `document.title = \`${title} · SZABIST Cover Page Generator\``, calls `trackVisit(location.pathname)`, and renders nav, `<main><article>` and footer.
- Produces: `export const LEGAL_LINKS = [{ label: 'Privacy Policy', href: '/privacy' }, { label: 'Terms of Service', href: '/terms' }]` in `LegalPage.js`. `HomePage` and `LegalPage` both pass it to `SiteFooter`.

Layout:
- **Page:** `.home` wrapper, light `#f1f3f9` body.
- **Header band:** navy, 220px desktop / 160px mobile, sitting under the floating nav. Contains the h1 (Bricolage 800, 48px/40px mobile, white) and "Last updated 14 December 2026" (`#c9d4ff`).
- **Article:** white card, max-width 760px, centred, radius 24px, padding 48px (24px mobile), body 16px/1.7 `#4a5270`, h2 22px `#0e1530`, measure ≤ 70ch.

Privacy content: plain English. Every item must match the code; this is the fact sheet.
- **Who:** the site is a student-made tool run by Abdullah Khan.
- **Cover pages:** the form details are sent to our server to build the Word file. The file is built in memory and is not saved.
  - A record of each download is stored: student name, registration number, subject, teacher name, semester, section, assignment or lab number, department, document type, an anonymous session ID and the time.
  - For group projects, only the first member's name and registration number are stored.
  - Source: `downloads` table; `backend/app.py` `track_download` calls.
- **Visits:** a random session ID kept in your browser's storage, the page you opened, the page that linked you (referrer), device type (mobile/tablet/desktop) and the time. Source: `page_visits`, `sessionId.js`.
- **GPA calculator:** only the mode (grades or percentages), the number of courses and the resulting GPA. No course names or grades. Source: `gpa_calculations`.
- **Feedback:** rating, message, the optional name and email you type, the page, the session ID and device type. To stop spam, a one-way hash of your IP address is kept with a short attempt counter. Source: `user_feedback`, `check_feedback_rate_limit`.
- **Errors:** when something breaks, the error message and technical details are logged to fix it. Source: `error_logs`.
- **Analytics:** Vercel Web Analytics counts page views without cookies.
- **Not done:** no accounts, no ads, no selling or sharing data, no cookies set by this site.
- **Where:** hosted on Vercel; the data is stored in Supabase. Only the developer can see it, through a password-protected admin page.
- **How long:** kept until deleted. Ask, and we delete your records.
- **Contact:** the Send feedback button, or the Email link in the footer.

- [ ] **Step 1: Write the failing tests (`PrivacyPage.test.js`, render `<App />` in `MemoryRouter` at `/privacy`)**

- `test('shows the privacy policy with nav and footer')`: an h1 "Privacy Policy", nav "Main" present, footer link "Terms of Service" with `href="/terms"`, and `document.title` contains "Privacy Policy".
- `test('lists what is stored, matching the code')`: `textContent` contains "registration number", "not saved", "session ID", "hash of your IP address" and "number of courses".
- `test('no floating feedback bubble on legal pages')`: no button named "Share Feedback or Suggestions".
- `test('nav links navigate from the privacy page')`: click "Assignment" and the route becomes `/assignment`.

- [ ] **Step 2: Run to verify failure**

Expected: FAIL. There is no `/privacy` route yet.

- [ ] **Step 3: Implement `LegalPage`, `PrivacyPage`, the route, the floating-button exclusion and the footer legal links**

- [ ] **Step 4: Run all tests, then screenshot `/privacy` at 1440 and 390**

Expected: pass; readable measure; no overflow; no console errors.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/LegalPage.js frontend/src/LegalPage.css frontend/src/PrivacyPage.js frontend/src/PrivacyPage.test.js frontend/src/App.js frontend/src/FloatingFeedbackButton.js frontend/src/SiteFooter.js frontend/src/HomePage.js
git commit -m "feat(legal): add privacy policy page and footer legal links"
```

### Task 5: Terms of Service page

**Files:**
- Create: `frontend/src/TermsPage.js`, `frontend/src/TermsPage.test.js`
- Modify: `frontend/src/App.js` (route `/terms`)

**Interfaces:**
- Consumes: `LegalPage({ title, updated, children })` from Task 4.

Terms content (plain English, short sections):
- What the service is: free cover pages and a GPA calculator.
- It's an independent student-made tool, not an official SZABIST service. Check your department's current format before you submit.
- You are responsible for the details you enter and for checking the cover before submitting.
- The GPA result is an estimate; your official transcript decides.
- Fair use: no automated mass generation, no attempts to break the service.
- No warranty, and no liability for rejected submissions or lost marks.
- Changes to these terms are posted on this page with a new date.
- Contact: the feedback button or the footer Email link.
- Links to the Privacy Policy.

- [ ] **Step 1: Write the failing tests (`TermsPage.test.js`, `<App />` at `/terms`)**

- `test('shows the terms with nav and footer')`: an h1 "Terms of Service", footer link "Privacy Policy" with `href="/privacy"`, and `document.title` contains "Terms of Service".
- `test('states the key limits')`: text contains "not an official SZABIST service", "estimate" and "Privacy Policy".

- [ ] **Step 2: Run to verify failure**

- [ ] **Step 3: Implement `TermsPage.js` and the route**

- [ ] **Step 4: Full verification**

- `CI=true npx react-scripts test --watchAll=false`: all pass.
- `CI=false npx react-scripts build`: "Compiled successfully."
- Screenshot `/`, `/privacy` and `/terms` at 1440 and 390, and run `impeccable detect --json http://localhost:3000/`. Expected: no `low-contrast`, no console errors.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/TermsPage.js frontend/src/TermsPage.test.js frontend/src/App.js
git commit -m "feat(legal): add terms of service page"
```

---

## Decisions from review

1. Registration numbers stay as they are (stored in full, no masking). No backend, database or migration changes in this plan. The privacy policy states this.
2. The "not an official SZABIST service" line lives only on the Terms page.
3. The legal text is plain English, not legal advice.
