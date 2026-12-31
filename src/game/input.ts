// Mouse, keyboard and menu controls. Touch controls are in ../touch.js.
import {initAudio} from '../audio.ts';
import {clamp} from '../core.ts';
import {LIGHT, choice, choose, keep, recall} from '../light.ts';
import {takePost} from './arena.ts';
import {ARENA, HOME, address, PLACE, SPOTS} from '../place.ts';
import type {Place} from '../place.ts';
import {helpAhead} from '../helpers.ts';
import {touchControls} from '../touch.ts';
import {sight} from './bolts.ts';
import {camera, returnToArcher} from './cameras.ts';
import {cmdClick, view, zoomMap} from './command.ts';
import {select} from './garrison.ts';
import {requestResize} from './graphics.ts';
import {ld} from './loading.ts';
import {wake} from './loop.ts';
import {endIntro} from './mission.ts';
import {jump, press} from './player.ts';
import {fetchesPointer, lock, noLock} from './pointer.ts';
import {begin, pause} from './round.ts';
import {mix, setMix, tapSpeaker} from './soundtrack.ts';
import {cam} from './stage.ts';
import {$, K, S, TEST, mobile, releaseKeys, touching} from './state.ts';

document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
function showHomeResult() {
  if (!HOME || S.mode !== 'end' || !$('menu').hidden) return false;
  $('menu').hidden = false;
  return true;
}
if (HOME) $('c').addEventListener('click', showHomeResult);
// Any key or click ends the opening of a round, and does nothing else.
for (const event of ['pointerdown', 'mousedown', 'keydown'] as const)
  addEventListener(
    event,
    e => {
      if (S.mode !== 'play' || !S.intro || (e instanceof KeyboardEvent && (e.code === 'Escape' || e.code === 'KeyM'))) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      endIntro(true);
    },
    true
  );
