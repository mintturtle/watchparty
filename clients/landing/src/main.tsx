import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Landing from './Landing';
import { language, t } from './i18n';
import './styles.css';

document.documentElement.lang = language;
document.documentElement.dir = language === 'fa' || new URLSearchParams(location.search).get('dir') === 'rtl' ? 'rtl' : 'ltr';
document.querySelector('meta[name="description"]')?.setAttribute('content', t('Watch movies together with watchparty.'));

createRoot(document.getElementById('root')!).render(<StrictMode><Landing /></StrictMode>);
