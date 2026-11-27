import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.resetModules();
  vi.unstubAllGlobals();
});

it.each(['en', 'fa'])('renders the original %s landing and product links', async (lang) => {
  vi.stubGlobal('window', { location: { search: `?lang=${lang}` } });
  const { default: Landing } = await import('./Landing');
  const html = renderToStaticMarkup(<Landing />);
  const appUrl = 'https://app.watchparty.top/' + (lang === 'fa' ? '?lang=fa' : '');
  expect(html.split(`href="${appUrl}"`)).toHaveLength(3);
  expect(html).toContain('src="/landing/saturn.webp"');
  expect(html).not.toContain('id="tour-heading"');
  expect(html).toContain(lang === 'fa' ? 'شب فیلم،' : 'Movie night,');
});
