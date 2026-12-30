// Pausing and resuming the sound, as hush() and initAudio() in src/audio.ts do it. The browser suspends and resumes the audio
// thread some time after it is asked to, in the order it was asked. Checked with npm run verify.
let mode: 'play' | 'pause' = 'play';
let state: 'running' | 'suspended' = 'running'; // A.state
let orders: ('running' | 'suspended')[] = [];
let rest: 'none' | 'armed' | 'fired' = 'none';

const initAudio = () => {
  const paused = rest !== 'none';
  rest = 'none';
  if (paused || state !== 'running') orders.push('running');
};
export const pause = () => {
  if (mode !== 'play') return;
  mode = 'pause';
  if (rest === 'none') rest = 'armed';
};
export const timer = () => {
  if (rest !== 'armed') return;
  rest = 'fired';
  orders.push('suspended');
};
export const resume = () => {
  if (mode !== 'pause' || orders.length > 2) return;
  mode = 'play';
  initAudio();
};
export const browserObeys = () => {
  const next = orders.shift();
  if (next) state = next;
};

export const heardWhilePlaying = () => mode !== 'play' || orders.length > 0 || state === 'running';
export const silentWhilePaused = () => mode !== 'pause' || rest !== 'fired' || orders.length > 0 || state === 'suspended';
