import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, CheckCircle2, Mail, ShieldCheck, Sparkles, X } from 'lucide-react';
import {
  fetchAuthProviders,
  getAuthEngagementSnapshot,
  markFirstActionLoginPromptSeen,
  requestMagicLink,
  startOAuthLogin,
  subscribeAuthEngagement,
  type AuthEngagementSnapshot,
  type AuthProvidersStatus,
} from '../utils/authEngagementApi';
import '../styles/engagementHub.css';

export type OptionalLoginReason = 'fix_mapping' | 'feedback' | 'manual';

export interface OptionalLoginPromptProps {
  isOpen: boolean;
  reason?: OptionalLoginReason;
  onClose: () => void;
  onContinueWithoutSignIn?: () => void;
  onSignedIn?: (snapshot: AuthEngagementSnapshot) => void;
}

const REASON_COPY: Record<
  OptionalLoginReason,
  { eyebrow: string; subtitle: string }
> = {
  fix_mapping: {
    eyebrow: 'Optional Contributor Account',
    subtitle:
      'Save your manuscript alignment fixes and get notified when another witness confirms your box.',
  },
  feedback: {
    eyebrow: 'Optional Contributor Account',
    subtitle:
      'Keep track of your notes and get notified when product feedback you shared is acted on.',
  },
  manual: {
    eyebrow: 'Optional Account Sync',
    subtitle:
      'Sync your reading journey across devices and receive updates when your contributions are accepted.',
  },
};

