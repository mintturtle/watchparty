import { expect, test } from '@playwright/test';

for (const language of ['en', 'fa']) {
  test(`avatar check stays on the tapped choice throughout centering and survives Save in ${language}`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
      colorScheme: language === 'fa' ? 'dark' : 'light' });
    const page = await context.newPage();
    let identity = { id: 'avatar-check-guest', name: 'Movie friend', avatar: 'mint', language };
    await page.route('**/v1/guest-sessions/**', route => {
      if (route.request().method() === 'PATCH') identity = { ...identity, ...route.request().postDataJSON() };
      return route.fulfill({ json: { identity, accessToken: 'test', accessExpiresAt: new Date(Date.now() + 3600000).toISOString(), refreshExpiresAt: new Date(Date.now() + 86400000).toISOString() } });
    });
    await page.goto('/');
    // Accessible labels follow the saved language; classes identify the shared profile controls.
    await page.getByRole('button', { name: language === 'fa' ? 'تنظیمات' : 'Settings', exact: true }).click();
    const row = page.getByRole('radiogroup').first();
    await expect(row.getByRole('radio').nth(1)).toBeChecked();
    for (const index of [2, 1]) {
      const target = row.getByRole('radio').nth(index);
      const name = await target.getAttribute('aria-label');
      await row.evaluate(row => {
        type Frame = { marked: string | null; checked: string | null; matchesPreview: boolean };
        const state = window as typeof window & { avatarFrames: Frame[] };
        state.avatarFrames = [];
        row.addEventListener('click', () => {
          const start = performance.now();
          function sample() {
            const marked = row.querySelector('.centered-check')?.closest('button');
            const checked = row.querySelector('[aria-checked=true]');
            state.avatarFrames.push({ marked: marked?.getAttribute('aria-label') ?? null,
              checked: checked?.getAttribute('aria-label') ?? null,
              matchesPreview: marked?.querySelector('img')?.getAttribute('src') === document.querySelector('.profile-spotlight img')?.getAttribute('src') });
            if (performance.now() - start < 650) requestAnimationFrame(sample);
          }
          requestAnimationFrame(sample);
        }, { once: true });
      });
      await target.tap();
      await page.waitForTimeout(750); // Sample the transition, not just its settled endpoint.
      const frames = await page.evaluate(() => (window as typeof window & { avatarFrames: { marked: string; checked: string; matchesPreview: boolean }[] }).avatarFrames);
      expect(frames.length).toBeGreaterThan(1);
      expect(frames.every(frame => frame.marked === name && frame.checked === name && frame.matchesPreview), JSON.stringify(frames)).toBe(true);
      await expect(target).toBeChecked();
      await expect.poll(() => target.evaluate(el => {
        const box = el.getBoundingClientRect(), rail = el.parentElement!.getBoundingClientRect();
        return Math.abs(box.left + box.width / 2 - rail.left - rail.width / 2);
      })).toBeLessThan(2);
    }
    // Saving during centering must use the tapped choice rather than a nearby item.
    await row.getByRole('radio').nth(2).tap();
    await page.locator('.sticky-action button').click();
    await expect(page.locator('.settings-screen')).toHaveCount(0);
    expect(identity.avatar).toBe('sunny');
    await page.reload();
    await page.getByRole('button', { name: language === 'fa' ? 'تنظیمات' : 'Settings', exact: true }).click();
    await expect(page.getByRole('radiogroup').first().getByRole('radio').nth(2)).toBeChecked();
    await context.close();
  });
}

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`interrupted centering, keyboard and View all retain the selected avatar with ${reducedMotion} motion`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true, reducedMotion });
    const page = await context.newPage();
    await page.goto('/?preview=settings-populated&lang=fa&theme=dark&largeText=1');
    const row = page.getByRole('radiogroup').first();
    await expect(row.getByRole('radio').first()).toBeChecked({ timeout: 15000 });
    await row.scrollIntoViewIfNeeded();
    // Target the buttons directly so a moving rail cannot change which choice
    // receives the second click between reading coordinates and sending input.
    await row.evaluate(row => new Promise<void>(resolve => {
      (row.children[1] as HTMLButtonElement).click();
      requestAnimationFrame(() => { (row.children[0] as HTMLButtonElement).click(); resolve(); });
    }));
    const first = row.getByRole('radio').first();
    await expect(first).toBeChecked();
    await page.waitForTimeout(600);
    await expect(first).toBeChecked();
    await first.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(row.getByRole('radio').nth(1)).toBeChecked();
    await page.getByRole('button', { name: 'مشاهده همه', exact: true }).first().click();
    await page.getByRole('dialog').getByRole('button', { pressed: false }).last().click();
    await expect(row.getByRole('radio').last()).toBeChecked();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect.poll(() => row.getByRole('radio').last().evaluate(el => {
      const box = el.getBoundingClientRect(), rail = el.parentElement!.getBoundingClientRect();
      return Math.abs(box.left + box.width / 2 - rail.left - rail.width / 2);
    })).toBeLessThan(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await context.close();
  });
}

for (const lang of ['en', 'fa']) {
  test(`compact avatar and color snap after a swipe in ${lang}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/?preview=settings-populated&lang=' + lang);
    const session = await page.context().newCDPSession(page);
    await expect(page.getByRole('radiogroup')).toHaveCount(2, { timeout: 15000 });
    for (const row of await page.getByRole('radiogroup').all()) {
      await row.scrollIntoViewIfNeeded();
      const initial = await row.getByRole('radio', { checked: true }).getAttribute('aria-label');
      const box = (await row.boundingBox())!;
      const start = lang === 'fa' ? .25 : .75;
      const y = box.y + box.height / 2;
      for (let i = 0; i <= 10; i++) {
        const x = box.x + box.width * (start + (1 - 2 * start) * i / 10);
        await session.send('Input.dispatchTouchEvent', { type: i ? 'touchMove' : 'touchStart', touchPoints: [{ x, y }] });
      }
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      const active = row.getByRole('radio', { checked: true });
      await expect(active).not.toHaveAttribute('aria-label', initial!);
      await expect.poll(() => active.evaluate(el => {
        const box = el.getBoundingClientRect(), rail = el.parentElement!.getBoundingClientRect();
        return Math.abs(box.left + box.width / 2 - rail.left - rail.width / 2);
      })).toBeLessThan(2);
    }
    await expect(page.locator('.sticky-action button')).toBeInViewport();
    await page.getByRole('button', { name: lang === 'fa' ? 'مشاهده همه' : 'View all' }).last().click();
    const choices = page.getByRole('dialog').getByRole('button', { pressed: false });
    await choices.last().click();
    await expect(page.locator('html')).toHaveAttribute('data-theme-color', 'birch');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme-color', 'birch', { timeout: 15000 });
  });
}
