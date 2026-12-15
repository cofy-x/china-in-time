import {
  topics,
  brief,
  matches,
  series,
  stages,
  type Topic,
  type Series,
  type Lang,
} from '../../catalog/model.ts';

const element = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const set = (id: string, value: string) => {
  element(id).textContent = value;
};
const make = (tag: 'span' | 'li', text: string) => {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
};
const mobile = window.matchMedia('(max-width: 780px)');
const list = element('list');
const detail = element('detail');
const query = element<HTMLInputElement>('query');
const prompt = element<HTMLTextAreaElement>('prompt');
const toggle = element<HTMLButtonElement>('toggle');
const filters = element('filters');
const copy = element<HTMLButtonElement>('copy');
const params = new URLSearchParams(location.hash.slice(1));
let lang: Lang = params.get('lang') === 'en' ? 'en' : 'zh';
let filter: Series | 'all' = 'all';
let current = params.get('topic') ?? '';
let revision = 0;
const tr = (zh: string, en: string) => (lang === 'zh' ? zh : en);

function saveState() {
  const p = new URLSearchParams();
  if (current) p.set('topic', current);
  if (lang === 'en') p.set('lang', 'en');
  history.replaceState(null, '', `#${p.toString()}`);
}
function sceneLink(id: string, topic: Topic | undefined) {
  const link = element<HTMLAnchorElement>(id);
  link.hidden = !topic || topic.stage !== 'published';
  if (!topic || link.hidden) {
    link.removeAttribute('href');
    return;
  }
  const base =
    location.protocol === 'file:' ? 'https://cofy-x.github.io/china-in-time/' : '/china-in-time/';
  link.href = base + topic.slug + '/' + tr('', '?lang=en');
  link.textContent =
    id === 'featured' ? tr('游览海晏堂 →', 'Visit Haiyantang →') : tr('进入漫游 →', 'Start the walk →');
}
function staticLabels() {
  sceneLink(
    'featured',
    topics.find((t) => t.slug === 'haiyantang'),
  );
  document.documentElement.lang = tr('zh-CN', 'en');
  set('language', tr('English', '中文'));
  element('language').lang = tr('en', 'zh-CN');
  element('top').ariaLabel = tr('项目', 'Project');
  set('guide', tr('开题指南', 'Guide'));
  element<HTMLAnchorElement>('guide').href =
    `https://github.com/cofy-x/china-in-time/blob/main/${tr('.x/workflow.md', 'README.en.md')}`;
  set('title', tr('重见山河', 'China in Time'));
  set(
    'subtitle',
    tr(
      '从古画、旧照与遗址出发，走进历史现场。',
      'Explore China’s past through paintings, photographs and surviving ruins.',
    ),
  );
  set('catalog-title', tr('选题目录', 'Project index'));
  const total = topics.length;
  const published = topics.filter((t) => t.stage === 'published').length;
  set(
    'tally',
    tr(`${total} 个专题 · ${published} 个已发布`, `${total} topics · ${published} published`),
  );
  query.placeholder = tr('搜索地名、画作或编号', 'Search places, works or IDs');
  query.ariaLabel = query.placeholder;
  filters.ariaLabel = tr('选择系列', 'Filter by series');
  set('q-label', tr('待证问题', 'Open question'));
  set('n-label', tr('下一步', 'Next step'));
  set('sources-title', tr('史料线索', 'Starting points'));
  set(
    'notice',
    tr(
      '外部链接供查阅，使用原件请另核授权。',
      'Check permissions before reusing material from external links.',
    ),
  );
  set('no-matches', tr('这个范围内没有匹配的选题。', 'No topics match this search.'));
  set('reset', tr('清除搜索和筛选', 'Clear search and filters'));
  copy.textContent = tr('复制开工提示', 'Copy handoff prompt');
  prompt.ariaLabel = tr('开工提示', 'Handoff prompt');
  filters.replaceChildren();
  for (const [id, text] of Object.entries({ all: { zh: '全部', en: 'All' }, ...series })) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.id = id;
    btn.textContent = text[lang];
    btn.append(make('span', String(topics.filter((t) => id === 'all' || t.series === id).length)));
    btn.onclick = () => {
      filter = id as Series | 'all';
      render();
    };
    filters.append(btn);
  }
}

function showPrompt(open: boolean) {
  prompt.hidden = !open;
  toggle.setAttribute('aria-expanded', String(open));
  toggle.textContent = open ? tr('收起提示', 'Hide prompt') : tr('查看全文', 'View prompt');
}

