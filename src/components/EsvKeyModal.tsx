import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookMarked,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Search,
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
import {
  API_BIBLE_MAX_SELECTED,
  API_BIBLE_SIGNUP_URL,
  clearStoredApiBibleConfig,
  getStoredApiBibleEditions,
  getStoredApiBibleKey,
  listApiBibleEnglishEditions,
  makeApiBibleTranslationId,
  setStoredApiBibleConfig,
  type ApiBibleSelectedEdition,
  type ApiBibleSummary,
} from '../utils/apiBibleApi';

export interface EsvKeyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConnected?: (selectedTranslationId?: string) => void;
}

type ModalTab = 'esv' | 'apibible';

export const EsvKeyModal: React.FC<EsvKeyModalProps> = ({
  isOpen,
  onClose,
  onConnected,
}) => {
  const [activeTab, setActiveTab] = useState<ModalTab>('esv');

  // Crossway ESV state
  const [savedKey, setSavedKey] = useState<string | null>(() => getStoredEsvApiKey());
  const [inputKey, setInputKey] = useState<string>(() => getStoredEsvApiKey() ?? '');
  const [showKey, setShowKey] = useState<boolean>(false);
  const [validating, setValidating] = useState<boolean>(false);
  const [statusKind, setStatusKind] = useState<'idle' | 'valid' | 'error'>('idle');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // API.Bible Starter state
  const [savedApiBibleKey, setSavedApiBibleKey] = useState<string | null>(() =>
    getStoredApiBibleKey(),
  );
  const [apiBibleKeyInput, setApiBibleKeyInput] = useState<string>(
    () => getStoredApiBibleKey() ?? '',
  );
  const [showApiBibleKey, setShowApiBibleKey] = useState<boolean>(false);
  const [selectedEditions, setSelectedEditions] = useState<ApiBibleSelectedEdition[]>(() =>
    getStoredApiBibleEditions(),
  );
  const [availableCatalog, setAvailableCatalog] = useState<ApiBibleSummary[]>([]);
  const [catalogFilter, setCatalogFilter] = useState<string>('');
  const [loadingCatalog, setLoadingCatalog] = useState<boolean>(false);
  const [apiBibleStatusKind, setApiBibleStatusKind] = useState<'idle' | 'valid' | 'error'>('idle');
  const [apiBibleStatusMsg, setApiBibleStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const currentEsv = getStoredEsvApiKey();
    setSavedKey(currentEsv);
    setInputKey(currentEsv ?? '');
    setStatusKind('idle');
    setStatusMessage(null);
    setValidating(false);

    const currentAbKey = getStoredApiBibleKey();
    const currentAbEditions = getStoredApiBibleEditions();
    setSavedApiBibleKey(currentAbKey);
    setApiBibleKeyInput(currentAbKey ?? '');
    setSelectedEditions(currentAbEditions);
    setApiBibleStatusKind('idle');
    setApiBibleStatusMsg(null);
    setLoadingCatalog(false);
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

  const filteredCatalog = useMemo(() => {
    const q = catalogFilter.trim().toLowerCase();
    const sorted = [...availableCatalog].sort((a, b) => a.name.localeCompare(b.name));
    if (!q) return sorted;
    return sorted.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.abbreviation.toLowerCase().includes(q) ||
        (b.description ?? '').toLowerCase().includes(q),
    );
  }, [availableCatalog, catalogFilter]);

  if (!isOpen) return null;

  const trimmedInput = inputKey.trim();
  const trimmedAbKey = apiBibleKeyInput.trim();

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

  const handleSaveEsv = async (e: React.FormEvent) => {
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
    onConnected?.('esv');
    onClose();
  };

  const handleDisconnectEsv = () => {
    clearStoredEsvApiKey();
    setSavedKey(null);
    setInputKey('');
    setStatusKind('idle');
    setStatusMessage('Disconnected. Reader will use Berean Standard Bible (BSB) fallback.');
  };

  const handleLoadApiBibleCatalog = async () => {
    if (!trimmedAbKey) {
      setApiBibleStatusKind('error');
      setApiBibleStatusMsg('Enter your API.Bible Starter key first.');
      return;
    }
    setLoadingCatalog(true);
    setApiBibleStatusKind('idle');
    setApiBibleStatusMsg(null);
    try {
      const list = await listApiBibleEnglishEditions(trimmedAbKey);
      setAvailableCatalog(list);
      setApiBibleStatusKind('valid');
      setApiBibleStatusMsg(
        `Verified key! Found ${list.length} English Bibles. Select up to ${API_BIBLE_MAX_SELECTED} below.`,
      );
    } catch (err: unknown) {
      setApiBibleStatusKind('error');
      setApiBibleStatusMsg(
        err instanceof Error ? err.message : 'Unable to reach API.Bible with this key.',
      );
    } finally {
      setLoadingCatalog(false);
    }
  };

  const toggleEditionSelection = (item: ApiBibleSummary) => {
    setSelectedEditions((prev) => {
      const exists = prev.some((ed) => ed.id === item.id);
      if (exists) {
        return prev.filter((ed) => ed.id !== item.id);
      }
      if (prev.length >= API_BIBLE_MAX_SELECTED) {
        return prev;
      }
      return [
        ...prev,
        {
          id: item.id,
          name: item.name,
          abbreviation: item.abbreviationLocal || item.abbreviation,
          copyright: item.copyright,
          language: item.language?.name ?? 'English',
        },
      ];
    });
  };

  const handleSaveApiBible = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmedAbKey) {
      setApiBibleStatusKind('error');
      setApiBibleStatusMsg('Please enter your API.Bible Starter key.');
      return;
    }
    if (selectedEditions.length === 0) {
      setApiBibleStatusKind('error');
      setApiBibleStatusMsg('Load your Bible catalog and select at least 1 translation (up to 3).');
      return;
    }
    setStoredApiBibleConfig(trimmedAbKey, selectedEditions);
    setSavedApiBibleKey(trimmedAbKey);
    setApiBibleStatusKind('valid');
    setApiBibleStatusMsg(`Saved ${selectedEditions.length} live API.Bible translation(s).`);
    onConnected?.(makeApiBibleTranslationId(selectedEditions[0].id));
    onClose();
  };

  const handleDisconnectApiBible = () => {
    clearStoredApiBibleConfig();
    setSavedApiBibleKey(null);
    setApiBibleKeyInput('');
    setSelectedEditions([]);
    setAvailableCatalog([]);
    setApiBibleStatusKind('idle');
    setApiBibleStatusMsg('Disconnected API.Bible Starter key and cleared session cache.');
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
            <div className="eyebrow">Live API Translations &amp; BYOK Keys</div>
            <h2 id="esv-modal-title" className="font-serif esv-modal-title">
              Connect Personal Scripture API Keys
            </h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close BYOK API key dialog"
            data-testid="esv-modal-close"
          >
            <X size={17} />
          </button>
        </div>

        <p className="esv-modal-lead">
          Open-license translations (<strong>BSB, WEB, LSV, FBV, MSB, NET, ASV, YLT, KJV, DRA, LXX2012</strong>)
          stream live with zero key. For copyrighted modern Bibles, connect your own free personal
          non-commercial API key below — <strong>zero scripture text is ever cached to disk or source code</strong>.
        </p>

        <div className="esv-modal-tabs" role="tablist" aria-label="BYOK API Providers">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'esv'}
            className={`esv-modal-tab ${activeTab === 'esv' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('esv')}
            data-testid="byok-tab-esv"
          >
            <span>Crossway ESV</span>
            {savedKey && <span className="esv-tab-dot" title="Connected" />}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'apibible'}
            className={`esv-modal-tab ${activeTab === 'apibible' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('apibible')}
            data-testid="byok-tab-apibible"
          >
            <span>API.Bible Starter (NKJV / NLT / NASB / CSB)</span>
            {savedApiBibleKey && <span className="esv-tab-dot" title="Connected" />}
          </button>
        </div>

        {activeTab === 'esv' ? (
          <div>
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
                  Paste your personal token below. We validate it live against <em>John 1:1</em> and
                  store only the token in your browser&apos;s local storage.
                </span>
              </div>
            </div>

            <form onSubmit={handleSaveEsv} className="esv-modal-form">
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
                      onClick={handleDisconnectEsv}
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
              Crossway compliance: ephemeral session memory only (never persisted to localStorage),
              strictly ≤500 verses total and ≤50% of any book (1-chapter books never cached). Visit{' '}
              <a href={ESV_ORG_URL} target="_blank" rel="noopener noreferrer">
                esv.org
              </a>
              .
            </div>
          </div>
        ) : (
          <div>
            <div className="esv-modal-steps">
              <div className="esv-modal-step">
                <span className="esv-step-num font-mono">1</span>
                <span>
                  Register a free non-commercial Starter key at{' '}
                  <a
                    href={API_BIBLE_SIGNUP_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="esv-external-link"
                  >
                    <span>scripture.api.bible</span>
                    <ExternalLink size={12} aria-hidden="true" />
                  </a>{' '}
                  (5,000 calls/month, up to 3 copyrighted Bibles such as NKJV, NLT, NASB, or CSB).
                </span>
              </div>
              <div className="esv-modal-step">
                <span className="esv-step-num font-mono">2</span>
                <span>
                  Load your account&apos;s English translations, pick up to 3, and save. Dynamic
                  publisher copyright notices &amp; API.Bible FUMS v3 metering run automatically.
                </span>
              </div>
            </div>

            <form onSubmit={handleSaveApiBible} className="esv-modal-form">
              <label htmlFor="apibible-key-field" className="esv-field-label">
                <BookMarked size={13} aria-hidden="true" />
                <span>API.Bible Starter Key</span>
                {savedApiBibleKey && (
                  <span className="esv-connected-chip">
                    Connected ({selectedEditions.length}/{API_BIBLE_MAX_SELECTED})
                  </span>
                )}
              </label>

              <div className="esv-input-row">
                <input
                  id="apibible-key-field"
                  type={showApiBibleKey ? 'text' : 'password'}
                  className="esv-key-input font-mono"
                  value={apiBibleKeyInput}
                  onChange={(e) => setApiBibleKeyInput(e.target.value)}
                  placeholder="Paste your API.Bible Starter api-key..."
                  autoComplete="off"
                  spellCheck={false}
                  data-testid="apibible-key-input"
                />
                <button
                  type="button"
                  className="icon-btn esv-reveal-btn"
                  onClick={() => setShowApiBibleKey((prev) => !prev)}
                  aria-label={showApiBibleKey ? 'Hide API.Bible key' : 'Show API.Bible key'}
                >
                  {showApiBibleKey ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
                <button
                  type="button"
                  className="btn-archival"
                  onClick={handleLoadApiBibleCatalog}
                  disabled={loadingCatalog || !trimmedAbKey}
                  data-testid="apibible-load-btn"
                >
                  {loadingCatalog ? (
                    <>
                      <Loader2 size={14} className="esv-spin" aria-hidden="true" />
                      <span>Loading…</span>
                    </>
                  ) : (
                    <span>Load Bibles</span>
                  )}
                </button>
              </div>

              {selectedEditions.length > 0 && (
                <div className="apibible-selected-strip">
                  <span className="eyebrow">
                    Selected ({selectedEditions.length}/{API_BIBLE_MAX_SELECTED}):
                  </span>
                  <div className="apibible-selected-chips">
                    {selectedEditions.map((ed) => (
                      <button
                        key={ed.id}
                        type="button"
                        className="apibible-chip"
                        onClick={() =>
                          setSelectedEditions((prev) => prev.filter((item) => item.id !== ed.id))
                        }
                        title={`Remove ${ed.name}`}
                      >
                        <span>
                          {ed.abbreviation} · {ed.name}
                        </span>
                        <X size={12} />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {availableCatalog.length > 0 && (
                <div className="apibible-catalog-box">
                  <div className="apibible-search-row">
                    <Search size={13} aria-hidden="true" />
                    <input
                      type="search"
                      className="apibible-filter-input"
                      value={catalogFilter}
                      onChange={(e) => setCatalogFilter(e.target.value)}
                      placeholder="Filter English translations (e.g. NKJV, NLT, NASB, CSB, KJV)..."
                    />
                  </div>
                  <div className="apibible-catalog-list">
                    {filteredCatalog.slice(0, 60).map((item) => {
                      const isPicked = selectedEditions.some((ed) => ed.id === item.id);
                      const disabled =
                        !isPicked && selectedEditions.length >= API_BIBLE_MAX_SELECTED;
                      return (
                        <label
                          key={item.id}
                          className={`apibible-catalog-row ${isPicked ? 'is-picked' : ''} ${
                            disabled ? 'is-disabled' : ''
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isPicked}
                            disabled={disabled}
                            onChange={() => toggleEditionSelection(item)}
                          />
                          <span className="apibible-abbr font-mono">
                            {item.abbreviationLocal || item.abbreviation}
                          </span>
                          <span className="apibible-name">{item.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {apiBibleStatusMsg && (
                <div
                  className={`esv-status-banner ${
                    apiBibleStatusKind === 'valid'
                      ? 'is-valid'
                      : apiBibleStatusKind === 'error'
                        ? 'is-error'
                        : 'is-info'
                  }`}
                  role="status"
                >
                  {apiBibleStatusKind === 'valid' ? (
                    <CheckCircle2 size={15} aria-hidden="true" />
                  ) : (
                    <AlertCircle size={15} aria-hidden="true" />
                  )}
                  <span>{apiBibleStatusMsg}</span>
                </div>
              )}

              <div className="esv-modal-actions">
                <div className="esv-modal-actions-left">
                  {savedApiBibleKey && (
                    <button
                      type="button"
                      className="btn-archival esv-disconnect-btn"
                      onClick={handleDisconnectApiBible}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      <span>Disconnect</span>
                    </button>
                  )}
                </div>
                <div className="esv-modal-actions-right">
                  <button
                    type="submit"
                    className="btn-archival btn-archival-primary"
                    disabled={!trimmedAbKey || selectedEditions.length === 0}
                    data-testid="apibible-save-btn"
                  >
                    <span>Save API.Bible Translations</span>
                  </button>
                </div>
              </div>
            </form>

            <div className="esv-modal-footnote">
              Starter compliance: up to 3 Bibles, strictly ephemeral session memory (&lt;500 verses,
              ≤50% per book), zero persistent scripture storage, dynamic publisher copyright notice,
              and FUMS v3 metering.
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
