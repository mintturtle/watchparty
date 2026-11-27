import { appOrigin, legacyOrigin } from './config';

const protocol = 'watchparty-preferences-v1';
const completeKey = 'roomio-apex-preferences-v1';
let pending: Promise<boolean> | undefined;

function importPreferences(values: Record<string, unknown>): void {
  const store = (key: string, value: string) => {
    if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
  };
  const language = values['roomio-language'];
  if (language === 'fa' || language === 'en') store('roomio-language', language);
  const mode = values['roomio-theme'];
  if (mode === 'light' || mode === 'dark') store('roomio-theme', mode);
  const color = values['roomio-theme-color'];
  if (typeof color === 'string' && /^[a-z-]{1,32}$/.test(color)) store('roomio-theme-color', color);
  if (values['roomio-backend-session-v1'] === '1') store('roomio-backend-session-v1', '1');
  // Only rooms saved after the backend-owned identity cutover belong to this account system.
  if (values['roomio-auth-format'] !== 'backend-v1') return;
  store('roomio-auth-format', 'backend-v1');
  const oldCode = values['roomio-last-owned-code'];
  if (typeof oldCode === 'string' && /^[0-9A-Z]{8}$/.test(oldCode)) store('roomio-last-owned-code', oldCode);
  const room = values['roomio-last-room'];
  if (typeof room !== 'string' || room.length > 4096) return;
  let saved;
  try { saved = JSON.parse(room); } catch { return; }
  if (saved && typeof saved.identityId === 'string' && saved.identityId.length <= 128 &&
      typeof saved.code === 'string' && /^[0-9A-Z]{8}$/.test(saved.code) &&
      typeof saved.title === 'string' && saved.title.length <= 512) {
    store('roomio-last-room', JSON.stringify({ identityId: saved.identityId, code: saved.code, title: saved.title }));
  }
}

/** Credentials remain on the API origin. The hidden frame returns only browser preferences. */
export async function restoreOriginPreferences(): Promise<boolean> {
  if (typeof window === 'undefined' || location.origin !== appOrigin) return true;
  try { if (localStorage.getItem(completeKey) === '1') return true; } catch { return false; }
  if (pending) return pending;
  pending = new Promise<boolean>(resolve => {
    const frame = document.createElement('iframe');
    frame.hidden = true;
    frame.referrerPolicy = 'no-referrer';
    frame.title = 'watchparty';
    const finish = (success: boolean) => {
      window.clearTimeout(timer);
      window.removeEventListener('message', receive);
      frame.remove();
      resolve(success);
    };
    const receive = (event: MessageEvent) => {
      if (event.source !== frame.contentWindow || event.origin !== legacyOrigin || event.data?.type !== protocol) return;
      const values = event.data.values;
      if (!values || typeof values !== 'object' || Array.isArray(values)) return finish(false);
      try {
        importPreferences(values);
        localStorage.setItem(completeKey, '1');
        finish(true);
      } catch { finish(false); }
    };
    const timer = window.setTimeout(() => finish(false), 4500);
    window.addEventListener('message', receive);
    frame.onload = () => frame.contentWindow?.postMessage(protocol, legacyOrigin);
    frame.onerror = () => finish(false);
    frame.src = legacyOrigin + '/assets/restore-app-v1.html';
    document.body.append(frame);
  }).finally(() => { pending = undefined; });
  return pending;
}
