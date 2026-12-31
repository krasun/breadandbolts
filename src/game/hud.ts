// Numbers, circles and hints on the game screen.
import {U, clamp} from '../core.ts';
import {WINDOW, fade, settle} from '../feel.ts';
import {keep, LIGHT, recall, SOFTWARE} from '../light.ts';
import {map} from '../map.ts';
import {postLabel} from './arena.ts';
import {ARENA, HOME, SAY, SHIP} from '../place.ts';
import {STATION} from '../world.ts';
import {souls} from './boats.ts';
import {arrows, sight} from './bolts.ts';
import {panel} from './command.ts';
import {assault} from './caravan.ts';
import {pads} from './garrison.ts';
import {fadeMessage} from './notices.ts';
import {husks} from './people.ts';
import {team} from './roster.ts';
import {PROMPT, SPEED, startOf} from './rules.ts';
import {cam} from './stage.ts';
import {$, S, reduced, remaining, set, touching} from './state.ts';

// The white incoming trail already accounts for walls and for the player's stance.
const COVER = 'bread-and-bolts-cover';
let learned = !!recall(COVER);
function teachCover() {
  const playing = !S.dead && !S.over && !S.ac && !S.intro && S.view === 'archer';
  if (S.pose && !learned) {
    learned = true;
    keep(COVER, '1');
  }
  if (playing && !learned && !S.coverUntil && arrows.some(a => HOME ? a.who === 'e' && a.dmg === 0 : a.hits))
    S.coverUntil = S.clock + 5;
  const show = playing && !learned && S.clock < S.coverUntil;
  set('cover', show, v => {
    $('cover').hidden = !v;
    $('pose').classList.toggle('hint', v);
  });
  set('stance', S.pose, v => $('stance').textContent = ['Standing', 'Crouched', 'Seated'][v]);
}
const aims = [$('ring'), $('landing')];
export function hud(dt: number) {
  // The aim and landing circles are drawn at twice the real spread, so the small stance differences stay readable.
  // They glide between sizes and fade as they widen. The shot itself uses the real spread at once.
  teachCover();
  const wide = settle(S, dt),
    ring = 8 + ((2 * wide) / Math.tan((cam.fov * Math.PI) / 360)) * innerHeight;
  set('ring', ring.toFixed(1), v => {
    for (const e of aims) e.style.setProperty('--r', v + 'px');
  });
  set('fade', fade(wide).toFixed(2), v => {
    for (const e of aims) e.style.setProperty('--fade', v);
  });
  // Each opening label dims once its move is used. They all leave together after the third.
  set('tut', S.tut > 0 && S.view === 'archer' && !S.over, v => $('tut').classList.toggle('on', v));
  set('learnt', S.tut, v => {
    [...$('tut').children].forEach((b, i) => b.classList.toggle('used', !((v >> i) & 1)));
  });
  // The movement keys leave with the first step.
  if (S.view === 'archer' && S.speed > 0.05) S.walk = 0;
  set('walk', S.walk > 0 && S.view === 'archer' && !S.over, v => $('walk').classList.toggle('on', v));
  // Until a first tower stands: how to reach the tower view, then what to pick there.
  const ask = S.raise && !S.over && !S.dead && (S.trained || S.clock >= PROMPT) && S.clock < startOf(1, S.trained) && !(S.sel && !S.sel.tw);
  set('raise', ask ? S.view + touching : '', v => {
    const e = $('raise');
    if (v)
      e.innerHTML =
        S.view === 'cmd'
          ? (touching ? 'Tap' : 'Click') + ' a free foundation'
          : touching
            ? 'Tap Towers to build one'
            : '<kbd>Tab</kbd>Build a tower';
    e.classList.toggle('on', !!v);
  });
  // The map is painted by the processor too, so there it moves in small steps.
  if (
    !HOME && (!touching || innerHeight > 390) &&
    (!(LIGHT && SOFTWARE) || Math.abs(U.time.value - charted) > 0.2) &&
    ((charted = U.time.value), true)
  )
    map(S, husks.L, pads, STATION, team.friends, assault.engines);
  // Your own kills, hidden until the first. The number waits out a bolt camera, which hides the HUD, so the change is seen.
  if (!S.ac)
    set('kills', S.kills, v => {
      $('kills').textContent = String(v || '');
      $('tr').classList.toggle('on', v > 0);
      if (v && !reduced.matches)
        $('slain').animate([{transform: 'scale(1.7)'}, {transform: 'none'}], {
          duration: 280,
          easing: 'cubic-bezier(.2,.8,.3,1.2)'
        });
    });
  set('chain', S.chain, v => {
    $('chain').hidden = v < 2;
    $('count').textContent = v + ' hits';
    $('chain').classList.toggle('max', v >= 5);
  });
  set('fuse', S.chain > 1 ? Math.ceil((S.ttl / WINDOW) * 120) * 3 : 0, v => {
    $('fuse').hidden = !v;
    $('fuse').style.setProperty('--a', v + 'deg');
  });
  set('reward', clamp(S.reward * 4), v => ($('reward').style.opacity = String(v * 0.78)));
  set('bolts', remaining(), v => {
    $('ammo').textContent = String(v);
    $('ammo').classList.toggle('low', v <= 10);
    $('shoot').disabled = !v;
  });
  if (SHIP) set('alive', souls().alive, v => ($('alive').textContent = String(v)));
  fadeMessage(dt);
  const bal = S.phase == 'bal';
  set('tm', Math.max(0, Math.ceil(S.rest > 0 ? S.rest : S.tl)), v => {
    $('tm').textContent = v < 0 ? '' : ((v / 60) | 0) + ':' + String(v % 60).padStart(2, '0');
    $('tm').className = v >= 0 && v <= (S.rest > 0 ? 5 : 10) ? 'lo' : '';
  });
  set(
    'tl',
    bal ? 2 : S.rest > 0 ? 1 : 0,
    v => ($('tml').textContent = [SAY.survive, 'Next wave', 'Raiders arrive in'][v])
  );
  const ready = remaining() > 0;
  if (!HOME) sight.update(S, husks, dt, ready && !S.rel && !S.dead ? SPEED : 0);
  if (ARENA) postLabel();
  else if (!HOME) panel();
}
let charted = -1;
