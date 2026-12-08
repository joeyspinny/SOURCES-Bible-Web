import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Copy,
} from 'lucide-react';
import {
  MANUSCRIPT_TRAILS,
  getTrailById,
  type ManuscriptTrail,
  type ManuscriptTrailStop,
  type TrailId,
  type TrailWitness,
} from '../data/manuscriptTrails';
import {
  buildShareableDeepLinkUrl,
  copyTextToClipboard,
} from '../utils/deepLinks';
import '../styles/manuscriptTrails.css';

export interface ManuscriptDetectiveViewProps {
  initialTrailId?: TrailId;
  initialStopIndex?: number;
  backLabel?: string;
  onBack?: () => void;
  onTrailStateChange?: (trailId: TrailId, stopIndex: number) => void;
  onInspectPassage: (bookId: string, chapter: number, verse: number) => void;
}

type ReadingMode = 'docent' | 'quiet';

function SvgSurfaceDefs({ prefix }: { prefix: string }) {
  return (
    <defs>
      <linearGradient id={`${prefix}-dss-bg`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#ede0c6" />
        <stop offset="55%" stopColor="#e3cfa9" />
        <stop offset="100%" stopColor="#d7be91" />
      </linearGradient>
      <linearGradient id={`${prefix}-vellum-bg`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#f3ecdc" />
        <stop offset="60%" stopColor="#e9dec8" />
        <stop offset="100%" stopColor="#dfd0b4" />
      </linearGradient>
      <linearGradient id={`${prefix}-mt-bg`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#f7f2e7" />
        <stop offset="55%" stopColor="#ede4d2" />
        <stop offset="100%" stopColor="#e4d8c0" />
      </linearGradient>
    </defs>
  );
}

function FolioCard({
  witness,
  children,
}: {
  witness: TrailWitness;
  children: React.ReactNode;
}) {
  return (
    <div className="mdv-folio-card">
      <div className="mdv-folio-head">
        <div>
          <div className="mdv-folio-label-row">
            <span className="mdv-folio-dot" style={{ backgroundColor: witness.color }} />
            <span>{witness.label}</span>
          </div>
          <div className="mdv-folio-sub">{witness.folio}</div>
        </div>
        <span
          className="mdv-folio-badge"
          style={{ borderColor: witness.color, color: witness.color }}
        >
          {witness.badgeText}
        </span>
      </div>
      <div className="mdv-folio-body">
        {children}
        <p className="mdv-folio-caption">{witness.caption}</p>
      </div>
    </div>
  );
}

function HighlightedQuote({
  fullText,
  phrase,
  accentColor,
}: {
  fullText: string;
  phrase: string;
  accentColor: string;
}) {
  if (!phrase || !fullText.includes(phrase)) {
    return <>{fullText}</>;
  }
  const idx = fullText.indexOf(phrase);
  const before = fullText.slice(0, idx);
  const after = fullText.slice(idx + phrase.length);
  return (
    <>
      {before}
      <mark
        className="mdv-quote-mark"
        style={{ backgroundColor: `${accentColor}26` }}
      >
        {phrase}
      </mark>
      {after}
    </>
  );
}

interface FolioPairProps {
  stop: ManuscriptTrailStop;
  discovered: boolean;
  onDiscover: () => void;
  onDecoy: () => void;
  instancePrefix: string;
}

function FolioPairSvg({
  stop,
  discovered,
  onDiscover,
  onDecoy,
  instancePrefix,
}: FolioPairProps) {
  const handleKey = (action: () => void) => (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      action();
    }
  };

  if (stop.id === 'isa-53-11') {
    const haloFill = discovered ? '#9C7327' : '#A85A32';
    return (
      <div className="mdv-folio-grid">
        <FolioCard witness={stop.witnessA}>
          <svg
            viewBox="0 0 460 165"
            className="mdv-folio-svg"
            role="img"
            aria-label="1QIsa-a Column 44 Hebrew manuscript facsimile"
          >
            <SvgSurfaceDefs prefix={`${instancePrefix}-isaA`} />
            <rect width="460" height="165" fill={`url(#${instancePrefix}-isaA-dss-bg)`} />
            <line x1="20" y1="36" x2="440" y2="36" stroke="#8a6842" strokeOpacity="0.24" strokeWidth="1" />
            <line x1="20" y1="88" x2="440" y2="88" stroke="#8a6842" strokeOpacity="0.24" strokeWidth="1" />
            <line x1="20" y1="138" x2="440" y2="138" stroke="#8a6842" strokeOpacity="0.24" strokeWidth="1" />
            <text x="24" y="22" fontSize="10" fill="#6f4e2d" fontFamily="ui-monospace, monospace" letterSpacing="0.06em">
              1QIsaᵃ · COL. XLIV · LINE 15 (RTL →)
            </text>

            <g
              className="mdv-ink-hotspot mdv-ink-decoy"
              role="button"
              tabIndex={0}
              onClick={onDecoy}
              onKeyDown={handleKey(onDecoy)}
              aria-label="Hebrew word נפשו (his soul)"
            >
              <rect className="mdv-ink-halo" x="344" y="48" width="90" height="36" rx="6" fill="#8a6842" fillOpacity="0" stroke="#8a6842" strokeOpacity="0" strokeWidth="1.2" />
              <text x="426" y="74" textAnchor="end" fontSize="25" fill="#2c1d10" fontFamily="'SBL Hebrew', 'Ezra SIL', Georgia, serif" fontWeight="600">
                מעמל נפשו
              </text>
            </g>

            <g
              className="mdv-ink-hotspot mdv-ink-decoy"
              role="button"
              tabIndex={0}
              onClick={onDecoy}
              onKeyDown={handleKey(onDecoy)}
              aria-label="Hebrew word יראה (he shall see)"
            >
              <rect className="mdv-ink-halo" x="246" y="48" width="70" height="36" rx="6" fill="#8a6842" fillOpacity="0" stroke="#8a6842" strokeOpacity="0" strokeWidth="1.2" />
              <text x="308" y="74" textAnchor="end" fontSize="25" fill="#2c1d10" fontFamily="'SBL Hebrew', 'Ezra SIL', Georgia, serif" fontWeight="600">
                יראה
              </text>
            </g>

            <g
              className="mdv-ink-hotspot mdv-ink-target"
              role="button"
              tabIndex={0}
              onClick={onDiscover}
              onKeyDown={handleKey(onDiscover)}
              aria-label="Tap target word אור (light) in 1QIsa-a"
              data-testid="mdv-hotspot-target"
            >
              <rect
                className="mdv-ink-halo"
                x="172"
                y="45"
                width="66"
                height="40"
                rx="8"
                fill={haloFill}
                fillOpacity={discovered ? 0.24 : 0.11}
                stroke={haloFill}
                strokeOpacity={discovered ? 0.95 : 0.68}
                strokeWidth="1.8"
                strokeDasharray={discovered ? undefined : '4 3'}
              />
              <text
                x="205"
                y="74"
                textAnchor="middle"
                fontSize="27"
                fill={discovered ? '#7d3f1d' : '#2c1d10'}
                fontFamily="'SBL Hebrew', 'Ezra SIL', Georgia, serif"
                fontWeight="700"
              >
                אור
              </text>
            </g>

            <g
              className="mdv-ink-hotspot mdv-ink-decoy"
              role="button"
              tabIndex={0}
              onClick={onDecoy}
              onKeyDown={handleKey(onDecoy)}
              aria-label="Hebrew word וישבע (and be satisfied)"
            >
              <rect className="mdv-ink-halo" x="78" y="48" width="84" height="36" rx="6" fill="#8a6842" fillOpacity="0" stroke="#8a6842" strokeOpacity="0" strokeWidth="1.2" />
              <text x="154" y="74" textAnchor="end" fontSize="25" fill="#2c1d10" fontFamily="'SBL Hebrew', 'Ezra SIL', Georgia, serif" fontWeight="600">
                וישבע
              </text>
            </g>

            <text x="205" y="108" textAnchor="middle" fontSize="11" fill={discovered ? '#7d3f1d' : '#6f4e2d'} fontFamily="Georgia, serif" fontStyle="italic">
              {discovered ? 'ʼôr — "light" (present in 1QIsaᵃ & LXX)' : 'tap the glowing 3-letter word'}
            </text>
            <text x="426" y="128" textAnchor="end" fontSize="12" fill="#5e4933" fontFamily="Georgia, serif">
              &quot;From the anguish of his soul he shall see{' '}
              <tspan fontWeight="700" fill="#7d3f1d">light</tspan> and be satisfied&quot;
            </text>
          </svg>
        </FolioCard>

        <FolioCard witness={stop.witnessB}>
          <svg
            viewBox="0 0 460 165"
            className="mdv-folio-svg"
            style={{ borderColor: 'rgba(47,79,111,0.28)' }}
            role="img"
            aria-label="Leningrad Codex Folio 241r Hebrew manuscript facsimile"
          >
            <SvgSurfaceDefs prefix={`${instancePrefix}-isaB`} />
            <rect width="460" height="165" fill={`url(#${instancePrefix}-isaB-mt-bg)`} />
            <line x1="20" y1="36" x2="440" y2="36" stroke="#2F4F6F" strokeOpacity="0.18" strokeWidth="1" />
            <line x1="20" y1="88" x2="440" y2="88" stroke="#2F4F6F" strokeOpacity="0.18" strokeWidth="1" />
            <line x1="20" y1="138" x2="440" y2="138" stroke="#2F4F6F" strokeOpacity="0.18" strokeWidth="1" />
            <text x="24" y="22" fontSize="10" fill="#2F4F6F" fontFamily="ui-monospace, monospace" letterSpacing="0.06em">
              LENINGRAD · FOL. 241r · MASORETIC
            </text>

            <text x="426" y="74" textAnchor="end" fontSize="25" fill="#1e242b" fontFamily="'SBL Hebrew', 'Ezra SIL', Georgia, serif" fontWeight="600">
              מֵעֲמַל נַפְשׁוֹ
            </text>
            <text x="304" y="74" textAnchor="end" fontSize="25" fill="#1e242b" fontFamily="'SBL Hebrew', 'Ezra SIL', Georgia, serif" fontWeight="600">
              יִרְאֶה
            </text>

            <g
              className="mdv-ink-hotspot mdv-ink-target"
              role="button"
              tabIndex={0}
              onClick={onDiscover}
              onKeyDown={handleKey(onDiscover)}
              aria-label="Gap in Leningrad Codex where אור is absent"
            >
              <rect
                className="mdv-ink-halo"
                x="200"
                y="48"
                width="38"
                height="35"
                rx="6"
                fill="#2F4F6F"
                fillOpacity={discovered ? 0.14 : 0.07}
                stroke="#2F4F6F"
                strokeOpacity={discovered ? 0.85 : 0.45}
                strokeWidth="1.4"
                strokeDasharray="3 3"
              />
              <text x="219" y="70" textAnchor="middle" fontSize="13" fill="#2F4F6F" fontFamily="ui-monospace, monospace">
                ∅
              </text>
            </g>

            <text x="190" y="74" textAnchor="end" fontSize="25" fill="#1e242b" fontFamily="'SBL Hebrew', 'Ezra SIL', Georgia, serif" fontWeight="600">
              יִשְׂבָּע
            </text>
            <text x="219" y="108" textAnchor="middle" fontSize="11" fill="#2F4F6F" fontFamily="Georgia, serif" fontStyle="italic">
              {discovered ? 'no object after "he shall see"' : 'word absent 1,100 years later'}
            </text>
            <text x="426" y="128" textAnchor="end" fontSize="12" fill="#465362" fontFamily="Georgia, serif">
              &quot;He shall see [ — ] of the travail of his soul and be satisfied&quot;
            </text>
          </svg>
        </FolioCard>
      </div>
    );
  }

  if (stop.id === 'ps-22-16') {
    const haloFill = discovered ? '#9C7327' : '#A85A32';
    return (
      <div className="mdv-folio-grid">
        <FolioCard witness={stop.witnessA}>
          <svg
            viewBox="0 0 460 165"
            className="mdv-folio-svg"
            role="img"
            aria-label="Nahal Hever Psalms 5/6HevPs reading כארו"
          >
            <SvgSurfaceDefs prefix={`${instancePrefix}-psA`} />
            <rect width="460" height="165" fill={`url(#${instancePrefix}-psA-dss-bg)`} />
            <line x1="20" y1="36" x2="440" y2="36" stroke="#8a6842" strokeOpacity="0.24" strokeWidth="1" />
            <line x1="20" y1="90" x2="440" y2="90" stroke="#8a6842" strokeOpacity="0.24" strokeWidth="1" />
            <text x="24" y="22" fontSize="10" fill="#6f4e2d" fontFamily="ui-monospace, monospace">
              5/6ḤevPs · c. 50 CE · + LXX ὤρυξαν
            </text>

            <g
              className="mdv-ink-hotspot mdv-ink-target"
              role="button"
              tabIndex={0}
              onClick={onDiscover}
              onKeyDown={handleKey(onDiscover)}
              aria-label="Tap final waw stroke in כארו (pierced)"
              data-testid="mdv-hotspot-target"
            >
              <rect
                className="mdv-ink-halo"
                x="276"
                y="45"
                width="96"
                height="42"
                rx="8"
                fill={haloFill}
                fillOpacity={discovered ? 0.24 : 0.11}
                stroke={haloFill}
                strokeOpacity={discovered ? 0.95 : 0.7}
                strokeWidth="1.8"
                strokeDasharray={discovered ? undefined : '4 3'}
              />
              <text x="360" y="75" textAnchor="end" fontSize="28" fill="#2c1d10" fontFamily="'SBL Hebrew', 'Ezra SIL', Georgia, serif" fontWeight="700">
                כאר<tspan fill="#A85A32">ו</tspan>
              </text>
            </g>

            <g
              className="mdv-ink-hotspot mdv-ink-decoy"
              role="button"
              tabIndex={0}
              onClick={onDecoy}
              onKeyDown={handleKey(onDecoy)}
              aria-label="Hebrew words ידי ורגלי (my hands and my feet)"
            >
              <rect className="mdv-ink-halo" x="112" y="48" width="148" height="36" rx="6" fill="#8a6842" fillOpacity="0" stroke="#8a6842" strokeOpacity="0" strokeWidth="1.2" />
              <text x="252" y="75" textAnchor="end" fontSize="27" fill="#2c1d10" fontFamily="'SBL Hebrew', 'Ezra SIL', Georgia, serif" fontWeight="600">
                ידי ורגלי
              </text>
            </g>

            <text x="324" y="109" textAnchor="middle" fontSize="11" fill="#7d3f1d" fontFamily="Georgia, serif" fontStyle="italic">
              {discovered ? 'long final waw (ו) → kaʼărû ("they pierced")' : 'long downstroke: waw (ו)'}
            </text>
            <text x="426" y="136" textAnchor="end" fontSize="12" fill="#5e4933" fontFamily="Georgia, serif">
              &quot;...they <tspan fontWeight="700" fill="#7d3f1d">pierced</tspan> my hands and my feet&quot;
            </text>
          </svg>
        </FolioCard>

        <FolioCard witness={stop.witnessB}>
          <svg
            viewBox="0 0 460 165"
            className="mdv-folio-svg"
            style={{ borderColor: 'rgba(47,79,111,0.28)' }}
            role="img"
            aria-label="Leningrad Codex Folio 369v reading כארי"
          >
            <SvgSurfaceDefs prefix={`${instancePrefix}-psB`} />
            <rect width="460" height="165" fill={`url(#${instancePrefix}-psB-mt-bg)`} />
            <line x1="20" y1="36" x2="440" y2="36" stroke="#2F4F6F" strokeOpacity="0.18" strokeWidth="1" />
            <line x1="20" y1="90" x2="440" y2="90" stroke="#2F4F6F" strokeOpacity="0.18" strokeWidth="1" />
            <text x="24" y="22" fontSize="10" fill="#2F4F6F" fontFamily="ui-monospace, monospace">
              LENINGRAD · FOL. 369v · MASORETIC
            </text>

            <g
              className="mdv-ink-hotspot mdv-ink-target"
              role="button"
              tabIndex={0}
              onClick={onDiscover}
              onKeyDown={handleKey(onDiscover)}
              aria-label="Compare short yod stroke in כארי (like a lion)"
            >
              <rect
                className="mdv-ink-halo"
                x="276"
                y="45"
                width="96"
                height="42"
                rx="8"
                fill="#2F4F6F"
                fillOpacity={discovered ? 0.18 : 0.07}
                stroke="#2F4F6F"
                strokeOpacity={discovered ? 0.9 : 0.45}
                strokeWidth="1.6"
                strokeDasharray={discovered ? undefined : '3 3'}
              />
              <text x="360" y="75" textAnchor="end" fontSize="28" fill="#1e242b" fontFamily="'SBL Hebrew', 'Ezra SIL', Georgia, serif" fontWeight="700">
                כָּאֲר<tspan fill="#2F4F6F">י</tspan>
              </text>
            </g>

            <text x="252" y="75" textAnchor="end" fontSize="27" fill="#1e242b" fontFamily="'SBL Hebrew', 'Ezra SIL', Georgia, serif" fontWeight="600">
              יָדַי וְרַגְלָי
            </text>
            <text x="324" y="109" textAnchor="middle" fontSize="11" fill="#2F4F6F" fontFamily="Georgia, serif" fontStyle="italic">
              {discovered ? 'short final yod (י) → kāʼărî ("like a lion")' : 'short stroke: yod (י)'}
            </text>
            <text x="426" y="136" textAnchor="end" fontSize="12" fill="#465362" fontFamily="Georgia, serif">
              &quot;...<tspan fontWeight="700" fill="#2F4F6F">like a lion</tspan> [at] my hands and my feet&quot;
            </text>
          </svg>
        </FolioCard>
      </div>
    );
  }

  if (stop.id === 'deut-32-8') {
    const haloFill = discovered ? '#9C7327' : '#4D6B53';
    return (
      <div className="mdv-folio-grid">
        <FolioCard witness={stop.witnessA}>
          <svg
            viewBox="0 0 460 165"
            className="mdv-folio-svg"
            style={{ borderColor: 'rgba(77,107,83,0.32)' }}
            role="img"
            aria-label="Qumran Deuteronomy fragment reading בני אלהים"
          >
            <SvgSurfaceDefs prefix={`${instancePrefix}-deutA`} />
            <rect width="460" height="165" fill={`url(#${instancePrefix}-deutA-dss-bg)`} />
            <line x1="20" y1="36" x2="440" y2="36" stroke="#4D6B53" strokeOpacity="0.22" strokeWidth="1" />
            <line x1="20" y1="90" x2="440" y2="90" stroke="#4D6B53" strokeOpacity="0.22" strokeWidth="1" />
            <text x="24" y="22" fontSize="10" fill="#3a5340" fontFamily="ui-monospace, monospace">
              QUMRAN 4QDeut^q / 4QDeutʲ · + LXX υἱῶν θεοῦ
            </text>

            <g
              className="mdv-ink-hotspot mdv-ink-decoy"
              role="button"
              tabIndex={0}
              onClick={onDecoy}
              onKeyDown={handleKey(onDecoy)}
              aria-label="Hebrew phrase למספר (according to the number of)"
            >
              <rect className="mdv-ink-halo" x="304" y="48" width="126" height="36" rx="6" fill="#4D6B53" fillOpacity="0" stroke="#4D6B53" strokeOpacity="0" strokeWidth="1.2" />
              <text x="424" y="74" textAnchor="end" fontSize="25" fill="#2c1d10" fontFamily="'SBL Hebrew', 'Ezra SIL', Georgia, serif" fontWeight="600">
                למספר
              </text>
            </g>

            <g
              className="mdv-ink-hotspot mdv-ink-target"
              role="button"
              tabIndex={0}
              onClick={onDiscover}
              onKeyDown={handleKey(onDiscover)}
              aria-label="Tap בני אלהים (sons of God)"
              data-testid="mdv-hotspot-target"
            >
              <rect
                className="mdv-ink-halo"
                x="116"
                y="45"
                width="174"
                height="40"
                rx="8"
                fill={haloFill}
                fillOpacity={discovered ? 0.24 : 0.12}
                stroke={haloFill}
                strokeOpacity={discovered ? 0.95 : 0.72}
                strokeWidth="1.8"
                strokeDasharray={discovered ? undefined : '4 3'}
              />
              <text
                x="203"
                y="74"
                textAnchor="middle"
                fontSize="26"
                fill={discovered ? '#2f4e37' : '#2c1d10'}
                fontFamily="'SBL Hebrew', 'Ezra SIL', Georgia, serif"
                fontWeight="700"
              >
                בני אלהים
              </text>
            </g>

            <text x="203" y="108" textAnchor="middle" fontSize="11" fill="#3a5340" fontFamily="Georgia, serif" fontStyle="italic">
              {discovered ? 'bĕnê ʼĕlōhîm — "sons of God" (Qumran + LXX)' : 'tap the closing phrase'}
            </text>
            <text x="424" y="136" textAnchor="end" fontSize="12" fill="#445242" fontFamily="Georgia, serif">
              &quot;...according to the number of the{' '}
              <tspan fontWeight="700" fill="#2f4e37">sons of God</tspan>&quot;
            </text>
          </svg>
        </FolioCard>

        <FolioCard witness={stop.witnessB}>
          <svg
            viewBox="0 0 460 165"
            className="mdv-folio-svg"
            style={{ borderColor: 'rgba(47,79,111,0.28)' }}
            role="img"
            aria-label="Leningrad Codex Folio 118v reading בני ישראל"
          >
            <SvgSurfaceDefs prefix={`${instancePrefix}-deutB`} />
            <rect width="460" height="165" fill={`url(#${instancePrefix}-deutB-mt-bg)`} />
            <line x1="20" y1="36" x2="440" y2="36" stroke="#2F4F6F" strokeOpacity="0.18" strokeWidth="1" />
            <line x1="20" y1="90" x2="440" y2="90" stroke="#2F4F6F" strokeOpacity="0.18" strokeWidth="1" />
            <text x="24" y="22" fontSize="10" fill="#2F4F6F" fontFamily="ui-monospace, monospace">
              LENINGRAD · FOL. 118v · MASORETIC
            </text>

            <text x="424" y="74" textAnchor="end" fontSize="25" fill="#1e242b" fontFamily="'SBL Hebrew', 'Ezra SIL', Georgia, serif" fontWeight="600">
              לְמִסְפַּר
            </text>

            <g
              className="mdv-ink-hotspot mdv-ink-target"
              role="button"
              tabIndex={0}
              onClick={onDiscover}
              onKeyDown={handleKey(onDiscover)}
              aria-label="Compare בני ישראל (sons of Israel)"
            >
              <rect
                className="mdv-ink-halo"
                x="116"
                y="45"
                width="174"
                height="40"
                rx="8"
                fill="#2F4F6F"
                fillOpacity={discovered ? 0.18 : 0.07}
                stroke="#2F4F6F"
                strokeOpacity={discovered ? 0.9 : 0.45}
                strokeWidth="1.6"
                strokeDasharray={discovered ? undefined : '3 3'}
              />
              <text x="203" y="74" textAnchor="middle" fontSize="26" fill="#1e242b" fontFamily="'SBL Hebrew', 'Ezra SIL', Georgia, serif" fontWeight="700">
                בְּנֵי יִשְׂרָאֵל
              </text>
            </g>

            <text x="203" y="108" textAnchor="middle" fontSize="11" fill="#2F4F6F" fontFamily="Georgia, serif" fontStyle="italic">
              {discovered ? 'bĕnê yiśrāʼēl — "sons of Israel" (later harmonization)' : 'later Masoretic phrasing'}
            </text>
            <text x="424" y="136" textAnchor="end" fontSize="12" fill="#465362" fontFamily="Georgia, serif">
              &quot;...according to the number of the{' '}
              <tspan fontWeight="700" fill="#2F4F6F">children of Israel</tspan>&quot;
            </text>
          </svg>
        </FolioCard>
      </div>
    );
  }

  if (stop.id === 'john-7-53') {
    const haloFill = discovered ? '#9C7327' : '#6E3B4B';
    return (
      <div className="mdv-folio-grid">
        <FolioCard witness={stop.witnessA}>
          <svg
            viewBox="0 0 460 175"
            className="mdv-folio-svg"
            style={{ borderColor: 'rgba(110,59,75,0.28)' }}
            role="img"
            aria-label="Codex Sinaiticus Folio 252r jumping from John 7:52 to 8:12"
          >
            <SvgSurfaceDefs prefix={`${instancePrefix}-jnA`} />
            <rect width="460" height="175" fill={`url(#${instancePrefix}-jnA-vellum-bg)`} />
            <text x="24" y="22" fontSize="10" fill="#6E3B4B" fontFamily="ui-monospace, monospace">
              CODEX SINAITICUS · FOL. 252r · SCRIPTIO CONTINUA
            </text>

            <g
              className="mdv-ink-hotspot mdv-ink-decoy"
              role="button"
              tabIndex={0}
              onClick={onDecoy}
              onKeyDown={handleKey(onDecoy)}
              aria-label="John 7:52 in Codex Sinaiticus"
            >
              <rect className="mdv-ink-halo" x="20" y="34" width="420" height="44" rx="6" fill="#6E3B4B" fillOpacity="0" stroke="#6E3B4B" strokeOpacity="0" />
              <text x="26" y="52" fontSize="14" fill="#2d2024" fontFamily="Georgia, serif" letterSpacing="0.07em">
                ΠΡΟΦΗΤΗΣΕΚΤΗΣΓΑΛΙ
              </text>
              <text x="26" y="72" fontSize="14" fill="#2d2024" fontFamily="Georgia, serif" letterSpacing="0.07em">
                ΛΑΙΑΣΟΥΚΕΓΕΙΡΕΤΑΙ·
              </text>
              <text x="434" y="72" textAnchor="end" fontSize="10" fill="#6E3B4B" fontFamily="ui-monospace, monospace">
                7:52
              </text>
            </g>

            <g
              className="mdv-ink-hotspot mdv-ink-target"
              role="button"
              tabIndex={0}
              onClick={onDiscover}
              onKeyDown={handleKey(onDiscover)}
              aria-label="Tap seam where John 7:52 jumps directly to 8:12"
              data-testid="mdv-hotspot-target"
            >
              <rect
                className="mdv-ink-halo"
                x="20"
                y="80"
                width="420"
                height="22"
                rx="5"
                fill={haloFill}
                fillOpacity={discovered ? 0.24 : 0.12}
                stroke={haloFill}
                strokeOpacity={discovered ? 0.95 : 0.72}
                strokeWidth="1.5"
                strokeDasharray={discovered ? undefined : '4 3'}
              />
              <line x1="28" y1="91" x2="290" y2="91" stroke={haloFill} strokeWidth="1.2" strokeOpacity="0.7" />
              <text x="432" y="95" textAnchor="end" fontSize="10" fontWeight="700" fill={haloFill} fontFamily="ui-monospace, monospace">
                {discovered ? '7:53–8:11 ABSENT · JUMPS TO 8:12' : 'TAP THIS LINE SEAM'}
              </text>
            </g>

            <g
              className="mdv-ink-hotspot mdv-ink-decoy"
              role="button"
              tabIndex={0}
              onClick={onDecoy}
              onKeyDown={handleKey(onDecoy)}
              aria-label="John 8:12 immediately following on the next line"
            >
              <rect className="mdv-ink-halo" x="20" y="106" width="420" height="48" rx="6" fill="#6E3B4B" fillOpacity="0" stroke="#6E3B4B" strokeOpacity="0" />
              <text x="26" y="124" fontSize="14" fill="#2d2024" fontFamily="Georgia, serif" letterSpacing="0.07em">
                ΠΑΛΙΝΟΥΝΑΥΤΟΙΣΕΛΑ
              </text>
              <text x="26" y="144" fontSize="14" fill="#2d2024" fontFamily="Georgia, serif" letterSpacing="0.07em">
                ΛΗΣΕΝΟΙΣΕΓΩΕΙΜΙΤΟΦΩΣ
              </text>
              <text x="434" y="144" textAnchor="end" fontSize="10" fill="#6E3B4B" fontFamily="ui-monospace, monospace">
                8:12
              </text>
            </g>
          </svg>
        </FolioCard>

        <FolioCard witness={stop.witnessB}>
          <svg
            viewBox="0 0 460 175"
            className="mdv-folio-svg"
            style={{ borderColor: 'rgba(47,79,111,0.28)' }}
            role="img"
            aria-label="Codex Bezae Folio 139v containing John 7:53 to 8:11"
          >
            <SvgSurfaceDefs prefix={`${instancePrefix}-jnB`} />
            <rect width="460" height="175" fill={`url(#${instancePrefix}-jnB-mt-bg)`} />
            <text x="24" y="22" fontSize="10" fill="#2F4F6F" fontFamily="ui-monospace, monospace">
              CODEX BEZAE (c. 400 CE) · EARLIEST GREEK WITNESS
            </text>

            <text x="26" y="50" fontSize="13.5" fill="#1e242b" fontFamily="Georgia, serif" letterSpacing="0.05em">
              ...ΕΚΤΗΣΓΑΛΙΛΑΙΑΣΟΥΚΕΓΕΙΡΕΤΑΙ
            </text>
            <text x="434" y="50" textAnchor="end" fontSize="10" fill="#6b6054" fontFamily="ui-monospace, monospace">
              7:52
            </text>

            <g
              className="mdv-ink-hotspot mdv-ink-target"
              role="button"
              tabIndex={0}
              onClick={onDiscover}
              onKeyDown={handleKey(onDiscover)}
              aria-label="Pericope Adulterae inserted in Codex Bezae"
            >
              <rect
                className="mdv-ink-halo"
                x="20"
                y="60"
                width="420"
                height="62"
                rx="7"
                fill="#2F4F6F"
                fillOpacity={discovered ? 0.16 : 0.07}
                stroke="#2F4F6F"
                strokeOpacity={discovered ? 0.88 : 0.45}
                strokeWidth="1.4"
                strokeDasharray={discovered ? undefined : '3 3'}
              />
              <text x="28" y="80" fontSize="13" fill="#2F4F6F" fontFamily="Georgia, serif" letterSpacing="0.04em" fontWeight="600">
                ΚΑΙΕΠΟΡΕΥΘΗΣΑΝΕΚΑΣΤΟΣΕΙΣΤΟΝ
              </text>
              <text x="28" y="98" fontSize="13" fill="#2F4F6F" fontFamily="Georgia, serif" letterSpacing="0.04em" fontWeight="600">
                ΟΙΚΟΝΑΥΤΟΥ· ΙΣΔΕΕΠΟΡΕΥΘΗ...
              </text>
              <text x="28" y="114" fontSize="10.5" fill="#465362" fontFamily="Georgia, serif" fontStyle="italic">
                + 12 verses (7:53–8:11: &quot;Neither do I condemn you...&quot;)
              </text>
            </g>

            <text x="26" y="146" fontSize="13.5" fill="#1e242b" fontFamily="Georgia, serif" letterSpacing="0.05em">
              ΠΑΛΙΝΟΥΝΑΥΤΟΙΣΕΛΑΛΗΣΕΝΟΙΣ
            </text>
            <text x="434" y="146" textAnchor="end" fontSize="10" fill="#6b6054" fontFamily="ui-monospace, monospace">
              8:12
            </text>
          </svg>
        </FolioCard>
      </div>
    );
  }

  if (stop.id === 'mark-16-9') {
    const haloFill = discovered ? '#9C7327' : '#6E3B4B';
    return (
      <div className="mdv-folio-grid">
        <FolioCard witness={stop.witnessA}>
          <svg
            viewBox="0 0 460 175"
            className="mdv-folio-svg"
            style={{ borderColor: 'rgba(110,59,75,0.28)' }}
            role="img"
            aria-label="Codex Vaticanus page 1303 ending Mark at 16:8 with blank column"
          >
            <SvgSurfaceDefs prefix={`${instancePrefix}-mkA`} />
            <rect width="460" height="175" fill={`url(#${instancePrefix}-mkA-vellum-bg)`} />
            <text x="24" y="22" fontSize="10" fill="#6E3B4B" fontFamily="ui-monospace, monospace">
              CODEX VATICANUS · P. 1303 · THREE-COLUMN LAYOUT
            </text>

            <g
              className="mdv-ink-hotspot mdv-ink-decoy"
              role="button"
              tabIndex={0}
              onClick={onDecoy}
              onKeyDown={handleKey(onDecoy)}
              aria-label="Final lines of Mark 16:8 in Vaticanus"
            >
              <rect className="mdv-ink-halo" x="20" y="34" width="132" height="122" rx="5" fill="#6E3B4B" fillOpacity="0" stroke="#6E3B4B" strokeOpacity="0.2" />
              <text x="26" y="52" fontSize="11.5" fill="#2d2024" fontFamily="Georgia, serif" letterSpacing="0.04em">
                ΟΥΔΕΝΙΟΥΔΕΝ
              </text>
              <text x="26" y="70" fontSize="11.5" fill="#2d2024" fontFamily="Georgia, serif" letterSpacing="0.04em">
                ΕΙΠΟΝ· ΕΦΟ
              </text>
              <text x="26" y="88" fontSize="11.5" fill="#2d2024" fontFamily="Georgia, serif" letterSpacing="0.04em">
                ΒΟΥΝΤΟΓΑΡ·
              </text>
              <text x="26" y="108" fontSize="10" fill="#6E3B4B" fontFamily="Georgia, serif" fontWeight="700">
                ΚΑΤΑ ΜΑΡΚΟΝ
              </text>
              <text x="26" y="124" fontSize="9.5" fill="#6b6054" fontFamily="ui-monospace, monospace">
                [ends at 16:8]
              </text>
            </g>

            <g
              className="mdv-ink-hotspot mdv-ink-target"
              role="button"
              tabIndex={0}
              onClick={onDiscover}
              onKeyDown={handleKey(onDiscover)}
              aria-label="Tap the famous blank column in Codex Vaticanus"
              data-testid="mdv-hotspot-target"
            >
              <rect
                className="mdv-ink-halo"
                x="164"
                y="34"
                width="132"
                height="122"
                rx="6"
                fill={haloFill}
                fillOpacity={discovered ? 0.2 : 0.1}
                stroke={haloFill}
                strokeOpacity={discovered ? 0.95 : 0.72}
                strokeWidth="1.8"
                strokeDasharray={discovered ? undefined : '4 3'}
              />
              <text x="230" y="86" textAnchor="middle" fontSize="11.5" fontWeight="700" fill={haloFill} fontFamily="Georgia, serif">
                {discovered ? 'Blank Column' : 'Tap Blank'}
              </text>
              <text x="230" y="104" textAnchor="middle" fontSize="10.5" fill={haloFill} fontFamily="Georgia, serif" fontStyle="italic">
                {discovered ? 'preserved empty' : 'Vellum Column'}
              </text>
            </g>

            <rect x="308" y="34" width="132" height="122" rx="5" fill="none" stroke="#6E3B4B" strokeOpacity="0.2" />
            <text x="316" y="52" fontSize="10.5" fill="#5e4a50" fontFamily="Georgia, serif" fontWeight="700">
              ΚΑΤΑ ΛΟΥΚΑΝ
            </text>
            <text x="316" y="70" fontSize="11" fill="#4f3e44" fontFamily="Georgia, serif">
              ΕΠΕΙΔΗΠΕΡ
            </text>
            <text x="316" y="88" fontSize="11" fill="#4f3e44" fontFamily="Georgia, serif">
              ΠΟΛΛΟΙ...
            </text>
            <text x="316" y="112" fontSize="9.5" fill="#6b6054" fontFamily="ui-monospace, monospace">
              Luke 1:1 starts
            </text>
            <text x="316" y="125" fontSize="9.5" fill="#6b6054" fontFamily="ui-monospace, monospace">
              in next column
            </text>
          </svg>
        </FolioCard>

        <FolioCard witness={stop.witnessB}>
          <svg
            viewBox="0 0 460 175"
            className="mdv-folio-svg"
            style={{ borderColor: 'rgba(47,79,111,0.28)' }}
            role="img"
            aria-label="Codex Alexandrinus continuing Mark 16:9 to 20"
          >
            <SvgSurfaceDefs prefix={`${instancePrefix}-mkB`} />
            <rect width="460" height="175" fill={`url(#${instancePrefix}-mkB-mt-bg)`} />
            <text x="24" y="22" fontSize="10" fill="#2F4F6F" fontFamily="ui-monospace, monospace">
              CODEX ALEXANDRINUS · c. 425 CE · LONGER ENDING
            </text>

            <text x="26" y="52" fontSize="13.5" fill="#1e242b" fontFamily="Georgia, serif" letterSpacing="0.05em">
              ...ΕΙΠΟΝΕΦΟΒΟΥΝΤΟΓΑΡ·
            </text>
            <text x="434" y="52" textAnchor="end" fontSize="10" fill="#6b6054" fontFamily="ui-monospace, monospace">
              16:8
            </text>

            <g
              className="mdv-ink-hotspot mdv-ink-target"
              role="button"
              tabIndex={0}
              onClick={onDiscover}
              onKeyDown={handleKey(onDiscover)}
              aria-label="Longer ending Mark 16:9-20 in Codex Alexandrinus"
            >
              <rect
                className="mdv-ink-halo"
                x="20"
                y="64"
                width="420"
                height="84"
                rx="7"
                fill="#2F4F6F"
                fillOpacity={discovered ? 0.16 : 0.07}
                stroke="#2F4F6F"
                strokeOpacity={discovered ? 0.88 : 0.45}
                strokeWidth="1.4"
                strokeDasharray={discovered ? undefined : '3 3'}
              />
              <text x="28" y="86" fontSize="13.5" fill="#2F4F6F" fontFamily="Georgia, serif" fontWeight="600" letterSpacing="0.04em">
                ΑΝΑΣΤΑΣΔΕΠΡΩΙΠΡΩΤΗ
              </text>
              <text x="28" y="106" fontSize="13.5" fill="#2F4F6F" fontFamily="Georgia, serif" fontWeight="600" letterSpacing="0.04em">
                ΣΑΒΒΑΤΟΥΕΦΑΝΗΠΡΩΤΟΝ
              </text>
              <text x="28" y="126" fontSize="13.5" fill="#2F4F6F" fontFamily="Georgia, serif" fontWeight="600" letterSpacing="0.04em">
                ΜΑΡΙΑΤΗΜΑΓΔΑΛΗΝΗ...
              </text>
              <text x="430" y="138" textAnchor="end" fontSize="10" fill="#2F4F6F" fontFamily="ui-monospace, monospace">
                16:9–20
              </text>
            </g>
          </svg>
        </FolioCard>
      </div>
    );
  }

  if (stop.id === 'luke-23-34') {
    const haloFill = discovered ? '#9C7327' : '#6E3B4B';
    return (
      <div className="mdv-folio-grid">
        <FolioCard witness={stop.witnessA}>
          <svg
            viewBox="0 0 460 175"
            className="mdv-folio-svg"
            style={{ borderColor: 'rgba(110,59,75,0.28)' }}
            role="img"
            aria-label="Codex Sinaiticus Folio 245v with corrector brackets around Luke 23:34a"
          >
            <SvgSurfaceDefs prefix={`${instancePrefix}-lkA`} />
            <rect width="460" height="175" fill={`url(#${instancePrefix}-lkA-vellum-bg)`} />
            <text x="24" y="22" fontSize="10" fill="#6E3B4B" fontFamily="ui-monospace, monospace">
              CODEX SINAITICUS · FOL. 245v · ORIGINAL + CORRECTORS
            </text>

            <g
              className="mdv-ink-hotspot mdv-ink-decoy"
              role="button"
              tabIndex={0}
              onClick={onDecoy}
              onKeyDown={handleKey(onDecoy)}
              aria-label="Lead-in text Ο ΔΕ ΙΗΣΟΥΣ ΕΛΕΓΕΝ"
            >
              <rect className="mdv-ink-halo" x="20" y="34" width="420" height="28" rx="5" fill="#6E3B4B" fillOpacity="0" stroke="#6E3B4B" strokeOpacity="0" />
              <text x="28" y="54" fontSize="14" fill="#2d2024" fontFamily="Georgia, serif" letterSpacing="0.06em">
                ΟΔΕ<tspan textDecoration="overline">ΙΣ</tspan>ΕΛΕΓΕΝ·
              </text>
            </g>

            <g
              className="mdv-ink-hotspot mdv-ink-target"
              role="button"
              tabIndex={0}
              onClick={onDiscover}
              onKeyDown={handleKey(onDiscover)}
              aria-label="Tap corrector brackets around Father forgive them in Sinaiticus"
              data-testid="mdv-hotspot-target"
            >
              <rect
                className="mdv-ink-halo"
                x="20"
                y="64"
                width="420"
                height="58"
                rx="8"
                fill={haloFill}
                fillOpacity={discovered ? 0.22 : 0.11}
                stroke={haloFill}
                strokeOpacity={discovered ? 0.95 : 0.72}
                strokeWidth="1.8"
                strokeDasharray={discovered ? undefined : '4 3'}
              />
              <text x="28" y="88" fontSize="18" fill="#A85A32" fontFamily="Georgia, serif" fontWeight="700">
                ⟦
              </text>
              <text x="44" y="88" fontSize="14.5" fill="#2d2024" fontFamily="Georgia, serif" letterSpacing="0.06em" fontWeight="600">
                <tspan textDecoration="overline" fill="#6E3B4B">ΠΡ</tspan>ΑΦΕΣΑΥΤΟΙΣΟΥΓΑΡ
              </text>
              <text x="44" y="109" fontSize="14.5" fill="#2d2024" fontFamily="Georgia, serif" letterSpacing="0.06em" fontWeight="600">
                ΟΙΔΑΣΙΝΤΙΠΟΙΟΥΣΙΝ
              </text>
              <text x="278" y="109" fontSize="18" fill="#A85A32" fontFamily="Georgia, serif" fontWeight="700">
                ⟧
              </text>
              <text x="430" y="109" textAnchor="end" fontSize="9.5" fill={haloFill} fontFamily="ui-monospace, monospace">
                {discovered ? 'bracketed, then restored' : 'tap brackets + ΠΡ'}
              </text>
            </g>

            <text x="28" y="148" fontSize="13.5" fill="#2d2024" fontFamily="Georgia, serif" letterSpacing="0.05em">
              ΔΙΑΜΕΡΙΖΟΜΕΝΟΙΔΕΤΑΙΜΑΤΙΑ...
            </text>
          </svg>
        </FolioCard>

        <FolioCard witness={stop.witnessB}>
          <svg
            viewBox="0 0 460 175"
            className="mdv-folio-svg"
            style={{ borderColor: 'rgba(47,79,111,0.28)' }}
            role="img"
            aria-label="Papyrus 75 and Codex Vaticanus omitting Luke 23:34a"
          >
            <SvgSurfaceDefs prefix={`${instancePrefix}-lkB`} />
            <rect width="460" height="175" fill={`url(#${instancePrefix}-lkB-mt-bg)`} />
            <text x="24" y="22" fontSize="10" fill="#2F4F6F" fontFamily="ui-monospace, monospace">
              PAPYRUS 𝔓75 (c. 200 CE) &amp; VATICANUS (p. 1347)
            </text>

            <text x="28" y="54" fontSize="14" fill="#1e242b" fontFamily="Georgia, serif" letterSpacing="0.06em">
              ...ΕΚΕΙΕΣΤΑΥΡΩΣΑΝΑΥΤΟΝ
            </text>
            <text x="434" y="54" textAnchor="end" fontSize="10" fill="#6b6054" fontFamily="ui-monospace, monospace">
              23:33
            </text>

            <g
              className="mdv-ink-hotspot mdv-ink-target"
              role="button"
              tabIndex={0}
              onClick={onDiscover}
              onKeyDown={handleKey(onDiscover)}
              aria-label="Omission of Luke 23:34a in P75 and Vaticanus"
            >
              <rect
                className="mdv-ink-halo"
                x="20"
                y="72"
                width="420"
                height="28"
                rx="6"
                fill="#2F4F6F"
                fillOpacity={discovered ? 0.15 : 0.07}
                stroke="#2F4F6F"
                strokeOpacity={discovered ? 0.88 : 0.45}
                strokeWidth="1.4"
                strokeDasharray="3 3"
              />
              <text x="230" y="90" textAnchor="middle" fontSize="11" fill="#2F4F6F" fontFamily="ui-monospace, monospace">
                ∅ &quot;Father, forgive them...&quot; absent here
              </text>
            </g>

            <text x="28" y="130" fontSize="14" fill="#1e242b" fontFamily="Georgia, serif" letterSpacing="0.06em">
              ΔΙΑΜΕΡΙΖΟΜΕΝΟΙΔΕΤΑΙΜΑΤΙΑ
            </text>
            <text x="28" y="150" fontSize="14" fill="#1e242b" fontFamily="Georgia, serif" letterSpacing="0.06em">
              ΑΥΤΟΥΕΒΑΛΟΝΚΛΗΡΟΥΣ
            </text>
            <text x="434" y="150" textAnchor="end" fontSize="10" fill="#6b6054" fontFamily="ui-monospace, monospace">
              23:34b
            </text>
          </svg>
        </FolioCard>
      </div>
    );
  }

  if (stop.id === 'rom-5-1') {
    const haloFill = discovered ? '#9C7327' : '#6E3B4B';
    return (
      <div className="mdv-folio-grid">
        <FolioCard witness={stop.witnessA}>
          <svg
            viewBox="0 0 460 165"
            className="mdv-folio-svg"
            style={{ borderColor: 'rgba(110,59,75,0.28)' }}
            role="img"
            aria-label="Codex Sinaiticus and Vaticanus reading ΕΧΩΜΕΝ"
          >
            <SvgSurfaceDefs prefix={`${instancePrefix}-romA`} />
            <rect width="460" height="165" fill={`url(#${instancePrefix}-romA-vellum-bg)`} />
            <text x="24" y="22" fontSize="10" fill="#6E3B4B" fontFamily="ui-monospace, monospace">
              SINAITICUS (262v) &amp; VATICANUS (1449)
            </text>

            <g
              className="mdv-ink-hotspot mdv-ink-decoy"
              role="button"
              tabIndex={0}
              onClick={onDecoy}
              onKeyDown={handleKey(onDecoy)}
              aria-label="Greek word ΕΙΡΗΝΗΝ (peace)"
            >
              <rect className="mdv-ink-halo" x="22" y="46" width="152" height="44" rx="6" fill="#6E3B4B" fillOpacity="0" stroke="#6E3B4B" strokeOpacity="0" />
              <text x="30" y="76" fontSize="25" fill="#2d2024" fontFamily="Georgia, serif" letterSpacing="0.06em">
                ΕΙΡΗΝΗΝ
              </text>
            </g>

            <g
              className="mdv-ink-hotspot mdv-ink-target"
              role="button"
              tabIndex={0}
              onClick={onDiscover}
              onKeyDown={handleKey(onDiscover)}
              aria-label="Tap Greek omega Ω in ΕΧΩΜΕΝ (let us have)"
              data-testid="mdv-hotspot-target"
            >
              <rect
                className="mdv-ink-halo"
                x="224"
                y="42"
                width="60"
                height="50"
                rx="8"
                fill={haloFill}
                fillOpacity={discovered ? 0.26 : 0.12}
                stroke={haloFill}
                strokeOpacity={discovered ? 0.95 : 0.72}
                strokeWidth="1.8"
                strokeDasharray={discovered ? undefined : '4 3'}
              />
              <text x="184" y="76" fontSize="26" fill="#2d2024" fontFamily="Georgia, serif" letterSpacing="0.08em" fontWeight="600">
                ΕΧ<tspan fill="#A85A32" fontWeight="700">Ω</tspan>ΜΕΝ
              </text>
            </g>

            <text x="254" y="112" textAnchor="middle" fontSize="11" fill="#6E3B4B" fontFamily="Georgia, serif" fontStyle="italic">
              {discovered ? 'omega (Ω) → echōmen ("let us have")' : 'tap the vowel Ω'}
            </text>
            <text x="28" y="138" fontSize="12" fill="#4f3e44" fontFamily="Georgia, serif">
              &quot;...<tspan fontWeight="700" fill="#6E3B4B">let us have</tspan> peace with God&quot;
            </text>
          </svg>
        </FolioCard>

        <FolioCard witness={stop.witnessB}>
          <svg
            viewBox="0 0 460 165"
            className="mdv-folio-svg"
            style={{ borderColor: 'rgba(47,79,111,0.28)' }}
            role="img"
            aria-label="Later witnesses reading ΕΧΟΜΕΝ"
          >
            <SvgSurfaceDefs prefix={`${instancePrefix}-romB`} />
            <rect width="460" height="165" fill={`url(#${instancePrefix}-romB-mt-bg)`} />
            <text x="24" y="22" fontSize="10" fill="#2F4F6F" fontFamily="ui-monospace, monospace">
              CORRECTORS &amp; MAJORITY TEXT · INDICATIVE
            </text>

            <text x="30" y="76" fontSize="25" fill="#1e242b" fontFamily="Georgia, serif" letterSpacing="0.06em">
              ΕΙΡΗΝΗΝ
            </text>

            <g
              className="mdv-ink-hotspot mdv-ink-target"
              role="button"
              tabIndex={0}
              onClick={onDiscover}
              onKeyDown={handleKey(onDiscover)}
              aria-label="Compare Greek omicron Ο in ΕΧΟΜΕΝ (we have)"
            >
              <rect
                className="mdv-ink-halo"
                x="224"
                y="42"
                width="56"
                height="50"
                rx="8"
                fill="#2F4F6F"
                fillOpacity={discovered ? 0.18 : 0.07}
                stroke="#2F4F6F"
                strokeOpacity={discovered ? 0.9 : 0.45}
                strokeWidth="1.6"
                strokeDasharray={discovered ? undefined : '3 3'}
              />
              <text x="184" y="76" fontSize="26" fill="#1e242b" fontFamily="Georgia, serif" letterSpacing="0.08em" fontWeight="600">
                ΕΧ<tspan fill="#2F4F6F" fontWeight="700">Ο</tspan>ΜΕΝ
              </text>
            </g>

            <text x="252" y="112" textAnchor="middle" fontSize="11" fill="#2F4F6F" fontFamily="Georgia, serif" fontStyle="italic">
              {discovered ? 'omicron (Ο) → echomen ("we have")' : 'short-o vowel Ο'}
            </text>
            <text x="28" y="138" fontSize="12" fill="#465362" fontFamily="Georgia, serif">
              &quot;...<tspan fontWeight="700" fill="#2F4F6F">we have</tspan> peace with God&quot;
            </text>
          </svg>
        </FolioCard>
      </div>
    );
  }

  // 1 Timothy 3:16
  const haloFill = discovered ? '#9C7327' : '#6E3B4B';
  return (
    <div className="mdv-folio-grid">
      <FolioCard witness={stop.witnessA}>
        <svg
          viewBox="0 0 460 165"
          className="mdv-folio-svg"
          style={{ borderColor: 'rgba(110,59,75,0.28)' }}
          role="img"
          aria-label="Codex Sinaiticus Folio 294v original reading ΟΣ"
        >
          <SvgSurfaceDefs prefix={`${instancePrefix}-timA`} />
          <rect width="460" height="165" fill={`url(#${instancePrefix}-timA-vellum-bg)`} />
          <text x="24" y="22" fontSize="10" fill="#6E3B4B" fontFamily="ui-monospace, monospace">
            SINAITICUS (294v*) &amp; ALEXANDRINUS* · ORIGINAL HAND
          </text>

          <g
            className="mdv-ink-hotspot mdv-ink-target"
            role="button"
            tabIndex={0}
            onClick={onDiscover}
            onKeyDown={handleKey(onDiscover)}
            aria-label="Tap original Greek ΟΣ (He who)"
            data-testid="mdv-hotspot-target"
          >
            <rect
              className="mdv-ink-halo"
              x="26"
              y="42"
              width="76"
              height="52"
              rx="8"
              fill={haloFill}
              fillOpacity={discovered ? 0.24 : 0.12}
              stroke={haloFill}
              strokeOpacity={discovered ? 0.95 : 0.72}
              strokeWidth="1.8"
              strokeDasharray={discovered ? undefined : '4 3'}
            />
            <circle cx="50" cy="68" r="13" fill="none" stroke="#2d2024" strokeWidth="3.2" />
            <text x="72" y="79" fontSize="30" fill="#2d2024" fontFamily="Georgia, serif" fontWeight="700">
              Σ
            </text>
          </g>

          <g
            className="mdv-ink-hotspot mdv-ink-decoy"
            role="button"
            tabIndex={0}
            onClick={onDecoy}
            onKeyDown={handleKey(onDecoy)}
            aria-label="Greek ΕΦΑΝΕΡΩΘΗ ΕΝ ΣΑΡΚΙ (revealed in the flesh)"
          >
            <rect className="mdv-ink-halo" x="114" y="46" width="322" height="44" rx="6" fill="#6E3B4B" fillOpacity="0" stroke="#6E3B4B" strokeOpacity="0" />
            <text x="120" y="76" fontSize="22" fill="#2d2024" fontFamily="Georgia, serif" letterSpacing="0.06em">
              ΕΦΑΝΕΡΩΘΗΕΝΣΑΡΚΙ
            </text>
          </g>

          <text x="64" y="114" textAnchor="middle" fontSize="11" fill="#6E3B4B" fontFamily="Georgia, serif" fontStyle="italic">
            {discovered ? 'open ΟΣ ("He who")' : 'original ΟΣ'}
          </text>
          <text x="28" y="140" fontSize="12" fill="#4f3e44" fontFamily="Georgia, serif">
            &quot;<tspan fontWeight="700" fill="#6E3B4B">He who</tspan> was manifested in the flesh&quot;
          </text>
        </svg>
      </FolioCard>

      <FolioCard witness={stop.witnessB}>
        <svg
          viewBox="0 0 460 165"
          className="mdv-folio-svg"
          style={{ borderColor: 'rgba(47,79,111,0.28)' }}
          role="img"
          aria-label="Later corrector turning ΟΣ into nomen sacrum ΘΣ"
        >
          <SvgSurfaceDefs prefix={`${instancePrefix}-timB`} />
          <rect width="460" height="165" fill={`url(#${instancePrefix}-timB-mt-bg)`} />
          <text x="24" y="22" fontSize="10" fill="#2F4F6F" fontFamily="ui-monospace, monospace">
            LATER CORRECTOR (אᶜ) · TWO ADDED STROKES
          </text>

          <g
            className="mdv-ink-hotspot mdv-ink-target"
            role="button"
            tabIndex={0}
            onClick={onDiscover}
            onKeyDown={handleKey(onDiscover)}
            aria-label="Tap the two added ink strokes transforming ΟΣ into ΘΣ"
          >
            <rect
              className="mdv-ink-halo"
              x="26"
              y="36"
              width="76"
              height="58"
              rx="8"
              fill="#2F4F6F"
              fillOpacity={discovered ? 0.18 : 0.1}
              stroke="#2F4F6F"
              strokeOpacity={discovered ? 0.92 : 0.68}
              strokeWidth="1.8"
              strokeDasharray={discovered ? undefined : '4 3'}
            />
            <circle cx="50" cy="68" r="13" fill="none" stroke="#1e242b" strokeWidth="3.2" />
            <line x1="41" y1="68" x2="59" y2="68" stroke="#A85A32" strokeWidth="3" strokeLinecap="round" />
            <text x="72" y="79" fontSize="30" fill="#1e242b" fontFamily="Georgia, serif" fontWeight="700">
              Σ
            </text>
            <line x1="35" y1="46" x2="91" y2="46" stroke="#A85A32" strokeWidth="2.6" strokeLinecap="round" />
          </g>

          <text x="120" y="76" fontSize="22" fill="#1e242b" fontFamily="Georgia, serif" letterSpacing="0.06em">
            ΕΦΑΝΕΡΩΘΗΕΝΣΑΡΚΙ
          </text>
          <text x="135" y="114" textAnchor="middle" fontSize="11" fill="#A85A32" fontFamily="Georgia, serif" fontStyle="italic">
            {discovered ? '+2 strokes (crossbar & overbar) → ΘΣ ("God")' : 'tap the 2 added strokes'}
          </text>
          <text x="28" y="140" fontSize="12" fill="#465362" fontFamily="Georgia, serif">
            &quot;<tspan fontWeight="700" fill="#2F4F6F">God</tspan> was manifested in the flesh&quot;
          </text>
        </svg>
      </FolioCard>
    </div>
  );
}

function DiscoveryPanels({
  stop,
  accent,
  isOpen,
  onInspectPassage,
}: {
  stop: ManuscriptTrailStop;
  accent: string;
  isOpen: boolean;
  onInspectPassage: (bookId: string, chapter: number, verse: number) => void;
}) {
  return (
    <div className={`mdv-reveal-panel ${isOpen ? 'is-open' : ''}`} aria-hidden={!isOpen}>
      <div className="mdv-reveal-inner">
        <div className="mdv-reveal-content">
          <div className="mdv-found-box">
            <div className="mdv-found-head" style={{ color: accent }}>
              <span className="mdv-folio-dot" style={{ backgroundColor: accent }} />
              <span>What Your Eyes Just Found</span>
            </div>
            <p className="mdv-found-text">{stop.foundText}</p>
          </div>

          <div>
            <div
              className="mdv-found-head"
              style={{ color: 'var(--ink-secondary)', marginBottom: 8 }}
            >
              <span>How Translations Handled It (KJV PD vs. BSB CC0)</span>
            </div>
            <div className="mdv-quotes-grid">
              <div className="mdv-quote-card">
                <div className="mdv-quote-label">{stop.kjvLabel}</div>
                <blockquote className="mdv-quote-body">
                  &ldquo;
                  <HighlightedQuote
                    fullText={stop.kjvQuote}
                    phrase={stop.kjvHighlight}
                    accentColor="#2F4F6F"
                  />
                  &rdquo;
                </blockquote>
              </div>
              <div className="mdv-quote-card">
                <div className="mdv-quote-label" style={{ color: accent }}>
                  {stop.bsbLabel}
                </div>
                <blockquote className="mdv-quote-body">
                  &ldquo;
                  <HighlightedQuote
                    fullText={stop.bsbQuote}
                    phrase={stop.bsbHighlight}
                    accentColor={accent}
                  />
                  &rdquo;
                </blockquote>
              </div>
            </div>
          </div>

          <div className="mdv-stop-actions-row">
            <button
              type="button"
              className="btn-archival btn-archival-primary"
              onClick={() => onInspectPassage(stop.bookId, stop.chapter, stop.verse)}
              data-testid={`mdv-inspect-${stop.id}`}
            >
              <BookOpen size={14} aria-hidden="true" />
              <span>Inspect Live Folio in Reader ({stop.reference}) →</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export const ManuscriptDetectiveView: React.FC<ManuscriptDetectiveViewProps> = ({
  initialTrailId = 'dss',
  initialStopIndex = 0,
  backLabel = 'Back to Atlas',
  onBack,
  onTrailStateChange,
  onInspectPassage,
}) => {
  const [mode, setMode] = useState<ReadingMode>('docent');
  const [trailId, setTrailId] = useState<TrailId>(initialTrailId);
  const [stopIndex, setStopIndex] = useState<number>(initialStopIndex);
  const [discovered, setDiscovered] = useState<Record<string, boolean>>({});
  const [decoyMessage, setDecoyMessage] = useState<string | null>(null);
  const [copiedTrailLink, setCopiedTrailLink] = useState<boolean>(false);

  useEffect(() => {
    setTrailId(initialTrailId);
    setStopIndex(initialStopIndex);
    setDecoyMessage(null);
  }, [initialTrailId, initialStopIndex]);

  const trail: ManuscriptTrail = getTrailById(trailId);
  const nextTrail = getTrailById(trail.nextTrailId);
  const isReflection = stopIndex >= trail.stops.length;
  const activeStop = !isReflection ? trail.stops[stopIndex] : null;
  const isDiscovered = activeStop ? Boolean(discovered[activeStop.id]) : false;

  useEffect(() => {
    onTrailStateChange?.(trailId, Math.min(stopIndex, Math.max(0, trail.stops.length - 1)));
  }, [trailId, stopIndex, trail.stops.length, onTrailStateChange]);

  const handleSelectTrail = (nextId: TrailId) => {
    setTrailId(nextId);
    setStopIndex(0);
    setDecoyMessage(null);
    setCopiedTrailLink(false);
  };

  const handleDiscover = (stopId: string) => {
    setDiscovered((prev) => ({ ...prev, [stopId]: true }));
    setDecoyMessage(null);
  };

  const handleCopyDeepLink = async () => {
    const safeStop = Math.min(stopIndex, Math.max(0, trail.stops.length - 1));
    const url = buildShareableDeepLinkUrl({
      kind: 'trail',
      trailId: trail.id,
      stopIndex: safeStop,
    });
    await copyTextToClipboard(url);
    setCopiedTrailLink(true);
    window.setTimeout(() => setCopiedTrailLink(false), 2000);
  };

  return (
    <section
      className="mdv-shell"
      aria-label="Manuscript Detective Variant Trails"
      data-testid="manuscript-detective-view"
    >
      <div className="mdv-topbar">
        <div className="mdv-topbar-left">
          {onBack && (
            <button
              type="button"
              className="btn-archival"
              onClick={onBack}
              data-testid="mdv-back-btn"
            >
              <ArrowLeft size={14} />
              <span>{backLabel}</span>
            </button>
          )}
          <span className="eyebrow">Guided Manuscript Discovery · 3 Museum Trails</span>
        </div>

        <div className="mdv-mode-toggle" role="group" aria-label="Trail Reading Mode">
          <button
            type="button"
            className={`mdv-mode-btn ${mode === 'docent' ? 'is-active' : ''}`}
            onClick={() => setMode('docent')}
            data-testid="mdv-mode-docent"
          >
            Docent Mode (Tap the Ink)
          </button>
          <button
            type="button"
            className={`mdv-mode-btn ${mode === 'quiet' ? 'is-active' : ''}`}
            onClick={() => setMode('quiet')}
            data-testid="mdv-mode-quiet"
          >
            Quiet Reading
          </button>
        </div>
      </div>

      <header className="mdv-intro-head">
        <span className="mdv-eyebrow">Museum Docent Variant Trails</span>
        <h2 className="mdv-title">Look closely at the ink, and let the manuscripts speak.</h2>
        <p className="mdv-subtitle">
          {mode === 'docent'
            ? 'Tap the highlighted ink in each manuscript pair — or choose "Just show me" anytime — to see how a single scroll changed our Bibles.'
            : 'Quiet Reading Mode: an unhurried, scroll-through museum essay comparing our earliest surviving manuscripts.'}
        </p>
      </header>

      <nav className="mdv-trail-tabs" aria-label="Manuscript Trails">
        {MANUSCRIPT_TRAILS.map((t) => {
          const active = t.id === trail.id;
          return (
            <button
              key={t.id}
              type="button"
              className={`mdv-trail-tab ${active ? 'is-active' : ''}`}
              style={active ? { borderColor: t.accent } : undefined}
              onClick={() => handleSelectTrail(t.id)}
              data-testid={`mdv-trail-tab-${t.id}`}
            >
              <div className="mdv-trail-tab-meta">
                <span className="mdv-trail-tab-kicker" style={{ color: t.accent }}>
                  {t.eyebrow}
                </span>
                <span className="mdv-trail-tab-dur">{t.duration}</span>
              </div>
              <div className="mdv-trail-tab-title">{t.title}</div>
            </button>
          );
        })}
      </nav>

      {mode === 'quiet' ? (
        <div className="space-y-5" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="mdv-quiet-essay-banner">
            <span className="mdv-eyebrow" style={{ color: trail.accent }}>
              Illustrated Essay · {trail.traditionLabel}
            </span>
            <h3 className="mdv-stop-title" style={{ fontSize: '1.45rem' }}>
              {trail.title}
            </h3>
            <p className="mdv-subtitle">{trail.intro}</p>
          </div>

          {trail.stops.map((stop, idx) => (
            <article key={stop.id} className="mdv-card">
              <div className="mdv-stop-header">
                <div>
                  <div className="mdv-stop-kicker" style={{ color: trail.accent }}>
                    <span>Plate {idx + 1}</span>
                    <span>·</span>
                    <span>{stop.reference}</span>
                  </div>
                  <h3 className="mdv-stop-title">{stop.title}</h3>
                </div>
              </div>

              <FolioPairSvg
                stop={stop}
                discovered
                onDiscover={() => {}}
                onDecoy={() => {}}
                instancePrefix={`quiet-${stop.id}`}
              />

              <DiscoveryPanels
                stop={stop}
                accent={trail.accent}
                isOpen
                onInspectPassage={onInspectPassage}
              />
            </article>
          ))}

          <article className="mdv-card">
            <div>
              <div className="mdv-stop-kicker" style={{ color: trail.accent }}>
                Trail {trail.number} Complete · Quiet Reflection
              </div>
              <h3 className="mdv-stop-title">{trail.title}</h3>
              <p className="mdv-subtitle" style={{ marginTop: 8 }}>
                {trail.reflection}
              </p>
            </div>
            <div className="mdv-stop-footer">
              <button
                type="button"
                className="btn-archival"
                onClick={handleCopyDeepLink}
              >
                {copiedTrailLink ? <Check size={14} /> : <Copy size={14} />}
                <span>
                  {copiedTrailLink
                    ? `Copied sources.bible/trails/${trail.id}`
                    : `Copy trail link · sources.bible/trails/${trail.id}`}
                </span>
              </button>
              <button
                type="button"
                className="btn-archival btn-archival-primary"
                style={{ backgroundColor: nextTrail.accent, borderColor: nextTrail.accent }}
                onClick={() => handleSelectTrail(nextTrail.id)}
              >
                <span>Next Trail: {nextTrail.title}</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </article>
        </div>
      ) : isReflection || !activeStop ? (
        <article className="mdv-card" data-testid="mdv-reflection-card">
          <div>
            <div className="mdv-stop-kicker" style={{ color: trail.accent }}>
              Trail {trail.number} Complete · Quiet Reflection
            </div>
            <h3 className="mdv-stop-title">{trail.title}</h3>
            <p className="mdv-subtitle" style={{ marginTop: 8 }}>
              {trail.reflection}
            </p>
          </div>

          <div className="mdv-reflection-stops">
            {trail.stops.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                className="mdv-reflection-stop-btn"
                onClick={() => {
                  setStopIndex(idx);
                  setDecoyMessage(null);
                }}
              >
                <div className="font-mono" style={{ fontSize: '0.72rem', color: trail.accent }}>
                  Stop {idx + 1} · {s.reference}
                </div>
                <div className="font-serif" style={{ fontSize: '1rem', fontWeight: 500, marginTop: 3 }}>
                  {s.title}
                </div>
              </button>
            ))}
          </div>

          <div className="mdv-stop-footer" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-archival"
              onClick={handleCopyDeepLink}
            >
              {copiedTrailLink ? <Check size={14} /> : <Copy size={14} />}
              <span>
                {copiedTrailLink
                  ? `Copied sources.bible/trails/${trail.id}`
                  : `Copy trail link · sources.bible/trails/${trail.id}`}
              </span>
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-archival"
                onClick={() => setStopIndex(0)}
              >
                Revisit Stops
              </button>
              <button
                type="button"
                className="btn-archival btn-archival-primary"
                style={{ backgroundColor: nextTrail.accent, borderColor: nextTrail.accent }}
                onClick={() => handleSelectTrail(nextTrail.id)}
              >
                <span>Next Trail: {nextTrail.title}</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </article>
      ) : (
        <article
          className={`mdv-card ${isDiscovered ? '' : 'mdv-is-undiscovered'}`}
          data-testid={`mdv-stop-${activeStop.id}`}
        >
          <div className="mdv-stop-header">
            <div>
              <div className="mdv-stop-kicker" style={{ color: trail.accent }}>
                <span>
                  Stop {stopIndex + 1} of {trail.stops.length}
                </span>
                <span>·</span>
                <span>{activeStop.reference}</span>
              </div>
              <h3 className="mdv-stop-title">{activeStop.title}</h3>
            </div>

            <div className="mdv-dots" role="navigation" aria-label="Trail stop progress">
              {trail.stops.map((s, idx) => {
                const active = idx === stopIndex;
                const done = Boolean(discovered[s.id]);
                return (
                  <button
                    key={s.id}
                    type="button"
                    className="mdv-dot-btn"
                    aria-label={`Go to stop ${idx + 1}: ${s.reference}`}
                    onClick={() => {
                      setStopIndex(idx);
                      setDecoyMessage(null);
                    }}
                  >
                    <span
                      className="mdv-dot"
                      style={{
                        width: active ? 10 : 8,
                        height: active ? 10 : 8,
                        backgroundColor: active || done ? trail.accent : 'transparent',
                        border: `1.5px solid ${active || done ? trail.accent : 'var(--ink-muted)'}`,
                        opacity: active ? 1 : done ? 0.65 : 0.45,
                      }}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mdv-prompt-bar">
            <div className="mdv-prompt-text">
              {isDiscovered ? (
                <span>
                  <strong style={{ color: trail.accent }}>Observed:</strong>{' '}
                  {activeStop.curiosityPrompt.replace('Tap ', 'Look at ')}
                </span>
              ) : (
                <span>
                  <strong style={{ color: trail.accent }}>Docent prompt:</strong>{' '}
                  {activeStop.curiosityPrompt}
                </span>
              )}
              {decoyMessage && !isDiscovered && (
                <p className="mdv-decoy-whisper">{decoyMessage}</p>
              )}
            </div>

            {!isDiscovered && (
              <button
                type="button"
                className="mdv-skip-link"
                onClick={() => handleDiscover(activeStop.id)}
                data-testid="mdv-just-show-me-btn"
              >
                Just show me
              </button>
            )}
          </div>

          <FolioPairSvg
            stop={activeStop}
            discovered={isDiscovered}
            onDiscover={() => handleDiscover(activeStop.id)}
            onDecoy={() => setDecoyMessage(activeStop.docentDecoyHint)}
            instancePrefix={`docent-${activeStop.id}`}
          />

          <DiscoveryPanels
            stop={activeStop}
            accent={trail.accent}
            isOpen={isDiscovered}
            onInspectPassage={onInspectPassage}
          />

          <div className="mdv-stop-footer">
            <button
              type="button"
              className="btn-archival"
              disabled={stopIndex === 0}
              onClick={() => {
                if (stopIndex > 0) {
                  setStopIndex(stopIndex - 1);
                  setDecoyMessage(null);
                }
              }}
            >
              <ArrowLeft size={14} />
              <span>Previous Stop</span>
            </button>

            <span className="font-mono" style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
              ● {stopIndex + 1} / {trail.stops.length}
            </span>

            <button
              type="button"
              className="btn-archival btn-archival-primary"
              style={{ backgroundColor: trail.accent, borderColor: trail.accent }}
              onClick={() => {
                setStopIndex(stopIndex + 1);
                setDecoyMessage(null);
                setCopiedTrailLink(false);
              }}
              data-testid="mdv-next-stop-btn"
            >
              <span>{stopIndex === trail.stops.length - 1 ? 'Finish Trail' : 'Next Stop'}</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </article>
      )}
    </section>
  );
};

export default ManuscriptDetectiveView;