export const OptionalLoginPrompt: React.FC<OptionalLoginPromptProps> = ({
  isOpen,
  reason = 'manual',
  onClose,
  onContinueWithoutSignIn,
  onSignedIn,
}) => {
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const [providers, setProviders] = useState<AuthProvidersStatus>(
    () => getAuthEngagementSnapshot().providers,
  );
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [sentToEmail, setSentToEmail] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setSentToEmail(null);
    void fetchAuthProviders().then((res) => {
      setProviders(res.providers);
    });
    const unsub = subscribeAuthEngagement((snap) => {
      setProviders(snap.providers);
      if (snap.authenticated && snap.user) {
        onSignedIn?.(snap);
      }
    });
    return unsub;
  }, [isOpen, onSignedIn]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const dialogs = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
      if (dialogs.length > 0 && dialogs[dialogs.length - 1] !== backdropRef.current) {
        return;
      }
      e.preventDefault();
      if (reason !== 'manual') {
        markFirstActionLoginPromptSeen();
      }
      onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, reason, onClose]);

  if (!isOpen) return null;

  const copy = REASON_COPY[reason] ?? REASON_COPY.manual;

  const handleContinueGuest = () => {
    markFirstActionLoginPromptSeen();
    onContinueWithoutSignIn?.();
    onClose();
  };

  const handleDismiss = () => {
    if (reason !== 'manual') {
      markFirstActionLoginPromptSeen();
    }
    onClose();
  };

  const handleSendMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    setErrorMsg(null);
    setSending(true);
    try {
      const res = await requestMagicLink(email);
      if (res.ok) {
        setSentToEmail(res.email || email.trim());
        markFirstActionLoginPromptSeen();
      } else {
        setErrorMsg(res.error || 'Could not send sign-in link right now.');
      }
    } finally {
      setSending(false);
    }
  };

  const hasOAuth = providers.google || providers.github;

  const modal = (
    <div
      ref={backdropRef}
      className="eh-backdrop eh-backdrop--center eh-backdrop--modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="eh-login-title"
      data-testid="optional-login-prompt"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleDismiss();
        }
      }}
    >
      <div className="eh-modal-card">
        <div className="eh-modal-accent" aria-hidden="true" />
        <div className="eh-modal-header">
          <div className="eh-modal-title-wrap">
            <span className="eh-eyebrow">
              <Sparkles size={12} aria-hidden="true" />
              <span>{copy.eyebrow}</span>
            </span>
            <h2 id="eh-login-title" className="eh-modal-title">
              Sign in (Optional)
            </h2>
            <p className="eh-modal-subtitle">{copy.subtitle}</p>
          </div>
          <button
            type="button"
            className="eh-icon-btn"
            onClick={handleDismiss}
            aria-label="Close sign-in prompt"
          >
            <X size={17} />
          </button>
        </div>

        <div className="eh-modal-body">
          {hasOAuth && (
            <div className="eh-oauth-stack">
              {providers.google && (
                <button
                  type="button"
                  className="eh-oauth-btn"
                  data-testid="auth-oauth-google-btn"
                  onClick={() => {
                    markFirstActionLoginPromptSeen();
                    startOAuthLogin('google');
                  }}
                >
                  <svg className="eh-oauth-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5c-.2 1.2-.9 2.3-2 3v2.5h3.2c1.9-1.7 3.1-4.3 3.1-7.3z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 22c2.7 0 5-.9 6.7-2.4l-3.2-2.5c-.9.6-2.1 1-3.5 1-2.7 0-5-1.8-5.8-4.3H2.9v2.6C4.6 19.7 8 22 12 22z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M6.2 13.8c-.2-.6-.3-1.2-.3-1.8s.1-1.2.3-1.8V7.6H2.9C2.3 8.9 2 10.4 2 12s.3 3.1.9 4.4l3.3-2.6z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9C17 2.9 14.7 2 12 2 8 2 4.6 4.3 2.9 7.6l3.3 2.6C7 7.7 9.3 5.9 12 5.9z"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </button>
              )}
              {providers.github && (
                <button
                  type="button"
                  className="eh-oauth-btn"
                  data-testid="auth-oauth-github-btn"
                  onClick={() => {
                    markFirstActionLoginPromptSeen();
                    startOAuthLogin('github');
                  }}
                >
                  <svg className="eh-oauth-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="currentColor"
                      d="M12 2C6.48 2 2 6.59 2 12.25c0 4.53 2.87 8.37 6.84 9.73.5.09.68-.22.68-.49 0-.24-.01-.88-.01-1.73-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.63.07-.63 1 .07 1.53 1.06 1.53 1.06.9 1.57 2.35 1.12 2.92.85.09-.66.35-1.12.63-1.38-2.22-.26-4.55-1.14-4.55-5.08 0-1.12.39-2.04 1.03-2.76-.1-.26-.45-1.31.1-2.72 0 0 .84-.27 2.75 1.05A9.3 9.3 0 0 1 12 6.84c.85 0 1.7.12 2.5.35 1.91-1.32 2.75-1.05 2.75-1.05.55 1.41.2 2.46.1 2.72.64.72 1.03 1.64 1.03 2.76 0 3.95-2.34 4.82-4.57 5.07.36.32.68.94.68 1.9 0 1.37-.01 2.48-.01 2.82 0 .27.18.59.69.49A10.26 10.26 0 0 0 22 12.25C22 6.59 17.52 2 12 2z"
                    />
                  </svg>
                  <span>Continue with GitHub</span>
                </button>
              )}
            </div>
          )}

          {hasOAuth && providers.magicLink !== false && (
            <div className="eh-divider-row" aria-hidden="true">
              <span>or 1-click email link</span>
            </div>
          )}

          {providers.magicLink !== false && (
            <div className="eh-magic-box">
              {sentToEmail ? (
                <div className="eh-magic-sent" data-testid="auth-magic-sent">
                  <CheckCircle2 size={18} className="eh-magic-sent-icon" />
                  <div>
                    <div className="eh-magic-sent-title">Check your inbox</div>
                    <p className="eh-magic-sent-desc">
                      We sent a 1-click sign-in link to <strong>{sentToEmail}</strong>.
                    </p>
                    <button
                      type="button"
                      className="eh-text-link"
                      onClick={() => {
                        setSentToEmail(null);
                        setTimeout(() => emailInputRef.current?.focus(), 20);
                      }}
                    >
                      Use a different email
                    </button>
                  </div>
                </div>
              ) : (
                <form className="eh-magic-form" onSubmit={handleSendMagicLink}>
                  <label htmlFor="eh-magic-email" className="eh-field-label">
                    1-Click Email Sign-In
                  </label>
                  <div className="eh-magic-input-row">
                    <div className="eh-input-with-icon">
                      <Mail size={15} className="eh-input-icon" aria-hidden="true" />
                      <input
                        ref={emailInputRef}
                        id="eh-magic-email"
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        className="eh-input"
                        data-testid="auth-magic-email-input"
                        placeholder="scholar@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                    </div>
                    <button
                      type="submit"
                      className="eh-primary-btn"
                      data-testid="auth-magic-submit-btn"
                      disabled={sending || !email.trim()}
                    >
                      {sending ? 'Sending…' : 'Email Link'}
                    </button>
                  </div>
                  {errorMsg && (
                    <div className="eh-inline-error" role="alert">
                      {errorMsg}
                    </div>
                  )}
                </form>
              )}
            </div>
          )}

          <div className="eh-guest-section">
            <button
              type="button"
              className="eh-guest-btn"
              data-testid="auth-continue-guest-btn"
              onClick={handleContinueGuest}
            >
              <span>Continue without signing in</span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>

          <p className="eh-privacy-note">
            <ShieldCheck size={14} className="eh-privacy-icon" aria-hidden="true" />
            <span>
              Signing in is always optional, and showing your account name on the leaderboard is strictly opt-in.
            </span>
          </p>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
};

export default OptionalLoginPrompt;
