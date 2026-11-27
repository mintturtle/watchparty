import { createRoot, hydrateRoot } from 'react-dom/client';
import Landing from './Landing';
import './styles.css';

const query = new URLSearchParams(location.search);
const explicit = query.get('lang');
const persianPage = location.pathname.startsWith('/fa/');
let preference = explicit;
if (!preference && !persianPage) {
  try {
    preference = localStorage.getItem('roomio-language');
  } catch {
    // Storage may be disabled.
  }
}
const language = preference ? (['fa', 'فارسی'].includes(preference) ? 'fa' : 'en') : (persianPage ? 'fa' : 'en');
if ((language === 'fa') !== persianPage) {
  const destination = new URL(location.href);
  destination.pathname = language === 'fa' ? '/fa/' : '/';
  if (language === 'fa') destination.searchParams.delete('lang');
  location.replace(destination);
} else {
  document.documentElement.lang = language;
  document.documentElement.dir = language === 'fa' || query.get('dir') === 'rtl' ? 'rtl' : 'ltr';
  const root = document.getElementById('root')!;
  const page = <Landing language={language} />;
  if (root.hasChildNodes()) hydrateRoot(root, page);
  else createRoot(root).render(page);
}
