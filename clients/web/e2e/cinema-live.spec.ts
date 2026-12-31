import { readFile } from 'node:fs/promises';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true });
const selectLocal = async (p: Page, name: string) => {
  const picker = p.waitForEvent('filechooser');
  await button(p, name).click();
  await (await picker).setFiles('e2e/fixtures/player-mkv/sync-long.mp4');
};

// Observe only the actual movement and public showing state. This keeps the
// test independent of React internals, frame rate and the speed of rendering.
function observe(p: Page) {
  type Point = { x: number; z: number };
  let position: Point | undefined;
  let ghost = false;
  p.on('websocket', socket => {
    socket.on('framesent', ({ payload }) => {
      if (typeof payload !== 'string') return;
      const i = payload.indexOf('["cinema.move",');
      if (i >= 0) position = JSON.parse(payload.slice(i))[1];
    });
    socket.on('framereceived', ({ payload }) => {
      if (typeof payload !== 'string') return;
      const i = payload.indexOf('["cinema.state",');
      if (i < 0) return;
      const state = JSON.parse(payload.slice(i))[1];
      ghost = state.actors.some(
        (a: { view: string; seat: number }) => a.view === 'classic' && a.seat >= 0 && a.seat < 8
      );
    });
  });
  const walk = async (keys: string, done: (point: Point) => boolean) => {
    const held = keys.split(' ');
    for (const key of held) await p.keyboard.down(key);
    try {
      await expect
        .poll(() => !!position && done(position), { timeout: 24000, intervals: [15, 20] })
        .toBe(true);
    } catch (error) {
      throw new Error('Movement stopped at ' + JSON.stringify(position), { cause: error });
    } finally {
      for (const key of held) await p.keyboard.up(key);
    }
    // Allow the next 10 Hz movement packet to arrive before changing direction.
    await p.waitForTimeout(145);
  };
  const center = async () => {
    // When a slow renderer releases a key a fraction of a second later,
    // take short steps back towards the center of the marked aisle.
    for (let i = 0; position && Math.abs(position.x) > 0.29 && i < 8; i++) {
      const dx = position.x;
      await p.keyboard.press(dx > 0 ? 'a' : 'd', { delay: Math.max(50, Math.min(290, Math.abs(dx) * 210)) });
      await p.waitForTimeout(220);
    }
  };
  return { walk, center, hasGhost: () => ghost };
}

