import { expect, it } from 'vitest';
import { render } from './prerender';

it.each(['en', 'fa'] as const)('renders the original %s landing and product links', (lang) => {
  const { head, body: html } = render(lang);
  const canonical = 'https://watchparty.top/' + (lang === 'fa' ? 'fa/' : '');
  expect(head).toContain('rel="canonical" href="' + canonical + '"');
  expect(head).toContain('application/ld+json');
  expect(head).toContain('property="og:image"');
  expect(head).toContain(lang === 'fa' ? 'تماشای هم‌زمان' : 'Watch movies together');
  const appUrl = 'https://app.watchparty.top/' + (lang === 'fa' ? '?lang=fa' : '');
  expect(html.split(`href="${appUrl}"`)).toHaveLength(3);
  expect(html).toContain('src="/landing/saturn.webp"');
  expect(html).not.toContain('id="tour-heading"');
  expect(html).toContain(lang === 'fa' ? 'شب فیلم،' : 'Movie night,');
});
