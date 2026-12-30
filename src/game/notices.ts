// Words and icons for the player: the banner, the feed and what a shot did.
import {$, S} from './state.ts';

let sayT = 0;
export function say(a: string | string | number | (string | number)[][], t = 3.2, num = '', note = '') {
  const m = $('msg'),
    n = document.createElement('b');
  n.textContent = num;
  m.children[0].replaceChildren(...((num ? [n, ' ' + a] : [a]) as (string | Node)[]));
  m.children[1].textContent = note;
  m.style.opacity = '1';
  sayT = t;
}
// A banner that waits for its turn, so it never replaces a wave's. still: whether it is worth saying by then.
let waiting: {text: string; note: string; still: () => boolean; in: number} | null = null;
export function sayNext(text: string, note: string, still: () => boolean) {
  waiting = {text, note, still, in: 1.2};
}
// Take the message down at once.
export function unsay() {
  sayT = 0;
  waiting = null;
  $('msg').style.opacity = '0';
}
export const saying = () => sayT > 0;
export function fadeMessage(dt: number) {
  if (S.view === 'cmd') return; // Nobody sees it there, so it waits.
  if (sayT > 0 && (sayT -= dt) <= 0) $('msg').style.opacity = '0';
  if (!waiting || S.dead || S.over || (waiting.in -= dt) > 0 || sayT > 0) return;
  const {text, note, still} = waiting;
  waiting = null;
  if (still()) say(text, 8, '', note);
}
export function feed(t: string) {
  const d = document.createElement('div');
  d.textContent = t;
  $('feed').append(d);
  setTimeout(() => d.remove(), 5000);
  while ($('feed').children.length > 4) $('feed').firstChild!.remove();
}
// What a shot did, as an icon. The name is for screen readers. Each part is 'motion|path',
// and the motions are the n-* rules in index.html.
const NOTES = {
  shield: [
    'Shield broken',
    'n-left|M13 2.8 12 2.5 4 5v6.5c0 4.7 3 7.8 6.5 9.5L14 12.5 10 9z',
    'n-right|M13 2.8 20 5v6.5c0 5-3.4 8.3-8 10l-1.5-.5L14 12.5 10 9z',
    'n-shard|M12 0v-2.5M1.5 4-.5 2.8M22.5 4l2-1.2M2.5 17.5l-2 1.3M21.5 17.5l2 1.3'
  ],
  head: [
    'Headshot',
    'n-jolt|M9 21.5v-3C7 17.2 6 15 6 12.3 6 7.8 8.6 5 12 5c3.3 0 5.3 2.3 5.3 5.3l1.5 3.4-1.5.6v2c0 1.2-.7 1.8-1.8 1.8H14v3.4',
    'n-bolt|M22.5 5 1.5 13M5 14.2 1.5 13 3 9.6M23 8.2l-2.7-2.4 1.2-3.4'
  ],
  pierced: ['Pierced', 'n-pop|M8 5.5a4 6.5 0 0 1 0 13', 'n-pop n-late|M13 5.5a4 6.5 0 0 1 0 13', 'n-dart|M2 12h19M17 8l4 4-4 4'],
  practice: [
    'Practice target',
    'n-neck|M9 3h6M10 3v3.5l2 1.7 2-1.7V3',
    'n-potl|M10 6.5C6.5 8 5 10.5 5 13.5l3.5-1.2 2.5 2.2 1-6.3z',
    'n-potr|M14 6.5c3.5 1.5 5 4 5 7l-3.5 1.3-4.5-.3 1-6.3z',
    'n-base|M5 13.5c0 3.5 2 6 4.5 7.5h5c2.5-1.5 4.5-4 4.5-7.5l-3.5 1.3-4.5-.3-2.5-2.2z'
  ],
  oil: [
    'Oil burst',
    'n-flare|M12 2.5c.5 4 6 6.5 6 12a6 6 0 0 1-12 0c0-2.5 1.5-4 2.5-5.5.5 1.5 1 2 2 2.5C10 8.5 10.5 5 12 2.5z',
    'n-shard|M12-1v-2.5M3.5 4 1.7 2.2M20.5 4l1.8-1.8M1.5 12H-1M22.5 12H25'
  ],
  hook: ['Rope cut', '|M3 4h5a5 5 0 0 1 0 10', 'n-left|M12.5 9.5 21 6', 'n-right|M12.5 14.5 21 19'],
  long: ['Long shot', '|M3 16v5h5', 'n-reach|M3 21 20 4', 'n-tip|M13.5 4H20v6.5'],
  down: ['Raider down', 'n-cutl|M4 3.5 17 17M13.5 19.5l6-6M18.5 18.5l2 2', 'n-cutr|M20 3.5 7 17M10.5 19.5l-6-6M5.5 18.5l-2 2'],
  standard: ['Standard taken', '|M7 21.5V2.5M4.5 21.5h5', 'n-wave|M7 4h12l-3 4 3 4H7'],
  bull: [
    'Bullseye',
    'n-pop n-later|M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
    'n-pop n-late|M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0z',
    'n-pop|M12 11.9v.2'
  ]
};
export function note(kind: keyof typeof NOTES) {
  const [name, ...parts] = NOTES[kind],
    r = $('reward');
  // Fresh elements restart the motion, even when the same icon shows twice in a row.
  r.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true">' +
    parts
      .map(part => {
        const [motion, path] = part.split('|');
        return '<path class="' + motion + '" d="' + path + '"/>';
      })
      .join('') +
    '</svg>';
  r.setAttribute('aria-label', name);
}
export function mark(k: boolean) {
  const h = $('hit');
  h.style.setProperty('--c', k ? 'var(--rd)' : 'var(--ink)');
  h.style.transition = 'none';
  h.style.opacity = '1';
  h.style.transform = 'rotate(45deg) scale(1.25)';
  requestAnimationFrame(() => {
    h.style.transition = '.35s';
    h.style.opacity = '0';
    h.style.transform = 'rotate(45deg)';
  });
}
