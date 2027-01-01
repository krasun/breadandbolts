// A round from start to end: practice, waves, victory and defeat.
import {hush, initAudio} from '../audio.ts';
import {V, rnd} from '../core.ts';
import {resetFeel} from '../feel.ts';
import {keep, recall} from '../light.ts';
import {arrive, HOMECOMING, pursue, walkHome} from './hunt.ts';
import {resetRigging} from './rigging.ts';
import {HEAL, STANDS} from '../arena.ts';
import {takePost, enterArena, regroup} from './arena.ts';
import {ARENA, GATES, HOME, SAY, SHIP} from '../place.ts';
import {arrival, hiding, lead, origin, wallLane} from '../tactics.ts';
import {WAVES, adapts, bearer, crowd, groups, shift} from '../waves.ts';
import {STATION, height} from '../world.ts';
import {arrows, clearBolts, sight} from './bolts.ts';
import {returnToArcher} from './cameras.ts';
import {callShip, scouts, souls} from './boats.ts';
import {mourn, present} from './mission.ts';
import {clearEngines, assault} from './caravan.ts';
import {MAPY, MAPZ, view} from './command.ts';
import {setDead} from './death.ts';
import {clearDebris} from './debris.ts';
import {clearFootprints} from './footprints.ts';
import {BUILT, build, clearTowers, fullTowers, pads, ringM, towers} from './garrison.ts';
import {finishPlace} from './finished.ts';
import {cut} from './graphics.ts';
import {allies, clearGuards, muster} from './guards.ts';
import {hideNext, offerNext} from './journey.ts';
import {stackLogs} from './logs.ts';
import {startLoop} from './loop.ts';
import {feed, say, sayNext, unsay} from './notices.ts';
import {husks} from './people.ts';
import {letSleep, stayAwake} from './phone.ts';
import {ledge} from './player.ts';
import {expectPointer, lock, releasePointer} from './pointer.ts';
import {advance, clearRaiders, onField, sly, spawn, alive, resetScores, scores} from './raiders.ts';
import {RESCUE, rescue, resetQuay} from './rescue.ts';
import {finished, started} from './report.ts';
import {team} from './roster.ts';
import {BOLTS, GARRISON, ENGINES, FREE, LOSS, MOST, NOTICE, RELIEF, ROUND, TRAINED, TRAINING, startOf} from './rules.ts';
import {order, snd} from './sound.ts';
import {playTrack, track} from './soundtrack.ts';
import {clearEffects, fx} from './stage.ts';
import {$, LT, S, TEST, later, releaseKeys} from './state.ts';
import {range, targets} from './targets.ts';
import {callVillagers, census, heal} from './villagers.ts';
import type {Queued, WaveType, XYZ, XZ} from '../types.ts';

