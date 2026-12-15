// Optional local review copy. Keep the catalog and HTTP build independent.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { build } from 'vite';
import { courtAssets } from './assets.ts';

const here = import.meta.dirname;
const inline = (type, data) => 'data:' + type + ';base64,' + data.toString('base64');
const { output } = await build({
  configFile: false,
  root: resolve(here, '..'),
  logLevel: 'warn',
  base: './',
  plugins: [courtAssets('portable')],
  build: {
    target: 'es2022',
    write: false,
    cssCodeSplit: false,
    modulePreload: false,
    assetsInlineLimit: 500000,
    rolldownOptions: {
      input: resolve(here, 'entry.ts'),
      output: { codeSplitting: false },
    },
  },
});
const js = output.find((o) => o.type === 'chunk');
const css = output.find((o) => o.fileName.endsWith('.css'));
if (output.length !== 2 || !css || !js || js.imports.length || js.dynamicImports.length)
  throw Error(
    'The portable page still depends on other files: ' + output.map((o) => o.fileName).join(', '),
  );
const page = readFileSync(resolve(here, 'index.html'), 'utf8')
  .replace('../mark.svg', inline('image/svg+xml', readFileSync(resolve(here, '../mark.svg'))))
  .replace(
    './licenses.txt',
    inline('text/plain;charset=utf-8', readFileSync(resolve(here, 'licenses.txt'))),
  )
  .replace('</head>', () => '<style>' + css.source + '</style></head>')
  .replace(
    '<script type="module" src="./entry.ts"></script>',
    () => '<script type="module">' + js.code.replace(/<\/script/gi, '<\\/script') + '</script>',
  );
const folder = resolve(here, '../../../packages/scene-haiyantang/dist');
mkdirSync(folder, { recursive: true });
const path = resolve(folder, '001-Haiyantang.html');
writeFileSync(path, page);
console.log(path, Buffer.byteLength(page), 'bytes');
