// The way home: how the game goes to another place, and on to the next one after a win.
import {helpAhead} from '../helpers.ts';
import {LIGHT} from '../light.ts';
import {address, NEXT, PLACE} from '../place.ts';
import type {Place} from '../place.ts';
import {ld} from './loading.ts';
import {$, TEST} from './state.ts';

// index.html knows the desert by an empty name.
export const plain = (place: Place) => (place === 'desert' ? '' : place);
export const shapeAhead = (place: Place) => Promise.all([prepare(plain(place), !LIGHT), helpAhead(place)]);
// The opening picture of the place shows at once. Whatever is still being shaped finishes behind it, because a new page
// would have to start over.
export async function moveTo(place: Place) {
  stopCount();
  if (SITE) {
    ld.classList.remove('go');
    document.body.append(ld);
    ld.style.setProperty('--p', '0');
    ld.style.setProperty('--b', '24px');
    $('lt').textContent = 'Loading';
    dress(plain(place));
    $('menu').inert = true;
    await Promise.race([shapeAhead(place), new Promise(r => setTimeout(r, 4000))]);
  }
  history.replaceState(null, '', address(location, place));
  location.reload();
}

// Seconds to read the result before the road goes on by itself.
const READ = 10;
// Checks play on in the same page after a win, unless they ask for the count.
const COUNTS = !TEST || location.hash.includes('onward');
const next = NEXT[PLACE];
let count = 0;
export function offerNext() {
  if (!next) return;
  void shapeAhead(next);
  $('next').hidden = false;
  if (!COUNTS) return;
  let left = READ;
  $('nextIn').textContent = ` (${left})`;
  clearInterval(count);
  count = window.setInterval(() => {
    if (document.hidden) return;
    $('nextIn').textContent = ` (${--left})`;
    if (!left) void moveTo(next);
  }, 1000);
}
// The button stays, so the player can still go on when ready.
export function stopCount() {
  clearInterval(count);
  $('nextIn').textContent = '';
}
export function hideNext() {
  stopCount();
  $('next').hidden = true;
}
if (next) $('nextName').textContent = next === 'home' ? 'Go home' : `On to the ${next === 'mountain-gates' ? 'village' : next}`;
$('next').onclick = () => {
  if (next) void moveTo(next);
};
// Whoever uses a button or a setting is not done here.
for (const event of ['pointerdown', 'focusin'])
  $('menu').addEventListener(event, e => {
    if ((e.target as Element).closest('button,.set')) stopCount();
  });
