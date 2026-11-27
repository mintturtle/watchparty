import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.resetModules();
  vi.unstubAllGlobals();
});

it.each(['en', 'fa'])('renders the %s product link and ships both local walkthroughs', async (lang) => {
  vi.stubGlobal('window', { location: { search: `?lang=${lang}` } });
  const { default: Landing } = await import('./Landing');
  const html = renderToStaticMarkup(<Landing />);
  const appUrl = 'https://app.watchparty.top/' + (lang === 'fa' ? '?lang=fa' : '');
  expect(html.split(`href="${appUrl}"`)).toHaveLength(3);
  expect(html).toContain(`src="/landing/create-${lang}.webp"`);
  expect(html).toContain(lang === 'fa' ? 'شب فیلم،' : 'Movie night,');
  for (const tour of ['create', 'sync']) {
    const url = new URL(`../public/landing/${tour}-${lang}.gif`, import.meta.url);
    expect(readFileSync(url).subarray(0, 3).toString()).toBe('GIF');
  }
});
