import React from 'react';
import { useNavigate } from 'react-router-dom';
import LegalPage from './LegalPage';
import { isPlainLeftClick } from './HomeNav';

export default function TermsPage() {
  const navigate = useNavigate();

  const goToPrivacy = (event) => {
    if (!isPlainLeftClick(event)) return;
    event.preventDefault();
    navigate('/privacy');
  };

  return (
    <LegalPage title="Terms of Service" updated="14 December 2026">
      <p className="legal-lede">
        These terms cover your use of the SZABIST Cover Page Generator. By using the site you agree
        to them. They are short on purpose.
      </p>

      <h2>What the service is</h2>
      <p>
        A free tool that makes cover pages for assignments, projects and lab tasks as Word files,
        plus a GPA calculator. There are no accounts and nothing to pay.
      </p>

      <h2>An independent student tool</h2>
      <p>
        This site was built by a student and is <strong>not an official SZABIST service</strong>.
        The formats follow the ones used at SZABIST Islamabad, but departments and teachers can
        change their requirements. Check your department&apos;s current format before you submit.
      </p>

      <h2>Your part</h2>
      <ul>
        <li>You are responsible for the details you enter: names, registration numbers, subjects and teachers.</li>
        <li>Open and check your cover page before you print or submit it.</li>
        <li>Only enter other people&apos;s details (for example group members) with their agreement.</li>
      </ul>

      <h2>The GPA calculator</h2>
      <p>
        The GPA it shows is an estimate based on the grades or marks you enter and the grading scale
        on the page. Your official result is the one on your SZABIST transcript.
      </p>

      <h2>Fair use</h2>
      <p>
        Please don&apos;t use scripts or bots to generate documents in bulk, and don&apos;t try to
        break, overload or get around the site&apos;s limits. We may block access that harms the
        service for other students.
      </p>

      <h2>No guarantees</h2>
      <p>
        The site is provided as it is, free of charge. We do our best to keep it working and
        accurate, but we can&apos;t promise it will always be available or error-free, and we
        aren&apos;t responsible for a rejected submission, lost marks or any other loss from using
        it.
      </p>

      <h2>Your information</h2>
      <p>
        What we collect and why is explained in the{' '}
        <a href="/privacy" onClick={goToPrivacy}>Privacy Policy</a>.
      </p>

      <h2>Changes</h2>
      <p>
        If these terms change, the new version will be posted on this page with a new date.
      </p>

      <h2>Contact</h2>
      <p>
        Questions or problems? Use the Send feedback button at the top of the page, or the Email link
        at the bottom.
      </p>
    </LegalPage>
  );
}
