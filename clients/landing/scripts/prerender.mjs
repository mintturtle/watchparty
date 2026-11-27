import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';

// Compile the same component and CSS modules for static rendering and hydration.
const staging = await mkdtemp(resolve('node_modules/.landing-render-'));
try {
  await build({
    publicDir: false,
    build: {
      ssr: 'src/prerender.tsx',
      outDir: staging,
      rolldownOptions: { output: { entryFileNames: 'render.mjs' } },
    },
  });
  const { render } = await import(pathToFileURL(resolve(staging, 'render.mjs')));
  const template = await readFile('dist/index.html', 'utf8');
  for (const language of ['en', 'fa']) {
    const { head, body } = render(language);
    const dir = language === 'fa' ? 'dist/fa' : 'dist';
    await mkdir(dir, { recursive: true });
    const html = template
      .replace('<html lang="en">', language === 'fa' ? '<html lang="fa" dir="rtl">' : '<html lang="en">')
      .replace('<title>WatchParty</title>', () => head)
      .replace('<div id="root"></div>', () => '<div id="root">' + body + '</div>');
    await writeFile(dir + '/index.html', html);
  }
} finally {
  await rm(staging, { recursive: true, force: true });
}
