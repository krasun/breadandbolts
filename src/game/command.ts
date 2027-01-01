import type * as T from 'three';
// Tower view: switching to it, clicking in it and its markers.
import {play} from '../audio.ts';
import {V, clamp} from '../core.ts';
import {resetMotion} from '../feel.ts';
import type {Tower} from '../towers.ts';
import {height} from '../world.ts';
import {WAVES} from '../waves.ts';
import {GREEN, SHIP, PERCHES, SAY} from '../place.ts';
import {respawn, takeMound, takeLedge} from './death.ts';
import {build, buildWait, fullTowers, markM, pads, preview, select, towerName} from './garrison.ts';
import {cut} from './graphics.ts';
import {feed} from './notices.ts';
import {husks} from './people.ts';
import {mine, enter, ledge} from './player.ts';
import {lock, releasePointer} from './pointer.ts';
import {cam, cb, cc, safe, scr} from './stage.ts';
import {ARCHER, BUILD_GAP, CREW, CREW_HIT, CRITICAL, GARRISON, REBUILD, RELIEF} from './rules.ts';
import {$, S, TEST, hc, releaseKeys, set, touching} from './state.ts';
import type {Husk, Pad, View} from '../types.ts';

// Frame the island foundations as well as the beach when opening the chart.
export const MAPZ = SHIP ? 92 : 58;
export const MAPY = SHIP ? -103 : -80;
export const PICKZ = 95;
export function view(v: View, grab = true) {
  if (S.view == v) return;
  resetMotion(S);
  cut();
  S.view = v;
  S.foc = 0;
  releaseKeys();
  document.body.classList.toggle('cmd', v == 'cmd');
  $('switchLabel').textContent = v === 'cmd' ? 'Archer' : 'Towers';
  if (v == 'cmd') {
    releasePointer();
  } else {
    select(null);
    if (!TEST && grab) lock();
  }
  play('wood', {g: 0.6});
}
export function cmdClick(x: number, y: number) {
  const d = (p: T.Vector3, r: number) => {
    const q = scr(p, cc);
    return q.z < 1 && Math.hypot(q.x - x, q.y - y) < r ? Math.hypot(q.x - x, q.y - y) : 1e9;
  };
  const posts = spots(),
    near = (i: number) => Math.hypot(posts.get(i)!.x - x, posts.get(i)!.y - y);
  if (S.dead) {
    // Choosing a post: the nearest marker wins, and one click takes it.
    let best = near(LEDGE),
      post: Tower | null = null,
      mine: number | false = false;
    for (const q of pads)
      if (q.tw?.grow! >= 1) {
        const n = d(padCenter(q), 46);
        if (n < best) {
          best = n;
          post = q.tw;
        }
      }
    for (const i of MOUNDS) {
      const n = near(i);
      if (n < best) {
        best = n;
        post = null;
        mine = i;
      }
    }
    if (best < 46) respawn(post, mine);
    return;
  }
  if (near(LEDGE) < 30) return takeLedge();
  for (const i of MOUNDS) if (near(i) < 26) return takeMound(i);
  for (const site of pads)
    if (d(padCenter(site), 18) < 18) {
      select(site);
      play('tick');
      return;
    }
  const tw = S.sel?.tw;
  if (tw) {
    let b: Husk | null = null,
      bd = 30;
    for (const h of husks.L)
      if (h.st != 'dead') {
        const q = d(cb.copy(h.p).setY(h.p.y + 1), 30);
        if (q < bd) {
          bd = q;
          b = h;
        }
      }
    if (b) {
      tw.focus = b;
      tw.pt = null;
      play('tick');
      feed(tw.low ? 'Archers on target' : 'Arbalesters on target');
      return;
    }
  }
  let b: Pad | null = null,
    bd = 46;
  for (const p of pads) {
    const q = Math.min(d(p.p, 46), p.tw ? d(cb.copy(p.p).setY(p.p.y + p.tw.deck), 52) : 1e9);
    if (q < bd) {
      bd = q;
      b = p;
    }
  }
  if (b) {
    select(b);
    play('tick');
    return;
  }
  if (tw) {
    const v = cb
      .set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1, 0.5)
      .unproject(cam)
      .sub(cam.position)
      .normalize();
    for (let s = 5; s < 400; s += 0.8) {
      const px = cam.position.x + v.x * s,
        py = cam.position.y + v.y * s,
        pz = cam.position.z + v.z * s;
      const ground = SHIP ? Math.max(0, height(px, pz)) : height(px, pz);
      if (py < ground) {
        tw.pt = V(px, ground, pz);
        tw.focus = null;
        play('tick');
        return;
      }
    }
  }
  select(null);
}
export function zoomMap() {
  S.cz = S.dead ? (S.cz === PICKZ ? 58 : PICKZ) : S.cz === MAPZ ? 32 : MAPZ;
}
function padCenter(p: Pad) {
  return cb.copy(p.p).setY(p.p.y + (p.tw ? p.tw.deck + (p.tw.low ? 3.2 : 4.6) : 0.05));
}
// ---------- the markers of the posts ----------
// The desert has one post besides the ledge. The Mountain Gates and the Crossing have several, one for each perch.
const MOUNDS = GREEN ? PERCHES.map((_, i) => i) : [0];
const LEDGE = -1;
// Where a marker stands. One that does not cover its post has an arrow, `to` radians from straight up, that points there.
interface Spot {
  x: number;
  y: number;
  to: number | null;
}
interface Box {
  l: number;
  t: number;
  r: number;
  b: number;
}
const meets = (a: Box, b: Box) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
// What already stands on the screen. Measured now and then, because reading the layout every frame is slow.
let panels: Box[] = [],
  measured = '',
  aged = 0;
