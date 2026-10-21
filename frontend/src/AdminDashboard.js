import React, { useState, useEffect, useCallback } from 'react';
import {
  AreaChart, Area,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell,
  BarChart, Bar,
} from 'recharts';
import { supabase } from './supabaseClient';
import { getApiUrl } from './env';
import './AdminDashboard.css';

const PIE_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4'];

const DEPARTMENT_LABELS = {
  cs: 'Computer Science',
  se: 'Software Engineering',
  ai: 'Artificial Intelligence',
  cs_se: 'Computer Science',
};

const DOCUMENT_TYPE_LABELS = {
  assignment: 'Assignment Cover Page',
  project: 'Project Cover Page',
  task: 'Lab Task Cover Page',
};

const DOCUMENT_TYPE_COLORS = {
  assignment: '#3b82f6',
  project: '#8b5cf6',
  task: '#0d9488',
};

const getDepartmentLabel = (department) => DEPARTMENT_LABELS[department] || '—';
const normaliseDocumentType = (documentType) =>
  Object.prototype.hasOwnProperty.call(DOCUMENT_TYPE_LABELS, documentType) ? documentType : 'assignment';
const getDocumentTypeLabel = (documentType) => DOCUMENT_TYPE_LABELS[normaliseDocumentType(documentType)];

