import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { topics, sceneDir } from '../catalog/model.ts';
import { roadmap } from './roadmap.ts';
import { checkCatalog, checkRecords } from './rules.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const ignored = new Set([
  'node_modules',
  '.git',
  '.turbo',
  'coverage',
  '.cache',
  '.vite',
  'dist',
  '.local',
  'private',
  'scratch',
]);
const read = (file: string) => readFileSync(file, 'utf8');

function* files(dir: string): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (ignored.has(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* files(path);
    else if (entry.isFile()) yield path;
  }
}

function inside(base: string, path: string) {
  const rel = relative(realpathSync(base), realpathSync(path));
  return rel !== '..' && !rel.startsWith('..' + sep);
}

function anchorIds(text: string) {
  const ids = new Set([...text.matchAll(/<a\s+id="([^"]+)"/g)].map((match) => match[1]));
  for (const h of text.matchAll(/^#{1,6}\s+(.+)$/gm))
    ids.add(
      h[1]!
        .trim()
        .toLowerCase()
        .replace(/[^\p{Letter}\p{Number}\s_-]/gu, '')
        .replace(/ /g, '-'),
    );
  return ids;
}

export function checkLinks(base: string) {
  let count = 0;
  for (const file of files(base)) {
    if (!file.endsWith('.md')) continue;
    const text = read(file).replace(/```[^]*?```/g, '');
    for (const m of text.matchAll(/\[[^\]\n]*\]\(([^)\s]+)\)/g)) {
      const url = m[1]!;
      if (/^(https?:|mailto:)/.test(url)) continue;
      const [dest, anchor] = url.split('#');
      const path = dest ? resolve(dirname(file), decodeURIComponent(dest)) : file;
      const broken = `${relative(base, file)} has a broken local link: ${url}`;
      assert(existsSync(path) && inside(base, path), broken);
      if (anchor) assert(anchorIds(read(path)).has(decodeURIComponent(anchor)), broken);
      count++;
    }
  }
  return count;
}

export function checkScene(dir: string, requireEvidence = false) {
  for (const file of [
    'README.md',
    'HANDOFF.md',
    'docs/original-prompt.md',
    'docs/research.md',
    'docs/review.md',
    'records.json',
  ]) {
    assert(existsSync(join(dir, file)), `Missing ${join(dir, file)}`);
  }
  const evidence = checkRecords(JSON.parse(read(join(dir, 'records.json'))));
  if (requireEvidence)
    assert(evidence.claims && evidence.sources, `${dir} needs sources and claims before prototyping`);
  for (const file of evidence.files) {
    const path = join(dir, file);
    assert(
      existsSync(path) && inside(dir, path) && statSync(path).isFile(),
      `Missing or misplaced asset: ${file}`,
    );
  }
  for (const path of files(dir)) {
    const file = relative(dir, path).split(sep).join('/');
    if (
      /\.(blend|glb|gltf|bin|ktx2|hdr|exr|jpe?g|png|webp|avif|mp3|wav|ogg|mp4|webm|woff2?)$/i.test(file)
    )
      assert(evidence.files.has(file), `Unregistered asset: ${file}`);
  }
}

export function validate(base: string) {
  checkCatalog(topics);
  for (const lang of ['zh', 'en'] as const) {
    const file = lang === 'en' ? 'docs/ROADMAP.en.md' : 'docs/ROADMAP.md';
    assert(read(join(base, file)) === roadmap(lang), `${file} has drifted. Run pnpm roadmap.`);
  }
  checkScene(join(base, 'templates/scene'));
  for (const topic of topics) {
    const dir = join(base, sceneDir(topic));
    if (topic.stage === 'planned') {
      assert(!existsSync(dir), `${topic.id} has a directory. Set its stage before adding files.`);
    } else {
      checkScene(dir, !['research', 'paused'].includes(topic.stage));
    }
  }
  const packages = join(base, 'packages');
  if (existsSync(packages))
    for (const e of readdirSync(packages, { withFileTypes: true })) {
      if (e.isDirectory() && e.name.startsWith('scene-'))
        assert(
          topics.some((t) => sceneDir(t) === 'packages/' + e.name),
          `Unlisted scene: ${e.name}`,
        );
    }
  const links = checkLinks(base);
  console.log(
    `${topics.length} topics, ${topics.reduce((n, t) => n + t.sources.length, 0)} research leads, ${links} local links. Both roadmaps match.`,
  );
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) validate(root);
