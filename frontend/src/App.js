import React, { useState, useEffect } from 'react';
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

  useEffect(() => { trackVisit('/'); }, []);

  return (
    <main className="main-screen">
      <section className="main-screen-header">
        <img src={logo} alt="SZABIST Logo" className="gpa-logo" />
        <p className="main-screen-eyebrow">Welcome, juniors</p>
        <h1>Your university toolkit</h1>
        <p className="subtitle">Simple tools to make assignments and semester planning a little easier.</p>
      </section>

      <div className="feature-grid" aria-label="Available tools">
        <button type="button" className="feature-card assignment-card" onClick={() => navigate('/assignment')}>
          <span className="feature-icon assignment-icon" aria-hidden="true">
            <span />
          </span>
          <span className="feature-card-name">Assignment Front Page</span>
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

      <footer className="main-screen-footer">
        <span>Created and published by Abdullah Khan</span>
        <a href="mailto:abdulllah.develop@gmail.com">abdulllah.develop@gmail.com</a>
      </footer>
    </main>
  );
}

function AssignmentPage() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    studentName: '',
    regNumber: '',
    assignmentNumber: '',
    teacherName: '',
    subjectName: '',
    section: '',
    semester: '',
    date: ''
  });

  const [loading, setLoading] = useState(false);

  useEffect(() => { trackVisit('/assignment'); }, []);

  const handleChange = (e) => {
    let { name, value } = e.target;

    if (['studentName', 'teacherName', 'subjectName'].includes(name)) {
      if (/[^\p{L}\s]/u.test(value)) {
        return;
      }
    }

    if (name === 'regNumber') {
      if (!/^\d{0,12}$/.test(value)) {
        return;
      }
    }

    if (name === 'semester') {
      if (value !== '') {
        const num = Number(value);
        if (num < 1 || num > 8 || !Number.isInteger(num)) {
          return;
        }
      }
    }
    if (name === 'assignmentNumber') {
      if (value !== '') {
        const num = Number(value);
        if (num < 1 || num > 4 || !Number.isInteger(num)) {
          return;
        }
      }
    }
    setFormData({ ...formData, [name]: value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!e.currentTarget.checkValidity()) {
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

      const response = await axios.post(
        `${apiUrl}/api/generate`,
        payload,
        { responseType: 'blob' }  // Important: receive file as binary
      );

      // Create download link
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${formData.regNumber}_Assignment_${formData.assignmentNumber}.docx`);
      document.body.appendChild(link);
      link.click();
      link.remove();

    } catch (error) {
      console.error('Error generating cover:', error);
      alert('Failed to generate cover page. Please try again.');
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
          <h1>Assignment Front Page</h1>
          <p className="subtitle">Create assignment front page in seconds.</p>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="studentName">Student Name</label>
              <input
                type="text"
                id="studentName"
                name="studentName"
                value={formData.studentName}
                onChange={handleChange}
                placeholder="e.g., John Doe"
              />
            </div>

            <div className="form-group">
              <label htmlFor="regNumber">Registration Number</label>
              <input
                type="text"
                id="regNumber"
                name="regNumber"
                value={formData.regNumber}
                onChange={handleChange}
                placeholder="e.g., 2312280"
                maxLength="12"
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="teacherName">Teacher Name</label>
              <input
                type="text"
                id="teacherName"
                name="teacherName"
                value={formData.teacherName}
                onChange={handleChange}
                placeholder="e.g., Mr. Nadeem Khokhar"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="subjectName">Subject Name</label>
              <input
                type="text"
                id="subjectName"
                name="subjectName"
                value={formData.subjectName}
                onChange={handleChange}
                placeholder="e.g., Fundamentals of Programming"
                required
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="semester">Semester</label>
              <input
                type="number"
                id="semester"
                name="semester"
                min="1"
                max="8"
                value={formData.semester}
                onChange={handleChange}
                placeholder="e.g., 1 - 8"
              />
            </div>

            <div className="form-group">
              <label htmlFor="section">Section</label>
              <select
                id="section"
                name="section"
                value={formData.section}
                onChange={handleChange}
                required
              >
                <option value="">Select Section</option>
                <option value="A">A</option>
                <option value="B">B</option>
                <option value="C">C</option>
                <option value="D">D</option>
                <option value="E">E</option>
                <option value="F">F</option>
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="assignmentNumber">Assignment Number</label>
              <input
                type="number"
                id="assignmentNumber"
                name="assignmentNumber"
                min="1"
                value={formData.assignmentNumber}
                onChange={handleChange}
                placeholder="e.g., 1 - 4"
                max="4"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="date">Date</label>
              <input
                type="date"
                id="date"
                name="date"
                value={formData.date}
                onChange={handleChange}
              />
            </div>
          </div>

          <button type="submit" disabled={loading}>
            {loading ? 'Generating...' : 'Generate Cover Page'}
          </button>
        </form>
      </div>
    </>
  );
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
    <Routes>
      <Route path="/" element={<MainScreen />} />
      <Route path="/assignment" element={<AssignmentPage />} />
      <Route path="/gpa" element={<GpaPageWrapper />} />
      <Route path="/admin" element={<AdminPage />} />
    </Routes>
  );
}

export default App;
