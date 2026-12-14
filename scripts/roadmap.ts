import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { priorities, series, stages, topics, type Lang } from '../catalog/model.ts';

export function roadmap(lang: Lang): string {
  const zh = lang === 'zh';
  const rows = [
    '<!-- Generated from catalog/topics.json by pnpm roadmap. -->',
    zh ? '# 重见山河 · 选题目录' : '# China in Time · Project index',
    zh
      ? '[返回首页](../README.md) · [English](ROADMAP.en.md) · [交接流程](../.x/workflow.md)'
      : '[Home](../README.en.md) · [中文](ROADMAP.md) · [Workflow in Chinese](../.x/workflow.md)',
    zh
      ? '编号永久保留。前五项给出建议顺序，后续可按资料和兴趣选题。史料链接供检索，具体年代、画面和授权须分别核实。'
      : 'IDs are stable. The first five studies have a suggested order. Select later topics as sources become available. Links are research leads. Verify dates, depictions and permissions separately.',
    zh
      ? '在仓库根目录运行 \`node scripts/brief.ts 001\` 可获取新会话提示。编辑 [目录数据](../catalog/topics.json) 后用 \`pnpm roadmap\` 重新生成本页。'
      : 'Run \`node scripts/brief.ts 001 --en\` in the repository root for a handoff prompt. Edit [catalog data](../catalog/topics.json) and run \`pnpm roadmap\` to refresh this page.',
    zh ? '## 建议起步顺序' : '## Suggested starting order',
    priorities
      .map((id, i) => {
        const t = topics.find((t) => t.id === id)!;
        return `${i + 1}. [${t.id} · ${t[lang].title}](#case-${id})`;
      })
      .join('\n'),
    zh ? '## 全部选题' : '## All topics',
    ...Object.entries(series).map(
      ([key, label]) =>
        `- **${label[lang]}** · ${topics
          .filter((t) => t.series === key)
          .map((t) => `[${t.id} ${t[lang].title}](#case-${t.id})`)
          .join(' / ')}`,
    ),
  ];
  for (const t of topics) {
    const c = t[lang];
    rows.push(
      `<a id="case-${t.id}"></a>`,
      `### ${t.id} · ${c.title}`,
      `**${series[t.series][lang]}** · ${stages[t.stage][lang]} · ${c.period}`,
      c.visit,
      `**${zh ? '待证' : 'Question'}** · ${c.question}`,
      `**${zh ? '下一步' : 'Next step'}** · ${c.next}`,
      t.sources.map((s) => `[${s[lang]}](${s.url})`).join(' · '),
      '`node scripts/brief.ts ' + t.id + (zh ? '' : ' --en') + '`',
    );
  }
  return rows.join('\n\n') + '\n';
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const lang of ['zh', 'en'] as const) {
    const file = lang === 'zh' ? 'docs/ROADMAP.md' : 'docs/ROADMAP.en.md';
    writeFileSync(file, roadmap(lang));
    console.log(file);
  }
}
