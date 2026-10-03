import React, { useState, useEffect, useCallback } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell,
  BarChart, Bar,
} from 'recharts';
import { supabase } from './supabaseClient';
import { getApiUrl } from './env';
import './AdminDashboard.css';

const PIE_COLORS = ['#3b82f6', '#d97706', '#10b981', '#8b5cf6', '#ef4444', '#06b6d4'];

function AdminDashboard({ session, onLogout }) {
  const [summary, setSummary] = useState(null);
  const [visits, setVisits] = useState(null);
  const [downloads, setDownloads] = useState(null);
  const [errors, setErrors] = useState(null);
  const [errorFilter, setErrorFilter] = useState('all');
  const [downloadPage, setDownloadPage] = useState(1);
  const DOWNLOADS_PER_PAGE = 10;
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');

  const fetchWithAuth = useCallback(async (endpoint) => {
    const token = session?.access_token;
    if (!token) throw new Error('No access token');
    const resp = await fetch(`${getApiUrl()}${endpoint}`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });
    if (resp.status === 401) throw new Error('Unauthorized');
    if (resp.status === 403) throw new Error('Access denied');
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return resp.json();
  }, [session]);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setFetchError('');
    try {
      const [summaryData, visitsData, downloadsData, errorsData] = await Promise.all([
        fetchWithAuth('/api/admin/summary'),
        fetchWithAuth('/api/admin/visits'),
        fetchWithAuth('/api/admin/downloads'),
        fetchWithAuth(`/api/admin/errors?source=${errorFilter}`),
      ]);
      setSummary(summaryData);
      setVisits(visitsData);
      setDownloads(downloadsData);
      setErrors(errorsData);
    } catch (err) {
      setFetchError(err.message || 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  }, [fetchWithAuth, errorFilter]);

  useEffect(() => { loadDashboard(); }, [loadDashboard]);

  // Reload errors when filter changes
  const handleErrorFilterChange = async (filter) => {
    setErrorFilter(filter);
    try {
      const errorsData = await fetchWithAuth(`/api/admin/errors?source=${filter}`);
      setErrors(errorsData);
    } catch {
      // keep existing data on failure
    }
  };

  const handleLogout = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    onLogout();
  };

  const formatTime = (timestamp) => {
    if (!timestamp) return '—';
    try {
      return new Date(timestamp).toLocaleString('en-PK', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return timestamp;
    }
  };

  if (loading && !summary) {
    return (
      <main className="admin-page">
        <div className="admin-loading">
          <div className="admin-spinner" />
          <p>Loading dashboard…</p>
        </div>
      </main>
    );
  }

  if (fetchError && !summary) {
    return (
      <main className="admin-page">
        <div className="admin-error-state">
          <h2>Unable to load dashboard</h2>
          <p>{fetchError}</p>
          <button onClick={loadDashboard}>Retry</button>
        </div>
      </main>
    );
  }

  return (
    <main className="admin-page">
      <header className="admin-header">
        <div>
          <p className="admin-eyebrow">Admin Panel</p>
          <h1>Dashboard</h1>
        </div>
        <div className="admin-header-actions">
          <button className="admin-refresh-btn" onClick={loadDashboard} disabled={loading}>
            {loading ? 'Loading…' : '↻ Refresh'}
          </button>
          <button className="admin-logout-btn" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      {/* ─── Summary Cards ────────────────────────────────────────── */}
      <section className="admin-summary-grid">
        <div className="admin-summary-card">
          <span className="admin-card-label">Total Visits</span>
          <strong>{summary?.total_visits?.toLocaleString() ?? '—'}</strong>
        </div>
        <div className="admin-summary-card">
          <span className="admin-card-label">Total Page Views</span>
          <strong>{summary?.total_page_views?.toLocaleString() ?? '—'}</strong>
        </div>
        <div className="admin-summary-card">
          <span className="admin-card-label">Total Downloads</span>
          <strong>{summary?.total_downloads?.toLocaleString() ?? '—'}</strong>
        </div>
        <div className="admin-summary-card">
          <span className="admin-card-label">GPA Calculations</span>
          <strong>{summary?.total_gpa_calculations?.toLocaleString() ?? '—'}</strong>
        </div>
        <div className="admin-summary-card">
          <span className="admin-card-label">Total Errors</span>
          <strong>{summary?.total_errors?.toLocaleString() ?? '—'}</strong>
        </div>
      </section>

      {/* ─── Charts ───────────────────────────────────────────────── */}
      <section className="admin-charts-grid">
        {/* Daily Visits Line Chart */}
        <div className="admin-chart-card admin-chart-wide">
          <h3>Daily Visits <span className="admin-chart-subtitle">(Last 30 days)</span></h3>
          {visits?.daily_visits?.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={visits.daily_visits}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(d) => d.slice(5)} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="visits" name="Unique Visits" stroke="#3b82f6" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="page_views" name="Page Views" stroke="#93c5fd" strokeWidth={1.5} strokeDasharray="3 3" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <p className="admin-empty">No visit data yet.</p>
          )}
        </div>

        {/* Route Popularity Pie Chart */}
        <div className="admin-chart-card">
          <h3>Route Popularity</h3>
          {visits?.route_popularity?.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={visits.route_popularity}
                  dataKey="count"
                  nameKey="route"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  label={({ route, count }) => `${route} (${count})`}
                  labelLine={false}
                >
                  {visits.route_popularity.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <p className="admin-empty">No route data yet.</p>
          )}
        </div>

        {/* Top Subjects Bar Chart */}
        <div className="admin-chart-card">
          <h3>Top Subjects</h3>
          {downloads?.subject_distribution?.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={downloads.subject_distribution.slice(0, 8)} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="subject" tick={{ fontSize: 11 }} width={140} />
                <Tooltip />
                <Bar dataKey="count" fill="#d97706" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="admin-empty">No subject data yet.</p>
          )}
        </div>

        {/* Semester Distribution Bar Chart */}
        <div className="admin-chart-card">
          <h3>Semester Distribution</h3>
          {downloads?.semester_distribution?.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={downloads.semester_distribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="semester" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="admin-empty">No semester data yet.</p>
          )}
        </div>
      </section>

      {/* ─── Recent Downloads Table ───────────────────────────────── */}
      <section className="admin-table-section">
        {(() => {
          const allDownloads = downloads?.downloads || [];
          const totalDownloads = allDownloads.length;
          const totalDownloadPages = Math.ceil(totalDownloads / DOWNLOADS_PER_PAGE) || 1;
          const downloadStartIndex = (downloadPage - 1) * DOWNLOADS_PER_PAGE;
          const paginatedDownloads = allDownloads.slice(
            downloadStartIndex,
            downloadStartIndex + DOWNLOADS_PER_PAGE
          );

          return (
            <>
              <div className="admin-table-header">
                <h3>Recent Downloads</h3>
                {totalDownloads > 0 && (
                  <span className="admin-count-badge">{totalDownloads} total</span>
                )}
              </div>
              {totalDownloads > 0 ? (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Time</th>
                        <th>User Name</th>
                        <th>Roll #</th>
                        <th>Subject</th>
                        <th>Semester</th>
                        <th>Section</th>
                        <th>Assignment #</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedDownloads.map((row, i) => (
                        <tr key={i}>
                          <td>{formatTime(row.created_at)}</td>
                          <td>{row.student_name || '—'}</td>
                          <td>{row.registration_number || '—'}</td>
                          <td>{row.subject || '—'}</td>
                          <td>{row.semester || '—'}</td>
                          <td>{row.section || '—'}</td>
                          <td>{row.assignment_number || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {totalDownloads > DOWNLOADS_PER_PAGE && (
                    <div className="admin-pagination">
                      <span className="admin-pagination-info">
                        Showing {downloadStartIndex + 1}–{Math.min(downloadStartIndex + DOWNLOADS_PER_PAGE, totalDownloads)} of {totalDownloads}
                      </span>
                      <div className="admin-pagination-controls">
                        <button
                          type="button"
                          className="admin-pagination-btn"
                          disabled={downloadPage === 1}
                          onClick={() => setDownloadPage((p) => Math.max(1, p - 1))}
                        >
                          ← Previous
                        </button>
                        {Array.from({ length: totalDownloadPages }, (_, idx) => idx + 1).map((pageNum) => (
                          <button
                            key={pageNum}
                            type="button"
                            className={`admin-pagination-btn ${downloadPage === pageNum ? 'active' : ''}`}
                            onClick={() => setDownloadPage(pageNum)}
                          >
                            {pageNum}
                          </button>
                        ))}
                        <button
                          type="button"
                          className="admin-pagination-btn"
                          disabled={downloadPage === totalDownloadPages}
                          onClick={() => setDownloadPage((p) => Math.min(totalDownloadPages, p + 1))}
                        >
                          Next →
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="admin-empty">No downloads recorded yet.</p>
              )}
            </>
          );
        })()}
      </section>

      {/* ─── Error Logs Table ─────────────────────────────────────── */}
      <section className="admin-table-section">
        <div className="admin-table-header">
          <h3>Error Logs</h3>
          <div className="admin-error-filters">
            {['all', 'frontend', 'backend'].map((f) => (
              <button
                key={f}
                className={`admin-filter-btn ${errorFilter === f ? 'active' : ''}`}
                onClick={() => handleErrorFilterChange(f)}
              >
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
        </div>
        {errors?.errors?.length > 0 ? (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Source</th>
                  <th>Message</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {errors.errors.map((row, i) => (
                  <tr key={row.id || i}>
                    <td>
                      <span className={`admin-error-badge ${row.source}`}>
                        {row.source}
                      </span>
                    </td>
                    <td className="admin-error-msg">{row.error_message}</td>
                    <td>{formatTime(row.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="admin-empty">No errors recorded yet.</p>
        )}
      </section>
    </main>
  );
}

export default AdminDashboard;
