import { expect, test } from '@playwright/test';

const apex = 'https://watchparty.top';
const app = 'https://app.watchparty.top';

// Both HTTPS origins are intercepted; script/bridge bytes come from the local Vite server.
// Keep the browser's real same-origin storage and host-only cookie handling in the test.
for (const scenario of [
  { name: 'returning guest', returning: true, hasCookie: true, readable: true, result: 'owner' },
  { name: 'returning guest with a missing cookie', returning: true, hasCookie: false, readable: true, result: 'UNAUTHENTICATED' },
  { name: 'fresh guest', returning: false, hasCookie: false, readable: true, result: 'new-guest' },
  { name: 'unavailable origin storage', returning: true, hasCookie: false, readable: false, result: 'AUTH_UNAVAILABLE' },
]) {
  test(`domain split handles ${scenario.name}`, async ({ context, page, baseURL }) => {
    let signups = 0;
    const local = new URL(baseURL!);
    await context.routeWebSocket('**/*', socket => socket.close());
    await context.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (![app, apex].includes(url.origin)) return route.abort();
      if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' });
      if (url.pathname.startsWith('/v1/')) {
        expect(url.origin).toBe(apex);
        const headers = { 'Access-Control-Allow-Origin': app, 'Access-Control-Allow-Credentials': 'true', 'Access-Control-Allow-Headers': 'Content-Type, X-Roomio-Client' };
        if (route.request().method() === 'OPTIONS') return route.fulfill({ headers, status: 204 });
        const create = url.pathname === '/v1/guest-sessions' && route.request().method() === 'POST';
        if (create) signups++;
        const cookie = await route.request().headerValue('cookie');
        return create || cookie?.includes('__Host-roomio-refresh=fixture')
          ? route.fulfill({ headers, json: { identity: { id: create ? 'new-guest' : 'owner', name: 'Guest', avatar: 'comet', language: 'fa' }, accessToken: 'fixture-access', accessExpiresAt: new Date(Date.now() + 600000).toISOString(), refreshExpiresAt: new Date(Date.now() + 86400000).toISOString() } })
          : route.fulfill({ headers, status: 401, json: { code: 'UNAUTHENTICATED' } });
      }
      const response = await route.fetch({ url: new URL(url.pathname + url.search, local.origin).href });
      return route.fulfill({ response });
    });
    if (!scenario.readable) await context.addInitScript(() => {
      if (location.origin === 'https://watchparty.top' && parent !== window) {
        Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Storage denied', 'SecurityError'); } });
      }
    });
    if (scenario.hasCookie) await context.addCookies([{ url: apex, name: '__Host-roomio-refresh', value: 'fixture', secure: true, httpOnly: true, sameSite: 'Strict' }]);
    await page.goto(apex);
    if (scenario.returning) await page.evaluate(() => {
      localStorage.setItem('roomio-auth-format', 'backend-v1');
      localStorage.setItem('roomio-backend-session-v1', '1');
      localStorage.setItem('roomio-last-room', JSON.stringify({ identityId: 'owner', code: 'ABCD2345', title: 'Movie night' }));
      localStorage.setItem('roomio-theme', 'dark');
      localStorage.setItem('roomio-language', 'fa');
      localStorage.setItem('unrelated-key', 'private');
    });
    await page.goto(app);
    const result = await page.evaluate(async () => {
      const { restoreOriginPreferences } = await import('/src/data/originMigration.ts');
      const { ensureSession } = await import('/src/data/auth.ts');
      const restored = await restoreOriginPreferences();
      let identity;
      try { identity = (await ensureSession()).identity.id; } catch (error) { identity = (error as { code: string }).code; }
      return { restored, identity, title: JSON.parse(localStorage.getItem('roomio-last-room') || 'null')?.title ?? null,
        theme: localStorage.getItem('roomio-theme'), language: localStorage.getItem('roomio-language'),
        unrelated: localStorage.getItem('unrelated-key') };
    });
    const migrated = scenario.returning && scenario.readable;
    expect(result).toEqual({ restored: scenario.readable, identity: scenario.result, title: migrated ? 'Movie night' : null,
      theme: migrated ? 'dark' : null, language: migrated ? 'fa' : null, unrelated: null });
    expect(signups).toBe(scenario.result === 'new-guest' ? 1 : 0);
  });
}