function furniture() {
  const key = [innerWidth, innerHeight, S.dead].join();
  if (key === measured && ++aged < 30) return panels;
  measured = key;
  aged = 0;
  panels = [];
  for (const e of document.querySelectorAll('#team, #tc, #tr, #controls button, #chart, #stick, #actions button')) {
    const q = e.getBoundingClientRect();
    if (q.width && getComputedStyle(e).visibility !== 'hidden') panels.push({l: q.left - 4, t: q.top - 4, r: q.right + 4, b: q.bottom + 4});
  }
  return panels;
}
// The circle, the arrow around it and the name, which is above the circle on the ledge and below it elsewhere.
function boxAt(x: number, y: number, name: string, above = false): Box {
  const small = innerHeight <= 500,
    half = S.dead && !small ? 27 : S.dead ? 18 : 19,
    text = small ? 27 : 31,
    wide = name ? Math.max(half + 4, name.length * (small ? 3 : 4)) : half;
  return {l: x - wide, t: y - half - (above ? text : 4), r: x + wide, b: y + half + (name && !above ? text : 4)};
}
// Where a point lies on the screen, also when it is beside or behind the camera.
function seen(p: T.Vector3) {
  p.applyMatrix4(cam.matrixWorldInverse);
  const deep = Math.max(-p.z, 0.5),
    k = innerHeight / 2 / Math.tan((cam.fov * Math.PI) / 360) / deep;
  return {x: innerWidth / 2 + p.x * k, y: innerHeight / 2 - p.y * k};
}
// Every marker stands on its post while that is in view. Otherwise it waits at the edge of the screen on that side. No marker
// covers another one, a tower's or a button.
function spots() {
  const out = new Map<number, Spot>(),
    taken = [...furniture()];
  cam.updateMatrixWorld();
  for (const q of pads) {
    if (S.dead && !(q.tw?.grow! >= 1)) continue;
    const s = seen(padCenter(q));
    taken.push(boxAt(s.x, s.y, S.dead ? towerName(q.tw!) : ''));
  }
  const all = [LEDGE, ...MOUNDS].map(i => {
    const at = i === LEDGE ? ledge() : GREEN ? mine(cb, i) : mine();
    if (i !== LEDGE) at.y += 1.6;
    const name = i === LEDGE ? 'Ledge' : GREEN ? PERCHES[i].name : SAY.mound,
      box = (x: number, y: number) => boxAt(x, y, name, i === LEDGE),
      o = box(0, 0),
      room = {l: 8 + safe.l - o.l, t: 8 - o.t, r: innerWidth - 8 - safe.r - o.r, b: innerHeight - 8 - safe.b - o.b},
      // The ledge lies behind the tower-view camera, so its marker rests at the bottom edge there.
      rests = i === LEDGE && !S.dead,
      p = rests ? {x: innerWidth / 2, y: innerHeight - (innerHeight <= 500 ? 32 : 48) - safe.b} : seen(at);
    return {i, p, box, room, rests, inside: p.x >= room.l && p.x <= room.r && p.y >= room.t && p.y <= room.b};
  });
  // Those in view choose first.
  for (const m of all.sort((a, b) => Number(b.inside) - Number(a.inside))) {
    const {p, room} = m;
    let {x, y} = p;
    if (!m.inside) {
      const mx = (room.l + room.r) / 2,
        my = (room.t + room.b) / 2,
        k = Math.min((room.r - mx) / Math.max(1e-6, Math.abs(x - mx)), (room.b - my) / Math.max(1e-6, Math.abs(y - my)));
      x = mx + (x - mx) * k;
      y = my + (y - my) * k;
    }
    const free = (x: number, y: number) => {
      const b = m.box(x, y);
      return !taken.some(q => meets(q, b));
    };
    // The nearest free place, looked for in growing circles.
    const from = {x, y};
    search: for (let r = 0; r < Math.max(innerWidth, innerHeight); r += 6)
      for (let n = r ? 24 : 1, j = 0; j < n; j++) {
        const u = clamp(from.x + Math.sin((j / n) * 2 * Math.PI) * r, room.l, room.r),
          v = clamp(from.y - Math.cos((j / n) * 2 * Math.PI) * r, room.t, room.b);
        if (!free(u, v)) continue;
        x = u;
        y = v;
        break search;
      }
    taken.push(m.box(x, y));
    out.set(m.i, {x, y, to: m.rests || Math.hypot(p.x - x, p.y - y) < 18 ? null : Math.atan2(p.x - x, y - p.y)});
  }
  return out;
}
// On whole pixels, because the browser snaps the number to them and would leave it off the middle of its circle.
const place = (e: HTMLElement, s: {x: number; y: number}) =>
  (e.style.transform = `translate(${Math.round(s.x)}px,${Math.round(s.y)}px) translate(-50%,-50%)`);
