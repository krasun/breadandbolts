// What makes a phone feel like a console: the screen stays on, the game fills it, and hits can be felt.
// None of this runs on a computer.
import {keep, recall} from '../light.ts';
import {$, S, TEST, mobile, touching} from './state.ts';

// ---------- the screen stays on: aiming with a still thumb looks like an idle phone ----------
let held: WakeLockSentinel | null = null;
let asking = false;
export async function stayAwake() {
  if (!mobile || held || asking || S.mode !== 'play' || !navigator.wakeLock) return;
  asking = true;
  try {
    const lock = await navigator.wakeLock.request('screen');
    held = lock;
    // The browser lets go by itself when the page is hidden.
    lock.addEventListener('release', () => {
      if (held === lock) held = null;
    });
    // The round may have paused or ended while the browser was answering.
    if ((S.mode as string) !== 'play') letSleep();
  } catch {
    // Refused, for example to save the battery. The next tap asks again.
  }
  asking = false;
}
export function letSleep() {
  held?.release().catch(() => {});
  held = null;
}

// ---------- the menu's switches, on until the player turns them off ----------
function option(id: 'full' | 'buzz', able: boolean, change: (on: boolean) => void) {
  const key = 'bread-and-bolts-' + id,
    box = $(id);
  box.checked = able && recall(key) !== 'off';
  (box.parentElement as HTMLElement).hidden = !able;
  box.onchange = () => {
    keep(key, box.checked ? '' : 'off');
    change(box.checked);
  };
  return () => box.checked;
}

// ---------- vibration ----------
const buzzes = option('buzz', mobile && !!navigator.vibrate, on => on && navigator.vibrate(30));
export function buzz(ms: number) {
  if (touching && buzzes()) navigator.vibrate(ms);
}

// ---------- full screen, held sideways ----------
// Only where the browser can also hold the picture sideways. Safari on iPad cannot, and there a
// swipe down leaves full screen, which is how you aim.
type Turn = ScreenOrientation & {lock?: (to: 'landscape') => Promise<void>};
const turn = screen.orientation as Turn | undefined;
let left = false;
const fills = option('full', mobile && !!turn?.lock && !!document.documentElement.requestFullscreen, on => {
  left = false;
  if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {});
});
async function fill() {
  if (TEST || left || !fills() || S.mode !== 'play' || document.fullscreenElement) return;
  try {
    await document.documentElement.requestFullscreen({navigationUI: 'hide'});
    await turn!.lock!('landscape');
  } catch {
    // Refused. The game plays on as it is.
  }
}
// Whoever swipes out of full screen keeps it that way for the visit.
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && S.mode === 'play' && !document.hidden) left = true;
});
if (mobile) {
  // The first round starts by itself, and browsers only agree to these after a touch.
  addEventListener('pointerdown', stayAwake, true);
  addEventListener('touchend', fill, true);
}
