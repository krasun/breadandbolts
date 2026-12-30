// Bolts, accuracy and streaks. The scoring is the game's own, from src/feel.ts. press() and practise() are copied from
// src/game/player.ts and src/game/targets.ts, with three bolts instead of a hundred. Checked with npm run verify.
import {award, miss} from '../../src/feel.ts';
import type {Feel, Shot} from '../../src/types.ts';

const BOLTS = 3;
const S = {shots: 0, hits: 0, chain: 0, bestChain: 0, ttl: 0, reward: 0};
let rel = false; // The arbalest is being reloaded.
let drawn = true; // Whether it was drawn again since the last shot.
let flying: {who: 'p'; scored: boolean; perfect: boolean}[] = [];
const feel = S as unknown as Feel;
const remaining = () => BOLTS - S.shots;

export const press = () => {
  if (remaining() <= 0 || rel || flying.length >= 2) return;
  S.shots++;
  drawn = false;
  flying.push({who: 'p', scored: false, perfect: false});
  if (remaining()) rel = true;
};
export const reloaded = () => {
  if (!rel) return;
  rel = false;
  drawn = true;
};
// A bolt breaks a pot and flies on.
export const hitPot = (i: 0 | 1) => {
  if (flying[i] && !flying[i].scored) award(feel, flying[i] as unknown as Shot, 'bal', 20, true);
};
export const hitRaider = (i: 0 | 1) => {
  if (!flying[i]) return;
  award(feel, flying[i] as unknown as Shot, 'body', 20, true);
  flying.splice(i, 1);
};
export const hitGround = (i: 0 | 1) => {
  if (!flying[i]) return;
  miss(feel, flying[i] as unknown as Shot);
  flying.splice(i, 1);
};
// The training board gives the bolt back.
export const hitBoard = (i: 0 | 1) => {
  if (!flying[i]) return;
  if (!flying[i].scored) {
    S.shots--;
    if (remaining() === 1 && !rel) rel = true;
  }
  flying.splice(i, 1);
};

export const neverMoreHitsThanShots = () => S.hits <= S.shots;
export const quiverHoldsBetweenNoneAndAll = () => remaining() >= 0 && remaining() <= BOLTS;
export const bestStreakIsTheBest = () => S.chain <= S.bestChain && S.bestChain <= S.hits;
export const everyShotIsReloaded = () => rel || drawn || remaining() === 0;