// ---------- flow ----------
// Everything a new round starts from. Each system clears what it owns.
export function reset() {
  if (SHIP) resetQuay();
  if (S.lost) document.body.classList.remove('cine', 'intro');
  setDead(0);
  S.dark = 0;
  S.fall = null;
  clearEngines();
  sight.reset();
  S.last = null;
  resetFeel(S);
  cut();
  clearFootprints();
  releaseKeys();
  $('feed').replaceChildren();
  unsay();
  clearRaiders();
  resetScores();
  clearTowers();
  clearDebris();
  clearBolts();
  LT.length = 0;
  clearEffects();
  if (!ARENA && !HOME) range.reset();
  if (S.view == 'cmd') view('archer');
  Object.assign(S, {
    phase: 'bal',
    ts: 1,
    at: null,
    yaw: SHIP ? 0.35 : -0.05, // The ship comes in from the left.
    pitch: -0.16,
    hp: 100,
    st: 100,
    wave: -1,
    rest: 0,
    tl: 0,
    q: [],
    sent: 0,
    kills: 0,
    shots: 0,
    hits: 0,
    form: 0.5,
    heads: 0,
    best: 0,
    built: 0,
    nextBuild: 0,
    clock: 0,
    rally: 0,
    broken: 0,
    defeat: undefined,
    over: 0,
    rel: 0,
    foc: 0,
    want: false,
    kick: 0,
    kv: 0,
    gk: 0,
    lx: 0,
    ly: 0,
    shake: 0,
    hurt: 0,
    bob: 0,
    mv: 0,
    vy: 0,
    air: 0,
    pose: 0,
    cr: 0,
    mound: false,
    ac: null,
    lastCam: -99,
    sel: null,
    cx: 2,
    cy: MAPY,
    cz: MAPZ,
    czs: 0,
    tut: 0,
    coverUntil: 0,
    raise: false,
    walk: 0,
    winT: 0,
    lost: 0,
    intro: 0,
    rise: 0
  });
  if (HOME) {
    arrive();
    targets();
  } else if (ARENA) {
    resetRigging();
    takePost(false, true);
    S.bal = [];
  } else {
    ledge(S.p);
    targets();
  }
  clearGuards();
  team.reset();
  callShip();
  muster();
  callVillagers();
  stackLogs();
  if (!ARENA && !HOME) {
    build(pads[0], true);
    build(pads[1], true);
  }
  team.step(husks.G, 0);
  ringM.visible = false;
}
function approach() {
  // These four take the places of the first wave's opening group.
  S.rest = TRAINING;
  S.reinforce = 0.5;
  if (SHIP) return scouts();
  // They start on the open plain beyond the aqueduct, each framed by an arch as seen from the ledge.
  for (let i = 0; i < 4; i++) {
    const gate = V((GATES ? -4.6 : -13.8) + i * 9.2, 0, -193.3 - i * 1.7),
      z = -225 + rnd(-4, 4),
      x = (gate.x * (z - S.p.z)) / (gate.z - S.p.z);
    const h = husks.spawn('husk', V(x, height(x, z), z));
    Object.assign(h, {
      gate: true,
      route: [],
      tgt: gate,
      sp: rnd(4.4, 5),
      v: rnd(1.9, 2.4),
      yaw: Math.atan2(gate.x - x, gate.z - z)
    });
  }
}
// Controls are shared across places. Practice and the opening are local to each defense.
const PLAYED = 'bread-and-bolts-played';
// Skip practice: the first wave starts with the round, and whoever set out before then is on his way.
function invade() {
  S.phase = 'war';
  sendDue();
  const due = S.q.filter(q => q.at < S.clock);
  S.q = S.q.filter(q => q.at >= S.clock);
  for (const q of due) {
    const h = spawn(q.type, q.side, false, q.from, q.wave);
    if (h && !SHIP) advance(h, (S.clock - q.at) * h.sp);
  }
  wave(0);
}
function finishPractice() {
  if (S.phase !== 'bal') return;
  keep(PLAYED, '1');
  keep(practiceKey(), String(practices() + 1));
  S.phase = 'war';
  S.rest = 0;
  S.tut = S.walk = 0;
  wave(0);
}
export function send(i: number) {
  if (ARENA) {
    for (const [n,type,delay,side=0] of WAVES[i][2]) {
      const group = adapts(i,type,delay) ? {shift:null} : null;
      for (let k=0;k<n;k++) S.q.push({at:startOf(i)+delay+k*1.2,wave:i,type,side,from:'west',group});
    }
    return;
  }
  if (SHIP) {
    // Boats are named by the wave alone, and set out early enough to arrive with its banner.
    const guest = bearer(i, rnd);
    for (const [n, type, delay, side = 0] of [...groups(i, team.humans), ...(guest ? [[1, 'standard', ...guest] as [number, WaveType, number, number]] : [])]) {
      const group = adapts(i, type, delay) ? {shift: null} : null;
      for (let k = 0; k < n; k++) S.q.push({at: startOf(i, S.trained) + delay + k * 2.5 - 12, wave: i, type, side, from: 'west', group});
    }
    return;
  }
  const queue = (type: WaveType, delay: number, side: number, group?: Queued['group']) => {
    const from = origin(side),
      way = type === 'wall' ? arrival(type, wallLane(i)) : ENGINES.includes(type) ? arrival(type, side) : null;
    S.q.push({at: startOf(i, S.trained) + delay - (way ? way.lead : lead(from)), wave: i, type, side, from, group});
  };
  for (const [n, type, delay, side = 0] of groups(i, team.humans)) {
    // One shared shift keeps a group together.
    const group = adapts(i, type, delay) ? {shift: null} : null;
    for (let k = 0; k < n; k++) queue(type, delay + k * 0.8, side, group);
  }
  const guest = bearer(i, rnd);
  if (guest) queue('standard', ...(guest as XZ));
  // A massed garrison draws more attackers. The onager stands within player bolt range.
  if (i >= 2 && fullTowers() >= GARRISON.towers) {
    const siege = i === 2 && !GATES;
    feed('Your towers drew ' + (siege ? 'an onager and ' : '') + 'reinforcements for wave ' + ['III', 'IV', 'V'][i - 2]);
    if (siege) queue('onager', 32, 0);
    for (const [n, type, delay, side] of GARRISON.party) {
      const at = siege && type !== 'husk' ? delay + 16 : delay;
      for (let k = 0; k < n; k++) queue(type, at + k * 0.8, side!);
    }
  }
}
// Waves set out ahead of their start.
function sendDue() {
  while (S.sent < WAVES.length && S.clock >= startOf(S.sent, S.trained) - NOTICE) send(S.sent++);
}
export function wave(i: number) {
  const [, title, , note] = WAVES[i];
  if (i > 0) {
    if (ARENA) {
      S.hp = Math.min(100, S.hp + HEAL);
      regroup();
    }
    else {
      muster(true);
      stackLogs();
      if (GATES) heal();
      else S.st = Math.min(100, S.st + RELIEF.caravan);
      towers.forEach(w => w.repair(RELIEF.tower));
    }
  }
  S.wave = i;
  S.q = S.q.filter(q => q.wave >= i);
  say(title, note ? 9 : 5, ['I', 'II', 'III', 'IV', 'V'][i] + '.', note);
  if (ARENA) return;
  order(i ? 'hold' : 'road', STATION);
  if (SHIP && !i) sayNext('Boats', 'Shoot the man at the steering oar and the boat runs wild.', () => S.wave === 0);
  if (SHIP && i === 1) sayNext('Hooks on the rail', 'Shoot the hook and the whole boat falls behind.', () => S.wave === 1);
  if (GATES && !i) sayNext('Logs on the slopes', 'Shoot a pile and it rolls down onto the raiders.', () => S.wave === 0);
}
export function flow(dt: number, elapsed: number) {
  if (S.over) return;
  if (HOME) {
    S.clock += elapsed;
    if (S.clock > 9) S.tut = S.walk = 0;
    if (S.hp <= 0) return end(false, 'Tacfarinas found you first. Listen for the click of his lever as he reloads.');
    if (walkHome(dt)) return end(true, SAY.won);
    if (S.shots >= BOLTS && !S.kills && !arrows.some(a => a.who === 'p')) end(false, 'Your last bolt is gone. Wait for the glint before you shoot.');
    return;
  }
  S.clock = Math.min(ROUND, S.clock + elapsed);
  S.tl = ROUND - S.clock;
  if (ARENA && S.clock >= 9) S.tut = S.walk = 0;
  if (ARENA && S.hp <= 0) return end(false, 'You fell in wave ' + (S.wave + 1) + '. ' + (S.defeat || 'Use the columns to cover your reload.'));
  if (!ARENA && S.st <= 0) {
    S.st = 0;
    if (!GATES) {
      fx.fire(STATION.clone(), 3.4, 40);
      snd('fire', STATION, {g: 3, rank: 'key'});
    }
    return end(false, S.defeat || SAY.burned);
  }
  if (S.clock >= ROUND) return end(true, SAY.won);
  sendDue();
  S.q = S.q.filter(q => {
    const g = q.group;
    let at = q.at;
    if (g) {
      const by = g.shift ?? shift(S.form, (ARENA ? S.hp : S.st) / 100);
      at += by;
      if (at <= S.clock) g.shift = by; // Settled once its first raider is due.
    }
    if (ARENA) {
      if (at > S.clock || (q.type !== 'chief' && alive() >= 12 + 2 * S.wave)) return true;
      enterArena(q.type,q.side);
      return false;
    }
    if (SHIP) {
      if (at > S.clock || (q.type !== 'galley' && alive() >= MOST - 30)) return true;
      spawn(q.type, q.side, false, q.from, q.wave);
      return false;
    }
    if (GATES && at <= S.clock && q.type !== 'chief' && alive() >= MOST) return true;
    if (at > S.clock || (!FREE.includes(q.type) && onField() >= crowd(q.wave, team.humans))) return true;
    // Engines and runners leave a hiding place one after the other.
    const [x, z] = q.type === 'wall' ? [1e4, 0] : hiding(q.type, q.side, q.from),
      gap = ENGINES.includes(q.type) ? 5 : 9;
    if (
      S.clock - at < 4 &&
      (gap === 5
        ? husks.L.filter(h => h.st !== 'dead')
        : assault.engines.filter(m => m.route.length && m.crew.some(h => h.st === 'crew'))
      ).some(o => Math.hypot(o.p.x - x, o.p.z - z) < gap)
    )
      return true;
    const side = q.type === 'wall' ? q.side : sly(q.side);
    spawn(q.type, side, false, side === q.side ? q.from : origin(side), q.wave);
  });
  if (S.phase === 'bal') {
    S.rest = Math.max(0, TRAINING - S.clock);
    if (!SHIP && (S.reinforce -= elapsed) <= 0) {
      spawn('husk', 0);
      S.reinforce = rnd(8, 10);
    }
    if (S.rest) return;
    finishPractice();
  }
  while (S.wave + 1 < WAVES.length && S.clock >= startOf(S.wave + 1, S.trained)) wave(S.wave + 1);
}
export function end(win: boolean, txt: string) {
  if (S.over) return;
  S.over = 1;
  finished(win);
  if (win) finishPlace();
  if ((!ARENA && !HOME) || win) setDead(0);
  track.pause();
  if (S.ac) returnToArcher();
  S.want = false;
  S.buffer = 0;
  if (S.view == 'cmd') view('archer');
  if (SHIP && win) rescue();
  else if (!win && !SHIP && !ARENA && !HOME) mourn(txt);
  else say(win ? SAY.safe : SAY.lost, 3);
  const home = HOME && win;
  // The world runs slow while the camera draws back from the loss, and so does this timer.
  later(home ? HOMECOMING : SHIP ? (win ? RESCUE : 4.5) : win ? 4 : S.lost ? LOSS.look * LOSS.pace : 2.2, () => {
    if (S.winT || S.lost) document.body.classList.remove('cine', 'intro');
    S.mode = 'end';
    letSleep();
    hush();
    releasePointer();
    $('hud').classList.remove('on');
    $('blurb').textContent = txt;
    $('go').textContent = win ? 'Play again' : 'Try again';
    const s = $('stats');
    s.hidden = false;
    s.innerHTML = '';
    for (const [a, b] of HOME ? [
      ['Bolts fired', S.shots], ['Hits', S.hits], ['Distance', Math.round(S.best) + ' m']
    ] : [
      ['Best streak', S.bestChain],
      ['Kills', S.kills],
      ['Accuracy', (S.shots ? Math.min(100, Math.round((S.hits / S.shots) * 100)) : 0) + '%'],
      ['Headshots', S.heads],
      ARENA ? ['Team alive', allies.filter(h => h.st !== 'dead').length + +win + ' of ' + (STANDS.length + 1)] : ['Longest', Math.round(S.best) + ' m'],
      ARENA ? ['Survived', Math.floor(S.clock / 60) + ':' + String(Math.floor(S.clock % 60)).padStart(2, '0')] :
      GATES ? ['Villagers alive', census().alive + ' of ' + census().all] : SHIP ? ['People saved', souls().alive + ' of ' + souls().all] : ['Towers', S.built]
    ]) {
      const d = document.createElement('div');
      d.innerHTML = `<b>${b}</b>${a}`;
      s.append(d);
    }
    const table = $('contributions');
    table.replaceChildren();
    if (!HOME) {
      const columns = table.insertRow();
      for (const label of ['Defenders', 'Kills', 'Damage']) {
        const th = document.createElement('th');
        th.textContent = label;
        columns.append(th);
      }
      const defenders = {
        You: scores.you,
        Guards: scores.guards,
        [ARENA ? 'Arbalesters' : 'Tower crews']: scores.crew,
        ...(GATES && {Hunters: scores.hunters})
      };
      for (const [role, result] of Object.entries(defenders)) {
        const row = table.insertRow();
        for (const cell of [role, result.kills, Math.round(result.damage * 100)]) row.insertCell().textContent = String(cell);
      }
      const caption = table.createCaption();
      caption.textContent = '100 damage = one regular raider' + (S.broken ? ' · Towers lost to onagers: ' + S.broken : '');
    }
    // Leave the open doorway on screen until a click, tap or Escape.
    $('menu').hidden = home;
    $('menu').scrollTop = 0;
    if (win) offerNext();
    if (home) {
      releaseKeys();
      S.dirty = 1;
    }
  });
}
export function begin(first?: boolean) {
  hideNext();
  if (first !== true) initAudio();
  if (S.mode == 'menu' || S.over || S.mode == 'end') {
    const replay = S.mode !== 'menu';
    if (replay) reset();
    S.trained = HOME || ARENA || practices() >= TRAINED;
    if (HOME) {
      S.phase = 'war';
      pursue();
    } else if (S.trained) invade();
    else {
      approach();
      present();
    }
    started(replay);
    track.currentTime = 0;
    if (!recall(PLAYED)) {
      S.tut = 7;
      S.walk = HOME ? 0 : 1;
    }
    S.raise = !HOME && !ARENA && !recall(BUILT);
  }
  const resumed = S.mode === 'pause';
  S.mode = 'play';
  startLoop();
  stayAwake();
  playTrack();
  $('menu').hidden = true;
  $('hud').classList.add('on');
  if (!TEST && first !== true && S.view == 'archer') {
    if (resumed) expectPointer();
    lock();
  }
}
export function pause() {
  if (S.mode != 'play' || S.over) return;
  S.mode = 'pause';
  letSleep();
  track.pause();
  hush();
  $('hud').classList.remove('on');
  releasePointer();
  releaseKeys();
  S.buffer = S.jumpBuffer = 0;
  S.want = false;
  $('go').textContent = 'Resume';
  $('blurb').textContent = '';
  $('stats').hidden = true;
  $('menu').hidden = false;
}
