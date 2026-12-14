import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { topics, matches, brief, sceneDir, priorities } from '../catalog/model.ts';
import { checkCatalog, checkRecords } from '../scripts/rules.ts';
import { checkLinks, checkScene } from '../scripts/validate.ts';
import { roadmap } from '../scripts/roadmap.ts';

const first = topics.find((t) => t.id === '001')!;
const sample = () => {
  const markdown = readFileSync('docs/RECORDS.md', 'utf8');
  return JSON.parse(markdown.split('```json')[1]!.split('```')[0]!);
};

test('Both indexes link every topic with a stable anchor and all sources', () => {
  checkCatalog(topics);
  for (const lang of ['zh', 'en'] as const) {
    const text = roadmap(lang);
    for (const t of topics) {
      assert.equal(text.split(`id="case-${t.id}"`).length, 2);
      assert(text.includes(t[lang].title));
      for (const source of t.sources) assert(text.includes(source.url));
    }
  }
});
test('Ambiguous IDs, slugs, unknown priorities and missing translations are rejected', () => {
  const next = topics[1]!;
  assert.throws(() => checkCatalog([first, { ...first, slug: 'different' }], []), /Duplicate/);
  assert.throws(() => checkCatalog([first, { ...next, slug: first.slug }], []), /Duplicate/);
  assert.throws(() => checkCatalog([], priorities), /needs a topic/);
  assert.throws(() => checkCatalog([first], ['099']), /Unknown reference/);
  assert.throws(() => checkCatalog([{ ...first, en: { ...first.en, next: '' } }], []), /next/);
});
test('Reject nonpublic URL formats and invalid statuses', () => {
  for (const url of ['javascript:alert(1)', 'http://example.org', 'https://user@example.org']) {
    assert.throws(
      () => checkCatalog([{ ...first, sources: [{ ...first.sources[0], url }] }], []),
      /HTTPS/,
    );
  }
  assert.throws(() => checkCatalog([{ ...first, stage: 'done' }], []), /Unknown stage/);
});
test('Filters allow Chinese, English, full-width numbers, and intersecting terms', () => {
  assert(matches(first, 'sites', '海晏堂'));
  assert(matches(first, 'all', 'ＨＡＩＹＡＮＴＡＮＧ ００１'));
  assert(!matches(first, 'memory', '001'));
  assert(!matches(first, 'all', '海晏堂 no-such-term'));
});
test('Research starts from the catalog. Ongoing work resumes the handoff.', () => {
  for (const t of topics) {
    for (const lang of ['zh', 'en'] as const) {
      const start = brief({ ...t, stage: 'planned' }, lang);
      assert(start.includes(t[lang].next) && start.includes('templates/scene'));
      for (const s of t.sources) assert(start.includes(s.url));
      const active = brief({ ...t, stage: 'research' }, lang);
      assert(active.includes(sceneDir(t) + '/HANDOFF.md'));
      assert(!active.includes('templates/scene'));
    }
  }
});
test('The documented ledger has valid links. Reference material stays out of asset inputs.', () => {
  const input = sample();
  assert.equal(checkRecords(input).files.size, 1);
  input.assets[0].origin = 'external';
  assert.throws(() => checkRecords(input), /at least/);
  input.assets[0].sources = ['S001'];
  assert.throws(() => checkRecords(input), /Redistribution unresolved/);
  input.sources[0].rights = 'redistributable';
  assert.throws(() => checkRecords(input), /permission/);
  input.sources[0].permission = 'Fictional example for tests';
  assert.equal(checkRecords(input).claims, 2);
});
test('Disputed and documented claims require evidence and explicit alternatives', () => {
  const input = sample();
  input.claims[0].sources = [];
  assert.throws(() => checkRecords(input), /at least/);
  input.claims[0].sources = ['S002'];
  assert.throws(() => checkRecords(input), /Unknown reference/);
  input.claims[0].sources = ['S001'];
  input.claims[0].grade = 'D';
  input.claims[0].alternatives = ['one', 'one'];
  assert.throws(() => checkRecords(input), /two distinct/);
  input.claims[0].alternatives.push('two');
  assert.equal(checkRecords(input).claims, 2);
});
test('Registered asset paths must stay within the package', () => {
  for (const file of ['../leak.glb', '/tmp/a.png', '..\\a.png', 'https://example.org/a.glb']) {
    const input = sample();
    input.assets[0].file = file;
    assert.throws(() => checkRecords(input), /Unsafe/);
  }
});
test('Empty research template is valid and cannot pass as a prototype', () => {
  checkScene('templates/scene');
  assert.throws(() => checkScene('templates/scene', true), /before prototyping/);
});
test('A missing file or anchor in project documentation fails validation', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'china-in-time-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'docs'));
  const dest = join(dir, 'docs', 'test.md');
  writeFileSync(join(dir, 'README.md'), '[Test](docs/test.md#中文)');
  assert.throws(() => checkLinks(dir), /broken local link/);
  writeFileSync(dest, '# Other');
  assert.throws(() => checkLinks(dir), /broken local link/);
  writeFileSync(dest, '# 中文');
  assert.equal(checkLinks(dir), 1);
});
