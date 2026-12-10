import { expect, test, type Page } from '@playwright/test';

// Uses a disposable backend so stale persisted memberships are detected.
test('Settings rename reaches both room views and persists across reload and rejoin', async ({ browser }) => {
  test.skip(process.env.WATCHPARTY_PROFILE_E2E !== '1', 'Requires a local disposable backend.');
  test.setTimeout(180000);
  const hostContext = await browser.newContext();
  const viewerContext = await browser.newContext();
  try {
    const host = await hostContext.newPage();
    const viewer = await viewerContext.newPage();
    const errors: string[] = [];
    host.on('pageerror', e => errors.push(e.message));
    viewer.on('pageerror', e => errors.push(e.message));
    await host.goto('/');
    await host.getByRole('button', { name: 'Start a party', exact: true }).click();
    await host.getByRole('button', { name: 'Start the party', exact: true }).click();
    await expect(host.getByRole('textbox', { name: 'Message the party', exact: true })).toBeEnabled();
    const code = await host.evaluate(() => sessionStorage.getItem('roomio-active-code'));
    await viewer.goto(`/?invite=${code}`);
    await viewer.getByRole('button', { name: 'Join party', exact: true }).click();
    await expect(viewer.getByRole('textbox', { name: 'Message the party', exact: true })).toBeEnabled();
    const editor = await hostContext.newPage();
    await editor.goto('/');
    await editor.getByRole('button', { name: 'Settings', exact: true }).click();
    await editor.getByRole('button', { name: 'Edit display name', exact: true }).click();
    await editor.getByLabel('Display name', { exact: true }).fill('  Renamed host  ');
    await editor.getByRole('button', { name: 'Use name', exact: true }).click();
    await editor.getByRole('button', { name: 'Save changes', exact: true }).click();
    await expect(editor.getByRole('heading', { name: 'Stream and chill' })).toBeVisible();
    const roster = (page: Page) => page.locator('.participant-section').getByRole('img', { name: 'Renamed host', exact: true });
    await expect(roster(host)).toHaveCount(1);
    await expect(roster(viewer)).toHaveCount(1);
    await expect(viewer.locator('.participant-section:visible')).toContainText('Renamed host');
    await viewer.reload();
    // The invitation URL deliberately opens the preview again after a reload.
    await viewer.getByRole('button', { name: 'Join party', exact: true }).click();
    await expect(roster(viewer)).toHaveCount(1);
    await host.reload();
    await expect(roster(host)).toHaveCount(1);
    await editor.reload();
    await editor.getByRole('button', { name: 'Settings', exact: true }).click();
    await expect(editor.locator('.profile-spotlight strong')).toHaveText('Renamed host');
    const rejoin = await hostContext.newPage();
    await rejoin.goto(`/?invite=${code}`);
    await rejoin.getByRole('button', { name: 'Join party', exact: true }).click();
    await expect(roster(rejoin)).toHaveCount(1);
    expect(errors).toEqual([]);
  } finally {
    await hostContext.close();
    await viewerContext.close();
  }
});
