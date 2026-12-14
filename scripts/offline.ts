import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = 'apps/portal/dist';
const file = (name: string) => readFileSync(join(root, 'assets', name));
const svg = (_match: string, name: string) =>
  'data:image/svg+xml;base64,' + file(name).toString('base64');
const inlineSVG = (content: string) => content.replace(/\/china-in-time\/assets\/([\w-]+\.svg)/g, svg);
const html = readFileSync(join(root, 'index.html'), 'utf8')
  .replace(
    /<script [^>]*src="\/china-in-time\/assets\/([\w-]+\.js)"[^>]*><\/script>/g,
    (_tag, key) =>
      '<script type="module">' +
      file(key)
        .toString('utf8')
        .replace(/<\/script/gi, '<\\/script') +
      '</script>',
  )
  .replace(
    /<link [^>]*href="\/china-in-time\/assets\/([\w-]+\.css)"[^>]*>/g,
    (_tag, key) => '<style>' + inlineSVG(file(key).toString('utf8')) + '</style>',
  );
const page = inlineSVG(html);
assert(
  page.includes('<style>') && page.includes('<script type="module">'),
  'Check the Vite output format',
);
assert(!page.includes('/china-in-time/assets/'), 'Unresolved external asset');
const license = readFileSync('LICENSE', 'utf8');
const out = join(root, 'China-in-Time.html');
writeFileSync(out, page + '\n<!--\n' + license + '-->\n');
console.log(out);
