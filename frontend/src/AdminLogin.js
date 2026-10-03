import React, { useState } from 'react';
import { supabase } from './supabaseClient';
import { getAdminEmail } from './env';

/**
 * Admin login page — uses Supabase email and password authentication.
 * Only shown when the admin is not yet authenticated.
 */
function AdminLogin({ onLoginSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handlePasswordLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    if (!supabase) {
      setError('Supabase is not configured. Check environment variables.');
      setLoading(false);
      return;
    }

    const adminEmail = getAdminEmail();
    const cleanEmail = email.trim().toLowerCase();
    if (adminEmail && cleanEmail !== adminEmail.toLowerCase()) {
      setError('This email is not authorised for admin access.');
      setLoading(false);
      return;
    }

    try {
      const { data, error: supaError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (supaError) {
        setError(supaError.message || 'Invalid email or password.');
      } else if (data?.session) {
        if (onLoginSuccess) {
          onLoginSuccess(data.session);
        }
      }
    } catch (err) {
      setError('Failed to sign in. Please verify your credentials and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="admin-login-page">
      <div className="admin-login-card">
        <div className="admin-login-header">
          <span className="admin-login-icon" aria-hidden="true">🔒</span>
          <h1>Admin Login</h1>
          <p>Enter your email and password to access the admin dashboard.</p>
        </div>

        <form onSubmit={handlePasswordLogin}>
          <div className="admin-login-field">
            <label htmlFor="admin-email">Email Address</label>
            <input
              id="admin-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@example.com"
              required
              autoComplete="email"
            />
          </div>

          <div className="admin-login-field">
            <label htmlFor="admin-password">Password</label>
            <div className="admin-password-wrapper">
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                autoComplete="current-password"
              />
              <button
                type="button"
                className="admin-password-toggle"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <button type="submit" disabled={loading} className="admin-login-submit">
            {loading ? 'Signing In…' : 'Sign In'}
          </button>
        </form>

        {error && <p className="admin-login-error">{error}</p>}

        <a href="/" className="admin-login-back">← Back to Home</a>
      </div>
    </main>
  );
}

export default AdminLogin;
