import { createContext, useContext, useEffect, useState, ReactNode } from 'react';

// Every user-facing customization lives here, persisted to localStorage.
export interface Preferences {
  theme: 'dark' | 'light';
  locale: string;
  itemsPerPage: number;
  compactMode: boolean;
  showAvatars: boolean;
  dateFormat: 'iso' | 'de' | 'us';
  confirmDeletes: boolean;
}

const DEFAULTS: Preferences = {
  theme: 'dark', // dark by default
  locale: 'en',  // English primary
  itemsPerPage: 20,
  compactMode: false,
  showAvatars: true,
  dateFormat: 'de',
  confirmDeletes: true
};

const STORAGE_KEY = 'homeerp-prefs';

function load(): Preferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return DEFAULTS;
}

interface PrefsContextType extends Preferences {
  set: <K extends keyof Preferences>(key: K, value: Preferences[K]) => void;
  reset: () => void;
}

const PrefsContext = createContext<PrefsContextType | undefined>(undefined);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Preferences>(load);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    document.documentElement.dataset.theme = prefs.theme;
    document.documentElement.dataset.compact = prefs.compactMode ? 'true' : 'false';
  }, [prefs]);

  const set = <K extends keyof Preferences>(key: K, value: Preferences[K]) =>
    setPrefs(p => ({ ...p, [key]: value }));

  const reset = () => setPrefs(DEFAULTS);

  return <PrefsContext.Provider value={{ ...prefs, set, reset }}>{children}</PrefsContext.Provider>;
}

export function usePreferences() {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error('usePreferences must be used within PreferencesProvider');
  return ctx;
}

// Format a date according to the user's preference
export function formatDate(iso: string | null | undefined, fmt: Preferences['dateFormat']): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  switch (fmt) {
    case 'iso': return d.toISOString().slice(0, 10);
    case 'us': return d.toLocaleDateString('en-US');
    case 'de':
    default: return d.toLocaleString('de-AT');
  }
}
