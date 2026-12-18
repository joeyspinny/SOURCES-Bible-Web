import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import dictionaries from './strings';

export type Lang = 'en' | 'es';

const STORAGE_KEY = 'sb.lang';

function readStoredLang(): Lang {
  try {
    const v = window.localStorage.getItem(STORAGE_KEY);
    if (v === 'en' || v === 'es') return v;
  } catch {
    /* ignore */
  }
  return 'es';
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
    if (typeof document !== 'undefined') document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => setLangState(l), []);
  const t = useCallback((key: string, vars?: Vars) => translate(lang, key, vars), [lang]);
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
