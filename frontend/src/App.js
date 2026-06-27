import React, { useState } from 'react';
import axios from 'axios';
import logo from './szabist-new-logo.png';
import './App.css';
import { calculateSemesterGpa, SZABIST_GRADES } from './gpaUtils';

const createEmptyCourse = (id) => ({
  id,
  name: '',
  credits: '',
  mode: 'marks',
  marks: '',
  grade: 'A+'
});

function App() {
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
  const [showGpaPanel, setShowGpaPanel] = useState(false);
  const [gpaCourses, setGpaCourses] = useState([createEmptyCourse(1)]);
  const [gpaResult, setGpaResult] = useState(null);
  const [gpaError, setGpaError] = useState('');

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
      const result = calculateSemesterGpa(gpaCourses);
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

  const openGpaPanel = () => {
    setShowGpaPanel(true);
    setGpaError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      let apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:5000';
      if (apiUrl.endsWith('/')) {
        apiUrl = apiUrl.slice(0, -1);
      }

      let formattedDate = formData.date;
      if (formattedDate) {
        const [year, month, day] = formattedDate.split('-');
        const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
        formattedDate = `${parseInt(day, 10)} ${months[parseInt(month, 10) - 1]}, ${year}`;
      }

      const payload = {
        ...formData,
        date: formattedDate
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
      link.setAttribute('download', 'Assignment_Cover.docx');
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
      <button
        type="button"
        className="gpa-launcher"
        onClick={openGpaPanel}
        aria-haspopup="dialog"
        aria-expanded={showGpaPanel}
      >
        GPA Calculator
      </button>

      <div
        className={`gpa-drawer ${showGpaPanel ? 'open' : ''}`}
        role="dialog"
        aria-label="GPA Calculator"
        aria-hidden={!showGpaPanel}
      >
        <div className="gpa-drawer-header">
          <div>
            <p className="gpa-kicker">Quick Navigation</p>
            <h2>GPA Calculator</h2>
          </div>
          <button
            type="button"
            className="gpa-close"
            onClick={() => setShowGpaPanel(false)}
            aria-label="Close GPA calculator"
          >
            ×
          </button>
        </div>

        <p className="gpa-copy">
          Calculate SZABIST semester GPA using either marks or letter grades. Add multiple courses, assign credits, then calculate.
        </p>

        <div className="gpa-mini-grid">
          <div className="gpa-card gpa-summary-card">
            <span className="gpa-chip">SZABIST</span>
            <strong>Semester GPA</strong>
            <span>Weighted by credits using the published grade scale.</span>
          </div>

          <div className="gpa-card gpa-summary-card">
            <strong>Grading Scale</strong>
            <div className="gpa-scale-list">
              {SZABIST_GRADES.map((grade) => (
                <span key={grade}>{grade}</span>
              ))}
            </div>
          </div>
        </div>

        <div className="gpa-builder">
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

              <input
                type="text"
                value={course.name}
                onChange={(event) => updateGpaCourse(course.id, 'name', event.target.value)}
                placeholder="Course name"
              />

              <div className="gpa-course-grid">
                <input
                  type="number"
                  min="0.5"
                  step="0.5"
                  value={course.credits}
                  onChange={(event) => updateGpaCourse(course.id, 'credits', event.target.value)}
                  placeholder="Credits"
                />

                <select
                  value={course.mode}
                  onChange={(event) => updateGpaCourse(course.id, 'mode', event.target.value)}
                >
                  <option value="marks">Marks</option>
                  <option value="grade">Grade</option>
                </select>
              </div>

              {course.mode === 'marks' ? (
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={course.marks}
                  onChange={(event) => updateGpaCourse(course.id, 'marks', event.target.value)}
                  placeholder="Marks out of 100"
                />
              ) : (
                <select
                  value={course.grade}
                  onChange={(event) => updateGpaCourse(course.id, 'grade', event.target.value)}
                >
                  {SZABIST_GRADES.map((grade) => (
                    <option key={grade} value={grade}>
                      {grade}
                    </option>
                  ))}
                </select>
              )}
            </div>
          ))}

          <div className="gpa-builder-actions">
            <button type="button" className="gpa-secondary-action" onClick={addGpaCourse}>
              Add Course
            </button>
            <button type="button" className="gpa-secondary-action" onClick={resetGpaCalculator}>
              Reset
            </button>
            <button type="button" className="gpa-primary-action" onClick={calculateGpa}>
              Calculate GPA
            </button>
          </div>

          {gpaError && <p className="gpa-error">{gpaError}</p>}

          {gpaResult && (
            <div className="gpa-result">
              <div>
                <span>GPA</span>
                <strong>{gpaResult.gpa.toFixed(2)}</strong>
              </div>
              <div>
                <span>Total Credits</span>
                <strong>{gpaResult.totalCredits.toFixed(2)}</strong>
              </div>
              <div>
                <span>Total Points</span>
                <strong>{gpaResult.totalPoints.toFixed(2)}</strong>
              </div>
            </div>
          )}

          {gpaResult && (
            <div className="gpa-breakdown">
              {gpaResult.breakdown.map((course, index) => (
                <div key={`${course.name}-${course.credits}-${index}`} className="gpa-breakdown-row">
                  <span>{course.name}</span>
                  <span>{course.grade}</span>
                  <span>{course.credits} cr</span>
                  <span>{course.weightedPoints.toFixed(2)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <button type="button" className="gpa-primary-action" onClick={() => setShowGpaPanel(false)}>
          Close Panel
        </button>
      </div>

      {showGpaPanel && <div className="gpa-backdrop" onClick={() => setShowGpaPanel(false)} />}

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
                placeholder="e.g., 1 or 01"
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

          <button type="submit" disabled={loading}>
            {loading ? 'Generating...' : 'Generate Cover Page'}
          </button>
        </form>
      </div>
    </>
  );
}

export default App;
