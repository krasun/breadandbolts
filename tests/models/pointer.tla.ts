// The mouse pointer, as src/game/pointer.ts holds it for aiming. A browser answers a request for it later, and by then the
// player may be in the tower view or in the menu. Checked with npm run verify.
let mode: 'play' | 'pause' = 'play';
let view: 'archer' | 'cmd' = 'archer';
let held = false; // document.pointerLockElement
let asked = false; // A request the browser has not answered.
let leaving = false; // The browser has yet to report that the pointer is free.
let quiet = false;
let wasL = false;

const lock = () => {
  if (!held) asked = true;
};
const releasePointer = () => {
  if (!held) return;
  quiet = true;
  held = false;
  leaving = true;
};
const halt = () => {
  mode = 'pause';
  releasePointer();
};
export const toggleView = () => {
  if (mode !== 'play') return;
  view = view === 'cmd' ? 'archer' : 'cmd';
  if (view === 'cmd') releasePointer();
  else lock();
};
export const pause = () => {
  if (mode === 'play') halt();
};
export const resume = () => {
  if (mode !== 'pause') return;
  mode = 'play';
  if (view === 'archer') lock();
};
// The browser grants the pointer, and pointerlockchange follows.
export const grant = () => {
  if (!asked || leaving) return;
  asked = false;
  held = true;
  wasL = true;
  quiet = false;
  if (mode !== 'play' || view !== 'archer') releasePointer();
};
export const refuse = () => {
  asked = false;
};
const freed = () => {
  if (!wasL) return;
  wasL = false;
  if (quiet) quiet = false;
  else if (mode === 'play') halt();
};
export const reportFree = () => {
  if (!leaving) return;
  leaving = false;
  freed();
};
// Escape makes the browser itself let go.
export const browserFrees = () => {
  if (!held) return;
  held = false;
  freed();
};

export const heldOnlyToAim = () => !held || (mode === 'play' && view === 'archer');
