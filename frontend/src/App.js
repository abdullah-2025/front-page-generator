import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { renderAsync } from 'docx-preview';
import logo from './szabist-new-logo.png';
import './App.css';
import { calculateSemesterGpa, getGradeFromMarks, SZABIST_GRADE_SCALE } from './gpaUtils';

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

const formatDateForTemplate = (rawDate) => {
  if (!rawDate) {
    return '';
  }

  const [year, month, day] = rawDate.split('-');
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${parseInt(day, 10)} ${months[parseInt(month, 10) - 1]}, ${year}`;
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

  const goBackToGenerator = () => {
    const publicPath = process.env.PUBLIC_URL || '';
    const targetUrl = new URL(`${publicPath}/`, window.location.origin);
    window.location.assign(targetUrl.toString());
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

function App() {
  const isGpaPage = window.location.pathname.replace(/\/$/, '').endsWith('/gpa');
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
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewBlob, setPreviewBlob] = useState(null);
  const [previewError, setPreviewError] = useState('');
  const previewContainerRef = useRef(null);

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
  };

  const openGpaPage = () => {
    const publicPath = process.env.PUBLIC_URL || '';
    const gpaUrl = new URL(`${publicPath}/gpa`, window.location.origin);
    window.open(gpaUrl.toString(), '_blank', 'noopener,noreferrer');
  };

  const getApiUrl = () => {
    let apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:5000';
    if (apiUrl.endsWith('/')) {
      apiUrl = apiUrl.slice(0, -1);
    }
    return apiUrl;
  };

  const buildPayload = () => ({
    ...formData,
    date: formatDateForTemplate(formData.date)
  });

  const requestGeneratedDoc = async () => {
    const response = await axios.post(
      `${getApiUrl()}/api/generate`,
      buildPayload(),
      { responseType: 'blob' }
    );

    return response.data;
  };

  const closePreview = () => {
    if (previewContainerRef.current) {
      previewContainerRef.current.innerHTML = '';
    }
    setPreviewBlob(null);
    setPreviewOpen(false);
    setPreviewLoading(false);
  };

  useEffect(() => {
    let cancelled = false;

    const renderPreview = async () => {
      if (!previewOpen || !previewBlob || !previewContainerRef.current) {
        return;
      }

      try {
        const arrayBuffer = await previewBlob.arrayBuffer();
        const previewContainer = previewContainerRef.current;
        previewContainer.innerHTML = '';

        await renderAsync(arrayBuffer, previewContainer, undefined, {
          inWrapper: true,
          breakPages: true,
          ignoreWidth: false,
          ignoreHeight: false,
          useBase64URL: true
        });
      } catch (error) {
        if (!cancelled) {
          console.error('Error rendering preview:', error);
          setPreviewError('Failed to render in-app preview. Please try again.');
        }
      } finally {
        if (!cancelled) {
          setPreviewLoading(false);
        }
      }
    }

    renderPreview();

    return () => {
      cancelled = true;
    };
  }, [previewOpen, previewBlob]);

  const handlePreview = async () => {
    setPreviewLoading(true);
    setPreviewError('');

    try {
      const docBlob = await requestGeneratedDoc();
      setPreviewBlob(docBlob);
      setPreviewOpen(true);
    } catch (error) {
      console.error('Error previewing cover:', error);
      setPreviewError('Failed to generate preview. Please try again.');
      setPreviewLoading(false);
    } finally {
      // previewLoading is completed by the render effect when preview is opened.
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setPreviewError('');

    try {
      const docBlob = await requestGeneratedDoc();

      // Create download link
      const url = window.URL.createObjectURL(docBlob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'Assignment_Cover.docx');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

    } catch (error) {
      console.error('Error generating cover:', error);
      alert('Failed to generate cover page. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (isGpaPage) {
    return <GpaCalculatorPage />;
  }

  return (
    <>
      <button
        type="button"
        className="gpa-launcher"
        onClick={openGpaPage}
      >
        GPA Calculator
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
              <label>Student Name</label>
              <input
                type="text"
                name="studentName"
                value={formData.studentName}
                onChange={handleChange}
                placeholder="e.g., John Doe"
                required
              />
            </div>

            <div className="form-group">
              <label>Registration Number</label>
              <input
                type="text"
                name="regNumber"
                value={formData.regNumber}
                onChange={handleChange}
                placeholder="e.g., 2312280"
                required
              />
            </div>
          </div>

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

          <div className="form-row">
            <div className="form-group">
              <label>Semester</label>
              <input
                type="number"
                name="semester"
                min="1"
                max="8"
                value={formData.semester}
                onChange={handleChange}
                placeholder="e.g., 1 - 8"
              />
            </div>

            <div className="form-group">
              <label>Section</label>
              <select
                name="section"
                value={formData.section}
                onChange={handleChange}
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
              <label>Assignment Number</label>
              <input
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
              <label>Date</label>
              <input
                type="date"
                name="date"
                value={formData.date}
                onChange={handleChange}
              />
            </div>
          </div>

          <div className="form-actions">
            <button type="button" onClick={handlePreview} disabled={previewLoading || loading}>
              {previewLoading ? 'Generating Preview...' : 'Preview Word File'}
            </button>
            <button type="submit" disabled={loading || previewLoading}>
              {loading ? 'Generating...' : 'Generate Cover Page'}
            </button>
          </div>

          {previewError && <p className="preview-error">{previewError}</p>}
        </form>
      </div>

      {previewOpen && (
        <div className="preview-backdrop" onClick={closePreview}>
          <div className="preview-modal" onClick={(event) => event.stopPropagation()}>
            <div className="preview-header">
              <h2>Word File Preview</h2>
              <button
                type="button"
                className="preview-close"
                onClick={closePreview}
                aria-label="Close preview"
              >
                ×
              </button>
            </div>
            <div className="preview-body">
              <div
                className="preview-docx-container"
                ref={previewContainerRef}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default App;
