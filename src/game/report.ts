// Tells the site's analytics about rounds: started, finished and left. Only the web build loads the analytics
// script, so the standalone file and the checks send nothing, and a blocked script never touches the game.
import {HOME} from '../place.ts';
import {S} from './state.ts';

// Meta values must be text. Ranges keep the list of values on the dashboard short.
export const tens = (n: number) => (n < 10 ? '0-9' : `${Math.floor(n / 10) * 10}-${Math.floor(n / 10) * 10 + 9}`);
export const accuracy = (hits: number, shots: number) => {
  if (!shots) return 'no shots';
  const percent = Math.min(100, Math.round((hits / shots) * 100));
  return (percent >= 90 ? '90-100' : tens(percent)) + '%';
};
const wave = () => HOME ? 'duel' : (S.wave < 0 ? 'practice' : String(S.wave + 1));

function send(name: string, options: object) {
  const go = () => {
    try {
      window.pirsch?.(name, options)?.catch(() => {});
    } catch {}
  };
  // The first round can start before the script has arrived.
  if (window.pirsch) go();
  else document.getElementById('pianjs')?.addEventListener('load', go, {once: true});
}

let running = false;
// The first round starts by itself, so it says nothing about whether the visitor stayed.
export function started(replay: boolean) {
  running = true;
  send('Game started', {meta: {replay: replay ? 'yes' : 'no'}, non_interactive: !replay});
}
export function finished(win: boolean) {
  if (!running) return;
  running = false;
  send('Game finished', {
    duration: Math.round(S.clock),
    meta: {
      result: win ? 'won' : 'lost',
      wave: wave(),
      kills: tens(S.kills),
      accuracy: accuracy(S.hits, S.shots),
      towers: String(S.built)
    }
  });
}
globalThis.addEventListener?.('pagehide', () => {
  if (!running) return;
  running = false;
  send('Game left', {duration: Math.round(S.clock), meta: {wave: wave()}, non_interactive: true});
});
