import assert from 'node:assert/strict';
import { series, stages, priorities, type Topic } from '../catalog/model.ts';

type Row = Record<string, unknown>;

function object(value: unknown, field: string): asserts value is Row {
  assert(value && typeof value === 'object' && !Array.isArray(value), `${field} must be an object`);
}

function field(row: Row, key: string) {
  const v = row[key];
  assert(
    typeof v === 'string' && v.trim().length && v.trim() === v && !/[\r\n]/.test(v),
    `Invalid or missing ${key}`,
  );
  return v;
}

function array(value: unknown, name: string): unknown[] {
  assert(Array.isArray(value), `${name} must be an array`);
  return value;
}

function unique(set: Set<string>, id: string) {
  assert(!set.has(id), `Duplicate key ${id}`);
  set.add(id);
}

function ids(value: unknown, allowed: Set<string>, min = 0): string[] {
  const a = array(value, 'references');
  assert(a.length >= min, `Expected at least ${min} reference(s)`);
  const seen = new Set<string>();
  for (const id of a) {
    assert(typeof id === 'string' && allowed.has(id), `Unknown reference ${String(id)}`);
    unique(seen, id);
  }
  return Array.from(seen);
}

export function checkCatalog(
  input: unknown,
  first: readonly string[] = priorities,
): asserts input is Topic[] {
  const rows = array(input, 'topics');
  const numbers = new Set<string>(),
    slugs = new Set<string>();
  assert(rows.length, 'The catalog needs a topic');
  for (const t of rows) {
    object(t, 'topic');
    const id = field(t, 'id'),
      slug = field(t, 'slug');
    assert(/^\d{3}$/.test(id) && id !== '000', `Bad ID ${id}`);
    assert(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(slug), `Bad slug ${slug}`);
    unique(numbers, id);
    unique(slugs, slug);
    assert(Object.hasOwn(series, field(t, 'series')), `Unknown series for ${id}`);
    assert(Object.hasOwn(stages, field(t, 'stage')), `Unknown stage for ${id}`);
    for (const lang of ['zh', 'en']) {
      const copy = t[lang];
      object(copy, `${id}.${lang}`);
      for (const k of ['title', 'period', 'visit', 'question', 'next']) field(copy, k);
      assert(!/[\[\]<>]/.test(field(copy, 'title')), `Use a plain text title for ${id}`);
    }
    const links = array(t.sources, `${id}.sources`);
    assert(links.length, `Add at least one research lead for ${id}`);
    const urls = new Set<string>();
    for (const s of links) {
      object(s, 'lead');
      for (const lang of ['zh', 'en'])
        assert(!/[\[\]<>]/.test(field(s, lang)), 'Use a plain text source label');
      const url = field(s, 'url');
      const u = new URL(url);
      assert(
        u.protocol === 'https:' && !u.username && !u.password && !/[\s()<>]/.test(url),
        `Expected a public HTTPS link for ${id}`,
      );
      unique(urls, url);
    }
  }
  ids(first, numbers);
}

function entries(value: unknown, prefix: string) {
  const seen = new Set<string>();
  const rows = array(value, prefix).map((row) => {
    object(row, 'record');
    const id = field(row, 'id');
    assert(new RegExp(`^${prefix}[0-9]{3,}$`).test(id), `Bad record ID ${id}`);
    unique(seen, id);
    return row;
  });
  return { rows, seen };
}

// These checks establish traceability. Judging evidence and rights still takes human review.
export function checkRecords(input: unknown) {
  object(input, 'records');
  const sources = entries(input.sources, 'S'),
    claims = entries(input.claims, 'C'),
    assets = entries(input.assets, 'A');
  const distributable = new Set<string>();
  for (const s of sources.rows) {
    for (const k of ['title', 'locator', 'period', 'detail']) field(s, k);
    const rights = field(s, 'rights');
    assert(['unknown', 'reference-only', 'redistributable'].includes(rights), 'Invalid rights status');
    if (rights === 'redistributable') {
      field(s, 'permission');
      distributable.add(field(s, 'id'));
    }
  }
  for (const c of claims.rows) {
    for (const k of ['subject', 'period', 'statement', 'basis']) field(c, k);
    const g = field(c, 'grade');
    assert(['A', 'B', 'C', 'D'].includes(g), 'Invalid evidence grade');
    ids(c.sources, sources.seen, g === 'C' ? 0 : 1);
    if (g === 'D') {
      const variants = array(c.alternatives, 'alternatives');
      assert(
        variants.every((s) => typeof s === 'string' && s.trim().length && s === s.trim()) &&
          new Set(variants).size >= 2,
        'Disputed claims need two distinct alternatives',
      );
    }
  }
  const files = new Set<string>();
  for (const a of assets.rows) {
    const file = field(a, 'file');
    assert(
      !file.includes('\\') &&
        !file.includes(':') &&
        file.split('/').every((p) => p && !p.startsWith('.')),
      'Unsafe asset path',
    );
    unique(files, file);
    for (const k of ['credit', 'license']) field(a, k);
    ids(a.claims, claims.seen);
    const origin = field(a, 'origin');
    assert(['original', 'external'].includes(origin), 'Invalid asset origin');
    const deps = ids(a.sources, sources.seen, origin === 'external' ? 1 : 0);
    for (const source of deps)
      assert(distributable.has(source), `Redistribution unresolved for ${source}`);
  }
  return { sources: sources.seen.size, claims: claims.seen.size, files };
}
