import React, { useState, useEffect, useRef } from 'react';
import { Routes, Route, useNavigate } from 'react-router-dom';
import axios from 'axios';
import logo from './szabist-new-logo.png';
import './App.css';
import { calculateSemesterGpa, getGradeFromMarks, SZABIST_GRADE_SCALE } from './gpaUtils';
import { trackVisit, trackGpa } from './trackingApi';
import { getSessionId } from './sessionId';
import { supabase } from './supabaseClient';
import { getApiUrl, getAdminEmail } from './env';
import AdminLogin from './AdminLogin';
import AdminDashboard from './AdminDashboard';
import FeedbackModal from './FeedbackModal';
import FloatingFeedbackButton from './FloatingFeedbackButton';
import FeedbackPage from './FeedbackPage';
import DownloadSuccessModal from './DownloadSuccessModal';
import WhatsNewModal from './WhatsNewModal';
import {
  WHATS_NEW_ANNOUNCEMENT,
  WHATS_NEW_DELAY_MS,
  hasPresentedWhatsNew,
  markWhatsNewPresented,
} from './whatsNewConfig';

const createEmptyCourse = (id) => ({
  id,
  name: '',
  credits: '',
  mode: 'marks',
  marks: '',
  grade: 'A+'
});

const formatMarksRange = (grade) => {
  if (grade.max === 100) {
    return `Above ${grade.min - 1}`;
  }

  if (grade.min === 0) {
    return `Below ${grade.max + 1}`;
  }

  return `${grade.min}-${grade.max}`;
};

