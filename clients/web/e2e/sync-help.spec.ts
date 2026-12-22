import { expect, test } from '@playwright/test';

for (const [preview, title] of [
  ['player-playing', 'Invite the room to sync'],
  ['participant-playing', 'Match the owner’s playback'],
]) {
  test(`Sync help for ${preview}`, async ({ page }) => {
    await page.goto(`/?preview=${preview}&lang=en`);
    const info = page.getByRole('button', { name: 'How sync works' });
    const panel = page.getByRole('dialog', { name: title });
    await info.click();
    await expect(panel).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await info.click();
    await panel.getByRole('button', { name: 'Close' }).click();
    await expect(panel).toBeHidden();
  });
}
