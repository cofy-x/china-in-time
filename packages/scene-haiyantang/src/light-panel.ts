import { lighting, lights, type Lighting } from './lighting.ts';
import { words, type Language } from './evidence.ts';
import { inks, methods, type Ink } from './etching.ts';

// Separate the lighting selector from the period selector. The medallions
// are schematic skies and carry no architectural or documentary detail.
function sky(key: Lighting) {
  const moon = key === 'moon';
  const after = key === 'rain';
  const x = after ? 52 : moon ? 34 : 43;
  return `<svg viewBox="0 0 86 86" aria-hidden="true" class="emblem ${key}">
    <circle cx="${x}" cy="${after ? 41 : 28}" r="${after ? 14 : moon ? 11 : 12}" fill="currentColor"/>
    <g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1">
      ${
        after
          ? '<path d="M0 37H47M15 31h16q5-10 13 0h30M62 42H78M58 46H86M0 43h27"/>'
          : moon
            ? '<path d="M55 14v5m-2-2.5h4m6 18v5m-2-2.5h4M13 28h1m40 0h1M22 44h1m40-20h1"/>'
            : '<path d="M43 9V4m19 24h5m-43 0h-5m24 19v-4M30 15l-4-4m30 4 4-4M30 41l-4 4m30-4 4 4"/>'
      }
      <path opacity=".72" d="M-1 57H87M9 61h19m24 0h21m-39 1 14-1M17 68h18m21 1h8m-31 5h18m-9-7h8"/>
    </g>
  </svg>`;
}

export function lightPanel(lang: Language, selected: Lighting, ink: Ink) {
  const zh = lang === 'zh';
  return `<section class="light-options">
    <div role="group" aria-label="${zh ? '光景' : 'Light'}">${lighting.map((k) => `<button aria-pressed="${k === selected}" data-light="${k}">${sky(k)}<span>${words(lang, lights[k])}</span></button>`).join('')}</div>
    <div class="impressions" role="group" aria-label="${zh ? '漫游画风' : 'View style'}">${inks.map((k) => `<button aria-pressed="${ink === k}" data-ink="${k}"><i aria-hidden="true"></i>${words(lang, methods[k])}</button>`).join('')}</div>
    <p>${zh ? '试试在铜版画中行走。排线取意于西洋楼铜版画，天气、灯火与月下水景均为艺术演绎。' : 'Walk through a moving etching inspired by the Western Mansions engravings. Weather, lamplight and fountains by moonlight are imagined.'}</p>
  </section>`;
}