test('one continuous film through the box office, seating, recovery, Focus and Classic', async ({
  browser,
}) => {
  test.skip(process.env.WATCHPARTY_CINEMA_E2E !== '1', 'Requires WebGL 2 and a disposable local service.');
  test.setTimeout(280000);
  const contexts: BrowserContext[] = [];
  const pageErrors: string[] = [];
  const open = async () => {
    const ctx = await browser.newContext({
      viewport: { width: 1136, height: 704 },
      permissions: ['microphone'],
    });
    contexts.push(ctx);
    const p = await ctx.newPage();
    p.on('pageerror', e => pageErrors.push(e.name));
    let cinemaDownloaded = false;
    p.on('request', request => {
      if (/CinemaView|miniatures.*\.glb|rapier3d/.test(request.url())) cinemaDownloaded = true;
    });
    return { p, hasCinema: () => cinemaDownloaded };
  };
  try {
    const owner = await open(),
      guest = await open();
    const p = owner.p,
      classic = guest.p;
    const { walk, center, hasGhost } = observe(p);
    const stage = p.locator('.cinema-stage');
    const press = (key: string) => p.keyboard.press(key);
    const playhead = (page: Page) => page.locator('video:not([hidden])').first();
    await p.goto('/?lang=en');
    await button(p, 'Start a party').click();
    await button(p, 'Start the party').click();
    await expect(button(p, 'Enter 3D cinema')).toBeEnabled();
    const code = await p.evaluate(() => sessionStorage.getItem('roomio-active-code'));
    expect(owner.hasCinema()).toBe(false);
    await button(p, 'Enter 3D cinema').click();
    await expect(stage).toHaveAttribute('data-place', 'outside', { timeout: 32000 });
    expect(owner.hasCinema()).toBe(true);
    await classic.goto('/?lang=en&invite=' + code);
    await button(classic, 'Join party').click();
    await expect(button(classic, 'Enter 3D cinema')).toBeEnabled();
    await expect.poll(hasGhost, { timeout: 10000 }).toBe(true);
    await button(p, 'Choose video').click();
    await selectLocal(p, 'Local file');
    await expect(stage).toHaveAttribute('data-phase', 'countdown', { timeout: 15000 });
    const countdown = Date.now();
    await selectLocal(classic, 'Choose file');
    await expect(p.locator('.cv-show')).toContainText('Starts in');
    await expect
      .poll(() => playhead(classic).evaluate((v: HTMLVideoElement) => v.readyState))
      .toBeGreaterThan(0);
    const video = await playhead(p).elementHandle();
    await walk('w a', m => m.x <= -3.13);
    await walk('w', m => m.z <= 14.28);
    await expect(p.locator('.cv-action')).toContainText('Buy ticket');
    await press('e');
    await expect(p.locator('.cv-ticket')).toHaveClass(/has-ticket/);
    await expect(p.locator('.cv-pass .cv-price')).toHaveText('20');
    await walk('d', m => m.x >= -0.2);
    await walk('w', m => m.z <= 5.55);
    await walk('a', m => m.x <= -2.72);
    await press('e');
    const orders = p.locator('.cv-order');
    await orders.first().click();
    await expect(orders.first()).toContainText('Full');
    await orders.last().click();
    await expect(orders.last()).toContainText('Full');
    await button(p, 'Done').click();
    await expect(p.locator('.cv-pass .cv-price')).toHaveText('13');
    await press('q');
    await expect(button(p, 'Select soda')).toContainText('4');
    await walk('d', m => m.x >= 4.5);
    await press('e');
    await button(p, 'Next Character').click();
    await button(p, 'Next Accessory').click();
    await button(p, 'Violet').click();
    await button(p, 'Save look').click();
    await expect(stage).toHaveAttribute('data-panel', 'none');
    await walk('a', m => m.x <= 0.18);
    await walk('w', m => m.z <= 1.55);
    await expect(p.locator('.cv-action')).toContainText('Scan ticket');
    await press('e');
    await expect(p.locator('.cv-hint')).toContainText('Walk into the auditorium');
    await center();
    await walk('w', m => m.z <= -7.02);
    await expect(p.locator('.cv-action')).toContainText('Sit in');
    await press('e');
    await expect(stage).toHaveAttribute('data-view', 'seated');
    // Classic automatically aligns the selected copy on first admission.
    // Once admitted, use its real controls and keep it paused off the cinema clock.
    const seek = classic.getByRole('slider', { name: 'Playback position', exact: true });
    await expect(seek).toBeEnabled();
    await seek.fill('31');
    await expect
      .poll(() => playhead(classic).evaluate((v: HTMLVideoElement) => v.currentTime))
      .toBeCloseTo(31, 1);
    await expect.poll(() => playhead(classic).evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
    await press('r');
    await expect(stage).toHaveAttribute('data-panel', 'reactions');
    await press('2');
    await press('t');
    await p.locator('#party-chat-draft').fill('See you by the projector');
    await p.locator('#party-chat-draft').press('Control+Enter');
    await expect(classic.getByText('See you by the projector', { exact: true }).first()).toBeVisible({
      timeout: 8000,
    });
    await press('Escape');
    await expect(stage).toHaveAttribute('data-panel', 'none');
    const lost = await p.locator('.cv-world').evaluate((canvas: HTMLCanvasElement) => {
      const ext = canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context');
      if (!ext) return false;
      ext.loseContext();
      setTimeout(() => ext.restoreContext(), 650);
      return true;
    });
    if (lost) await expect(p.locator('.cv-notices')).toContainText('Graphics restored', { timeout: 12000 });
    await p.context().setOffline(true);
    await expect(p.locator('.cv-notices')).toContainText('Reconnecting', { timeout: 17000 });
    await p.context().setOffline(false);
    await expect(p.locator('.cv-notices')).toContainText('Back online', { timeout: 22000 });
    await expect(stage).toHaveAttribute('data-view', 'seated');
    await expect(stage).toHaveAttribute('data-phase', 'playing', { timeout: 137000 });
    expect(Date.now() - countdown).toBeGreaterThan(115000);
    await expect
      .poll(() => playhead(p).evaluate((v: HTMLVideoElement) => !v.paused && v.currentTime > 0.1))
      .toBe(true);
    await press('f');
    await expect(stage).toHaveAttribute('data-view', 'focus');
    await expect(p.getByRole('slider', { name: 'Playback position' })).toHaveCount(0);
    await playhead(p).evaluate((v: HTMLVideoElement) => {
      v.currentTime = 47;
    });
    await expect
      .poll(() => playhead(p).evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 15000 })
      .toBeLessThan(30);
    await press('Escape');
    await expect(stage).toHaveAttribute('data-view', 'seated');
    await expect
      .poll(() =>
        playhead(classic).evaluate((v: HTMLVideoElement) => v.paused && Math.abs(v.currentTime - 31) < 0.25)
      )
      .toBe(true);

    expect(guest.hasCinema()).toBe(false);
    await p.mouse.move(50, 50);
    await button(p, 'Back to Classic').click();
    await expect(stage).toHaveCount(0);
    expect(await video?.evaluate(v => v.isConnected)).toBe(true);
    await button(p, 'Pause').click();
    await expect.poll(() => playhead(p).evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
    await button(p, 'Play').click();
    await expect.poll(() => playhead(p).evaluate((v: HTMLVideoElement) => !v.paused)).toBe(true);
    await button(p, 'Enter 3D cinema').click();
    await expect(stage).toHaveAttribute('data-place', 'outside', { timeout: 18000 });
    await expect(stage).toHaveAttribute('data-phase', 'playing');
    await expect(p.locator('.cv-ticket')).toHaveClass(/has-ticket/);
    await expect(p.locator('.cv-pass .cv-price')).toHaveText('13');
    expect(pageErrors).toEqual([]);
  } finally {
    await Promise.all(contexts.map(c => c.close()));
  }
});

test('a WebGL failure leaves the same Classic player, party and controls running', async ({ page }) => {
  test.skip(process.env.WATCHPARTY_CINEMA_E2E !== '1', 'Requires a disposable local service.');
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.name));
  await page.goto('/?lang=en');
  await button(page, 'Start a party').click();
  await button(page, 'Start the party').click();
  await selectLocal(page, 'Choose file');
  await button(page, 'Play video').click();
  const element = await page.locator('video:not([hidden])').first().elementHandle();
  expect(element).not.toBeNull();
  const playback = () =>
    element!.evaluate((video: HTMLVideoElement) => ({
      position: video.currentTime,
      playing: video.isConnected && !video.paused,
      muted: video.muted,
      room: sessionStorage.getItem('roomio-active-code'),
    }));
  await expect.poll(async () => (await playback()).position).toBeGreaterThan(0.1);
  const before = await playback();
  // Deny only the game canvas, after the Classic decoder, controls and room
  // are live. No production feature switch or simulated backend is involved.
  await page.evaluate(() => {
    const canvas = HTMLCanvasElement.prototype;
    canvas.getContext = new Proxy(canvas.getContext, {
      apply(target, self, args) {
        if (self.classList.contains('cv-world') && /webgl/.test(args[0])) return null;
        return Reflect.apply(target, self, args);
      },
    });
  });
  await button(page, 'Enter 3D cinema').click();
  await expect(
    page.getByText('Couldn’t open 3D. You’re still in the party.', { exact: true }).first()
  ).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.cinema-stage,.cinema-loading,.cinema-on')).toHaveCount(0);
  await expect(button(page, 'Enter 3D cinema')).toBeEnabled();
  const after = await playback();
  expect(after.room).toBe(before.room);
  expect(after.muted).toBe(before.muted);
  expect(after.playing).toBe(true);
  expect(after.position).toBeGreaterThan(before.position);
  await button(page, 'Pause').click();
  await expect.poll(async () => (await playback()).playing).toBe(false);
  await page.getByRole('slider', { name: 'Playback position', exact: true }).fill('24');
  await expect.poll(async () => (await playback()).position).toBeCloseTo(24, 1);
  await button(page, 'Play').click();
  await expect.poll(async () => (await playback()).playing).toBe(true);
  expect(errors).toEqual([]);
});

