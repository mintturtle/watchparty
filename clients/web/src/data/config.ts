export const appOrigin = 'https://app.watchparty.top';
export const legacyOrigin = 'https://watchparty.top';
const productionApp = typeof location !== 'undefined' && location.origin === appOrigin;

// The original API host owns the durable, host-only browser session cookie.
export const backendUrl = (import.meta.env.VITE_BACKEND_URL || (productionApp ? legacyOrigin : '')).replace(/\/$/, '');
export const publicLinkOrigin = productionApp ? legacyOrigin : '';
