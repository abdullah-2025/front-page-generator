import React from 'react';
import { useNavigate } from 'react-router-dom';
import LegalPage from './LegalPage';
import { isPlainLeftClick } from './HomeNav';

// Every item below describes what the app stores today (Supabase tables
// page_visits, downloads, gpa_calculations, user_feedback, error_logs and the
// feedback rate limit). Update this page whenever that changes.
export default function PrivacyPage() {
  const navigate = useNavigate();

  const goToTerms = (event) => {
    if (!isPlainLeftClick(event)) return;
    event.preventDefault();
    navigate('/terms');
  };

  return (
    <LegalPage title="Privacy Policy" updated="14 December 2026">
      <p className="legal-lede">
        This site is a free, student-made tool for SZABIST Islamabad students, built and run by
        Abdullah Khan. This page explains, in plain words, what information it collects and why.
      </p>

      <h2>When you make a cover page</h2>
      <p>
        The details you type into the form are sent to our server so it can build your Word file.
        The file is created in memory, sent straight to your browser, and <strong>not saved</strong> on
        the server.
      </p>
      <p>We do keep a short record of each download, which contains:</p>
      <ul>
        <li>the student name and registration number</li>
        <li>the subject, teacher name, semester, section and assignment or lab number</li>
        <li>the department and the type of cover (assignment, project or lab task)</li>
        <li>an anonymous session ID and the time of the download</li>
      </ul>
      <p>
        For group projects, only the first member&apos;s name and registration number are kept in
        this record. We use these records to see which tools and departments are used, and to fix
        problems with the formats.
      </p>

      <h2>When you visit a page</h2>
      <p>
        Your browser keeps a random session ID so we can count visits without knowing who you are.
        For each page you open we store that session ID, the page, the page that linked you here (if
        any), whether you are on a phone, tablet or computer, and the time.
      </p>

      <h2>When you use the GPA calculator</h2>
      <p>
        Your grades stay in your browser. We only store the mode you used (grades or percentages),
        the number of courses and the GPA that came out. No course names and no individual grades.
      </p>

      <h2>When you send feedback</h2>
      <p>
        We store your rating, your message, the topic you pick, the name and email you choose to
        give (both optional), the page you sent it from, your session ID and your device type. To
        stop spam, we also keep a one-way hash of your IP address, not the address itself, with a
        count of recent attempts. It is deleted after about 10 minutes.
      </p>

      <h2>When something breaks</h2>
      <p>
        If the site hits an error, the error message and technical details are logged so it can be
        fixed.
      </p>

      <h2>Analytics</h2>
      <p>
        We use Vercel Web Analytics to count page views. It works without cookies and does not
        identify you.
      </p>

      <h2>Advertising</h2>
      <p>
        This site is configured to use Google AdSense. Ads will appear only after Google approves
        the site and ads are enabled. When ads are served, Google and its advertising partners may
        use cookies or similar technologies to deliver, measure and personalize ads, subject to
        your settings and any consent choices that apply. Learn more about
        {' '}<a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer">
          how Google uses information from sites and apps that use its services
        </a>.
      </p>

      <h2>What we don&apos;t do</h2>
      <ul>
        <li>No accounts and no passwords for students.</li>
        <li>We do not sell your information or share it with third parties for our own marketing.</li>
      </ul>

      <h2>Where it is kept and who can see it</h2>
      <p>
        The site is hosted on Vercel and the records above are stored in a Supabase database. Only
        the developer can see them, through a password-protected admin page. Like any web host,
        Vercel also keeps standard server logs for a short time, which include IP addresses and
        browser details.
      </p>

      <h2>How long we keep it</h2>
      <p>
        Records are kept until they are deleted. If you want your download records or feedback
        removed, ask and we will delete them.
      </p>

      <h2>Contact</h2>
      <p>
        Use the Send feedback button at the top of the page, or the Email link at the bottom. See
        also our <a href="/terms" onClick={goToTerms}>Terms of Service</a>.
      </p>
    </LegalPage>
  );
}