test('a mid-film cinema samples Classic at zero, then runs independently until the owner confirms the end', async ({
  browser,
}) => {
  test.skip(process.env.WATCHPARTY_CINEMA_E2E !== '1', 'Requires WebGL 2 and a disposable local service.');
  test.setTimeout(235000);
  const media = await readFile('e2e/fixtures/player-mkv/sync-long.mp4');
  const url = 'https://media.example.test/cinema-countdown.mp4';
  const contexts = await Promise.all([browser.newContext(), browser.newContext()]);
  try {
    const errors: string[] = [];
    const [owner, viewer] = await Promise.all(
      contexts.map(async context => {
        // Exercise the HTTP player and range seeking entirely with a local fixture.
        await context.route(url, route => {
          const range = /bytes=(\d+)-(\d*)/.exec(route.request().headers().range || '');
          const start = Number(range?.[1] || 0);
          const end = range?.[2] ? Math.min(Number(range[2]), media.length - 1) : media.length - 1;
          return route.fulfill({
            status: range ? 206 : 200,
            contentType: 'video/mp4',
            headers: {
              'access-control-allow-origin': '*',
              'content-length': String(end - start + 1),
              'accept-ranges': 'bytes',
              ...(range ? { 'content-range': 'bytes ' + start + '-' + end + '/' + media.length } : {}),
            },
            body: media.subarray(start, end + 1),
          });
        });
        const page = await context.newPage();
        page.on('pageerror', error => errors.push(error.name));
        return page;
      })
    );
    await owner.goto('/?lang=en');
    await button(owner, 'Start a party').click();
    await button(owner, 'Start the party').click();
    await expect(button(owner, 'Enter 3D cinema')).toBeEnabled();
    const code = await owner.evaluate(() => sessionStorage.getItem('roomio-active-code'));
    await viewer.goto('/?lang=en&invite=' + code);
    await button(viewer, 'Join party').click();
    await expect(button(viewer, 'Enter 3D cinema')).toBeEnabled();
    const position = (page: Page) =>
      page
        .locator('video:not([hidden])')
        .first()
        .evaluate((v: HTMLVideoElement) => v.currentTime);
    const seek = owner.getByRole('slider', { name: 'Playback position', exact: true });
    const stage = viewer.locator('.cinema-stage');
    await owner.getByRole('textbox', { name: 'Direct video URL', exact: true }).fill(url);
    await button(owner, 'Start stream').click();
    await expect.poll(() => position(viewer), { timeout: 32000 }).toBeGreaterThan(0.1);
    await button(owner, 'Pause').click();
    await seek.fill('12');
    await expect
      .poll(async () => Math.abs((await position(owner)) - 12), { timeout: 10000 })
      .toBeLessThan(0.5);
    await expect(button(owner, 'Play')).toBeEnabled();
    await button(viewer, 'Enter 3D cinema').click();
    await expect(stage).toHaveAttribute('data-phase', 'countdown', { timeout: 24000 });
    // Let Classic play normally during the final 30+ seconds. Sampling at
    // entry would incorrectly anchor the projection to the earlier 12s.
    await expect(viewer.locator('.cv-show')).toContainText('Starts in 0:3', { timeout: 113000 });
    await button(owner, 'Play').click();
    await expect(stage).toHaveAttribute('data-phase', 'playing', { timeout: 52000 });
    await expect
      .poll(async () => Math.abs((await position(viewer)) - (await position(owner))), { timeout: 10000 })
      .toBeLessThan(1.3);
    const anchored = await position(viewer);
    expect(anchored).toBeGreaterThan(40);
    await button(owner, 'Pause').click();
    await button(owner, 'Rewind 15 seconds').click();
    await expect.poll(() => position(owner), { timeout: 10000 }).toBeLessThan(anchored - 10);
    await expect(button(owner, 'Play')).toBeEnabled();
    await expect.poll(() => position(viewer), { timeout: 8000 }).toBeGreaterThan(anchored + 2);
    await button(owner, 'Enter 3D cinema').click();
    const host = owner.locator('.cinema-stage');
    await expect(host).toHaveAttribute('data-phase', 'playing', { timeout: 24000 });
    await expect
      .poll(async () => Math.abs((await position(viewer)) - (await position(owner))), { timeout: 14000 })
      .toBeLessThan(1.4);
    await owner.keyboard.press('c');
    await button(owner, 'End stream for everyone').click();
    await expect(host).toHaveAttribute('data-panel', 'confirmEnd');
    await button(owner, 'Cancel').click();
    await expect(stage).toHaveAttribute('data-phase', 'playing');
    await button(owner, 'End stream for everyone').click();
    await expect(host).toHaveAttribute('data-panel', 'confirmEnd');
    await button(owner, 'End stream for everyone').click();
    await expect(stage).toHaveAttribute('data-phase', 'waiting', { timeout: 12000 });
    await expect(host).toHaveAttribute('data-phase', 'waiting', { timeout: 12000 });
    expect(errors).toEqual([]);
  } finally {
    await Promise.all(contexts.map(c => c.close()));
  }
});

