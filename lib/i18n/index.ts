import { en } from './en';
import { nl } from './nl';
import { Locale } from '../../types';

export const translations = {
  en,
  nl,
} as const;

export function getTranslation(locale: Locale) {
  return translations[locale];
}

