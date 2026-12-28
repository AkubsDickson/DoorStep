'use client';

import Link from 'next/link';
import { useState, FormEvent } from 'react';
import type { AdminLoginResponseDto, AdminMfaVerifyResponseDto } from '@doorstep/api-contracts';

export default function AdminLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [authenticatedRole, setAuthenticatedRole] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

  async function handleLoginSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setStatusMessage(null);
    try {
      const res = await fetch(`${apiUrl}/api/v1/admin/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as AdminLoginResponseDto;
      if (!res.ok) {
        setStatusMessage('Check email and password (minimum 8 characters).');
        return;
      }
      setChallengeId(data.challengeId);
      setStatusMessage(data.message);
    } catch {
      setStatusMessage('Could not reach Doorstep API for login.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMfaSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!challengeId) return;
    setSubmitting(true);
    setStatusMessage(null);
    try {
      const res = await fetch(`${apiUrl}/api/v1/admin/auth/mfa/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ challengeId, totpCode }),
      });
      const data = (await res.json()) as AdminMfaVerifyResponseDto & { accessToken?: string };
      if (data.authenticated && data.accessToken) {
        sessionStorage.setItem('doorstep_admin_token', data.accessToken);
        setAuthenticatedRole(data.role);
      }
      setStatusMessage(data.message);
    } catch {
      setStatusMessage('Could not verify MFA code with Doorstep API.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="ds-card" style={{ maxWidth: '480px', marginInline: 'auto' }}>
      <h1>Admin Sign In (MFA)</h1>
      <p>Operations staff require MFA before accessing verification queues or audit logs.</p>

      {statusMessage && (
        <div role="status" aria-live="polite" className="ds-card" style={{ background: 'var(--ds-color-paper)' }}>
          {statusMessage}
        </div>
      )}

      {authenticatedRole ? (
        <div>
          <span className="ds-badge ds-badge-ok">✓ MFA Verified ({authenticatedRole})</span>
          <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem', flexWrap: 'wrap' }}>
            <Link href="/verification" className="ds-btn ds-btn-primary">
              Open Verification Queue
            </Link>
            <Link href="/audit-logs" className="ds-btn ds-btn-secondary">
              View Audit Logs
            </Link>
          </div>
        </div>
      ) : !challengeId ? (
        <form onSubmit={handleLoginSubmit} method="POST">
          <div className="ds-field">
            <label htmlFor="admin-email">Staff email</label>
            <input
              id="admin-email"
              name="email"
              type="email"
              autoComplete="username"
              spellCheck={false}
              enterKeyHint="next"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="ds-field">
            <label htmlFor="admin-password">Password</label>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                id="admin-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                minLength={8}
                enterKeyHint="done"
                required
                style={{ flex: 1 }}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="ds-btn ds-btn-secondary"
                aria-pressed={showPassword}
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <button type="submit" className="ds-btn ds-btn-primary" disabled={submitting}>
            {submitting ? 'Signing in...' : 'Sign in & Continue to MFA'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleMfaSubmit} method="POST">
          <div className="ds-field">
            <label htmlFor="admin-totp">6-digit authenticator code</label>
            <span id="totp-help" style={{ fontSize: '0.875rem', color: 'var(--ds-color-muted-grey)' }}>
              Enter your 6-digit authenticator code.
            </span>
            <input
              id="admin-totp"
              name="totpCode"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              maxLength={6}
              aria-describedby="totp-help"
              enterKeyHint="done"
              required
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button type="submit" className="ds-btn ds-btn-primary" disabled={submitting}>
              {submitting ? 'Verifying...' : 'Verify MFA Code'}
            </button>
            <button
              type="button"
              className="ds-btn ds-btn-secondary"
              onClick={() => {
                setChallengeId(null);
                setTotpCode('');
                setStatusMessage(null);
              }}
            >
              Back
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