test('cinema restores mouse look after the last panel closes', async ({ page }) => {
  test.skip(process.env.WATCHPARTY_CINEMA_E2E !== '1', 'Requires WebGL 2 and a disposable local service.');
  let yaw: number | undefined;
  page.on('websocket', socket => {
    socket.on('framesent', ({ payload }) => {
      if (typeof payload !== 'string') return;
      const i = payload.indexOf('["cinema.move",');
      if (i >= 0) yaw = JSON.parse(payload.slice(i))[1].yaw;
    });
  });
  await page.goto('/?lang=en');
  await button(page, 'Start a party').click();
  await button(page, 'Start the party').click();
  await button(page, 'Enter 3D cinema').click();
  const stage = page.locator('.cinema-stage');
  const locked = () => page.evaluate(() => document.pointerLockElement === document.querySelector('.cv-world'));
  await expect(stage).toHaveAttribute('data-place', 'outside', { timeout: 32000 });
  await page.keyboard.press('c');
  await expect(stage).toHaveAttribute('data-panel', 'menu');
  await page.keyboard.press('c');
  await expect(stage).toHaveAttribute('data-panel', 'none');
  expect(await locked()).toBe(false);

  await stage.locator('.cv-world').click({ position: { x: 400, y: 325 } });
  await expect.poll(locked).toBe(true);
  for (const [open, close] of [['r', '1'], ['r', 'r'], ['c', 'c'], ['t', 'Escape']]) {
    await page.keyboard.press(open);
    await expect.poll(locked).toBe(false);
    await page.keyboard.press(close);
    await expect.poll(locked).toBe(true);
  }

  await page.keyboard.press('c');
  await expect.poll(locked).toBe(false);
  await stage.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
  await expect.poll(locked).toBe(true);

  await page.keyboard.press('c');
  await expect.poll(locked).toBe(false);
  await stage.getByRole('dialog').getByRole('button', { name: 'Choose video' }).click();
  await expect(stage).toHaveAttribute('data-panel', 'choose');
  await expect(page.locator('dialog[open]')).toBeVisible();
  expect(await locked()).toBe(false);
  await page.keyboard.press('Escape');
  await expect.poll(locked).toBe(true);

  // Simulate Firefox declining recapture when the menu outlasts user activation.
  for (const key of ['c', 'r']) {
    await page.keyboard.press(key);
    await expect.poll(locked).toBe(false);
    const canvas = stage.locator('.cv-world');
    await canvas.evaluate(element => {
      Object.defineProperty(element, 'requestPointerLock', {
        configurable: true,
        value() {
          Reflect.deleteProperty(element, 'requestPointerLock');
          return Promise.reject(new DOMException('No activation', 'NotAllowedError'));
        },
      });
    });
    await page.keyboard.down('Escape');
    await expect(stage).toHaveAttribute('data-panel', 'none');
    await page.keyboard.down('Escape');
    await page.keyboard.up('Escape');
    await expect(canvas).toHaveCSS('cursor', 'none');
    await expect.poll(() => yaw).toBeDefined();
    const before = yaw;
    await page.mouse.move(550, 325);
    await page.mouse.move(key === 'c' ? 650 : 450, 325, { steps: 4 });
    await expect.poll(() => yaw).not.toBe(before);
    expect(await locked()).toBe(false);
    await page.keyboard.press('w');
    await expect.poll(locked).toBe(true);
  }
});
