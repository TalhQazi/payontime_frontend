import React, { useState } from 'react';
import {
  Activity,
  Building2,
  CheckCircle2,
  FileStack,
  Lock,
  Mail,
  Pause,
  Play,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import {
  loginAdmin,
  registerAdminAccount,
} from '../services/adminApi';
import { AdminSession } from '../types/admin';

interface LoginScreenProps {
  onAuthenticated: (session: AdminSession) => void;
  motionPaused: boolean;
  onToggleMotion: () => void;
}

export function LoginScreen({
  onAuthenticated,
  motionPaused,
  onToggleMotion,
}: LoginScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Quick Admin Setup fields
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [organizationName, setOrganizationName] = useState('TheyPayOnTime HQ');
  const [taxId, setTaxId] = useState('99-1048291');
  const [phone, setPhone] = useState('555-019-2831');

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      if (mode === 'login') {
        const session = await loginAdmin(email, password);
        onAuthenticated(session);
      } else {
        const session = await registerAdminAccount({
          firstName,
          lastName,
          email,
          phone,
          password,
          organizationName,
          taxId,
        });
        onAuthenticated(session);
      }
    } catch (err: any) {
      setErrorMessage(
        err?.message || 'Authentication failed. Check your credentials or API server.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={`login-shell ${motionPaused ? 'motion-paused' : ''}`}>
      {/* Left Brand Hero Pane */}
      <section className="login-hero-pane" aria-label="Platform capabilities overview">
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              marginBottom: 42,
            }}
          >
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 12 }}>
              <span className="chip chip-success">
                <span className="pulse-dot" />
                ADMINISTRATION CONSOLE
              </span>
            </div>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onToggleMotion}
              aria-pressed={motionPaused}
              title={motionPaused ? 'Resume UI animations' : 'Pause UI animations'}
            >
              {motionPaused ? <Play size={14} /> : <Pause size={14} />}
              {motionPaused ? 'Play Motion' : 'Pause Motion'}
            </button>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 20,
              marginBottom: 26,
            }}
          >
            <div className="splash-logo-stage" style={{ width: 92, height: 92, flexShrink: 0 }}>
              <div className="splash-pulse-ring" style={{ borderRadius: 24 }} />
              <div className="splash-logo-box" style={{ width: 76, height: 76, borderRadius: 20 }}>
                <img
                  src="/brand-logo.png"
                  alt="TheyPayOnTime Shield Emblem"
                  style={{ width: 70, height: 70, borderRadius: 16 }}
                />
              </div>
            </div>

            <div>
              <h1
                style={{
                  margin: 0,
                  fontSize: 'clamp(1.7rem, 2.8vw, 2.35rem)',
                  fontWeight: 800,
                  letterSpacing: '-0.02em',
                }}
              >
                TheyPayOnTime<span style={{ color: 'var(--brand-green)' }}>™</span>
              </h1>
              <p
                style={{
                  margin: '6px 0 0',
                  color: 'var(--text-muted)',
                  fontSize: '0.98rem',
                }}
              >
                Executive Compliance, User Approvals & Analytics Portal
              </p>
            </div>
          </div>

          <p
            style={{
              color: 'var(--text-muted)',
              fontSize: '0.96rem',
              lineHeight: 1.65,
              maxWidth: 540,
              marginBottom: 32,
            }}
          >
            Monitor live platform reporting volume, approve pending business registrations in
            one click, inspect unlimited user-uploaded verification documents, and audit
            disputes across the network.
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: 14,
              maxWidth: 600,
            }}
          >
            <div className="surface-card accent-green" style={{ padding: 16 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 9,
                  fontWeight: 700,
                  marginBottom: 6,
                }}
              >
                <Activity size={18} style={{ color: 'var(--brand-green)' }} />
                Live Analytics & Graphs
              </div>
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                6-month reporting trends, search velocity, and payment settlement health.
              </p>
            </div>

            <div className="surface-card accent-warning" style={{ padding: 16 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 9,
                  fontWeight: 700,
                  marginBottom: 6,
                }}
              >
                <CheckCircle2 size={18} style={{ color: 'var(--warning)' }} />
                Pending User Approvals
              </div>
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Review newly registered businesses and unlock full reporting privileges.
              </p>
            </div>

            <div className="surface-card accent-info" style={{ padding: 16 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 9,
                  fontWeight: 700,
                  marginBottom: 6,
                }}
              >
                <FileStack size={18} style={{ color: 'var(--info)' }} />
                Documents & Files Vault
              </div>
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Inspect, preview, download, and upload unrestricted verification files.
              </p>
            </div>

            <div className="surface-card" style={{ padding: 16 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 9,
                  fontWeight: 700,
                  marginBottom: 6,
                }}
              >
                <ShieldCheck size={18} style={{ color: 'var(--brand-green)' }} />
                Dispute & Audit Ledger
              </div>
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Track invoice reports, active customer disputes, and SHA-256 checksums.
              </p>
            </div>
          </div>
        </div>

        <div
          style={{
            marginTop: 36,
            paddingTop: 18,
            borderTop: '1px solid var(--border-color)',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: 10,
            fontSize: '0.8rem',
            color: 'var(--text-subtle)',
          }}
        >
          <span>Encrypted JWT + Audit-Logged Administrative Actions</span>
          <span>Secure production connection</span>
        </div>
      </section>

      {/* Right Authentication Form Pane */}
      <main className="login-form-pane">
        <div className="auth-card">
          {/* Auth Mode Tabs */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 6,
              padding: 5,
              borderRadius: 12,
              background: 'var(--bg-base)',
              border: '1px solid var(--border-color)',
              marginBottom: 22,
            }}
          >
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMessage(null);
              }}
              className="btn btn-sm"
              style={{
                background: mode === 'login' ? 'var(--bg-subtle)' : 'transparent',
                color: mode === 'login' ? '#FFFFFF' : 'var(--text-muted)',
                borderColor: mode === 'login' ? 'var(--border-color)' : 'transparent',
              }}
            >
              <Lock size={14} />
              Admin Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMessage(null);
              }}
              className="btn btn-sm"
              style={{
                background: mode === 'register' ? 'var(--bg-subtle)' : 'transparent',
                color: mode === 'register' ? '#FFFFFF' : 'var(--text-muted)',
                borderColor: mode === 'register' ? 'var(--border-color)' : 'transparent',
              }}
            >
              <UserPlus size={14} />
              Create Admin
            </button>
          </div>

          <h2 style={{ margin: '0 0 6px', fontSize: '1.35rem', fontWeight: 800 }}>
            {mode === 'login' ? 'Sign in to Command Center' : 'Initialize Admin Account'}
          </h2>
          <p
            style={{
              margin: '0 0 22px',
              fontSize: '0.86rem',
              color: 'var(--text-muted)',
            }}
          >
            {mode === 'login'
              ? 'Enter your administrator email and password to view platform analytics and pending approvals.'
              : 'Create an administrator login connected to your selected backend.'}
          </p>

          {errorMessage && (
            <div
              role="alert"
              style={{
                padding: '11px 14px',
                borderRadius: 10,
                background: 'var(--danger-dim)',
                border: '1px solid rgba(248, 113, 113, 0.45)',
                color: 'var(--danger)',
                fontSize: '0.84rem',
                marginBottom: 18,
              }}
            >
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            {mode === 'register' && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div className="form-group">
                    <label htmlFor="admin-first-name" className="form-label">
                      First Name
                    </label>
                    <input
                      id="admin-first-name"
                      name="given-name"
                      type="text"
                      autoComplete="given-name"
                      required
                      className="form-input"
                      placeholder="Alex"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="admin-last-name" className="form-label">
                      Last Name
                    </label>
                    <input
                      id="admin-last-name"
                      name="family-name"
                      type="text"
                      autoComplete="family-name"
                      required
                      className="form-input"
                      placeholder="Morgan"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="admin-org-name" className="form-label">
                    Organization / Console Name
                  </label>
                  <div className="input-wrapper">
                    <Building2 size={17} className="input-left-icon" />
                    <input
                      id="admin-org-name"
                      name="organization"
                      type="text"
                      autoComplete="organization"
                      required
                      className="form-input with-left-icon"
                      value={organizationName}
                      onChange={(e) => setOrganizationName(e.target.value)}
                    />
                  </div>
                </div>
              </>
            )}

            <div className="form-group">
              <label htmlFor="admin-email" className="form-label">
                Admin Email Address
              </label>
              <div className="input-wrapper">
                <Mail size={17} className="input-left-icon" />
                <input
                  id="admin-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  spellCheck={false}
                  autoCapitalize="none"
                  required
                  className="form-input with-left-icon"
                  placeholder="admin@theypayontime.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="admin-password" className="form-label">
                Password
              </label>
              <div className="input-wrapper">
                <Lock size={17} className="input-left-icon" />
                <input
                  id="admin-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  enterKeyHint="done"
                  minLength={8}
                  required
                  className="form-input with-left-icon with-right-btn"
                  placeholder={mode === 'login' ? 'Enter your password' : 'Min 8 chars, upper/lower/number'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-group">
                  <label htmlFor="admin-tax-id" className="form-label">
                    EIN / Tax ID
                  </label>
                  <input
                    id="admin-tax-id"
                    name="taxId"
                    type="text"
                    required
                    className="form-input"
                    value={taxId}
                    onChange={(e) => setTaxId(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="admin-phone" className="form-label">
                    Phone
                  </label>
                  <input
                    id="admin-phone"
                    name="tel"
                    type="tel"
                    autoComplete="tel"
                    required
                    className="form-input"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn btn-primary"
              style={{ width: '100%', marginTop: 6 }}
            >
              {submitting
                ? 'Authenticating…'
                : mode === 'login'
                ? 'Sign In to Admin Portal'
                : 'Create Admin & Enter Portal'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
