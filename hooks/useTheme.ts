import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { Theme, ThemeState } from '../types';

const getSystemTheme = (): 'light' | 'dark' => {
  if (typeof window === 'undefined' || !window.matchMedia) return 'dark';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

const resolveTheme = (theme: Theme): 'light' | 'dark' =>
  theme === 'system' ? getSystemTheme() : theme;

/**
 * Update the meta theme-color tag to match the current theme
 * This ensures the PWA status bar matches the app background color
 */
const updateMetaThemeColor = (resolved: 'light' | 'dark') => {
  if (typeof document === 'undefined') return;

  const themeColor = resolved === 'dark' ? '#09090b' : '#ffffff';

  // Update or create the meta theme-color tag
  let metaTag = document.querySelector('meta[name="theme-color"]');
  if (metaTag) {
    metaTag.setAttribute('content', themeColor);
  } else {
    metaTag = document.createElement('meta');
    metaTag.setAttribute('name', 'theme-color');
    metaTag.setAttribute('content', themeColor);
    document.head.appendChild(metaTag);
  }
};

export const useTheme = create<ThemeState>()(
  persist(
    (set) => ({
      theme: 'dark',
      resolvedTheme: resolveTheme('dark'),
      setTheme: (theme: Theme) => {
        const resolved = resolveTheme(theme);
        document.documentElement.setAttribute('data-theme', resolved);
        updateMetaThemeColor(resolved);
        set({ theme, resolvedTheme: resolved });
      },
    }),
    {
      name: 'focus-lock-theme',
      storage: createJSONStorage(() => localStorage),
      onRehydrateStorage: () => (state) => {
        // Apply theme immediately on load
        if (state?.theme) {
          const resolved = resolveTheme(state.theme);
          document.documentElement.setAttribute('data-theme', resolved);
          updateMetaThemeColor(resolved);
        }
      },
    }
  )
);

// Keep resolved theme synchronized for any theme changes (including hydration)
useTheme.subscribe((state) => {
  const resolved = resolveTheme(state.theme);
  document.documentElement.setAttribute('data-theme', resolved);
  updateMetaThemeColor(resolved);
  // Only update if the resolved theme actually changed to prevent infinite loop
  if (state.resolvedTheme !== resolved) {
    useTheme.setState({ resolvedTheme: resolved });
  }
});

// Listen for system theme changes when user preference is set to system
if (typeof window !== 'undefined' && window.matchMedia) {
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  media.addEventListener('change', (event) => {
    const { theme } = useTheme.getState();
    if (theme === 'system') {
      const resolved = event.matches ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', resolved);
      updateMetaThemeColor(resolved);
      useTheme.setState({ resolvedTheme: resolved });
    }
  });
}

