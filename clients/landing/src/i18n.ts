import { createContext, useContext } from 'react';
import english from './en.json';
import persian from './fa.json';

export type Language = 'en' | 'fa';
export const Locale = createContext<Language>('en');

export function useLandingCopy() {
  const language = useContext(Locale);
  const copy: Record<string, string> = language === 'fa' ? persian : english;
  return { language, t: (key: string) => copy[key] ?? key };
}
