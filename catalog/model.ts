import data from './topics.json' with { type: 'json' };

export const series = {
  sites: { zh: '建筑与园林', en: 'Sites & gardens' },
  scrolls: { zh: '画中游', en: 'Inside paintings' },
  cities: { zh: '城市记忆', en: 'City life' },
  memory: { zh: '变迁与战争记忆', en: 'Change & conflict' },
} as const;
export const stages = {
  planned: { zh: '规划中', en: 'Planned' },
  research: { zh: '史料研究', en: 'Research' },
  prototype: { zh: '空间原型', en: 'Prototype' },
  production: { zh: '场景制作', en: 'Production' },
  review: { zh: '复核中', en: 'Review' },
  published: { zh: '已发布', en: 'Published' },
  paused: { zh: '已暂缓', en: 'Paused' },
} as const;

export type Lang = 'zh' | 'en';
export type Series = keyof typeof series;
export type Stage = keyof typeof stages;
export interface Description {
  title: string;
  period: string;
  visit: string;
  question: string;
  next: string;
}
export interface Topic {
  id: string;
  slug: string;
  series: Series;
  stage: Stage;
  zh: Description;
  en: Description;
  sources: { zh: string; en: string; url: string }[];
}

// IDs are permanent. The order of the first studies can change independently.
export const priorities = ['001', '002', '003', '004', '005'];
export const topics = data as Topic[];
export const sceneDir = (t: Topic) => `packages/scene-${t.slug}`;

export function matches(t: Topic, filter: Series | 'all', query: string): boolean {
  if (filter !== 'all' && t.series !== filter) return false;
  const keys = [
    t.id,
    t.slug,
    ...Object.values(series[t.series]),
    ...Object.values(t.zh),
    ...Object.values(t.en),
  ]
    .join(' ')
    .normalize('NFKC')
    .toLowerCase();
  return query
    .normalize('NFKC')
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every((term) => keys.includes(term));
}

export function brief(t: Topic, lang: Lang = 'zh'): string {
  const copy = t[lang];
  const dir = sceneDir(t);
  const leads = t.sources.map((s) => `- ${s[lang]}  ${s.url}`).join('\n');
  const fresh = t.stage === 'planned';
  const common = `China in Time · ${t.id} · ${copy.title} / ${stages[t.stage][lang]}`;
  if (lang === 'en')
    return [
      common,
      'Work only on this topic in cofy-x/china-in-time. Read AGENTS.md, .x/README.md and the current catalog/topics.json entry. Check the worktree first.',
      fresh
        ? `Start with research only. If this is still planned and ${dir} does not exist, use templates/scene as the starting point. Preserve any existing work.`
        : `Read ${dir}/HANDOFF.md and records.json. Confirm the latest stage and take only the next documented step. If paused, review the blocker first.`,
      copy.period,
      copy.visit,
      `Open question — ${copy.question}`,
      `First task — ${copy.next}`,
      'Starting points for research only',
      leads,
      'Separate documented details, inferences, interpretation and disputed claims. Check usage rights before including any material. Record gaps and decisions.',
      fresh
        ? 'Deliver a bounded study and evidence records. Defer models and implementation to a later task.'
        : 'Stay within the requested stage. Check existing source files before regenerating anything.',
      'Update the handoff and catalog. Run pnpm roadmap and pnpm check. Report what was verified, what remains uncertain and one next step. Leave publication to a separate request.',
    ].join('\n\n');
  return [
    common,
    '在 cofy-x/china-in-time 中仅推进这个专题。先读 AGENTS.md、.x/README.md 和 catalog/topics.json 中该编号的最新条目，核对工作区。',
    fresh
      ? `本轮只启动史料研究。如果仍在规划阶段且 ${dir} 不存在，按 templates/scene 建立专题档案。保留已有工作。`
      : `先读 ${dir}/HANDOFF.md 与 records.json。核对当前阶段，只完成交接中约定的下一步。遇到暂缓状态先查阻塞原因。`,
    copy.period,
    copy.visit,
    `待证问题 · ${copy.question}`,
    `本轮任务 · ${copy.next}`,
    '以下为检索线索，需逐项核实',
    leads,
    '按具体细节区分史料确证、推断、艺术演绎和争议。核查材料授权，记录缺口和取舍。',
    fresh
      ? '交付可核对的范围说明和证据记录，建模与开发另行安排。'
      : '控制在约定阶段内，重建任何资产前先检查已有源文件。',
    '更新 HANDOFF.md 和目录，运行 pnpm roadmap 与 pnpm check。汇报已核实内容、待证问题和一个下一步。发布另行确认。',
  ].join('\n\n');
}