const crag = (i: number) => (i ? $('mine' + i) : $('mine'));
// Each post has a picture of what stands there.
const ICONS: Record<string, string> = {
  Lighthouse: '<path d="M-2.6-3.6h5.2L4 7h-8zM-2-8h4v3h-4zM-3.4-5h6.8v1.2h-6.8zM-4-7.6l-3.4-1v3.2l3.4-1zM4-7.6l3.4-1v3.2l-3.4-1z"/>',
  Wreck: '<path d="M-7.5 1.5 6.8 3.6 4.4 7h-9.2zM-1.6 1-.6-8.4 1-8.2.2 1.3zM1.4-7.4 6.4-2 1-.6z"/>',
  Pier: '<path d="M-8-3H8v2.6H-8zM-6.4.4h2.2V7h-2.2zM-1.1.4h2.2V7h-2.2zM4.2.4h2.2V7H4.2zM-6.4-6h2.2v3h-2.2zM4.2-6h2.2v3H4.2z"/>',
  Rock: '<path d="M-5.6 3-3.4-4.6.6-7.6 3.6-3 5.8 3z"/><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" d="M-8 6.4q2-2 4 0t4 0 4 0 4 0"/>',
  Harbour: '<path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" d="M0-3.6V6.4M-3.4-1.4h6.8M-6.4 1.4C-6 4.6-3.4 6.4 0 6.4S6 4.6 6.4 1.4"/><circle cy="-5.6" r="1.9" fill="none" stroke="currentColor" stroke-width="1.7"/>'
};
const CRAG = '<path d="M-8 6-2.5-6 1 0 3.5-3.5 8 6z"/>';
// The markers of the other crags are copies of the first.
export function markCrags() {
  const first = $('mine');
  PERCHES.forEach((p, i) => {
    const e = i ? (first.cloneNode(true) as HTMLElement) : first;
    e.id = i ? 'mine' + i : 'mine';
    e.classList.add('crag');
    e.querySelector('svg')!.innerHTML = ICONS[p.name] || CRAG;
    e.querySelector('em')!.textContent = p.name;
    if (i) first.parentElement!.append(e);
  });
}
function ring(e: HTMLElement, w: Tower) {
  e.style.setProperty('--life', Math.ceil(w.life * 100) + '%');
  e.classList.toggle('low', w.life < CRITICAL);
  e.classList.toggle('struck', S.clock - w.hitAt < 0.28);
  e.classList.toggle('burning', !!w.burn);
}

