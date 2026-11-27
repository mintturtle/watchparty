import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

test('crop and save a photo, restore it on reload, then choose a character', async ({ page }) => {
  test.skip(!process.env.MESH_BASE_URL, 'Requires a running local API and database');
  await page.goto('/');
  const settings = page.getByRole('button', { name: 'Settings', exact: true });
  await settings.click();
  const png = await page.evaluate(() => {
    const source = document.createElement('canvas');
    source.width = 800;
    source.height = 400;
    const ctx = source.getContext('2d')!;
    ctx.fillStyle = '#f00';
    ctx.fillRect(0, 0, 400, 400);
    ctx.fillStyle = '#00f';
    ctx.fillRect(400, 0, 400, 400);
    const detail = ctx.createImageData(360, 400);
    crypto.getRandomValues(detail.data.subarray(0, 65536));
    for (let i = 0; i < detail.data.length; i++) {
      detail.data[i] = i % 4 === 3 ? 255 : detail.data[i % 65536];
    }
    ctx.putImageData(detail, 440, 0);
    return source.toDataURL().split(',')[1];
  });
  await page.locator('input[type=file]').setInputFiles({
    name: 'portrait.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64'),
  });
  await page.getByLabel('Horizontal position').fill('1');
  await page.getByRole('button', { name: 'Use photo' }).click();
  const save = page.getByRole('button', { name: 'Save changes', exact: true });
  const result = page.waitForResponse(response => response.request().method() === 'PATCH' && response.url().endsWith('/guest-sessions/profile'));
  await save.click();
  const response = await result;
  expect(response.status()).toBe(200);
  const { identity } = await response.json();
  expect(identity.avatar).toMatch(/^custom-[0-9a-f]{24}$/);
  const headers = { Authorization: response.request().headers().authorization };
  const created = await page.request.post('/v1/rooms', {
    headers: { ...headers, 'Idempotency-Key': randomUUID() }, data: { title: 'Avatar test' },
  });
  expect(created.ok()).toBe(true);
  const { room } = await created.json();
  const chatPath = `/v1/rooms/${room.id}/chat/messages`;
  const sent = await page.request.post(chatPath, { headers, data: { messageId: randomUUID(), text: 'Hello' } });
  expect((await sent.json()).message.avatar).toBe(identity.avatar);
  await page.reload();
  await settings.click();
  const portrait = page.locator('.profile-spotlight img');
  await expect(portrait).toHaveAttribute('src', new RegExp('/v1/avatars/' + identity.avatar + '$'));
  const image = await portrait.evaluate(async element => {
    const img = element as HTMLImageElement;
    await img.decode();
    const blob = await (await fetch(img.src)).blob();
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    return { width: img.naturalWidth, height: img.naturalHeight, mime: blob.type, size: blob.size, blue: ctx.getImageData(2, 2, 1, 1).data[2] };
  });
  expect(image).toMatchObject({ width: 256, height: 256, mime: 'image/webp' });
  expect(image.size).toBeLessThanOrEqual(48 * 1024);
  expect(image.blue).toBeGreaterThan(240);
  await page.getByRole('radio', { name: 'Frog Wizard' }).click();
  await save.click();
  await settings.click();
  await expect(page.getByRole('radio', { name: 'Frog Wizard' })).toBeChecked();
  const history = await page.request.get(chatPath, { headers });
  expect((await history.json()).messages[0].avatar).toBe(identity.avatar);
  expect((await page.request.get('/v1/avatars/' + identity.avatar)).ok()).toBe(true);
});
