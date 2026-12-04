import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import en from './en.json';
import es from './es.json';
import fr from './fr.json';

export const LANGS = { en, es, fr };
export const LANG_CODES = ['en', 'es', 'fr'];
const KEY = 'pp_lang';

function lookup(dict, key) {
  return key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), dict);
}

/** Translate `key` with {var} interpolation; falls back to English, then the key. */
export function translate(lang, key, vars) {
  let v = lookup(LANGS[lang], key);
  if (v === undefined) v = lookup(en, key);
  if (v === undefined) return key;
  if (typeof v !== 'string' || !vars) return v;
  return v.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
}

function initialLang() {
  try {
    // ?lang=es (links from the SEO pages) wins and is remembered.
    const q = new URLSearchParams(window.location.search).get('lang');
    if (LANG_CODES.includes(q)) { localStorage.setItem(KEY, q); return q; }
  } catch { /* ignore */ }
  try {
    const saved = localStorage.getItem(KEY);
    if (LANG_CODES.includes(saved)) return saved;
  } catch { /* ignore */ }
  // First visit: the language of the visitor's phone/computer if we have it
  // (a Spanish phone in Mexico opens in Spanish), otherwise English.
  try {
    for (const l of navigator.languages || [navigator.language]) {
      const code = String(l || '').slice(0, 2).toLowerCase();
      if (LANG_CODES.includes(code)) return code;
    }
  } catch { /* ignore */ }
  return 'en';
}

const Ctx = createContext(null);

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(initialLang);
  const setLang = useCallback((l) => {
    setLangState(l);
    try { localStorage.setItem(KEY, l); } catch { /* ignore */ }
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = translate(lang, 'meta.title');
    const d = document.querySelector('meta[name="description"]');
    if (d) d.setAttribute('content', translate(lang, 'meta.description'));
  }, [lang]);
  const t = useCallback((key, vars) => translate(lang, key, vars), [lang]);
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n() {
  return useContext(Ctx);
}
