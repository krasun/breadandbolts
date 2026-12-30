// The banner that waits for its turn, from sayNext() and fadeMessage() in src/game/notices.ts, over two rounds. The boat it
// speaks of is the one of its own round: a new round makes new boats and leaves the old ones as they were.
// Checked with npm run verify.
type Round = 1 | 2;
let round: Round = 1;
let over = false;
let dead = false;
const boats: Record<Round, 'row' | 'tied' | 'loose'> = {1: 'row', 2: 'row'};
let waiting: Round | null = null;
let said: Round | null = null;

export const tieUp = () => {
  if (over || boats[round] !== 'row') return;
  boats[round] = 'tied';
  waiting = round;
};
export const cutLoose = () => {
  if (boats[round] === 'tied') boats[round] = 'loose';
};
// The message before it has faded.
export const fadeMessage = () => {
  if (waiting === null || dead || over) return;
  const about = waiting;
  waiting = null;
  if (boats[about] === 'tied') said = about;
};
export const fall = () => {
  if (over || dead) return;
  dead = true;
  waiting = null;
};
export const comeBack = () => {
  dead = false;
};
export const end = () => {
  over = true;
  dead = false;
};
export const playAgain = () => {
  if (!over || round === 2) return;
  waiting = null;
  round = 2;
  over = false;
  said = null;
};

export const speaksOfThisRound = () => said === null || said === round;
