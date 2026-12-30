// One boat at the Crossing and its boarding rope, as row(), climbOver() and letGo() in src/game/boats.ts move them.
// Checked with npm run verify.
let st: 'row' | 'tied' | 'loose' | 'adrift' = 'row';
let crew: 0 | 1 | 2 = 2;
let rope: 'none' | 'flying' | 'fast' = 'none';
let throws = 0;
let over = false;
// Whether the boat has had its step since something happened to it.
let stepped = false;

const letGo = () => {
  if (rope === 'none') return;
  rope = 'none';
  st = 'loose';
  throws += 1;
};
export const shootSomeone = () => {
  if (crew === 0) return;
  crew = crew === 2 ? 1 : 0;
  stepped = false;
};
export const cutRope = () => {
  letGo();
};
export const endRound = () => {
  if (over) return;
  over = true;
  stepped = false;
};
export const step = () => {
  if (st === 'row') row();
  else if (st === 'tied') climbOver();
  else if (st === 'loose') st = crew > 1 && throws < 3 ? 'row' : 'adrift';
  stepped = true;
};
function row() {
  if (crew === 0) {
    letGo();
    st = 'adrift';
    return;
  }
  if (over) {
    rope = 'none';
    return;
  }
  if (rope === 'flying') {
    rope = 'fast';
    st = 'tied';
  } else rope = 'flying';
}
function climbOver() {
  if (crew > 0) crew = crew === 2 ? 1 : 0;
  else {
    letGo();
    st = 'adrift';
  }
}

export const noRopeWithoutACrew = () => !stepped || rope === 'none' || st === 'tied' || crew > 0;
export const noRopeFrozenInTheAir = () => !stepped || !over || rope !== 'flying';
export const ropeOnlyFromABoardingBoat = () => rope === 'none' || st === 'row' || st === 'tied';
export const threeThrowsAtMost = () => throws <= 3;
