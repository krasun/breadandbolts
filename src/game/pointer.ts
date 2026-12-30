// Holding the mouse pointer for aiming, and letting go of it.
import {pause} from './round.ts';
import {$, S, touching} from './state.ts';

export let noLock = 0;
let fails = 0;
let failT = 0;
let quiet = 0;
let wasL = 0;
let regain = false;
// Browsers may refuse the pointer right after Escape, so the first click after resuming may only
// have to fetch it. That click must not cost a bolt.
export const expectPointer = () => (regain = !touching && !noLock);
export function fetchesPointer() {
  const fetches = regain && !noLock && !document.pointerLockElement;
  regain = false;
  return fetches;
}
export function releasePointer() {
  if (!document.pointerLockElement) return;
  quiet = 1;
  document.exitPointerLock();
}
function lockFail() {
  const n = performance.now();
  if (n - failT < 60) return;
  failT = n;
  if (++fails >= 5) noLock = 1;
}
export function lock() {
  if (touching) return;
  if (!$('c').requestPointerLock) {
    noLock = 1;
    return;
  }
  try {
    const p = $('c').requestPointerLock();
    p?.catch?.(() => lockFail());
  } catch {
    lockFail();
  }
}
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement) {
    wasL = 1;
    fails = 0;
    quiet = 0;
    regain = false;
    // The browser may answer late, when the player is already in the tower view or the menu.
    if (S.mode !== 'play' || S.view !== 'archer') releasePointer();
  } else if (wasL) {
    wasL = 0;
    if (quiet) quiet = 0;
    else pause();
  }
});
document.addEventListener('pointerlockerror', lockFail);