const buildDownloadAnalytics = (rows) => {
  const subjectCounts = {};
  const semesterCounts = {};
  const departmentCounts = {};

  rows.forEach((row) => {
    const subject = row.subject?.trim();
    const semester = row.semester?.trim();
    const department = row.department;
    if (subject) subjectCounts[subject] = (subjectCounts[subject] || 0) + 1;
    if (semester) semesterCounts[semester] = (semesterCounts[semester] || 0) + 1;
    if (DEPARTMENT_LABELS[department]) {
      const canonicalDepartment = department === 'cs_se' ? 'cs' : department;
      departmentCounts[canonicalDepartment] = (departmentCounts[canonicalDepartment] || 0) + 1;
    }
  });

  return {
    subjectDistribution: Object.entries(subjectCounts)
      .map(([subject, count]) => ({ subject, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 15),
    semesterDistribution: Object.entries(semesterCounts)
      .map(([semester, count]) => ({ semester, count }))
      .sort((a, b) => a.semester.localeCompare(b.semester, undefined, { numeric: true })),
    departmentDistribution: Object.entries(departmentCounts)
      .map(([department, count]) => ({
        department,
        label: getDepartmentLabel(department),
        count,
      })),
  };
};

const AdminCustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="admin-tooltip">
      {label && <p className="admin-tooltip-title">{label}</p>}
      <div className="admin-tooltip-rows">
        {payload.map((entry, idx) => (
          <div key={idx} className="admin-tooltip-row">
            <span
              className="admin-tooltip-bullet"
              style={{ backgroundColor: entry.color || entry.stroke || entry.fill || '#3b82f6' }}
            />
            <span className="admin-tooltip-name">{entry.name || entry.dataKey}:</span>
            <span className="admin-tooltip-value">
              {typeof entry.value === 'number' ? entry.value.toLocaleString() : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

const getVisiblePageNumbers = (current, total) => {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  if (current <= 3) {
    return [1, 2, 3, 4, '...', total];
  }
  if (current >= total - 2) {
    return [1, '...', total - 3, total - 2, total - 1, total];
  }
  return [1, '...', current - 1, current, current + 1, '...', total];
};

function AdminDashboard({ session, onLogout }) {
  const [summary, setSummary] = useState(null);
  const [visits, setVisits] = useState(null);
  const [downloads, setDownloads] = useState(null);
  const [errors, setErrors] = useState(null);
  const [errorFilter, setErrorFilter] = useState('all');
  const [errorSearch, setErrorSearch] = useState('');
  const [selectedError, setSelectedError] = useState(null);
  const [copiedError, setCopiedError] = useState(false);
  const [downloadPage, setDownloadPage] = useState(1);
  const [downloadSearch, setDownloadSearch] = useState('');
  const [downloadTypeFilter, setDownloadTypeFilter] = useState('all');
  const [downloadViewMode, setDownloadViewMode] = useState('auto'); // 'auto' | 'cards' | 'table'
  const DOWNLOADS_PER_PAGE = 10;
  const [feedback, setFeedback] = useState(null);
  const [feedbackFilter, setFeedbackFilter] = useState('all');
  const [feedbackRatingFilter, setFeedbackRatingFilter] = useState('all');
  const [feedbackStatusFilter, setFeedbackStatusFilter] = useState('all');
  const [feedbackSearch, setFeedbackSearch] = useState('');
  const [feedbackPage, setFeedbackPage] = useState(1);
  const [feedbackViewMode, setFeedbackViewMode] = useState('auto');
  const [selectedFeedback, setSelectedFeedback] = useState(null);
  const [updatingFeedbackId, setUpdatingFeedbackId] = useState(null);
  const FEEDBACK_PER_PAGE = 10;
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  const copyToClipboard = (text) => {
    if (!text) return;
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedError(true);
      setTimeout(() => setCopiedError(false), 2000);
    });
  };

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 640);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const getRouteLabel = (route) => {
    if (!route) return 'Other';
    if (route === '/') return 'Home';
    if (route === '/assignment') return 'Assignment Cover';
    if (route === '/project') return 'Project Cover';
    if (route === '/task') return 'Lab Task Cover';
    if (route === '/gpa') return 'GPA Calc';
    if (route === '/admin') return 'Admin';
    return route;
  };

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

      try {
        const feedbackData = await fetchWithAuth(
          `/api/admin/feedback?feature=${feedbackFilter}&rating=${feedbackRatingFilter}&status=${feedbackStatusFilter}`
        );
        setFeedback(feedbackData);
      } catch {
        setFeedback({ feedback: [], stats: { total_count: 0, average_rating: 0 } });
      }

      setLastUpdated(new Date());
    } catch (err) {
      setFetchError(err.message || 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  }, [fetchWithAuth, errorFilter, feedbackFilter, feedbackRatingFilter, feedbackStatusFilter]);

  useEffect(() => { loadDashboard(); }, [loadDashboard]);

  const reloadFeedback = async (newFeature, newRating, newStatus) => {
    const f = newFeature !== undefined ? newFeature : feedbackFilter;
    const r = newRating !== undefined ? newRating : feedbackRatingFilter;
    const s = newStatus !== undefined ? newStatus : feedbackStatusFilter;
    try {
      const data = await fetchWithAuth(`/api/admin/feedback?feature=${f}&rating=${r}&status=${s}`);
      setFeedback(data);
    } catch {
      // keep existing feedback
    }
  };

  const handleUpdateFeedbackStatus = async (feedbackId, newStatus) => {
    setUpdatingFeedbackId(feedbackId);
    try {
      const token = session?.access_token;
      const resp = await fetch(`${getApiUrl()}/api/admin/feedback/${feedbackId}/status`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: newStatus }),
      });
      if (resp.ok) {
        if (feedbackStatusFilter !== 'all') setFeedbackPage(1);
        setFeedback((prev) => {
          if (!prev) return prev;
          const previousItem = (prev.feedback || []).find((item) => item.id === feedbackId);
          const unreadDelta = previousItem
            ? Number(newStatus === 'unread') - Number(previousItem.status === 'unread')
            : 0;
          return {
            ...prev,
            stats: {
              ...prev.stats,
              unread_count: Math.max(0, (prev.stats?.unread_count || 0) + unreadDelta),
            },
            feedback: (prev.feedback || []).map((item) =>
              item.id === feedbackId ? { ...item, status: newStatus } : item
            ),
          };
        });
        if (selectedFeedback && selectedFeedback.id === feedbackId) {
          setSelectedFeedback((prev) => ({ ...prev, status: newStatus }));
        }
      }
    } catch (e) {
      console.error('Failed to update feedback status', e);
    } finally {
      setUpdatingFeedbackId(null);
    }
  };

  const renderStars = (score) => {
    const num = Math.max(1, Math.min(5, Number(score) || 0));
    return (
      <span className="admin-stars-display" title={`${num} out of 5 stars`}>
        {'★'.repeat(num)}{'☆'.repeat(5 - num)}
        <span className="admin-stars-score"> {num}/5</span>
      </span>
    );
  };

  const getFeatureLabel = (feat) => {
    if (feat === 'assignment_cover') return 'Assignment Cover Page';
    if (feat === 'project_cover') return 'Project Cover Page';
    if (feat === 'task_cover') return 'Lab Task Cover Page';
    if (feat === 'gpa_calculator') return 'GPA Calculator';
    return 'Overall Website';
  };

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

  const allDownloads = downloads?.downloads || [];
  const documentTypeCounts = allDownloads.reduce(
    (counts, row) => {
      counts[normaliseDocumentType(row.document_type)] += 1;
      return counts;
    },
    Object.fromEntries(Object.keys(DOCUMENT_TYPE_LABELS).map((documentType) => [documentType, 0]))
  );
  const documentTypeDistribution = Object.entries(DOCUMENT_TYPE_LABELS).map(
    ([documentType, label]) => ({
      document_type: documentType,
      label,
      count: documentTypeCounts[documentType],
    })
  );
  const typeFilteredDownloads = downloadTypeFilter === 'all'
    ? allDownloads
    : allDownloads.filter(
        (row) => normaliseDocumentType(row.document_type) === downloadTypeFilter
      );
  const downloadAnalytics = buildDownloadAnalytics(typeFilteredDownloads);
  const activeDownloadTypeLabel = downloadTypeFilter === 'all'
    ? 'All cover pages'
    : `${DOCUMENT_TYPE_LABELS[downloadTypeFilter]}s`;
  const downloadTableTitle = downloadTypeFilter === 'all'
    ? 'All Downloads'
    : `${DOCUMENT_TYPE_LABELS[downloadTypeFilter]} Downloads`;
  const emptyDownloadLabel = downloadTypeFilter === 'all'
    ? 'downloads'
    : `${DOCUMENT_TYPE_LABELS[downloadTypeFilter].toLowerCase()} downloads`;

  return (
    <main className="admin-page">
      <header className="admin-header">
        <div className="admin-header-branding">
          <div className="admin-header-top-meta">
            <a href="/" className="admin-home-link" title="Return to Cover Page Generator">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M19 12H5M12 19l-7-7 7-7" />
              </svg>
              <span>Main App</span>
            </a>
            <span className="admin-status-indicator">
              <span className="admin-status-dot" aria-hidden="true" />
              Admin Portal
            </span>
            {session?.user?.email && (
              <span className="admin-user-pill" title={session.user.email}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                <span className="admin-user-email">{session.user.email}</span>
              </span>
            )}
          </div>
          <div className="admin-header-title-row">
            <h1>Dashboard</h1>
            {lastUpdated && (
              <span className="admin-last-sync">
                Synced {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
          </div>
        </div>
        <div className="admin-header-actions">
          <button
            type="button"
            className="admin-refresh-btn"
            onClick={loadDashboard}
            disabled={loading}
            aria-label="Refresh dashboard data"
          >
            <svg
              className={`admin-btn-icon ${loading ? 'spinning' : ''}`}
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polyline points="23 4 23 10 17 10" />
              <polyline points="1 20 1 14 7 14" />
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
            </svg>
            <span>{loading ? 'Refreshing…' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            className="admin-logout-btn"
            onClick={handleLogout}
            aria-label="Log out of admin panel"
          >
            <svg
              className="admin-btn-icon"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span>Logout</span>
          </button>
        </div>
      </header>

      {/* ─── Summary Cards ────────────────────────────────────────── */}
      <section className="admin-summary-grid" aria-label="Key Performance Metrics">
        <div className="admin-summary-card card-visits">
          <div className="admin-card-header">
            <span className="admin-card-label">Unique Visits</span>
            <div className="admin-card-icon icon-visits" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </div>
          </div>
          <div className="admin-card-body">
            <strong>{summary?.total_visits?.toLocaleString() ?? '—'}</strong>
            <div className="admin-card-subtext">
              <span className="admin-card-hint">Unique visitors</span>
              <span className="admin-metric-pill pill-blue">Audience</span>
            </div>
          </div>
        </div>

        <div className="admin-summary-card card-views">
          <div className="admin-card-header">
            <span className="admin-card-label">Page Views</span>
            <div className="admin-card-icon icon-views" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </div>
          </div>
          <div className="admin-card-body">
            <strong>{summary?.total_page_views?.toLocaleString() ?? '—'}</strong>
            <div className="admin-card-subtext">
              <span className="admin-card-hint">Total route hits</span>
              <span className="admin-metric-pill pill-indigo">Traffic</span>
            </div>
          </div>
        </div>

        <div className="admin-summary-card card-downloads">
          <div className="admin-card-header">
            <span className="admin-card-label">Downloads</span>
            <div className="admin-card-icon icon-downloads" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
            </div>
          </div>
          <div className="admin-card-body">
            <strong>{summary?.total_downloads?.toLocaleString() ?? '—'}</strong>
            <div className="admin-card-subtext">
              <span className="admin-card-hint">Cover pages</span>
              <span className="admin-metric-pill pill-amber">Files</span>
            </div>
          </div>
        </div>

        <div className="admin-summary-card card-gpa">
          <div className="admin-card-header">
            <span className="admin-card-label">GPA Calculated</span>
            <div className="admin-card-icon icon-gpa" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                <path d="M6 12v5c0 2 2 3 6 3s6-1 6-3v-5" />
              </svg>
            </div>
          </div>
          <div className="admin-card-body">
            <strong>{summary?.total_gpa_calculations?.toLocaleString() ?? '—'}</strong>
            <div className="admin-card-subtext">
              <span className="admin-card-hint">Calculations</span>
              <span className="admin-metric-pill pill-emerald">Tools</span>
            </div>
          </div>
        </div>

        <div className="admin-summary-card card-feedback">
          <div className="admin-card-header">
            <span className="admin-card-label">User Feedback</span>
            <div className="admin-card-icon icon-feedback" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </div>
          </div>
          <div className="admin-card-body">
            <strong>
              {(summary?.total_feedback ?? feedback?.stats?.total_count ?? 0).toLocaleString()}
            </strong>
            <div className="admin-card-subtext">
              <span className="admin-card-hint">
                {(summary?.average_rating || feedback?.stats?.average_rating)
                  ? `★ ${(summary?.average_rating || feedback?.stats?.average_rating).toFixed(1)} / 5.0 avg`
                  : 'No ratings yet'}
              </span>
              <span className="admin-metric-pill pill-purple">Ratings</span>
            </div>
          </div>
        </div>

        <div className={`admin-summary-card card-errors ${summary?.total_errors > 0 ? 'has-errors' : 'healthy'}`}>
          <div className="admin-card-header">
            <span className="admin-card-label">System Health</span>
            <div className="admin-card-icon icon-errors" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            </div>
          </div>
          <div className="admin-card-body">
            <strong>{summary?.total_errors?.toLocaleString() ?? '0'}</strong>
            <div className="admin-card-subtext">
              <span className="admin-card-hint">
                {summary?.total_errors > 0 ? 'Tracked incidents' : 'Zero reported issues'}
              </span>
              <span className={`admin-metric-pill ${summary?.total_errors > 0 ? 'pill-rose' : 'pill-healthy'}`}>
                {summary?.total_errors > 0 ? 'Attention' : 'Healthy'}
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="admin-download-type-panel" aria-label="Cover Page Download Type">
        <div className="admin-download-type-header">
          <div>
            <h2>Cover Page Downloads</h2>
            <p>Choose a type to filter the download analytics and records below.</p>
          </div>
          <span className="admin-download-type-total">
            {allDownloads.length.toLocaleString()} total
          </span>
        </div>
        <div className="admin-download-type-options" role="group" aria-label="Filter by cover page type">
          {[
            { value: 'all', label: 'All Cover Pages', count: allDownloads.length },
            ...Object.entries(DOCUMENT_TYPE_LABELS).map(([value, label]) => ({
              value, label: `${label}s`, count: documentTypeCounts[value],
            })),
          ].map((option) => (
            <button
              key={option.value}
              type="button"
              className={`admin-download-type-option type-${option.value} ${downloadTypeFilter === option.value ? 'active' : ''}`}
              onClick={() => {
                setDownloadTypeFilter(option.value);
                setDownloadPage(1);
              }}
              aria-pressed={downloadTypeFilter === option.value}
              aria-label={`${option.label}: ${option.count} downloads`}
            >
              <span>{option.label}</span>
              <strong>{option.count.toLocaleString()}</strong>
            </button>
          ))}
        </div>
      </section>

      {/* ─── Charts ───────────────────────────────────────────────── */}
      <section className="admin-charts-grid" aria-label="Analytics and Charts">
        {/* Daily Visits & Views Area Chart */}
        <div className="admin-chart-card admin-chart-wide">
          <div className="admin-chart-header">
            <div>
              <h3>Daily Traffic Trends</h3>
              <span className="admin-chart-subtitle">Unique visitors and total page views (last 30 days)</span>
            </div>
            <div className="admin-chart-legend">
              <span className="admin-legend-pill">
                <span className="admin-legend-dot dot-blue" /> Visits
              </span>
              <span className="admin-legend-pill">
                <span className="admin-legend-dot dot-indigo" /> Views
              </span>
            </div>
          </div>
          {visits?.daily_visits?.length > 0 ? (
            <ResponsiveContainer width="100%" height={isMobile ? 240 : 290}>
              <AreaChart
                data={visits.daily_visits}
                margin={{ top: 10, right: 10, left: isMobile ? -22 : -15, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="visitsGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="viewsGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#818cf8" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#818cf8" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(203, 213, 225, 0.45)" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={{ stroke: 'rgba(203, 213, 225, 0.8)' }}
                  tick={{ fontSize: isMobile ? 10 : 11, fill: '#64748b' }}
                  tickFormatter={(d) => d.slice(5)}
                  minTickGap={22}
                  interval="preserveStartEnd"
                />
                <YAxis
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: isMobile ? 10 : 11, fill: '#64748b' }}
                  width={isMobile ? 32 : 40}
                />
                <Tooltip content={<AdminCustomTooltip />} />
                <Area
                  type="monotone"
                  dataKey="visits"
                  name="Unique Visits"
                  stroke="#3b82f6"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#visitsGradient)"
                  activeDot={{ r: 5, fill: '#3b82f6', stroke: '#ffffff', strokeWidth: 2 }}
                />
                <Area
                  type="monotone"
                  dataKey="page_views"
                  name="Page Views"
                  stroke="#818cf8"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  fillOpacity={1}
                  fill="url(#viewsGradient)"
                  activeDot={{ r: 4, fill: '#818cf8', stroke: '#ffffff', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <p className="admin-empty">No visit data recorded yet.</p>
          )}
        </div>

        {/* Route Popularity Donut Chart */}
        <div className="admin-chart-card">
          <div className="admin-chart-header">
            <div>
              <h3>Route Popularity</h3>
              <span className="admin-chart-subtitle">Distribution across features</span>
            </div>
          </div>
          {visits?.route_popularity?.length > 0 ? (
            <div className="admin-donut-container">
              <ResponsiveContainer width="100%" height={isMobile ? 190 : 210}>
                <PieChart>
                  <Tooltip content={<AdminCustomTooltip />} />
                  <Pie
                    data={visits.route_popularity}
                    dataKey="count"
                    nameKey="route"
                    cx="50%"
                    cy="50%"
                    innerRadius={isMobile ? 44 : 58}
                    outerRadius={isMobile ? 70 : 88}
                    paddingAngle={3}
                    cornerRadius={5}
                  >
                    {visits.route_popularity.map((_, i) => (
                      <Cell
                        key={i}
                        fill={PIE_COLORS[i % PIE_COLORS.length]}
                        stroke="#ffffff"
                        strokeWidth={2}
                      />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="admin-route-legend">
                {visits.route_popularity.map((item, idx) => {
                  const total = visits.route_popularity.reduce((acc, c) => acc + (c.count || 0), 0);
                  const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
                  return (
                    <div key={idx} className="admin-route-legend-item">
                      <span
                        className="admin-route-legend-dot"
                        style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                      />
                      <span className="admin-route-legend-name">{getRouteLabel(item.route)}</span>
                      <span className="admin-route-legend-count">{item.count}</span>
                      <span className="admin-route-legend-pct">({pct}%)</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <p className="admin-empty">No route data recorded yet.</p>
          )}
        </div>

        {/* Cover Page Type Donut Chart */}
        <div className="admin-chart-card">
          <div className="admin-chart-header">
            <div>
              <h3>Cover Page Types</h3>
              <span className="admin-chart-subtitle">Assignment, project, and lab task downloads</span>
            </div>
          </div>
          {allDownloads.length > 0 ? (
            <div className="admin-donut-container">
              <ResponsiveContainer width="100%" height={isMobile ? 190 : 210}>
                <PieChart>
                  <Tooltip content={<AdminCustomTooltip />} />
                  <Pie
                    data={documentTypeDistribution}
                    dataKey="count"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    innerRadius={isMobile ? 44 : 58}
                    outerRadius={isMobile ? 70 : 88}
                    paddingAngle={3}
                    cornerRadius={5}
                  >
                    {documentTypeDistribution.map((item) => (
                      <Cell
                        key={item.document_type}
                        fill={DOCUMENT_TYPE_COLORS[item.document_type]}
                        stroke="#ffffff"
                        strokeWidth={2}
                      />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="admin-route-legend">
                {documentTypeDistribution.map((item) => {
                  const pct = allDownloads.length > 0
                    ? Math.round((item.count / allDownloads.length) * 100)
                    : 0;
                  return (
                    <div key={item.document_type} className="admin-route-legend-item">
                      <span
                        className="admin-route-legend-dot"
                        style={{ backgroundColor: DOCUMENT_TYPE_COLORS[item.document_type] }}
                      />
                      <span className="admin-route-legend-name">{item.label}</span>
                      <span className="admin-route-legend-count">{item.count}</span>
                      <span className="admin-route-legend-pct">({pct}%)</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <p className="admin-empty">No download data recorded yet.</p>
          )}
        </div>

        {/* Top Subjects Bar Chart */}
        <div className="admin-chart-card">
          <div className="admin-chart-header">
            <div>
              <h3>Top Subjects</h3>
              <span className="admin-chart-subtitle">Most frequent subjects · {activeDownloadTypeLabel}</span>
            </div>
          </div>
          {downloadAnalytics.subjectDistribution.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart
                data={downloadAnalytics.subjectDistribution.slice(0, 7)}
                layout="vertical"
                margin={{ top: 5, right: 15, left: isMobile ? -5 : 10, bottom: 5 }}
              >
                <defs>
                  <linearGradient id="subjectBarGrad" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.85} />
                    <stop offset="100%" stopColor="#d97706" stopOpacity={1} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(203, 213, 225, 0.4)" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis
                  type="category"
                  dataKey="subject"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: isMobile ? 10.5 : 11, fill: '#475569' }}
                  tickFormatter={(val) => {
                    if (!val) return '—';
                    const maxLen = isMobile ? 11 : 18;
                    return val.length > maxLen ? `${val.slice(0, maxLen - 1)}…` : val;
                  }}
                  width={isMobile ? 85 : 130}
                />
                <Tooltip content={<AdminCustomTooltip />} />
                <Bar dataKey="count" name="Downloads" fill="url(#subjectBarGrad)" radius={[0, 6, 6, 0]} barSize={15} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="admin-empty">No subject data recorded yet.</p>
          )}
        </div>

        {/* Semester Distribution Bar Chart */}
        <div className="admin-chart-card">
          <div className="admin-chart-header">
            <div>
              <h3>Semester Distribution</h3>
              <span className="admin-chart-subtitle">Downloads by semester · {activeDownloadTypeLabel}</span>
            </div>
          </div>
          {downloadAnalytics.semesterDistribution.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart
                data={downloadAnalytics.semesterDistribution}
                margin={{ top: 10, right: 15, left: isMobile ? -22 : -15, bottom: 5 }}
              >
                <defs>
                  <linearGradient id="semesterBarGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={1} />
                    <stop offset="100%" stopColor="#059669" stopOpacity={0.75} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(203, 213, 225, 0.4)" vertical={false} />
                <XAxis
                  dataKey="semester"
                  tickLine={false}
                  axisLine={{ stroke: 'rgba(203, 213, 225, 0.8)' }}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickFormatter={(s) => isMobile ? `S${s}` : `Sem ${s}`}
                />
                <YAxis
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: isMobile ? 10 : 11, fill: '#64748b' }}
                  width={isMobile ? 30 : 40}
                />
                <Tooltip content={<AdminCustomTooltip />} />
                <Bar
                  dataKey="count"
                  name="Downloads"
                  fill="url(#semesterBarGrad)"
                  radius={[6, 6, 0, 0]}
                  barSize={isMobile ? 18 : 26}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="admin-empty">No semester data recorded yet.</p>
          )}
        </div>

        {/* Department Distribution Donut Chart */}
        <div className="admin-chart-card">
          <div className="admin-chart-header">
            <div>
              <h3>Department Distribution</h3>
              <span className="admin-chart-subtitle">Downloads by program · {activeDownloadTypeLabel}</span>
            </div>
          </div>
          {downloadAnalytics.departmentDistribution.length > 0 ? (
            <div className="admin-donut-container">
              <ResponsiveContainer width="100%" height={isMobile ? 190 : 210}>
                <PieChart>
                  <Tooltip content={<AdminCustomTooltip />} />
                  <Pie
                    data={downloadAnalytics.departmentDistribution}
                    dataKey="count"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    innerRadius={isMobile ? 44 : 58}
                    outerRadius={isMobile ? 70 : 88}
                    paddingAngle={3}
                    cornerRadius={5}
                  >
                    {downloadAnalytics.departmentDistribution.map((_, i) => (
                      <Cell
                        key={i}
                        fill={PIE_COLORS[i % PIE_COLORS.length]}
                        stroke="#ffffff"
                        strokeWidth={2}
                      />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="admin-route-legend">
                {downloadAnalytics.departmentDistribution.map((item, idx) => {
                  const total = downloadAnalytics.departmentDistribution.reduce((acc, current) => acc + (current.count || 0), 0);
                  const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
                  return (
                    <div key={item.department || idx} className="admin-route-legend-item">
                      <span
                        className="admin-route-legend-dot"
                        style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                      />
                      <span className="admin-route-legend-name">{item.label}</span>
                      <span className="admin-route-legend-count">{item.count}</span>
                      <span className="admin-route-legend-pct">({pct}%)</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <p className="admin-empty">No department data recorded yet.</p>
          )}
        </div>
      </section>

      {/* ─── All Downloads Section ────────────────────────────────── */}
      <section className="admin-table-section" aria-label="All Cover Page Downloads">
        {(() => {
          const searchLower = downloadSearch.trim().toLowerCase();
          const filteredDownloads = searchLower
            ? typeFilteredDownloads.filter(
                (row) =>
                  (row.student_name && row.student_name.toLowerCase().includes(searchLower)) ||
                  (row.registration_number && row.registration_number.toLowerCase().includes(searchLower)) ||
                  (row.subject && row.subject.toLowerCase().includes(searchLower)) ||
                  getDepartmentLabel(row.department).toLowerCase().includes(searchLower) ||
                  getDocumentTypeLabel(row.document_type).toLowerCase().includes(searchLower) ||
                  (row.section && row.section.toLowerCase().includes(searchLower))
              )
            : typeFilteredDownloads;

          const totalFiltered = filteredDownloads.length;
          const totalDownloadPages = Math.ceil(totalFiltered / DOWNLOADS_PER_PAGE) || 1;
          const downloadStartIndex = (downloadPage - 1) * DOWNLOADS_PER_PAGE;
          const paginatedDownloads = filteredDownloads.slice(
            downloadStartIndex,
            downloadStartIndex + DOWNLOADS_PER_PAGE
          );

          const isCardView = downloadViewMode === 'cards' || (downloadViewMode === 'auto' && isMobile);

          return (
            <>
              <div className="admin-table-header">
                <div className="admin-table-title-group">
                  <h3>{downloadTableTitle}</h3>
                  {allDownloads.length > 0 && (
                    <span className="admin-count-badge">
                      {searchLower
                        ? `${totalFiltered} of ${typeFilteredDownloads.length}`
                        : `${typeFilteredDownloads.length} total`}
                    </span>
                  )}
                </div>

                <div className="admin-downloads-toolbar">
                  <div className="admin-search-box">
                    <svg className="admin-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <circle cx="11" cy="11" r="8" />
                      <line x1="21" y1="21" x2="16.65" y2="16.65" />
                    </svg>
                    <input
                      type="text"
                      className="admin-search-input"
                      placeholder="Filter student, roll, subject, department, type…"
                      value={downloadSearch}
                      onChange={(e) => {
                        setDownloadSearch(e.target.value);
                        setDownloadPage(1);
                      }}
                      aria-label="Filter downloads"
                    />
                    {downloadSearch && (
                      <button
                        type="button"
                        className="admin-search-clear"
                        onClick={() => {
                          setDownloadSearch('');
                          setDownloadPage(1);
                        }}
                        aria-label="Clear search"
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  <div className="admin-view-switcher" role="group" aria-label="Layout view mode">
                    <button
                      type="button"
                      className={`admin-view-toggle-btn ${isCardView ? 'active' : ''}`}
                      onClick={() => setDownloadViewMode('cards')}
                      title="Card View (best for mobile)"
                      aria-label="Card View"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="3" y="3" width="7" height="7" />
                        <rect x="14" y="3" width="7" height="7" />
                        <rect x="14" y="14" width="7" height="7" />
                        <rect x="3" y="14" width="7" height="7" />
                      </svg>
                      <span className="admin-toggle-label">Cards</span>
                    </button>
                    <button
                      type="button"
                      className={`admin-view-toggle-btn ${!isCardView ? 'active' : ''}`}
                      onClick={() => setDownloadViewMode('table')}
                      title="Table View (best for wide screens)"
                      aria-label="Table View"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <line x1="3" y1="6" x2="21" y2="6" />
                        <line x1="3" y1="12" x2="21" y2="12" />
                        <line x1="3" y1="18" x2="21" y2="18" />
                      </svg>
                      <span className="admin-toggle-label">Table</span>
                    </button>
                  </div>
                </div>
              </div>

              {totalFiltered > 0 ? (
                <>
                  {isCardView ? (
                    <div className="admin-download-cards-list">
                      {paginatedDownloads.map((row, i) => (
                        <div key={row.id || i} className="admin-download-card">
                          <div className="admin-dl-card-head">
                            <div className="admin-dl-student-avatar" aria-hidden="true">
                              {(row.student_name || 'U').charAt(0).toUpperCase()}
                            </div>
                            <div className="admin-dl-student-meta">
                              <span className="admin-dl-student-name">
                                {row.student_name || 'Unnamed Student'}
                              </span>
                              <span className="admin-dl-roll-tag">
                                {row.registration_number || 'No Roll #'}
                              </span>
                            </div>
                            <span className="admin-dl-time">{formatTime(row.created_at)}</span>
                          </div>

                          <div className="admin-dl-subject-box">
                            <span className="admin-dl-subject-label">Subject</span>
                            <span className="admin-dl-subject-name">{row.subject || '—'}</span>
                          </div>

                          <div className="admin-dl-pills-row">
                            <span className={`admin-document-type-badge type-${normaliseDocumentType(row.document_type)}`}>
                              {getDocumentTypeLabel(row.document_type)}
                            </span>
                            <span className="admin-dl-pill">
                              <span className="pill-k">Department</span> {getDepartmentLabel(row.department)}
                            </span>
                            <span className="admin-dl-pill">
                              <span className="pill-k">Semester</span> {row.semester || '—'}
                            </span>
                            <span className="admin-dl-pill">
                              <span className="pill-k">Section</span> {row.section || '—'}
                            </span>
                            <span className="admin-dl-pill">
                              <span className="pill-k">Number</span> {row.assignment_number || '—'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <>
                      {isMobile && (
                        <div className="admin-table-scroll-hint" aria-hidden="true">
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="18 8 22 12 18 16" />
                            <polyline points="6 8 2 12 6 16" />
                            <line x1="2" y1="12" x2="22" y2="12" />
                          </svg>
                          <span>Swipe horizontally to view full table</span>
                        </div>
                      )}
                      <div className="admin-table-wrap">
                        <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Time</th>
                            <th>Type</th>
                            <th>Student Name</th>
                            <th>Roll #</th>
                            <th>Subject</th>
                            <th>Department</th>
                            <th>Semester</th>
                            <th>Section</th>
                            <th>Number</th>
                          </tr>
                        </thead>
                        <tbody>
                          {paginatedDownloads.map((row, i) => (
                            <tr key={row.id || i}>
                              <td className="admin-cell-nowrap">{formatTime(row.created_at)}</td>
                              <td>
                                <span className={`admin-document-type-badge type-${normaliseDocumentType(row.document_type)}`}>
                                  {getDocumentTypeLabel(row.document_type)}
                                </span>
                              </td>
                              <td className="admin-cell-strong">{row.student_name || '—'}</td>
                              <td><span className="admin-roll-badge">{row.registration_number || '—'}</span></td>
                              <td className="admin-cell-subject">{row.subject || '—'}</td>
                              <td>{getDepartmentLabel(row.department)}</td>
                              <td>{row.semester || '—'}</td>
                              <td>{row.section || '—'}</td>
                              <td>{row.assignment_number || '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    </>
                  )}

                  {totalFiltered > DOWNLOADS_PER_PAGE && (
                    <div className="admin-pagination">
                      <span className="admin-pagination-info">
                        Showing {downloadStartIndex + 1}–{Math.min(downloadStartIndex + DOWNLOADS_PER_PAGE, totalFiltered)} of {totalFiltered}
                      </span>
                      <div className="admin-pagination-controls">
                        <button
                          type="button"
                          className="admin-pagination-btn"
                          disabled={downloadPage === 1}
                          onClick={() => setDownloadPage((p) => Math.max(1, p - 1))}
                          aria-label="Previous page"
                        >
                          ← Prev
                        </button>
                        {isMobile ? (
                          <span className="admin-pagination-indicator">
                            Page {downloadPage} / {totalDownloadPages}
                          </span>
                        ) : (
                          getVisiblePageNumbers(downloadPage, totalDownloadPages).map((p, idx) =>
                            p === '...' ? (
                              <span key={`el-${idx}`} className="admin-pagination-ellipsis">…</span>
                            ) : (
                              <button
                                key={p}
                                type="button"
                                className={`admin-pagination-btn ${downloadPage === p ? 'active' : ''}`}
                                onClick={() => setDownloadPage(p)}
                              >
                                {p}
                              </button>
                            )
                          )
                        )}
                        <button
                          type="button"
                          className="admin-pagination-btn"
                          disabled={downloadPage >= totalDownloadPages}
                          onClick={() => setDownloadPage((p) => Math.min(totalDownloadPages, p + 1))}
                          aria-label="Next page"
                        >
                          Next →
                        </button>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <p className="admin-empty">
                  {searchLower
                    ? `No downloads matching "${downloadSearch}".`
                    : `No ${emptyDownloadLabel} recorded yet.`}
                </p>
              )}
            </>
          );
        })()}
      </section>

      {/* ─── User Feedback Section ───────────────────────────────── */}
      <section className="admin-table-section" aria-label="User Feedback and Ratings">
        {(() => {
          const allFeedback = (feedback?.feedback || []).filter(
            (item) => feedbackStatusFilter === 'all' || item.status === feedbackStatusFilter
          );
          const searchLower = feedbackSearch.trim().toLowerCase();
          const filteredFeedback = searchLower
            ? allFeedback.filter(
                (row) =>
                  (row.message && row.message.toLowerCase().includes(searchLower)) ||
                  (row.user_name && row.user_name.toLowerCase().includes(searchLower)) ||
                  (row.user_email && row.user_email.toLowerCase().includes(searchLower)) ||
                  (row.feature && row.feature.toLowerCase().includes(searchLower))
              )
            : allFeedback;

          const totalFiltered = filteredFeedback.length;
          const totalFeedbackPages = Math.ceil(totalFiltered / FEEDBACK_PER_PAGE) || 1;
          const feedbackStartIndex = (feedbackPage - 1) * FEEDBACK_PER_PAGE;
          const paginatedFeedback = filteredFeedback.slice(
            feedbackStartIndex,
            feedbackStartIndex + FEEDBACK_PER_PAGE
          );

          const isCardView = feedbackViewMode === 'cards' || (feedbackViewMode === 'auto' && isMobile);

          return (
            <>
              <div className="admin-table-header">
                <div className="admin-table-title-group">
                  <h3>User Feedback</h3>
                  {allFeedback.length > 0 && (
                    <span className="admin-count-badge">
                      {searchLower ? `${totalFiltered} of ${allFeedback.length}` : `${allFeedback.length} total`}
                    </span>
                  )}
                  {feedback?.stats?.average_rating > 0 && (
                    <span className="admin-rating-badge" title="Average Rating across all feedback">
                      ★ {feedback.stats.average_rating.toFixed(1)} / 5.0
                    </span>
                  )}
                </div>

                <div className="admin-feedback-toolbar">
                  <div className="admin-search-box">
                    <svg className="admin-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <circle cx="11" cy="11" r="8" />
                      <line x1="21" y1="21" x2="16.65" y2="16.65" />
                    </svg>
                    <input
                      type="text"
                      className="admin-search-input"
                      placeholder="Filter message, student, email…"
                      value={feedbackSearch}
                      onChange={(e) => {
                        setFeedbackSearch(e.target.value);
                        setFeedbackPage(1);
                      }}
                      aria-label="Filter user feedback"
                    />
                    {feedbackSearch && (
                      <button
                        type="button"
                        className="admin-search-clear"
                        onClick={() => {
                          setFeedbackSearch('');
                          setFeedbackPage(1);
                        }}
                        aria-label="Clear feedback search"
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  {/* Feature filter pills */}
                  <div className="admin-error-filters" role="tablist" aria-label="Feature filter">
                    {[
                      { id: 'all', label: 'All Tools' },
                      { id: 'assignment_cover', label: 'Assignment' },
                      { id: 'project_cover', label: 'Project' },
                      { id: 'task_cover', label: 'Lab Task' },
                      { id: 'gpa_calculator', label: 'GPA' },
                      { id: 'general', label: 'General' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        className={`admin-filter-btn ${feedbackFilter === f.id ? 'active' : ''}`}
                        onClick={() => {
                          setFeedbackFilter(f.id);
                          setFeedbackPage(1);
                          reloadFeedback(f.id, undefined, undefined);
                        }}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  {/* Rating filter pills */}
                  <div className="admin-error-filters" role="tablist" aria-label="Rating filter">
                    {[
                      { id: 'all', label: 'All Stars' },
                      { id: '5', label: '5★' },
                      { id: '4', label: '4★' },
                      { id: '3', label: '3★' },
                      { id: '2', label: '2★' },
                      { id: '1', label: '1★' },
                    ].map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        className={`admin-filter-btn ${feedbackRatingFilter === r.id ? 'active' : ''}`}
                        onClick={() => {
                          setFeedbackRatingFilter(r.id);
                          setFeedbackPage(1);
                          reloadFeedback(undefined, r.id, undefined);
                        }}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>

                  {/* Status filter pills */}
                  <div className="admin-error-filters" role="tablist" aria-label="Status filter">
                    {['all', 'unread', 'reviewed', 'archived'].map((s) => (
                      <button
                        key={s}
                        type="button"
                        className={`admin-filter-btn ${feedbackStatusFilter === s ? 'active' : ''}`}
                        onClick={() => {
                          setFeedbackStatusFilter(s);
                          setFeedbackPage(1);
                          reloadFeedback(undefined, undefined, s);
                        }}
                      >
                        {s.charAt(0).toUpperCase() + s.slice(1)}{s === 'unread' ? ` (${feedback?.stats?.unread_count || 0})` : ''}
                      </button>
                    ))}
                  </div>

                  <div className="admin-view-switcher" role="group" aria-label="Feedback layout view mode">
                    <button
                      type="button"
                      className={`admin-view-toggle-btn ${isCardView ? 'active' : ''}`}
                      onClick={() => setFeedbackViewMode('cards')}
                      title="Feedback Cards Layout"
                      aria-label="Feedback Cards Layout"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="3" y="3" width="7" height="7" />
                        <rect x="14" y="3" width="7" height="7" />
                        <rect x="14" y="14" width="7" height="7" />
                        <rect x="3" y="14" width="7" height="7" />
                      </svg>
                      <span className="admin-toggle-label">Cards</span>
                    </button>
                    <button
                      type="button"
                      className={`admin-view-toggle-btn ${!isCardView ? 'active' : ''}`}
                      onClick={() => setFeedbackViewMode('table')}
                      title="Feedback Table Layout"
                      aria-label="Feedback Table Layout"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <line x1="3" y1="6" x2="21" y2="6" />
                        <line x1="3" y1="12" x2="21" y2="12" />
                        <line x1="3" y1="18" x2="21" y2="18" />
                      </svg>
                      <span className="admin-toggle-label">Table</span>
                    </button>
                  </div>
                </div>
              </div>

              {totalFiltered > 0 ? (
                <>
                  {isCardView ? (
                    <div className="admin-feedback-cards-list">
                      {paginatedFeedback.map((row, i) => (
                        <div key={row.id || i} className={`admin-feedback-card ${row.status}`}>
                          <div className="admin-fb-card-head">
                            <div className="admin-fb-rating">
                              {renderStars(row.rating)}
                            </div>
                            <span className={`admin-fb-status-pill ${row.status}`}>
                              {row.status}
                            </span>
                          </div>

                          <p className="admin-fb-card-message">{row.message}</p>

                          <div className="admin-fb-card-meta">
                            <div className="admin-fb-user-info">
                              <span className="admin-fb-user-name">
                                {row.user_name || 'Anonymous Student'}
                              </span>
                              {row.user_email && (
                                <span className="admin-fb-user-email">{row.user_email}</span>
                              )}
                            </div>
                            <span className="admin-fb-feature-badge">
                              {getFeatureLabel(row.feature)}
                            </span>
                          </div>

                          <div className="admin-fb-card-footer">
                            <span className="admin-fb-time">{formatTime(row.created_at)}</span>
                            <div className="admin-fb-card-actions">
                              <button
                                type="button"
                                className="admin-fb-action-btn"
                                onClick={() => handleUpdateFeedbackStatus(
                                  row.id,
                                  row.status === 'reviewed' ? 'unread' : 'reviewed'
                                )}
                                disabled={updatingFeedbackId === row.id}
                              >
                                {row.status === 'reviewed' ? 'Mark Unread' : 'Mark Reviewed'}
                              </button>
                              <button
                                type="button"
                                className="admin-inspect-btn"
                                onClick={() => setSelectedFeedback(row)}
                              >
                                View Details
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <>
                      {isMobile && (
                        <div className="admin-table-scroll-hint" aria-hidden="true">
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="18 8 22 12 18 16" />
                            <polyline points="6 8 2 12 6 16" />
                            <line x1="2" y1="12" x2="22" y2="12" />
                          </svg>
                          <span>Swipe horizontally to view full table</span>
                        </div>
                      )}
                      <div className="admin-table-wrap">
                        <table className="admin-table">
                          <thead>
                            <tr>
                              <th>Time</th>
                              <th>Rating</th>
                              <th>Feature</th>
                              <th>Student</th>
                              <th>Message</th>
                              <th>Status</th>
                              <th>Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {paginatedFeedback.map((row, i) => (
                              <tr
                                key={row.id || i}
                                className="admin-feedback-row-clickable"
                                onClick={() => setSelectedFeedback(row)}
                              >
                                <td className="admin-cell-nowrap">{formatTime(row.created_at)}</td>
                                <td className="admin-cell-nowrap">{renderStars(row.rating)}</td>
                                <td>
                                  <span className="admin-fb-feature-badge">
                                    {getFeatureLabel(row.feature)}
                                  </span>
                                </td>
                                <td>
                                  <div className="admin-fb-cell-user">
                                    <span className="admin-cell-strong">{row.user_name || 'Anonymous'}</span>
                                    {row.user_email && <small className="admin-fb-email-sub">{row.user_email}</small>}
                                  </div>
                                </td>
                                <td className="admin-fb-cell-msg" title={row.message}>
                                  {row.message}
                                </td>
                                <td>
                                  <span className={`admin-fb-status-pill ${row.status}`}>
                                    {row.status}
                                  </span>
                                </td>
                                <td onClick={(e) => e.stopPropagation()}>
                                  <div className="admin-fb-table-actions">
                                    <button
                                      type="button"
                                      className="admin-fb-action-btn"
                                      onClick={() => handleUpdateFeedbackStatus(
                                        row.id,
                                        row.status === 'reviewed' ? 'unread' : 'reviewed'
                                      )}
                                      disabled={updatingFeedbackId === row.id}
                                    >
                                      {row.status === 'reviewed' ? 'Unread' : 'Reviewed'}
                                    </button>
                                    <button
                                      type="button"
                                      className="admin-inspect-btn"
                                      onClick={() => setSelectedFeedback(row)}
                                    >
                                      View Details
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}

                  {totalFiltered > FEEDBACK_PER_PAGE && (
                    <div className="admin-pagination">
                      <span className="admin-pagination-info">
                        Showing {feedbackStartIndex + 1}–{Math.min(feedbackStartIndex + FEEDBACK_PER_PAGE, totalFiltered)} of {totalFiltered}
                      </span>
                      <div className="admin-pagination-controls">
                        <button
                          type="button"
                          className="admin-pagination-btn"
                          disabled={feedbackPage === 1}
                          onClick={() => setFeedbackPage((p) => Math.max(1, p - 1))}
                          aria-label="Previous page"
                        >
                          ← Prev
                        </button>
                        {isMobile ? (
                          <span className="admin-pagination-indicator">
                            Page {feedbackPage} / {totalFeedbackPages}
                          </span>
                        ) : (
                          getVisiblePageNumbers(feedbackPage, totalFeedbackPages).map((p, idx) =>
                            p === '...' ? (
                              <span key={`fb-el-${idx}`} className="admin-pagination-ellipsis">…</span>
                            ) : (
                              <button
                                key={`fb-${p}`}
                                type="button"
                                className={`admin-pagination-btn ${feedbackPage === p ? 'active' : ''}`}
                                onClick={() => setFeedbackPage(p)}
                              >
                                {p}
                              </button>
                            )
                          )
                        )}
                        <button
                          type="button"
                          className="admin-pagination-btn"
                          disabled={feedbackPage >= totalFeedbackPages}
                          onClick={() => setFeedbackPage((p) => Math.min(totalFeedbackPages, p + 1))}
                          aria-label="Next page"
                        >
                          Next →
                        </button>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <p className="admin-empty">
                  {searchLower ? `No feedback matching "${feedbackSearch}".` : 'No user feedback recorded yet.'}
                </p>
              )}
            </>
          );
        })()}
      </section>

      {/* ─── Incident & Error Logs Section ──────────────────────── */}
      <section className="admin-table-section" aria-label="System Incident and Error Logs">
        {(() => {
          const allErrors = errors?.errors || [];
          const searchLower = errorSearch.trim().toLowerCase();
          const filteredErrors = searchLower
            ? allErrors.filter(
                (row) =>
                  (row.error_message && row.error_message.toLowerCase().includes(searchLower)) ||
                  (row.source && row.source.toLowerCase().includes(searchLower)) ||
                  (row.stack_trace && row.stack_trace.toLowerCase().includes(searchLower))
              )
            : allErrors;

          return (
            <>
              <div className="admin-table-header">
                <div className="admin-table-title-group">
                  <h3>Incident Logs</h3>
                  {allErrors.length > 0 && (
                    <span className="admin-count-badge">
                      {searchLower ? `${filteredErrors.length} of ${allErrors.length}` : `${allErrors.length} total`}
                    </span>
                  )}
                </div>

                <div className="admin-error-tools">
                  <div className="admin-search-box">
                    <svg className="admin-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <circle cx="11" cy="11" r="8" />
                      <line x1="21" y1="21" x2="16.65" y2="16.65" />
                    </svg>
                    <input
                      type="text"
                      className="admin-search-input"
                      placeholder="Filter errors…"
                      value={errorSearch}
                      onChange={(e) => setErrorSearch(e.target.value)}
                      aria-label="Filter error logs"
                    />
                    {errorSearch && (
                      <button
                        type="button"
                        className="admin-search-clear"
                        onClick={() => setErrorSearch('')}
                        aria-label="Clear error search"
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  <div className="admin-error-filters" role="tablist" aria-label="Error source filter">
                    {['all', 'frontend', 'backend'].map((f) => (
                      <button
                        key={f}
                        type="button"
                        className={`admin-filter-btn ${errorFilter === f ? 'active' : ''}`}
                        onClick={() => handleErrorFilterChange(f)}
                      >
                        {f.charAt(0).toUpperCase() + f.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {filteredErrors.length > 0 ? (
                <>
                  {isMobile ? (
                    <div className="admin-error-cards-list">
                      {filteredErrors.map((row, i) => (
                        <div
                          key={row.id || i}
                          className={`admin-error-card ${row.source}`}
                          onClick={() => setSelectedError(row)}
                          role="button"
                          tabIndex={0}
                          aria-label={`View error: ${row.error_message}`}
                          onKeyDown={(e) => { if (e.key === 'Enter') setSelectedError(row); }}
                        >
                          <div className="admin-error-card-top">
                            <span className={`admin-error-badge ${row.source}`}>
                              {row.source}
                            </span>
                            <span className="admin-error-card-time">{formatTime(row.created_at)}</span>
                          </div>
                          <p className="admin-error-card-msg">{row.error_message}</p>
                          <div className="admin-error-card-action">
                            <span>Tap to view details & stack trace →</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <>
                      {isMobile && (
                        <div className="admin-table-scroll-hint" aria-hidden="true">
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="18 8 22 12 18 16" />
                            <polyline points="6 8 2 12 6 16" />
                            <line x1="2" y1="12" x2="22" y2="12" />
                          </svg>
                          <span>Swipe horizontally to view full table</span>
                        </div>
                      )}
                      <div className="admin-table-wrap">
                        <table className="admin-table admin-errors-table">
                          <thead>
                            <tr>
                              <th>Source</th>
                              <th>Message</th>
                              <th>Time</th>
                              <th>Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredErrors.map((row, i) => (
                              <tr
                                key={row.id || i}
                                className="admin-error-row-clickable"
                                onClick={() => setSelectedError(row)}
                              >
                                <td>
                                  <span className={`admin-error-badge ${row.source}`}>
                                    {row.source}
                                  </span>
                                </td>
                                <td className="admin-error-msg" title={row.error_message}>
                                  {row.error_message}
                                </td>
                                <td className="admin-cell-nowrap">{formatTime(row.created_at)}</td>
                                <td>
                                  <button
                                    type="button"
                                    className="admin-inspect-btn"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedError(row);
                                    }}
                                    aria-label="Inspect error details"
                                  >
                                    Inspect
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </>
              ) : (
                <p className="admin-empty">
                  {searchLower ? `No error logs matching "${errorSearch}".` : 'No errors recorded. System healthy!'}
                </p>
              )}
            </>
          );
        })()}
      </section>

      {/* ─── Error Details Modal / Bottom Drawer ─────────────────── */}
      {selectedError && (
        <div
          className="admin-modal-backdrop"
          onClick={() => setSelectedError(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-modal-title"
        >
          <div className="admin-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <div className="admin-modal-title-wrap">
                <span className={`admin-error-badge ${selectedError.source}`}>
                  {selectedError.source}
                </span>
                <h3 id="admin-modal-title">Incident Details</h3>
              </div>
              <button
                type="button"
                className="admin-modal-close-btn"
                onClick={() => setSelectedError(null)}
                aria-label="Close dialog"
              >
                ✕
              </button>
            </div>

            <div className="admin-modal-body">
              <div className="admin-modal-meta-row">
                <span className="admin-modal-meta-item">
                  <strong>Logged At:</strong> {formatTime(selectedError.created_at)}
                </span>
                {selectedError.id && (
                  <span className="admin-modal-meta-item">
                    <strong>Incident ID:</strong> #{selectedError.id}
                  </span>
                )}
              </div>

              <div className="admin-modal-section">
                <div className="admin-modal-sec-header">
                  <span className="admin-modal-sec-title">Error Message</span>
                  <button
                    type="button"
                    className="admin-copy-btn"
                    onClick={() => copyToClipboard(selectedError.error_message)}
                  >
                    {copiedError ? '✓ Copied' : 'Copy'}
                  </button>
                </div>
                <div className="admin-modal-code-box">
                  <code>{selectedError.error_message}</code>
                </div>
              </div>

              {selectedError.stack_trace && (
                <div className="admin-modal-section">
                  <div className="admin-modal-sec-header">
                    <span className="admin-modal-sec-title">Stack Trace</span>
                    <button
                      type="button"
                      className="admin-copy-btn"
                      onClick={() => copyToClipboard(selectedError.stack_trace)}
                    >
                      Copy Stack
                    </button>
                  </div>
                  <pre className="admin-modal-stack-box">
                    <code>{selectedError.stack_trace}</code>
                  </pre>
                </div>
              )}

              {selectedError.input_params && (
                <div className="admin-modal-section">
                  <span className="admin-modal-sec-title">Input Parameters</span>
                  <pre className="admin-modal-stack-box">
                    <code>{JSON.stringify(selectedError.input_params, null, 2)}</code>
                  </pre>
                </div>
              )}
            </div>

            <div className="admin-modal-footer">
              <button
                type="button"
                className="admin-modal-done-btn"
                onClick={() => setSelectedError(null)}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Feedback Details Modal ─────────────────────────────── */}
      {selectedFeedback && (
        <div
          className="admin-modal-backdrop"
          onClick={() => setSelectedFeedback(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-fb-modal-title"
        >
          <div className="admin-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <div className="admin-modal-title-wrap">
                <span className={`admin-fb-status-pill ${selectedFeedback.status}`}>
                  {selectedFeedback.status}
                </span>
                <h3 id="admin-fb-modal-title">Feedback Details</h3>
              </div>
              <button
                type="button"
                className="admin-modal-close-btn"
                onClick={() => setSelectedFeedback(null)}
                aria-label="Close dialog"
              >
                ✕
              </button>
            </div>

            <div className="admin-modal-body">
              <div className="admin-modal-meta-row">
                <span className="admin-modal-meta-item">
                  <strong>Submitted:</strong> {formatTime(selectedFeedback.created_at)}
                </span>
                <span className="admin-modal-meta-item">
                  <strong>Rating:</strong> {renderStars(selectedFeedback.rating)}
                </span>
                <span className="admin-modal-meta-item">
                  <strong>Feature:</strong> {getFeatureLabel(selectedFeedback.feature)}
                </span>
              </div>

              <div className="admin-modal-meta-row" style={{ marginTop: 8 }}>
                <span className="admin-modal-meta-item">
                  <strong>Student:</strong> {selectedFeedback.user_name || 'Anonymous'}
                </span>
                {selectedFeedback.user_email && (
                  <span className="admin-modal-meta-item">
                    <strong>Email:</strong> <a href={`mailto:${selectedFeedback.user_email}`} style={{ color: '#2563eb' }}>{selectedFeedback.user_email}</a>
                  </span>
                )}
                {selectedFeedback.device_type && (
                  <span className="admin-modal-meta-item">
                    <strong>Device:</strong> {selectedFeedback.device_type}
                  </span>
                )}
              </div>

              <div className="admin-modal-section">
                <div className="admin-modal-sec-header">
                  <span className="admin-modal-sec-title">Message</span>
                  <button
                    type="button"
                    className="admin-copy-btn"
                    onClick={() => copyToClipboard(selectedFeedback.message)}
                  >
                    {copiedError ? '✓ Copied' : 'Copy'}
                  </button>
                </div>
                <div className="admin-modal-code-box" style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6, fontStyle: 'italic', background: '#f8fafc', color: '#1e293b' }}>
                  "{selectedFeedback.message}"
                </div>
              </div>

              {selectedFeedback.page_route && (
                <div className="admin-modal-section">
                  <span className="admin-modal-sec-title">Submitted From Route</span>
                  <div className="admin-modal-code-box">
                    <code>{selectedFeedback.page_route}</code>
                  </div>
                </div>
              )}
            </div>

            <div className="admin-modal-footer" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="admin-fb-action-btn"
                  onClick={() => handleUpdateFeedbackStatus(
                    selectedFeedback.id,
                    selectedFeedback.status === 'reviewed' ? 'unread' : 'reviewed'
                  )}
                  disabled={updatingFeedbackId === selectedFeedback.id}
                >
                  {selectedFeedback.status === 'reviewed' ? 'Mark Unread' : 'Mark Reviewed'}
                </button>
                <button
                  type="button"
                  className="admin-fb-action-btn"
                  onClick={() => handleUpdateFeedbackStatus(
                    selectedFeedback.id,
                    'archived'
                  )}
                  disabled={updatingFeedbackId === selectedFeedback.id || selectedFeedback.status === 'archived'}
                >
                  Archive
                </button>
              </div>
              <button
                type="button"
                className="admin-modal-done-btn"
                onClick={() => setSelectedFeedback(null)}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default AdminDashboard;