function showDetail(t: Topic) {
  sceneLink('enter', t);
  const c = t[lang];
  revision++;
  set('chapter', `${t.id}  /  ${series[t.series][lang]}`);
  set('stage', stages[t.stage][lang]);
  set('topic-title', c.title);
  set('period', c.period);
  set('visit', c.visit);
  set('question', c.question);
  set('next', c.next);
  set('feedback', '');
  const sources = element('sources');
  sources.replaceChildren();
  for (const s of t.sources) {
    const li = make('li', '');
    const link = document.createElement('a');
    link.textContent = s[lang];
    link.href = s.url;
    link.target = '_blank';
    link.rel = 'noreferrer';
    link.className = 'external';
    li.append(link);
    sources.append(li);
  }
  prompt.value = brief(t, lang);
  showPrompt(false);
  document.title = c.title + ' · ' + tr('重见山河', 'China in Time');
}

function collapse() {
  revision++;
  detail.hidden = true;
  element('shelves').append(detail);
  current = '';
  document.title = tr('选题目录 · 重见山河', 'Project index · China in Time');
  for (const b of list.querySelectorAll('.topic')) {
    b.removeAttribute('aria-pressed');
    b.setAttribute('aria-expanded', 'false');
  }
  saveState();
}

function select(t: Topic, clicked: boolean) {
  if (clicked && mobile.matches && current === t.id) {
    collapse();
    return;
  }
  current = t.id;
  const sequence = Array.from(list.querySelectorAll<HTMLButtonElement>('button.topic'));
  const selected = sequence.find((b) => b.dataset.id === current)!;
  for (const b of sequence) {
    if (mobile.matches) {
      b.removeAttribute('aria-pressed');
      b.setAttribute('aria-expanded', String(b === selected));
    } else {
      b.removeAttribute('aria-expanded');
      b.setAttribute('aria-pressed', String(b === selected));
    }
  }
  if (mobile.matches) selected.after(detail);
  else element('shelves').append(detail);
  detail.hidden = false;
  showDetail(t);
  if (clicked && mobile.matches) selected.scrollIntoView({ block: 'start' });
  saveState();
}

function render() {
  const shown = topics.filter((t) => matches(t, filter, query.value));
  for (const btn of filters.querySelectorAll('button'))
    btn.setAttribute('aria-pressed', String(btn.dataset.id === filter));
  element('empty').hidden = !!shown.length;
  element('shelves').hidden = !shown.length;
  set('result', tr(`找到 ${shown.length} 项`, `${shown.length} results`));
  list.replaceChildren();
  for (const t of shown) {
    const b = document.createElement('button');
    b.onkeydown = (e) => {
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      const all = Array.from(list.querySelectorAll<HTMLButtonElement>('.topic'));
      const i = all.indexOf(b);
      const j =
        e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : i + (e.key === 'ArrowDown' ? 1 : -1);
      all[j]?.focus();
    };
    b.type = 'button';
    b.className = 'topic';
    b.dataset.id = t.id;
    b.setAttribute('aria-controls', 'detail');
    b.append(make('span', t.id), make('span', t[lang].title));
    const arrow = make('span', '↗');
    arrow.setAttribute('aria-hidden', 'true');
    b.append(arrow);
    b.onclick = () => select(t, true);
    list.append(b);
  }
  const selected =
    shown.find((t) => t.id === current) ??
    (!mobile.matches || shown.length === 1 ? shown[0] : undefined);
  if (selected) select(selected, false);
  else collapse();
}

query.oninput = render;
element('reset').onclick = () => {
  query.value = '';
  filter = 'all';
  render();
  query.focus();
};
element('language').onclick = () => {
  lang = lang === 'zh' ? 'en' : 'zh';
  staticLabels();
  render();
};
toggle.onclick = () => showPrompt(prompt.hidden);
copy.onclick = async () => {
  const sequence = revision;
  try {
    await navigator.clipboard.writeText(prompt.value);
    if (sequence === revision)
      set('feedback', tr('已复制，可以粘贴到新会话。', 'Copied. Paste it into a new session.'));
  } catch {
    if (sequence !== revision) return;
    showPrompt(true);
    prompt.focus();
    prompt.select();
    set('feedback', tr('已选中全文，请手动复制。', 'Prompt selected. Copy the text manually.'));
  }
};
mobile.addEventListener('change', render);
staticLabels();
render();
