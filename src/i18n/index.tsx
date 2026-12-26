import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import dictionaries from './strings';

export type Lang = 'en' | 'es';

const STORAGE_KEY = 'sb.lang';

function parseLangParam(): Lang | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = new URLSearchParams(window.location.search).get('lang')?.trim().toLowerCase();
    if (raw === 'en' || raw === 'es') return raw;
  } catch {
    /* ignore */
  }
  return null;
}

function detectBrowserLang(): Lang {
  try {
    if (typeof navigator !== 'undefined') {
      const candidates = Array.isArray(navigator.languages) && navigator.languages.length > 0
        ? navigator.languages
        : navigator.language
          ? [navigator.language]
          : [];
      const primary = (candidates[0] || '').toLowerCase();
      if (primary === 'es' || primary.startsWith('es-')) return 'es';
    }
  } catch {
    /* ignore */
  }
  return 'en';
}

function readStoredLang(): Lang {
  const fromUrl = parseLangParam();
  if (fromUrl) return fromUrl;
  try {
    const v = window.localStorage.getItem(STORAGE_KEY);
    if (v === 'en' || v === 'es') return v;
  } catch {
    /* ignore */
  }
  try {
    const v = window.sessionStorage.getItem(STORAGE_KEY);
    if (v === 'en' || v === 'es') return v;
  } catch {
    /* ignore */
  }
  return detectBrowserLang();
}

type Vars = Record<string, string | number>;

interface LanguageContextValue {
  lang: Lang;
  setLang(l: Lang): void;
  t(key: string, vars?: Vars): string;
}

function interpolate(s: string, vars?: Vars): string {
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

function translate(lang: Lang, key: string, vars?: Vars): string {
  const s = dictionaries[lang]?.[key] ?? dictionaries.en[key] ?? key;
  return interpolate(s, vars);
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'en',
  setLang: () => {},
  t: (key, vars) => translate('en', key, vars),
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(readStoredLang);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* ignore */
    }
    try {
      window.sessionStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* ignore */
    }
    if (typeof document !== 'undefined') document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      window.localStorage.setItem(STORAGE_KEY, l);
    } catch {
      /* ignore */
    }
    try {
      window.sessionStorage.setItem(STORAGE_KEY, l);
    } catch {
      /* ignore */
    }
    try {
      if (typeof window !== 'undefined' && window.history?.replaceState) {
        const url = new URL(window.location.href);
        if (url.searchParams.has('lang')) {
          url.searchParams.set('lang', l);
          window.history.replaceState(null, '', url.toString());
        }
      }
    } catch {
      /* ignore */
    }
  }, []);
  const t = useCallback((key: string, vars?: Vars) => translate(lang, key, vars), [lang]);
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
