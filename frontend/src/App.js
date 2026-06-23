import React, { useState } from 'react';
import axios from 'axios';
import logo from './szabist-new-logo.png';
import './App.css';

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
  );
}

export default App;