function GpaCalculatorPage() {
  const [inputMode, setInputMode] = useState('marks');
  const [gpaCourses, setGpaCourses] = useState([createEmptyCourse(1)]);
  const [gpaResult, setGpaResult] = useState(null);
  const [gpaError, setGpaError] = useState('');

  const updateGpaCourse = (courseId, field, value) => {
    setGpaCourses((currentCourses) =>
      currentCourses.map((course) =>
        course.id === courseId
          ? {
              ...course,
              [field]: value
            }
          : course
      )
    );
  };

  const addGpaCourse = () => {
    setGpaCourses((currentCourses) => [
      ...currentCourses,
      createEmptyCourse(Date.now())
    ]);
  };

  const removeGpaCourse = (courseId) => {
    setGpaCourses((currentCourses) => {
      if (currentCourses.length === 1) {
        return currentCourses;
      }

      return currentCourses.filter((course) => course.id !== courseId);
    });
  };

  const calculateGpa = () => {
    try {
      const result = calculateSemesterGpa(
        gpaCourses.map((course) => ({
          ...course,
          mode: inputMode
        }))
      );
      setGpaResult(result);
      setGpaError('');

      // Track the calculation (fire-and-forget)
      trackGpa(
        inputMode === 'marks' ? 'percentage' : 'grade',
        gpaCourses.length,
        result.gpa
      );
    } catch (error) {
      setGpaResult(null);
      setGpaError(error.message || 'Unable to calculate GPA.');
    }
  };

  const resetGpaCalculator = () => {
    setGpaCourses([createEmptyCourse(1)]);
    setGpaResult(null);
    setGpaError('');
  };

  const updateInputMode = (mode) => {
    if (mode === 'grade') {
      setGpaCourses((currentCourses) =>
        currentCourses.map((course) => ({
          ...course,
          grade: course.marks === '' ? course.grade : getGradeFromMarks(course.marks).grade
        }))
      );
    }

    setInputMode(mode);
    setGpaResult(null);
    setGpaError('');
  };

  const navigate = useNavigate();

  const goBackToGenerator = () => {
    navigate('/');
  };

  const renderGradingScale = (className = 'gpa-scale-panel') => (
    <div className={className}>
      <h3>Grading Scale</h3>
      <div className="gpa-scale-table-wrap">
        <table className="gpa-scale-table">
          <thead>
            <tr>
              <th>Grade</th>
              <th>GPA</th>
              <th>Percentage</th>
            </tr>
          </thead>
          <tbody>
            {SZABIST_GRADE_SCALE.map((grade) => (
              <tr key={grade.grade}>
                <td>{grade.grade}</td>
                <td>{grade.points.toFixed(2).replace(/\.00$/, '')}</td>
                <td>{formatMarksRange(grade)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <main className="gpa-page">
      <section className="gpa-hero">
        <div>
          <div className="gpa-hero-actions">
            <button type="button" className="gpa-back-button" onClick={goBackToGenerator}>
              <span aria-hidden="true">←</span>
              <span>Back</span>
            </button>
          </div>
          <img src={logo} alt="SZABIST Logo" className="gpa-logo" />
          <p className="gpa-eyebrow">SZABIST grade scale</p>
          <h1>SZABIST GPA Calculator</h1>
          <p className="gpa-lede">
            Add your courses, choose percentage or grades, and calculate your semester GPA instantly.
          </p>
        </div>

        {renderGradingScale('gpa-scale-panel gpa-mobile-scale-panel')}

      </section>

      <section className="gpa-workspace" aria-label="GPA calculator">
        <div className="gpa-courses-panel">
          <div className="gpa-section-heading">
            <div />
          </div>

          <label className="gpa-mode-toggle">
            <span className={inputMode === 'grade' ? 'active' : ''}>Grade</span>
            <input
              type="checkbox"
              checked={inputMode === 'marks'}
              onChange={(event) => updateInputMode(event.target.checked ? 'marks' : 'grade')}
              aria-label="Switch between grade and percentage input"
            />
            <span className={inputMode === 'marks' ? 'active' : ''}>Percentage</span>
          </label>

          <div className="gpa-course-list">
            {gpaCourses.map((course, index) => (
              <div className="gpa-course-row" key={course.id}>
                <div className="gpa-row-head">
                  <span className="gpa-row-index">Course {index + 1}</span>
                  <button
                    type="button"
                    className="gpa-remove"
                    onClick={() => removeGpaCourse(course.id)}
                    disabled={gpaCourses.length === 1}
                  >
                    Remove
                  </button>
                </div>

                <div className="gpa-course-fields">
                  <input
                    className="gpa-course-name-input"
                    type="text"
                    value={course.name}
                    onChange={(event) => updateGpaCourse(course.id, 'name', event.target.value)}
                    placeholder="Course name"
                  />

                  <select
                    className="gpa-course-credit-input"
                    value={course.credits}
                    onChange={(event) => updateGpaCourse(course.id, 'credits', event.target.value)}
                  >
                    <option value="">Credits</option>
                    <option value="1">1</option>
                    <option value="2">2</option>
                    <option value="3">3</option>
                    <option value="4">4</option>
                  </select>

                  {inputMode === 'marks' ? (
                    <input
                      className="gpa-course-score-input"
                      type="number"
                      min="0"
                      max="100"
                      value={course.marks}
                      onChange={(event) => updateGpaCourse(course.id, 'marks', event.target.value)}
                      placeholder="Percentage"
                    />
                  ) : (
                    <select
                      className="gpa-course-score-input"
                      value={course.grade}
                      onChange={(event) => updateGpaCourse(course.id, 'grade', event.target.value)}
                    >
                      {SZABIST_GRADE_SCALE.map((grade) => (
                        <option key={grade.grade} value={grade.grade}>
                          {grade.grade}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            ))}
          </div>

          <button type="button" className="gpa-add-button" onClick={addGpaCourse}>
            Add Course
          </button>

          <div className="gpa-builder-actions">
            <button type="button" className="gpa-secondary-action" onClick={resetGpaCalculator}>
              Reset
            </button>
            <button type="button" className="gpa-primary-action" onClick={calculateGpa}>
              Calculate GPA
            </button>
          </div>

          {gpaError && <p className="gpa-error">{gpaError}</p>}
        </div>

        <aside className="gpa-insights-panel">
          <div className="gpa-result">
            <div>
              <span>GPA</span>
              <strong>{gpaResult ? gpaResult.gpa.toFixed(2) : '--'}</strong>
            </div>
            <div>
              <span>Total Credits</span>
              <strong>{gpaResult ? gpaResult.totalCredits.toFixed(2) : '--'}</strong>
            </div>
          </div>

          {renderGradingScale('gpa-scale-panel gpa-sidebar-scale-panel')}
        </aside>
      </section>
    </main>
  );
}

function MainScreen() {
  const navigate = useNavigate();
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [isWhatsNewOpen, setIsWhatsNewOpen] = useState(false);
  const [isWhatsNewEligible] = useState(
    () => !hasPresentedWhatsNew()
  );
  const announcementPresentedRef = useRef(false);
  const featureGridRef = useRef(null);
  const projectCardRef = useRef(null);

  useEffect(() => {
    if (!isWhatsNewEligible || isFeedbackOpen || announcementPresentedRef.current) {
      return undefined;
    }

    const timerId = window.setTimeout(() => {
      announcementPresentedRef.current = true;
      markWhatsNewPresented();
      setIsWhatsNewOpen(true);
    }, WHATS_NEW_DELAY_MS);

    return () => window.clearTimeout(timerId);
  }, [isFeedbackOpen, isWhatsNewEligible]);

  useEffect(() => { trackVisit('/'); }, []);

  const dismissWhatsNew = () => {
    markWhatsNewPresented();
    setIsWhatsNewOpen(false);
  };

  const exploreWhatsNew = () => {
    markWhatsNewPresented();
    setIsWhatsNewOpen(false);
    window.requestAnimationFrame(() => {
      const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      featureGridRef.current?.scrollIntoView?.({
        behavior: reduceMotion ? 'auto' : 'smooth',
        block: 'center',
      });
      projectCardRef.current?.focus();
    });
  };

  return (
    <main className="main-screen">
      <section className="main-screen-header">
        <img src={logo} alt="SZABIST Logo" className="gpa-logo" />
        <p className="main-screen-eyebrow">For SZABIST students</p>
        <h1>Cover pages and GPA calculation, made simple</h1>
        <p className="subtitle">Create assignment, project, and lab task cover pages in Word or calculate your semester GPA using the SZABIST grading scale.</p>
      </section>

      <div ref={featureGridRef} className="feature-grid" aria-label="Available tools">
        <button type="button" className="feature-card assignment-card" onClick={() => navigate('/assignment')}>
          <span className="feature-icon assignment-icon" aria-hidden="true">
            <span />
          </span>
          <span className="feature-card-name">Assignment Cover Page Generator</span>
          <span className="feature-card-arrow" aria-hidden="true">→</span>
        </button>

        <button ref={projectCardRef} type="button" className="feature-card project-card" onClick={() => navigate('/project')}>
          <span className="feature-icon assignment-icon" aria-hidden="true">
            <span />
          </span>
          <span className="feature-card-name">Project Cover Page Generator</span>
          <span className="feature-card-arrow" aria-hidden="true">→</span>
        </button>

        <button type="button" className="feature-card task-card" onClick={() => navigate('/task')}>
          <span className="feature-icon assignment-icon" aria-hidden="true">
            <span />
          </span>
          <span className="feature-card-name">Lab Task Cover Page Generator</span>
          <span className="feature-card-arrow" aria-hidden="true">→</span>
        </button>

        <button type="button" className="feature-card gpa-card" onClick={() => navigate('/gpa')}>
          <span className="feature-icon gpa-icon" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span className="feature-card-name">GPA Calculator</span>
          <span className="feature-card-arrow" aria-hidden="true">→</span>
        </button>
      </div>

      <div className="feedback-home-banner">
        <div className="feedback-home-banner-content">
          <div className="feedback-home-banner-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
          </div>
          <div className="feedback-home-banner-text">
            <strong>Help improve these tools</strong>
            <span>Have a suggestion or found an issue? Share your feedback.</span>
          </div>
        </div>
        <button
          type="button"
          className="feedback-home-banner-btn"
          onClick={() => setIsFeedbackOpen(true)}
          aria-haspopup="dialog"
        >
          <span>Share Feedback</span>
          <span aria-hidden="true">→</span>
        </button>
      </div>

      <footer className="main-screen-footer">
        <p className="developer-credit">
          Designed, developed, and maintained by <strong>Abdullah Khan</strong>
        </p>
        <p className="developer-role">Software Engineer</p>
        <nav className="developer-links" aria-label="Connect with the developer">
          <a href="https://www.linkedin.com/in/abdullah-ak2025/" target="_blank" rel="noopener noreferrer" aria-label="Abdullah Khan on LinkedIn" title="LinkedIn">
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.45 2H3.55A1.55 1.55 0 0 0 2 3.55v16.9A1.55 1.55 0 0 0 3.55 22h16.9A1.55 1.55 0 0 0 22 20.45V3.55A1.55 1.55 0 0 0 20.45 2ZM8.2 18.75H5.1V9.2h3.1v9.55ZM6.65 7.9a1.8 1.8 0 1 1 0-3.6 1.8 1.8 0 0 1 0 3.6Zm12.1 10.85h-3.1V14.1c0-1.11-.02-2.54-1.55-2.54-1.55 0-1.79 1.21-1.79 2.46v4.73h-3.1V9.2h2.98v1.3h.04c.42-.78 1.43-1.6 2.94-1.6 3.14 0 3.58 2.07 3.58 4.76v5.09Z"/></svg>
          </a>
          <a href="https://github.com/abdullah-2025" target="_blank" rel="noopener noreferrer" aria-label="Abdullah Khan on GitHub" title="GitHub">
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.87c-2.77.6-3.35-1.18-3.35-1.18-.45-1.15-1.1-1.46-1.1-1.46-.9-.62.07-.61.07-.61 1 .07 1.52 1.03 1.52 1.03.89 1.52 2.33 1.08 2.9.82.09-.64.35-1.08.64-1.33-2.21-.25-4.54-1.1-4.54-4.94 0-1.09.39-1.99 1.03-2.69-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.03A9.56 9.56 0 0 1 12 6.72c.85 0 1.7.11 2.5.34 1.9-1.3 2.74-1.03 2.74-1.03.55 1.38.2 2.4.1 2.65.64.7 1.03 1.6 1.03 2.69 0 3.85-2.33 4.69-4.55 4.94.36.31.68.92.68 1.86v2.84c0 .27.18.58.69.48A10 10 0 0 0 12 2Z"/></svg>
          </a>
          <a href="https://iam-abdullah.vercel.app/" target="_blank" rel="noopener noreferrer" aria-label="Visit Abdullah Khan's website" title="Personal Website">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>
          </a>
          <a href="mailto:abdulllah.develop@gmail.com" aria-label="Email Abdullah Khan at abdulllah.develop@gmail.com" title="Email">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></svg>
          </a>
          <a href="https://wa.me/923165314019?text=Hi%20Abdullah%2C%20I%27m%20contacting%20you%20about%20the%20Cover%20Page%20Generator." target="_blank" rel="noopener noreferrer" aria-label="Chat with Abdullah Khan on WhatsApp" title="WhatsApp">
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2A9.93 9.93 0 0 0 3.5 17.06L2 22l5.08-1.45A9.99 9.99 0 1 0 12.04 2Zm0 18.17a8.2 8.2 0 0 1-4.18-1.14l-.3-.18-3.02.86.9-2.94-.2-.31a8.17 8.17 0 1 1 6.8 3.71Zm4.5-6.14c-.25-.13-1.47-.73-1.7-.81-.23-.08-.4-.13-.57.13-.17.25-.65.81-.8.98-.15.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.24-.74-.65-1.24-1.45-1.39-1.7-.14-.25-.01-.38.11-.5.11-.11.25-.29.37-.44.12-.15.17-.25.25-.42.08-.16.04-.31-.02-.44-.06-.12-.57-1.37-.78-1.88-.2-.49-.4-.42-.57-.43h-.48c-.17 0-.44.06-.67.31-.23.25-.87.85-.87 2.08s.9 2.42 1.02 2.59c.12.17 1.76 2.69 4.28 3.77.6.26 1.07.41 1.44.53.6.19 1.15.16 1.59.1.48-.07 1.47-.6 1.68-1.19.21-.59.21-1.1.15-1.19-.06-.1-.23-.16-.48-.29Z"/></svg>
          </a>
        </nav>
        <p className="developer-disclaimer">Not an official SZABIST service.</p>
      </footer>

      <FeedbackModal
        isOpen={isFeedbackOpen}
        onClose={() => setIsFeedbackOpen(false)}
        defaultFeature="general"
      />
      <WhatsNewModal
        isOpen={isWhatsNewOpen}
        announcement={WHATS_NEW_ANNOUNCEMENT}
        onDismiss={dismissWhatsNew}
        onExplore={exploreWhatsNew}
      />
    </main>
  );
}

const COVER_PAGE_TYPES = {
  assignment: { label: 'Assignment', path: '/assignment', endpoint: '/api/generate' },
  project: { label: 'Project', path: '/project', endpoint: '/api/generate/project' },
  task: { label: 'Lab Task', path: '/task', endpoint: '/api/generate/task' },
};

function CoverPageForm({ type }) {
  const isProject = type === 'project';
  const coverType = COVER_PAGE_TYPES[type];
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    studentName: '',
    regNumber: '',
    assignmentNumber: '',
    teacherName: '',
    subjectName: '',
    section: '',
    semester: '',
    department: 'cs',
    date: ''
  });
  const [members, setMembers] = useState([
    { id: 1, studentName: '', regNumber: '' }
  ]);
  const nextMemberId = useRef(2);

  const [loading, setLoading] = useState(false);
  const [downloadFileName, setDownloadFileName] = useState(null);
  const [requiredFieldErrors, setRequiredFieldErrors] = useState({});
  const generateButtonRef = useRef(null);

  useEffect(() => { trackVisit(coverType.path); }, [coverType.path]);

  const handleChange = (e) => {
    let { name, value } = e.target;

    if (['studentName', 'teacherName', 'subjectName'].includes(name)) {
      if (/\d/.test(value)) {
        return;
      }
    }

    if (name === 'regNumber') {
      if (!/^\d*$/.test(value)) {
        return;
      }
    }

    if (name === 'semester') {
      if (value !== '') {
        const num = Number(value);
        if (num === 0) {
          value = '1';
        } else if (num < 1 || num > 8 || !Number.isInteger(num)) {
          return;
        }
      }
    }
    if (name === 'assignmentNumber') {
      if (value !== '') {
        const num = Number(value);
        if (num === 0) {
          value = '1';
        } else if (num < 1 || num > 10 || !Number.isInteger(num)) {
          return;
        }
      }
    }
    setFormData({ ...formData, [name]: value });
    if (['semester', 'section', 'date'].includes(name) && value) {
      setRequiredFieldErrors((currentErrors) => ({
        ...currentErrors,
        [name]: '',
      }));
    }
  };

  const handleMemberChange = (memberId, field, value) => {
    if (field === 'studentName' && /\d/.test(value)) {
      return;
    }
    if (field === 'regNumber' && !/^\d*$/.test(value)) {
      return;
    }

    setMembers((currentMembers) =>
      currentMembers.map((member) =>
        member.id === memberId ? { ...member, [field]: value } : member
      )
    );
  };

  const addMember = () => {
    const id = nextMemberId.current;
    nextMemberId.current += 1;
    setMembers((currentMembers) => [
      ...currentMembers,
      { id, studentName: '', regNumber: '' }
    ]);
  };

  const removeMember = (memberId) => {
    setMembers((currentMembers) =>
      currentMembers.filter((member) => member.id !== memberId)
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const missingFields = ['semester', 'section', 'date'].filter(
      (field) => !String(formData[field] || '').trim()
    );
    if (missingFields.length > 0) {
      setRequiredFieldErrors(Object.fromEntries(
        missingFields.map((field) => [field, `${field[0].toUpperCase()}${field.slice(1)} is required.`])
      ));
      document.getElementById(`cover-${missingFields[0]}`)?.focus();
      return;
    }

    setLoading(true);

    try {
      const apiUrl = getApiUrl();

      let formattedDate = formData.date;
      if (formattedDate) {
        const [year, month, day] = formattedDate.split('-');
        const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
        formattedDate = `${parseInt(day, 10)} ${months[parseInt(month, 10) - 1]}, ${year}`;
      }

      const payload = {
        ...formData,
        date: formattedDate,
        sessionId: getSessionId(),
      };

      if (isProject) {
        delete payload.studentName;
        delete payload.regNumber;
        payload.members = members.map(({ studentName, regNumber }) => ({
          studentName,
          regNumber,
        }));
      }
      if (type === 'task') {
        payload.taskNumber = formData.assignmentNumber;
        delete payload.assignmentNumber;
      }

      const response = await axios.post(
        `${apiUrl}${coverType.endpoint}`,
        payload,
        { responseType: 'blob' }  // Important: receive file as binary
      );

      // Create download link
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      const registrationNumber = isProject ? members[0].regNumber : formData.regNumber;
      const documentType = coverType.label;
      const fileName = `${registrationNumber}_${documentType}_${formData.assignmentNumber}.docx`;
      link.setAttribute('download', fileName);
      document.body.appendChild(link);
      link.click();
      link.remove();
      setDownloadFileName(fileName);
      // Allow the browser to consume the URL before releasing its blob.
      window.setTimeout(() => window.URL.revokeObjectURL(url), 60000);

    } catch (error) {
      console.error('Error generating cover:', error);
      alert(`Failed to generate ${coverType.label.toLowerCase()} cover page. Please try again.`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button type="button" className="gpa-back-button assignment-back-button" onClick={() => navigate('/')}>
          <span aria-hidden="true">←</span>
          <span>Back</span>
      </button>

      <div className="container">
        <div className="header-section">
          <img src={logo} alt="SZABIST Logo" className="app-logo" />
          <h1>{coverType.label} Cover Page</h1>
          <p className="subtitle">Create {coverType.label.toLowerCase()} cover page in seconds.</p>
        </div>
        <form onSubmit={handleSubmit}>
          {isProject ? (
            <div className="project-members">
              {members.map((member, index) => (
                <div className="project-member" key={member.id}>
                  <div className="project-member-heading">
                    <span>Member {index + 1}</span>
                    {index > 0 && (
                      <button
                        type="button"
                        className="remove-member-button"
                        onClick={() => removeMember(member.id)}
                        aria-label={`Remove member ${index + 1}`}
                      >
                        Remove Member
                      </button>
                    )}
                  </div>
                  <div className="form-row">
                    <div className="form-group">
                      <label htmlFor={`member-${member.id}-name`}>Student Name</label>
                      <input
                        id={`member-${member.id}-name`}
                        type="text"
                        value={member.studentName}
                        onChange={(event) => handleMemberChange(member.id, 'studentName', event.target.value)}
                        placeholder="e.g., John Doe"
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label htmlFor={`member-${member.id}-registration`}>Registration Number</label>
                      <input
                        id={`member-${member.id}-registration`}
                        type="text"
                        value={member.regNumber}
                        onChange={(event) => handleMemberChange(member.id, 'regNumber', event.target.value)}
                        placeholder="e.g., 2312280"
                        required
                      />
                    </div>
                  </div>
                </div>
              ))}
              <button type="button" className="add-member-button" onClick={addMember}>
                Add Member
              </button>
            </div>
          ) : (
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="cover-student-name">Student Name</label>
                <input
                  id="cover-student-name"
                  type="text"
                  name="studentName"
                  value={formData.studentName}
                  onChange={handleChange}
                  placeholder="e.g., John Doe"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="cover-registration-number">Registration Number</label>
                <input
                  id="cover-registration-number"
                  type="text"
                  name="regNumber"
                  value={formData.regNumber}
                  onChange={handleChange}
                  placeholder="e.g., 2312280"
                  required
                />
              </div>
            </div>
          )}

          <div className="form-row">
            <div className="form-group">
              <label>Teacher Name</label>
              <input
                type="text"
                name="teacherName"
                value={formData.teacherName}
                onChange={handleChange}
                placeholder="e.g., Mr. Nadeem Khokhar"
                required
              />
            </div>

            <div className="form-group">
              <label>Subject Name</label>
              <input
                type="text"
                name="subjectName"
                value={formData.subjectName}
                onChange={handleChange}
                placeholder="e.g., Fundamentals of Programming"
                required
              />
            </div>
          </div>

          <div className="form-row form-row-single">
            <div className="form-group">
              <label>Department / Program</label>
              <select
                name="department"
                value={formData.department}
                onChange={handleChange}
              >
                <option value="cs">Computer Science</option>
                <option value="se">Software Engineering</option>
                <option value="ai">Artificial Intelligence</option>
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="cover-semester">
                Semester <span className="required-indicator" aria-hidden="true">*</span>
              </label>
              <input
                id="cover-semester"
                type="number"
                name="semester"
                min="1"
                max="8"
                value={formData.semester}
                onChange={handleChange}
                onInvalid={() => setRequiredFieldErrors((currentErrors) => ({
                  ...currentErrors,
                  semester: 'Semester is required.',
                }))}
                placeholder="e.g., 1 - 8"
                required
                aria-invalid={Boolean(requiredFieldErrors.semester)}
                aria-describedby={requiredFieldErrors.semester ? 'cover-semester-error' : undefined}
              />
              {requiredFieldErrors.semester && (
                <span id="cover-semester-error" className="form-field-error" role="alert">
                  {requiredFieldErrors.semester}
                </span>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="cover-section">
                Section <span className="required-indicator" aria-hidden="true">*</span>
              </label>
              <select
                id="cover-section"
                name="section"
                value={formData.section}
                onChange={handleChange}
                onInvalid={() => setRequiredFieldErrors((currentErrors) => ({
                  ...currentErrors,
                  section: 'Section is required.',
                }))}
                required
                aria-invalid={Boolean(requiredFieldErrors.section)}
                aria-describedby={requiredFieldErrors.section ? 'cover-section-error' : undefined}
              >
                <option value="">Select Section</option>
                <option value="A">A</option>
                <option value="B">B</option>
                <option value="C">C</option>
                <option value="D">D</option>
                <option value="E">E</option>
                <option value="F">F</option>
              </select>
              {requiredFieldErrors.section && (
                <span id="cover-section-error" className="form-field-error" role="alert">
                  {requiredFieldErrors.section}
                </span>
              )}
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="cover-number">{coverType.label} Number</label>
              <input
                id="cover-number"
                type="number"
                name="assignmentNumber"
                min="1"
                max="10"
                value={formData.assignmentNumber}
                onChange={handleChange}
                placeholder="e.g., 1 - 4"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="cover-date">
                Date <span className="required-indicator" aria-hidden="true">*</span>
              </label>
              <input
                id="cover-date"
                type="date"
                name="date"
                value={formData.date}
                onChange={handleChange}
                onInvalid={() => setRequiredFieldErrors((currentErrors) => ({
                  ...currentErrors,
                  date: 'Date is required.',
                }))}
                required
                aria-invalid={Boolean(requiredFieldErrors.date)}
                aria-describedby={requiredFieldErrors.date ? 'cover-date-error' : undefined}
              />
              {requiredFieldErrors.date && (
                <span id="cover-date-error" className="form-field-error" role="alert">
                  {requiredFieldErrors.date}
                </span>
              )}
            </div>
          </div>

          <button ref={generateButtonRef} type="submit" disabled={loading}>
            {loading ? 'Generating...' : `Generate ${coverType.label} Cover Page`}
          </button>
        </form>
      </div>
      <DownloadSuccessModal
        isOpen={downloadFileName !== null}
        pageType={type}
        onClose={() => {
          setDownloadFileName(null);
          generateButtonRef.current?.focus();
        }}
      />
    </>
  );
}

export function AssignmentPage() {
  return <CoverPageForm type="assignment" />;
}

export function ProjectPage() {
  return <CoverPageForm type="project" />;
}

export function TaskPage() {
  return <CoverPageForm type="task" />;
}

function AdminPage() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    // Check for existing session
    supabase.auth.getSession().then(({ data: { session: existingSession } }) => {
      if (existingSession) {
        const adminEmail = getAdminEmail();
        if (adminEmail && existingSession.user?.email?.toLowerCase() !== adminEmail.toLowerCase()) {
          setAccessDenied(true);
        } else {
          setSession(existingSession);
        }
      }
      setLoading(false);
    });

    // Listen for auth state changes (sign-in, sign-out, token refresh)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        if (newSession) {
          const adminEmail = getAdminEmail();
          if (adminEmail && newSession.user?.email?.toLowerCase() !== adminEmail.toLowerCase()) {
            setAccessDenied(true);
            setSession(null);
          } else {
            setSession(newSession);
            setAccessDenied(false);
          }
        } else {
          setSession(null);
        }
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return (
      <main className="admin-page">
        <div className="admin-loading">
          <div className="admin-spinner" />
          <p>Checking authentication…</p>
        </div>
      </main>
    );
  }

  if (accessDenied) {
    return (
      <div className="admin-access-denied">
        <h1>Access Denied</h1>
        <p>Your account is not authorised to access the admin dashboard.</p>
        <a href="/">← Back to Home</a>
      </div>
    );
  }

  if (!session) {
    return <AdminLogin onLoginSuccess={() => {}} />;
  }

  return (
    <AdminDashboard
      session={session}
      onLogout={() => setSession(null)}
    />
  );
}


function GpaPageWrapper() {
  useEffect(() => { trackVisit('/gpa'); }, []);
  return <GpaCalculatorPage />;
}


function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<MainScreen />} />
        <Route path="/assignment" element={<AssignmentPage />} />
        <Route path="/project" element={<ProjectPage />} />
        <Route path="/task" element={<TaskPage />} />
        <Route path="/gpa" element={<GpaPageWrapper />} />
        <Route path="/feedback" element={<FeedbackPage />} />
        <Route path="/admin" element={<AdminPage />} />
      </Routes>
      <FloatingFeedbackButton />
    </>
  );
}

export default App;
