import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from './supabaseClient';
import { getAdminEmail } from './env';
import AdminLogin from './AdminLogin';
import AdminDashboard from './AdminDashboard';

/**
 * Admin route. Lives in its own module so App.js can lazy-load it: this keeps
 * recharts, the Supabase client and the dashboard out of the public bundle.
 */
function AdminPage() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [sessionCheckFailed, setSessionCheckFailed] = useState(false);

  const checkExistingSession = useCallback(() => {
    setLoading(true);
    setSessionCheckFailed(false);

    supabase.auth.getSession()
      .then(({ data: { session: existingSession } }) => {
        if (existingSession) {
          const adminEmail = getAdminEmail();
          if (adminEmail && existingSession.user?.email?.toLowerCase() !== adminEmail.toLowerCase()) {
            setAccessDenied(true);
          } else {
            setSession(existingSession);
          }
        }
      })
      .catch((error) => {
        // Network or Supabase failure: without this the spinner never stops.
        console.error('Admin session check failed:', error);
        setSessionCheckFailed(true);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    checkExistingSession();

    // Listen for auth state changes (sign-in, sign-out, token refresh)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        // The listener has a definite answer, so any earlier failure is stale.
        setSessionCheckFailed(false);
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
  }, [checkExistingSession]);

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

  if (sessionCheckFailed) {
    return (
      <main className="admin-page">
        <div className="admin-error-state" role="alert">
          <h2>Unable to reach sign-in</h2>
          <p>We couldn’t check your sign-in. Check your connection and try again.</p>
          <button type="button" onClick={checkExistingSession}>Try again</button>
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

export default AdminPage;
