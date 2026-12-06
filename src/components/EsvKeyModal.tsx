import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import {
  ESV_CREATE_APP_URL,
  ESV_ORG_URL,
  clearStoredEsvApiKey,
  getStoredEsvApiKey,
  setStoredEsvApiKey,
  validateEsvApiKey,
} from '../utils/esvApi';

export interface EsvKeyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConnected?: () => void;
}

export const EsvKeyModal: React.FC<EsvKeyModalProps> = ({
  isOpen,
  onClose,
  onConnected,
}) => {
  const [savedKey, setSavedKey] = useState<string | null>(() => getStoredEsvApiKey());
  const [inputKey, setInputKey] = useState<string>(() => getStoredEsvApiKey() ?? '');
  const [showKey, setShowKey] = useState<boolean>(false);
  const [validating, setValidating] = useState<boolean>(false);
  const [statusKind, setStatusKind] = useState<'idle' | 'valid' | 'error'>('idle');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const current = getStoredEsvApiKey();
    setSavedKey(current);
    setInputKey(current ?? '');
    setStatusKind('idle');
    setStatusMessage(null);
    setValidating(false);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const trimmedInput = inputKey.trim();

  const handleValidateOnly = async () => {
    if (!trimmedInput) {
      setStatusKind('error');
      setStatusMessage('Enter your Crossway ESV API token first.');
      return;
    }
    setValidating(true);
    setStatusKind('idle');
    setStatusMessage(null);
    const result = await validateEsvApiKey(trimmedInput);
    setValidating(false);
    if (result.valid) {
      setStatusKind('valid');
      setStatusMessage('Verified against Crossway ESV API (John 1:1). Ready to save.');
    } else {
      setStatusKind('error');
      setStatusMessage(result.error ?? 'Unable to verify ESV API key.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmedInput) {
      setStatusKind('error');
      setStatusMessage('Please enter your Crossway ESV API token.');
      return;
    }
    setValidating(true);
    setStatusKind('idle');
    setStatusMessage(null);

    const result = await validateEsvApiKey(trimmedInput);
    setValidating(false);

    if (!result.valid) {
      setStatusKind('error');
      setStatusMessage(result.error ?? 'Invalid ESV API key.');
      return;
    }

    setStoredEsvApiKey(trimmedInput);
    setSavedKey(trimmedInput);
    setStatusKind('valid');
    setStatusMessage('Connected to official Crossway ESV API.');
    onConnected?.();
    onClose();
  };

  const handleDisconnect = () => {
    clearStoredEsvApiKey();
    setSavedKey(null);
    setInputKey('');
    setStatusKind('idle');
    setStatusMessage('Disconnected. Reader will use Berean Standard Bible (BSB) fallback.');
  };

  return (
    <div
      className="modal-backdrop esv-modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="esv-modal-title"
      data-testid="esv-key-modal"
    >
      <div className="modal-panel esv-modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="esv-modal-header">
          <div>
            <div className="eyebrow">Official Crossway ESV API</div>
            <h2 id="esv-modal-title" className="font-serif esv-modal-title">
              Connect Your ESV Translation Key
            </h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close ESV API key dialog"
            data-testid="esv-modal-close"
          >
            <X size={17} />
          </button>
        </div>

        <p className="esv-modal-lead">
          The English Standard Version (ESV) is copyrighted by Crossway and fetched directly from{' '}
          <span className="font-mono">api.esv.org</span> using your own free personal API token.
          Without a key, the app seamlessly displays the public-domain Berean Standard Bible (BSB).
        </p>

        <div className="esv-modal-steps">
          <div className="esv-modal-step">
            <span className="esv-step-num font-mono">1</span>
            <span>
              Create a free non-commercial ESV API application at Crossway:{' '}
              <a
                href={ESV_CREATE_APP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="esv-external-link"
                data-testid="esv-create-app-link"
              >
                <span>api.esv.org/account/create-application</span>
                <ExternalLink size={12} aria-hidden="true" />
              </a>
            </span>
          </div>
          <div className="esv-modal-step">
            <span className="esv-step-num font-mono">2</span>
            <span>
              Copy your personal API token and paste it below. We validate it live against{' '}
              <em>John 1:1</em> and store it only in your browser&apos;s local storage.
            </span>
          </div>
        </div>

        <form onSubmit={handleSave} className="esv-modal-form">
          <label htmlFor="esv-api-key-field" className="esv-field-label">
            <KeyRound size={13} aria-hidden="true" />
            <span>Crossway ESV API Token</span>
            {savedKey && (
              <span className="esv-connected-chip" data-testid="esv-modal-connected-badge">
                Connected
              </span>
            )}
          </label>

          <div className="esv-input-row">
            <input
              id="esv-api-key-field"
              type={showKey ? 'text' : 'password'}
              className="esv-key-input font-mono"
              value={inputKey}
              onChange={(e) => {
                setInputKey(e.target.value);
                if (statusKind !== 'idle') {
                  setStatusKind('idle');
                  setStatusMessage(null);
                }
              }}
              placeholder="Paste your Crossway API token..."
              autoComplete="off"
              spellCheck={false}
              data-testid="esv-key-input"
            />
            <button
              type="button"
              className="icon-btn esv-reveal-btn"
              onClick={() => setShowKey((prev) => !prev)}
              aria-label={showKey ? 'Hide API token' : 'Show API token'}
              title={showKey ? 'Hide token' : 'Show token'}
            >
              {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>

          {statusMessage && (
            <div
              className={`esv-status-banner ${
                statusKind === 'valid'
                  ? 'is-valid'
                  : statusKind === 'error'
                    ? 'is-error'
                    : 'is-info'
              }`}
              role="status"
              data-testid="esv-validation-status"
            >
              {statusKind === 'valid' ? (
                <CheckCircle2 size={15} aria-hidden="true" />
              ) : statusKind === 'error' ? (
                <AlertCircle size={15} aria-hidden="true" />
              ) : (
                <KeyRound size={15} aria-hidden="true" />
              )}
              <span>{statusMessage}</span>
            </div>
          )}

          <div className="esv-modal-actions">
            <div className="esv-modal-actions-left">
              {savedKey && (
                <button
                  type="button"
                  className="btn-archival esv-disconnect-btn"
                  onClick={handleDisconnect}
                  disabled={validating}
                  data-testid="esv-disconnect-btn"
                >
                  <Trash2 size={14} aria-hidden="true" />
                  <span>Disconnect</span>
                </button>
              )}
            </div>

            <div className="esv-modal-actions-right">
              <button
                type="button"
                className="btn-archival"
                onClick={handleValidateOnly}
                disabled={validating || !trimmedInput}
                data-testid="esv-validate-btn"
              >
                {validating ? (
                  <>
                    <Loader2 size={14} className="esv-spin" aria-hidden="true" />
                    <span>Validating…</span>
                  </>
                ) : (
                  <span>Validate Key</span>
                )}
              </button>
              <button
                type="submit"
                className="btn-archival btn-archival-primary"
                disabled={validating || !trimmedInput}
                data-testid="esv-save-btn"
              >
                {validating ? (
                  <>
                    <Loader2 size={14} className="esv-spin" aria-hidden="true" />
                    <span>Connecting…</span>
                  </>
                ) : (
                  <span>Save &amp; Connect ESV</span>
                )}
              </button>
            </div>
          </div>
        </form>

        <div className="esv-modal-footnote">
          In compliance with Crossway&apos;s ESV API terms, at most 500 verses are held in temporary
          in-memory cache and no ESV text is bundled with this app. Visit{' '}
          <a href={ESV_ORG_URL} target="_blank" rel="noopener noreferrer">
            esv.org
          </a>{' '}
          to learn more about the ESV Bible.
        </div>
      </div>
    </div>
  );
};
