// The wake lock that keeps a phone's screen on, as stayAwake() and letSleep() in src/game/phone.ts hold it. The browser
// answers later, and may refuse. Checked with npm run verify.
let mode: 'play' | 'pause' = 'play';
let held = false;
let asking = false;

const stayAwake = () => {
  if (!held && !asking && mode === 'play') asking = true;
};
export const tap = () => {
  stayAwake();
};
export const pause = () => {
  mode = 'pause';
  held = false;
};
export const resume = () => {
  mode = 'play';
  stayAwake();
};
export const grant = () => {
  if (!asking) return;
  held = mode === 'play';
  asking = false;
};
export const refuse = () => {
  asking = false;
};
export const browserReleases = () => {
  held = false;
};

export const screenMaySleepInTheMenu = () => mode === 'play' || !held;
