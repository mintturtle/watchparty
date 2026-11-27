import english from './en.json';
import persian from './fa.json';

type Language = 'en' | 'fa';

function readLanguage(): Language {
  const query = new URLSearchParams(window.location.search).get('lang');
  let preference = query;
  if (!preference) {
    try {
      preference = localStorage.getItem('roomio-language');
    } catch {
      // The landing is also available when the browser blocks local storage.
    }
  }
  return preference === 'fa' || preference === 'فارسی' ? 'fa' : 'en';
}

export const language = readLanguage();
const copy: Record<string, string> = language === 'fa' ? persian : english;

export function t(key: string): string {
  return copy[key] ?? key;
}
