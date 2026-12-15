import { hours } from './dial-views.ts';
import { animals, words, type Language } from './evidence.ts';

// A modern selector. The paired volutes, ribs of the shell and the fish
// scales borrow their linework from our drawing of the west court. No
// physical dial is documented here. Each time is a real HTML button.
const repeat = (n: number, draw: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => draw(i)).join('');
const ring = (r: number, width: number, alpha = 1) =>
  `<circle r="${r}" fill="none" stroke-width="${width}" opacity="${alpha}"/>`;

function engraving() {
  const fleuron =
    'M0 -84Q-15 -97 0 -108Q15 -97 0 -84ZM0 -86V-102M-6 -89C-24 -87 -21 -105 -11 -100C-5 -96 -15 -90 -15 -96M6 -89C24 -87 21 -105 11 -100C5 -96 15 -90 15 -96';
  const separators = 'M0 -111L-2.5 -129L0 -138L2.5 -129Z M0 -138V-168M-2 -171L0 -174L2 -171L0 -168Z';
  return `<svg class="horary-metal" aria-hidden="true" viewBox="-202 -202 404 404">
    <defs>
      <linearGradient id="gilt" x1="0%" y1="0%" x2="100%" y2="76%">
        <stop stop-color="#eee5ad"/><stop offset=".16" stop-color="#ad7745"/>
        <stop offset=".36" stop-color="#fff3bc"/><stop offset=".54" stop-color="#bd9155"/>
        <stop offset=".81" stop-color="#f7d599"/><stop offset="1" stop-color="#82512f"/>
      </linearGradient>
      <radialGradient id="lacquer" cx=".38" cy=".29" r=".73">
        <stop stop-color="#206261"/><stop offset=".58" stop-color="#153c3d"/>
        <stop offset=".92" stop-color="#0c2527"/><stop offset="1" stop-color="#031314"/>
      </radialGradient>
      <radialGradient id="inlay">
        <stop stop-color="#bd4926"/><stop offset=".77" stop-color="#9e341f"/>
        <stop offset=".97" stop-color="#762e1c"/><stop offset="1" stop-color="#591f14"/>
      </radialGradient>
    </defs>
    <circle r="199" fill="url(#lacquer)"/>
    <g fill="none" stroke="url(#gilt)">
      ${ring(199, 2.4)}${ring(194.7, 4)}${ring(190.3, 1)}
      ${ring(176.7, 0.9)}${ring(108.6, 1)}${ring(82, 0.8)}
    </g>
    <g stroke="#ecc889" stroke-width="1" fill="none">
      ${repeat(144, (i) => `<path transform="rotate(${2.5 * i})" d="M0 -188v${i % 6 ? (i % 3 ? 4 : 6) : 9}" opacity="${i % 6 ? 0.7 : 1}"/>`)}
      ${repeat(
        12,
        (i) => `<g transform="rotate(${30 * i + 15})">
          <path d="${separators}" opacity=".76" fill="#b99b60" fill-opacity=".48"/>
          <path d="${fleuron}" opacity=".87"/>
          <path d="M-24 -94Q-14 -76 0 -87Q14 -76 24 -94M-24 -94Q-20 -103 -6 -104M24 -94Q20 -103 6 -104" opacity=".44"/>
        </g>`,
      )}
    </g>
    <g class="horary-pointer">
      <path d="M-42.5 -165A170.4 170.4 0 0 1 42.5 -165L27.7 -110A113.4 113.4 0 0 0 -27.7 -110Z" fill="url(#gilt)" stroke="#ffefbf"/>
      <path d="M-37.7 -162A166 166 0 0 1 37.7 -162L25.5 -114Q0 -119 -25.5 -114Z" stroke="#79531e" stroke-width="1.2" fill="none"/>
      <path d="M-9 -92L0 -104L9 -92L0 -89Z" fill="#ffe6a9"/>
      <path d="M-5 -93L0 -101L5 -93L0 -91Z" fill="#bf562d"/>
    </g>
    <circle class="horary-sun" r="77" fill="#0c2c2d"/>
    <g stroke="url(#gilt)">${ring(77, 2.5)}${ring(72, 0.8)}</g>
  </svg>`;
}
export function dialFace(lang: Language) {
  const title = lang === 'zh' ? '正午齐喷' : 'All twelve at noon';
  return (
    engraving() +
    hours
      .map(({ branch, animal, time }, i) => {
        const label = words(lang, animals[animal]!);
        const angle = (i * Math.PI) / 6;
        return `<button data-hour="${i}" aria-label="${branch} · ${label} · ${time}" style="left:${50 + 35.1 * Math.sin(angle)}%;top:${50 - 35.1 * Math.cos(angle)}%">
      <span>${branch}</span><small>${label}</small>
    </button>`;
      })
      .join('') +
    `<button data-hour="12" class="horary-centre" aria-label="${title}">
    <svg viewBox="-24 -13 48 28" fill="none" stroke="currentColor" stroke-width="1.25" aria-hidden="true">
      <path d="M-17 7h34M-11 11h22M-4 14h8M-9 5a9 9 0 1 1 18 0"/>
      ${repeat(9, (i) => `<path d="M0 -12v-3" transform="translate(0,5) rotate(${(i - 4) * 22.5})"/>`)}
    </svg>
    <span>${lang === 'zh' ? '正午' : 'Noon'}</span><small>${lang === 'zh' ? '十二齐喷' : 'All twelve'}</small>
  </button>`
  );
}
