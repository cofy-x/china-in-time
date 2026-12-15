const root = document.querySelector<HTMLElement>('#experience')!;
let release: (() => void) | undefined;
let current = 0;

async function start() {
  const id = ++current;
  try {
    const scene = await import('@china-in-time/scene-haiyantang');
    if (id === current) release = scene.mount(root);
  } catch (error) {
    if (id !== current) return;
    console.error(error);
    const query = location.protocol === 'file:' ? location.hash.slice(1) : location.search;
    const en = new URLSearchParams(query).get('lang') === 'en';
    root.textContent = en ? 'Unable to open Haiyantang. ' : '暂时无法打开海晏堂。';
    const link = document.createElement('a');
    link.href = location.href;
    link.style.color = 'inherit';
    link.textContent = en ? 'Try again' : '重新载入';
    root.append(link);
  }
}
window.addEventListener('pagehide', () => {
  current++;
  release?.();
  release = undefined;
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted) void start();
});
void start();
