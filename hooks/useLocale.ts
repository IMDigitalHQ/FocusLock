import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { Locale, LocaleState } from '../types';
import { getTranslation } from '../lib/i18n';

interface LocaleStoreState extends LocaleState {
  t: ReturnType<typeof getTranslation>;
}

export const useLocale = create<LocaleStoreState>()(
  persist(
    (set, get) => ({
      locale: 'en',
      t: getTranslation('en'),
      setLocale: (locale: Locale) => {
        set({ locale, t: getTranslation(locale) });
      },
    }),
    {
      name: 'focus-lock-locale',
      storage: createJSONStorage(() => localStorage),
      onRehydrateStorage: () => (state) => {
        // Update translation after rehydration
        if (state) {
          state.t = getTranslation(state.locale);
        }
      },
    }
  )
);

