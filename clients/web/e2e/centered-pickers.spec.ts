import { expect, test } from '@playwright/test';

for (const lang of ['en', 'fa']) {
  test(`compact avatar and color snap after a swipe in ${lang}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/?preview=settings-populated&lang=' + lang);
    const session = await page.context().newCDPSession(page);
    await expect(page.getByRole('radiogroup')).toHaveCount(2);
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
    await expect(page.locator('html')).toHaveAttribute('data-theme-color', 'birch');
  });
}