// One short warning away from the aim. A failing post under your feet takes priority.
function watch() {
  let best = 0, tower = null, arrow = '';
  if (!S.dead && !S.over && !S.ac && S.view === 'archer') for (const pad of pads) {
    const w = pad.tw;
    if (!w) continue;
    const here = S.at === w, critical = w.life < CRITICAL;
    if (!here && !w.burn && S.clock - w.warnedAt > 5 && S.clock - w.hitAt > 3) continue;
    const at = seen(padCenter(pad));
    const direction = here ? '' : at.x < 0 ? '← ' : at.x > innerWidth ? '→ ' : at.y < 0 ? '↑ ' : at.y > innerHeight ? '↓ ' : '';
    const rank = critical && here ? 5 : critical && S.clock - w.warnedAt < 5 ? 4 :
      w.burn ? 3 : !here && (direction || S.clock - w.hitAt < 1) ? 2 : here ? 1 : 0;
    if (rank > best) {
      best = rank;
      tower = w;
      arrow = direction;
    }
  }
  const e = $('watch');
  if (!tower) {
    if (!e.hidden) e.hidden = true;
    return;
  }
  if (e.hidden) e.hidden = false;
  ring(e, tower);
  const name = arrow + towerName(tower);
  const msg = tower.life < CRITICAL ? ' may fall' + (tower === S.at ? (touching ? '. Tap Towers to move.' : '. Tab to move.') : '')
    : tower.burn ? ' is burning' : tower === S.at ? ' · ' + Math.ceil(tower.hp) + ' HP' : ' under attack';
  set('watch', name + msg, v => e.lastElementChild!.textContent = v);
}

function marker(p: Pad) {
  const e = p.e, w = p.tw, wait = Math.ceil((p.ready || 0) - S.t);
  const key = w ? [S.dead, w.men.length, Math.ceil(w.hp), w.max, !!w.burn, w.life < CRITICAL, S.clock - w.hitAt < 0.28].join() : String(Math.max(0, wait));
  if (e.k === key) return;
  e.k = key;
  e.className = 'pd';
  if (!w) {
    e.removeAttribute('aria-label');
    e.classList.toggle('rubble', wait > 0);
    e.textContent = wait > 0 ? wait + 's' : '';
    return;
  }
  e.classList.add('tw', 'fort');
  ring(e, w);
  const name = towerName(w);
  e.setAttribute('aria-label', name + ', ' + Math.ceil(w.hp) + ' of ' + Math.ceil(w.max) + ' health, ' + w.men.length + ' crew' + (w.burn ? ', burning' : ''));
  e.innerHTML = '<b>' + w.men.length + '</b>' + (S.dead || w.life < CRITICAL || w.burn ? '<em>' + name + '</em>' : '');
}

