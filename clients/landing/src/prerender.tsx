import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import Landing from './Landing';
import type { Language } from './i18n';

const origin = 'https://watchparty.top';
const copy = {
  en: {
    title: 'WatchParty – Watch movies together online with friends',
    description: 'Host a movie night in your browser or on Android. Share a video link, invite friends, and watch together with voice and text chat. No sign-up needed.',
  },
  fa: {
    title: 'WatchParty | تماشای هم‌زمان فیلم با دوستان',
    description: 'در مرورگر یا اندروید یک دورهمی فیلم بسازید. لینک ویدیو را بفرستید، دوستانتان را دعوت کنید و هنگام تماشای فیلم با هم حرف بزنید. نیازی به ثبت‌نام نیست.',
  },
};

export function render(language: Language) {
  const { title, description } = copy[language];
  const canonical = origin + (language === 'fa' ? '/fa/' : '/');
  const image = origin + '/landing/watchparty-preview.png';
  const head = renderToStaticMarkup(<>
    <title>{title}</title>
    <meta name="description" content={description} />
    <link rel="canonical" href={canonical} />
    <link rel="alternate" hrefLang="en" href={origin + '/'} />
    <link rel="alternate" hrefLang="fa" href={origin + '/fa/'} />
    <link rel="alternate" hrefLang="x-default" href={origin + '/'} />
    <meta name="robots" content="max-image-preview:large" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="WatchParty" />
    <meta property="og:title" content={title} />
    <meta property="og:description" content={description} />
    <meta property="og:url" content={canonical} />
    <meta property="og:image" content={image} />
    <meta name="twitter:card" content="summary_large_image" />
    <script type="application/ld+json">{JSON.stringify({
      '@context': 'https://schema.org', '@type': 'WebSite',
      name: 'WatchParty', url: origin + '/', image, inLanguage: ['en', 'fa'],
    })}</script>
  </>);
  return { head, body: renderToString(<Landing language={language} />) };
}
