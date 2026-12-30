// Going to another place from the menu, as src/game/input.ts does it. The next place may take four seconds to get ready, and
// until the page loads anew this one still listens to the keyboard. Checked with npm run verify.
let mode: 'play' | 'pause' = 'play';
let asked = false;
let leaving = false; // The menu is inert and the loading picture covers it.
let gone = false;

const begin = () => {
  mode = 'play';
};
export const escape = () => {
  if (gone || leaving) return;
  if (asked) asked = false;
  else if (mode === 'pause') begin();
  else mode = 'pause';
};
export const clickPlace = () => {
  if (mode === 'pause' && !leaving && !gone) asked = true;
};
export const clickStay = () => {
  asked = false;
};
export const clickLeave = () => {
  if (!asked || gone) return;
  asked = false;
  leaving = true;
};
export const clickResume = () => {
  if (mode !== 'pause' || leaving || gone) return;
  asked = false;
  begin();
};
export const reload = () => {
  if (leaving) gone = true;
};

export const noRoundBehindTheLoadingPicture = () => !leaving || mode === 'pause';
