import { brief, topics } from '../catalog/model.ts';

const args = process.argv.slice(2).filter((a) => a !== '--');
const lang = args.includes('--en') ? 'en' : 'zh';
const selectors = args.filter((a) => a !== '--en');
const [key] = selectors;
if (!key || key === '--help') {
  console.log('node scripts/brief.ts <id | slug> [--en]\n');
  for (const t of topics) console.log(t.id, t.slug, '·', t[lang].title);
} else {
  const t = topics.find((x) => x.id === key.padStart(3, '0') || x.slug === key);
  if (!t || selectors.length !== 1) {
    console.error('Unknown topic or arguments. Run node scripts/brief.ts to list topics.');
    process.exitCode = 1;
  } else console.log(brief(t, lang));
}