function buildIcon(path: string) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>`;
}

const TALL = buildIcon('M4 22h16M7 22V11L5 9V3h3v3h2.5V3h3v3H16V3h3v6l-2 2v11M10.5 22v-4h3v4');
const LOW = buildIcon('M4 19h16M7 19v-5l-2-2V6h3v3h2.5V6h3v3H16V6h3v6l-2 2v5M10.5 19v-3h3v3');
const PAIR = buildIcon('M9 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8M2 21v-2a7 6 0 0 1 14 0v2ZM16 4a3 3 0 0 1 0 6m2 4q4 1 4 7h-3');
const PACE = buildIcon('M21 12a9 9 0 1 1-3-6.7M21 2.5v5h-5M12 16.5v-9M9 10.2l3-3 3 3');
const HEART = buildIcon('M12 21 3 12C-3 4 7-1 12 6 17-1 27 4 21 12Z');
const WATCH = buildIcon('M9 2h6M12 2v4M12 10v4l3 1M12 6a8 8 0 1 0 0 16 8 8 0 1 0 0-16');
const FALLEN = buildIcon('M2 21h20M6 21v-9L4 10V4h3v3h3M6 12l4 1 1 4 3 1v3M17 21v-3h4v3M15 13l3-2');
const TIMERS = `${WATCH}<span>${BUILD_GAP} s between builds</span>${FALLEN}<span>${REBUILD} s to rebuild a fallen tower</span>`;

// One click builds. On a touch screen the first tap shows the range and the second one builds.
function choices(p: Pad, el: HTMLElement) {
  let selected = -1, before = -1;
  const buttons = [CREW, ARCHER].map((arm, i) => {
    const b = document.createElement('button');
    const title = i ? 'Archer' : 'Arbalest', crew = arm.men + (i ? ' archers' : ' arbalesters');
    const hits = Math.ceil(1 / (CREW_HIT * arm.power));
    const mean = arm.reload + arm.extra / 2, pace = mean < 5 ? +mean.toFixed(1) : Math.round(mean);
    b.setAttribute('aria-label', `${title} tower, ${crew}, ${arm.range} m range, ${arm.life} health, ${hits} hits to kill, each shoots every ${pace} s`);
    b.innerHTML = `${i ? LOW : TALL}<strong>${title}</strong><span class="health">Health <i>${HEART.repeat(Math.round(arm.life / 50))}</i></span>
      ${PAIR}<span>${crew}</span><span>${hits} hits to kill</span>
      ${PACE}<span>Shoots every ${pace} s</span><span class="tap">Tap to build</span>`;
    b.onmouseenter = () => { if (!touching) choose(i); };
    b.onfocus = () => choose(i);
    // A tap also focuses the button before it clicks, so remember what was chosen until then.
    b.onpointerdown = () => { before = selected; };
    b.onclick = e => {
      b.blur();
      choose(i);
      if (!touching || !e.detail || before === i) build(p, false, false, !!i);
    };
    el.append(b);
    return b;
  });
  function choose(i: number) {
    if (selected === i) return;
    selected = i;
    preview(p, i ? ARCHER.range : CREW.range);
    buttons.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
  }
  choose(0);
}
let width = 0, heightPx = 0;
export function panel() {
  watch();
  const c = S.view === 'cmd',
    p = S.sel,
    el = $('pn');
  for (const q of pads) {
    const e = q.e;
    // A fallen player can only return to a finished tower.
    if (!c || (S.dead && !(q.tw?.grow! >= 1))) {
      if (!e.hidden) e.hidden = true;
      continue;
    }
    const s = scr(padCenter(q), cc);
    e.hidden = s.z > 1 || s.z < -1;
    if (e.hidden) continue;
    place(e, s);
    marker(q);
  }
  const at = c && S.dead !== 1 ? spots() : null;
  for (const i of [LEDGE, ...MOUNDS]) {
    const e = i === LEDGE ? $('post') : crag(i),
      s = at?.get(i);
    if (e.hidden === !!s) e.hidden = !s;
    if (!s) continue;
    place(e, s);
    e.classList.toggle('off', s.to !== null);
    if (s.to !== null) e.style.setProperty('--to', s.to.toFixed(2) + 'rad');
  }
  if (!c || !p) {
    if (!el.hidden) el.hidden = true;
    markM.visible = false;
    return;
  }
  const w = p.tw, delay = (p.ready || 0) - S.t, gap = buildWait(), wait = Math.ceil(Math.max(delay, gap));
  const warn = !w && !SHIP && S.sent < WAVES.length && fullTowers() === GARRISON.towers - 1;
  const key = [!!w, touching, innerWidth, innerHeight].join();
  if (el.hidden) el.hidden = false;
  if (hc.pn !== key) {
    hc.pn = key;
    hc.explain = null;
    el.classList.toggle('building', !w);
    el.replaceChildren();
    if (!w) choices(p, el);
    else {
      const b = document.createElement('button');
      b.textContent = 'Shoot from here';
      b.onclick = () => enter(w);
      el.append(b);
    }
    el.append(document.createElement('p'));
  }
  let text: string;
  if (w) {
    const coming = w.men.filter(h => h.way).length;
    text = towerName(w) + (w.old ? ' · Old watchtower' : w.low ? ' · Archer' : ' · Arbalest') +
      '\n' + Math.ceil(w.hp) + ' / ' + Math.ceil(w.max) + ' HP · ' + w.men.length + ' crew' + (coming ? ' (' + coming + ' on the way)' : '') +
      '\nAuto-repair +' + RELIEF.tower + ' HP between waves' + (w.old && w.max < CREW.life ? ', up to ' + CREW.life : '') + '. No upgrades.';
    const shoot = el.firstElementChild as HTMLButtonElement;
    if (shoot.disabled !== (w.grow < 1)) shoot.disabled = w.grow < 1;
  } else {
    text = wait ? (delay >= gap ? 'Rebuild in ' : 'Build in ') + wait + ' s' :
      S.phase === 'bal' ? 'One build before wave I.' : '';
    if (warn) text += (text ? '\n' : '') + GARRISON.towers + ' fully crewed towers can draw reinforcements.';
  }
  const timers = !w && !wait && S.phase !== 'bal';
  set('explain', text, v => {
    const note = el.lastElementChild!;
    note.textContent = v;
    if (!w) {
      const [first, alarm] = timers ? ['', v] : v.split('\n');
      note.innerHTML = (timers ? TIMERS : `${WATCH}<span>${first}</span>`) + (alarm ? `<em>${alarm}</em>` : '');
    }
    el.classList.toggle('wait', !w && wait > 0);
    el.classList.toggle('risk', warn);
    width = el.offsetWidth;
    heightPx = el.offsetHeight;
  });
  const s = scr(padCenter(p), cc);
  const left = 12 + safe.l, right = innerWidth - width - 12 - safe.r, bottom = innerHeight - heightPx - 12 - safe.b;
  let x = s.x + 32 <= right ? s.x + 32 : s.x - width - 32, y = s.y - 52;
  // On a narrow screen keep the selected foundation visible above or below the choices.
  if (x < left && s.x >= left) {
    x = s.x - width / 2;
    y = s.y + 32 <= bottom ? s.y + 32 : s.y - heightPx - 32;
  }
  el.style.transform = `translate(${clamp(x, left, right)}px,${clamp(y, 12, bottom)}px)`;
  const t = p.tw && (p.tw.focus ? p.tw.focus.p : p.tw.pt);
  markM.visible = !!t;
  if (t) {
    markM.position.copy(t);
    markM.position.y += 0.15;
    markM.rotation.y += 0.03;
  }
}
