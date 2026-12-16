import { usePreferences } from './usePreferences';

// Theme is now driven by preferences (dark by default). This hook is kept
// as a thin wrapper so existing components keep working.
export function useTheme() {
  const { theme, set } = usePreferences();
  return {
    theme,
    toggle: () => set('theme', theme === 'dark' ? 'light' : 'dark')
  };
}