let downT = 0;
// A window that lost focus while the game loaded waits in the menu instead of starting without you.
export let away = false;
addEventListener('focus', () => (away = false));
let dev = /Mac/.test(navigator.platform || navigator.userAgent) ? 'pad' : 'mouse';
const pad = () => dev === 'pad';
addEventListener('resize', () => {
  requestResize();
  wake();
});
const AIM = 'bread-and-bolts-sensitivity';
const saved = +((mobile && recall(AIM)) || 1);
let sens = saved >= 0.2 && saved <= 2.5 ? saved : 1;
$('sens').value = String(sens);
$('gfx').value = choice;
// New graphics reload the page, so a round in progress is only given up after a yes.
function regraph() {
  choose($('gfx').value);
  history.replaceState(null, '', address(location, PLACE, false));
  location.reload();
}
// The other places on the menu's map. Going to one loads the page again, so it asks first.
let asked: HTMLElement | null = null;
export function offerPlaces() {
  for (const spot of document.querySelectorAll<HTMLElement>('.spot')) {
    if (spot.classList.contains('here')) {
      spot.setAttribute('aria-current', 'location');
      spot.setAttribute('aria-disabled', 'true');
      continue;
    }
    spot.setAttribute('tabindex', '0');
    // Its pictures arrive while the pointer is still on the way, and its world is shaped during the question.
    spot.onpointerenter = spot.onfocus = () => void prepare(plain(placeOf(spot)), false);
    spot.onclick = () => askToMove(spot);
    spot.onkeydown = e => {
      if (e.code !== 'Enter' && e.code !== 'Space') return;
      e.preventDefault();
      askToMove(spot);
    };
  }
}
const placeOf = (spot: HTMLElement | null) => (Object.keys(SPOTS) as Place[]).find(p => SPOTS[p] === spot?.id) ?? 'desert';
// index.html knows the desert by an empty name.
const plain = (place: Place) => (place === 'desert' ? '' : place);
const shapeAhead = (place: Place) => Promise.all([prepare(plain(place), !LIGHT), helpAhead(place)]);
function askToMove(spot: HTMLElement) {
  stay();
  const place = placeOf(spot);
  void shapeAhead(place);
  asked = spot;
  spot.classList.add('asked');
  $('where').textContent = place === 'home' ? 'Go home?' : `Go to the ${spot.getAttribute('aria-label')!.toLowerCase()}?`;
  const box = $('move'),
    dot = spot.querySelector('.reach')!.getBoundingClientRect();
  box.hidden = false;
  // Left of the dot, where the map has no names, and always on the screen.
  box.style.left = Math.max(10, dot.left - box.offsetWidth) + 'px';
  box.style.top = clamp(dot.top + dot.height / 2 - box.offsetHeight / 2, 10, innerHeight - box.offsetHeight - 10) + 'px';
  $('stay').focus();
}
// The opening picture of the place shows at once. Whatever is still being shaped finishes behind it, because a new page
// would have to start over.
async function moveTo(place: Place) {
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
function stay() {
  asked?.classList.remove('asked');
  asked = null;
  $('move').hidden = true;
}
$('stay').onclick = () => {
  const spot = asked;
  stay();
  spot?.focus();
};
$('leave').onclick = () => {
  const place = placeOf(asked);
  stay();
  void moveTo(place);
};
$('menu').addEventListener('pointerdown', e => {
  if (!(e.target as Element).closest('#move,.spot')) stay();
});
addEventListener('resize', stay);
function keepGraphics() {
  $('gfx').value = choice;
  $('ask').hidden = true;
}
$('gfx').onchange = () => {
  if (S.mode !== 'pause') regraph();
  else $('ask').hidden = $('gfx').value === choice;
};
$('yes').onclick = regraph;
$('no').onclick = () => {
  keepGraphics();
  $('gfx').focus();
};
$('sens').oninput = e => (sens = +(e.target as HTMLInputElement).value);
$('sens').onchange = () => {
  if (mobile) keep(AIM, String(sens));
};
// While dragging, the volume to come back to after muting stays as it was.
$('vol').oninput = e => mix(+(e.target as HTMLInputElement).value, false);
$('vol').onchange = e => setMix(+(e.target as HTMLInputElement).value);
$('go').onclick = e => {
  keepGraphics();
  stay();
  (e.currentTarget as HTMLElement).blur();
  begin();
};
function toggleView() {
  if (HOME) return;
  if (S.mode !== 'play' || S.over || S.dead) return;
  if (S.ac) returnToArcher();
  initAudio();
  if (ARENA) return takePost(!S.mound);
  view(S.view === 'cmd' ? 'archer' : 'cmd');
}
$('help').onclick = e => {
  (e.currentTarget as HTMLElement).blur();
  pause();
};
$('modes').onclick = e => {
  (e.currentTarget as HTMLElement).blur();
  toggleView();
};
$('speaker').onclick = e => {
  (e.currentTarget as HTMLElement).blur();
  tapSpeaker();
};
function trigger() {
  if (S.mode !== 'play' || S.over || S.dead || S.view !== 'archer') return;
  if (S.ac) {
    returnToArcher();
    camera(0);
    return;
  }
  initAudio();
  if (!document.pointerLockElement && !TEST && !noLock) lock();
  press();
}
addEventListener('mousemove', e => {
  if (touching || (HOME && S.over)) return;
  sight.cursor(e.clientX, e.clientY);
  if (S.mode != 'play' || S.ac || S.dead || S.view != 'archer' || (!document.pointerLockElement && !TEST && !noLock)) return;
  const k = 0.0021 * sens * (cam.fov / 58) * (pad() ? 1.3 : 1) * (S.onT && pad() ? 0.55 : 1);
  S.yaw -= clamp(e.movementX, -250, 250) * k;
  S.pitch = clamp(S.pitch - clamp(e.movementY, -250, 250) * k, -1.3, 1.2);
  S.lx = clamp(S.lx - e.movementX * 0.00012, -0.03, 0.03);
  S.ly = clamp(S.ly + e.movementY * 0.00012, -0.03, 0.03);
});
touchControls({S, K, cam, sensitivity: () => sens, trigger, jump, toggleView, cmdClick, zoomMap, initAudio, tapSpeaker});
addEventListener('mousedown', e => {
  if (touching || (e.target as Element).closest?.('#mobile')) return;
  if (S.mode !== 'play' || S.over || S.dead === 1 || (e.target as Element).closest?.('#menu,#modes,#help,#speaker,#tut')) return;
  downT = performance.now();
  if (S.view === 'cmd') {
    if (e.target === $('c')) {
      if (e.button === 0 && !e.ctrlKey) cmdClick(e.clientX, e.clientY);
      else select(null);
    }
    return;
  }
  if (e.button === 0 && !e.ctrlKey) {
    if (fetchesPointer()) lock();
    else trigger();
  }
  if (e.button === 2 || (e.button === 0 && e.ctrlKey)) {
    initAudio();
    if (!document.pointerLockElement && !TEST && !noLock) lock();
    if (!S.ac) act('KeyF');
  }
});
$('shoot').onclick = e => {
  (e.currentTarget as HTMLElement).blur();
  if (!e.detail) trigger();
};
addEventListener('mouseup', e => {
  if (S.mode !== 'play' || (e.target as Element).closest?.('#menu,#modes,#help,#speaker,#tut')) return;
  if ((e.button === 2 || e.ctrlKey) && performance.now() - downT > 280) dev = 'mouse';
});
addEventListener('contextmenu', e => e.preventDefault());
const shootKey = (e: KeyboardEvent) => e.code === 'KeyE' || e.code === 'Enter';
addEventListener('keydown', e => {
  if (e.code === 'KeyM' && !e.ctrlKey && !e.metaKey && !e.altKey && !(e.target as Element).closest?.('select')) {
    if (!e.repeat) tapSpeaker();
    return;
  }
  if (HOME && (e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space') && showHomeResult()) {
    e.preventDefault();
    return;
  }
  if (e.code === 'Escape') {
    if (e.repeat || $('menu').inert) return; // Another place is on its way, see moveTo().
    if (asked) return stay();
    if (S.mode === 'pause') {
      keepGraphics();
      return begin();
    }
    if (S.view === 'cmd' && S.sel) return select(null);
    return pause();
  }
  // Leave the browser its own shortcuts. Ctrl alone may be held down for anything else.
  if (e.metaKey || e.altKey || (e.ctrlKey && !/^(Control|Arrow|Key[WASD]$|Shift)/.test(e.code))) return;
  if (S.mode !== 'play' || S.over) return;
  if (e.code === 'Tab') {
    e.preventDefault();
    if (!e.repeat) toggleView();
    return;
  }
  if (S.dead === 1) return;
  if (shootKey(e) && S.view === 'archer') {
    e.preventDefault();
    if (!e.repeat) trigger();
    return;
  }
  if (e.code.startsWith('Arrow')) e.preventDefault();
  K[e.code] = 1;
  if (S.ac || e.repeat) return;
  if (S.view === 'cmd') {
    if (e.code === 'KeyF') zoomMap();
    return;
  }
  if (e.code === 'Space') e.preventDefault();
  act(e.code);
});
// S.tut holds one bit for each opening label still to be tried, in their order on screen.
const LABELS = ['KeyF', HOME ? 'KeyC' : 'KeyZ', 'Space'];
function act(code: string) {
  const label = LABELS.indexOf(code);
  if (label >= 0) S.tut &= ~(1 << label);
  if (code === 'KeyC') S.pose = S.pose === 1 ? 0 : 1;
  if (code === 'KeyZ') S.pose = S.pose === 2 ? 0 : 2;
  if (code === 'KeyF') S.want = !S.want;
  if (code === 'Space') {
    if (S.pose) S.pose = 0;
    else if (!S.air) jump();
    else S.jumpBuffer = 0.12;
  }
}
for (const b of $('tut').children as Iterable<HTMLElement>)
  b.onclick = () => {
    b.blur();
    if (S.mode !== 'play' || S.over || S.dead === 1 || S.ac || S.view !== 'archer' || !S.tut) return;
    initAudio();
    act(b.dataset.key!);
    // The pointer stays free for the other labels until the last one is used.
    if (!S.tut && !document.pointerLockElement && !TEST && !noLock) lock();
  };
addEventListener('keyup', e => {
  K[e.code] = 0;
});
addEventListener('blur', () => {
  releaseKeys();
  away = true;
  if (!TEST) pause();
});
