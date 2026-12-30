// Where you are and what you see: standing, falling, choosing a post, the tower view and the bolt camera. From
// src/game/player.ts, death.ts, command.ts, garrison.ts, cameras.ts and round.ts. Checked with npm run verify.
type Post = 'a' | 'b';
let hp: 0 | 50 | 100 = 100;
let dead: 0 | 1 | 2 = 0;
let view: 'archer' | 'cmd' = 'archer';
let at: Post | null = null;
let ac = false; // The bolt camera.
let over = false;
const stands: Record<Post, boolean> = {a: true, b: true};

const die = () => {
  view = 'archer';
  at = null;
  dead = 1;
};
const damage = (n: number) => {
  if (over || dead || ac) return;
  hp = hp - n <= 0 ? 0 : 50;
  if (hp === 0) die();
};
export const arrow = () => {
  damage(50);
};
export const towerFalls = (w: Post) => {
  if (!stands[w]) return;
  if (at === w) {
    ac = false;
    damage(hp);
    if (at === w) at = null;
  }
  stands[w] = false;
};
export const rebuild = (w: Post) => {
  if (!over) stands[w] = true;
};
export const fiveSecondsLater = () => {
  if (dead !== 1 || over) return;
  dead = 2;
  view = 'cmd';
};
// A click in the tower view: a tower, or the ledge.
export const goTo = (w: Post | null) => {
  if (view !== 'cmd' || over || dead === 1 || (w && !stands[w])) return;
  if (dead) hp = 100;
  dead = 0;
  at = w;
  view = 'archer';
};
export const toggleView = () => {
  if (over || dead) return;
  ac = false;
  view = view === 'cmd' ? 'archer' : 'cmd';
};
export const killWithABodyShot = () => {
  if (!ac && !over && !dead && view === 'archer') ac = true;
};
export const replayEnds = () => {
  ac = false;
};
export const end = () => {
  if (over) return;
  over = true;
  dead = 0;
  ac = false;
  view = 'archer';
};
export const playAgain = () => {
  if (!over) return;
  over = false;
  hp = 100;
  at = null;
  stands.a = stands.b = true;
};

export const standsOnlyOnATower = () => at === null || stands[at];
export const fallsInHisOwnView = () => dead !== 1 || (view === 'archer' && at === null && !ac);
export const choosesInTheTowerView = () => dead !== 2 || view === 'cmd';
export const upMeansAlive = () => dead !== 0 || over || hp > 0;
export const replayOnlyWhileFighting = () => !ac || (view === 'archer' && dead === 0 && !over);
export const nobodyIsDownOnceItIsOver = () => !over || dead === 0;
