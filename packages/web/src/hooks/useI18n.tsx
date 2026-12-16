import { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import en from '../i18n/en.json';
import de from '../i18n/de.json';

type Messages = Record<string, unknown>;
type LocaleDef = { code: string; name: string; messages: Messages };

// Built-in locales — English is the primary/default language.
const BUILTIN: Record<string, LocaleDef> = {
  en: { code: 'en', name: 'English', messages: en as Messages },
  de: { code: 'de', name: 'Deutsch (dummy)', messages: de as Messages }
};

const STORAGE_KEY = 'homeerp-locale';

// Custom locales uploaded by the user, persisted as JSON in localStorage.
const CUSTOM_KEY = 'homeerp-custom-locales';

function loadCustomLocales(): Record<string, LocaleDef> {
  try {
    const raw = localStorage.getItem(CUSTOM_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    const out: Record<string, LocaleDef> = {};
    for (const [code, def] of Object.entries(parsed)) {
      if (def && typeof def === 'object' && (def as LocaleDef).messages) out[code] = def as LocaleDef;
    }
    return out;
  } catch { return {}; }
}

function getInitialLocale(): string {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored && (BUILTIN[stored] || loadCustomLocales()[stored])) return stored;
  return 'en'; // English primary
}

interface I18nContextType {
  locale: string;
  setLocale: (code: string) => void;
  locales: LocaleDef[];
  addLocale: (code: string, name: string, messages: Messages) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextType | undefined>(undefined);

function lookup(messages: Messages, key: string): string | undefined {
  const parts = key.split('.');
  let cur: unknown = messages;
  for (const p of parts) {
    if (cur && typeof cur === 'object' && p in (cur as Messages)) cur = (cur as Messages)[p];
    else return undefined;
  }
  return typeof cur === 'string' ? cur : undefined;
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState(getInitialLocale);
  const [custom, setCustom] = useState<Record<string, LocaleDef>>(loadCustomLocales);

  const locales = [...Object.values(BUILTIN), ...Object.values(custom)];

  const setLocale = useCallback((code: string) => {
    localStorage.setItem(STORAGE_KEY, code);
    setLocaleState(code);
  }, []);

  const addLocale = useCallback((code: string, name: string, messages: Messages) => {
    setCustom(prev => {
      const next = { ...prev, [code]: { code, name, messages } };
      localStorage.setItem(CUSTOM_KEY, JSON.stringify(next));
      return next;
    });
    localStorage.setItem(STORAGE_KEY, code);
    setLocaleState(code);
  }, []);

  const t = useCallback((key: string, vars?: Record<string, string | number>): string => {
    const active = BUILTIN[locale] || custom[locale];
    // Fall back to English, then to the key itself
    const msg = (active && lookup(active.messages, key)) ?? lookup(BUILTIN.en.messages, key) ?? key;
    return msg.replace(/\{\{(\w+)\}\}/g, (_, k) => String(vars?.[k] ?? `{{${k}}}`));
  }, [locale, custom]);

  return (
    <I18nContext.Provider value={{ locale, setLocale, locales, addLocale, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used within I18nProvider');
  return ctx;
}
