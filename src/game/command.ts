import type * as T from 'three';
// Tower view: switching to it, clicking in it and its markers.
import {play} from '../audio.ts';
import {V, clamp} from '../core.ts';
import {resetMotion} from '../feel.ts';
import type {Tower} from '../towers.ts';
import {MOUND, height} from '../world.ts';
import {GREEN, SHIP, PERCHES} from '../place.ts';
import {respawn, takeMound, takeLedge} from './death.ts';
import {build, buildWait, markM, pads, select} from './garrison.ts';
import {cut} from './graphics.ts';
import {feed} from './notices.ts';
import {husks} from './people.ts';
import {mine, enter, ledge} from './player.ts';
import {lock, releasePointer} from './pointer.ts';
import {cam, cb, cc, safe, scr} from './stage.ts';
import {$, S, TEST, hc, releaseKeys} from './state.ts';
import type {Husk, Pad, View} from '../types.ts';

export const MAPZ = 58;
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
  if (S.dead) {
    // Choosing a post: the nearest marker wins, and one click takes it.
    let best = d(ledge(), 46),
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
      const near = nearMound(x, y, i);
      if (near < best) {
        best = near;
        post = null;
        mine = i;
      }
    }
    if (best < 46) respawn(post, mine);
    return;
  }
  const at = postAt();
  if (Math.hypot(at.x - x, at.y - y) < 30) return takeLedge();
  for (const i of MOUNDS) if (nearMound(x, y, i) < 26) return takeMound(i);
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
      feed('Arbalesters on target');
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
  S.cz = S.dead ? (S.cz === PICKZ ? MAPZ : PICKZ) : S.cz === MAPZ ? 32 : MAPZ;
}
const NUM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
export const towerName = (w: Tower) => 'Tower ' + NUM[pads.findIndex(p => p.tw === w)];
function padCenter(p: Pad) {
  return cb.copy(p.p).setY(p.p.y + (p.tw ? p.tw.deck + (p.tw.low ? 3.2 : 4.6) : 0.05));
}
// The mound's marker floats just above it, and waits at the edge of the screen when the mound is out of view.
// The Mountain Gates have several, one for each crag.
const MOUNDS = GREEN ? PERCHES.map((_, i) => i) : [0];
function moundAt(i = 0) {
  const o = GREEN ? mine(cb, i) : mine();
  o.y += 1.6;
  scr(o, cc);
  // Behind the camera, which looks down from the south.
  if (cc.z > 1) cc.set(innerWidth / 2 + ((GREEN ? PERCHES[i].x : MOUND.x) < S.cx ? -innerWidth : innerWidth), innerHeight * 2, 0);
  const low = innerHeight <= 500 ? 60 : 100;
  // Clear of the roster and the buttons.
  if (GREEN) return cc.set(clamp(cc.x, Math.min(210, innerWidth * 0.24) + safe.l, innerWidth - 60 - safe.r), clamp(cc.y, Math.min(116, innerHeight * 0.27) + (SHIP && (i === 0 || i === 3) ? 62 : 0), innerHeight - low - safe.b), 0);
  return cc.set(clamp(cc.x, 34 + safe.l, innerWidth - 34 - safe.r), clamp(cc.y, 60, innerHeight - low - safe.b), 0);
}
const nearMound = (x: number, y: number, i = 0) => {
  const q = moundAt(i);
  return Math.hypot(q.x - x, q.y - y);
};
// The ledge lies behind the tower-view camera, so its marker rests at the bottom edge there.
function postAt() {
  return S.dead ? scr(ledge(), cc) : cc.set(innerWidth / 2, innerHeight - (innerHeight <= 500 ? 32 : 48) - safe.b, 0);
}
// On whole pixels, because the browser snaps the number to them and would leave it off the middle of its circle.
const place = (e: HTMLElement, s: T.Vector3) =>
  (e.style.transform = `translate(${Math.round(s.x)}px,${Math.round(s.y)}px) translate(-50%,-50%)`);
const crag = (i: number) => (i ? $('mine' + i) : $('mine'));
// The markers of the other crags are copies of the first.
export function markCrags() {
  const first = $('mine');
  first.querySelector('svg')!.innerHTML = '<path d="M-8 6-2.5-6 1 0 3.5-3.5 8 6z"/>';
  PERCHES.forEach((p, i) => {
    const e = i ? (first.cloneNode(true) as HTMLElement) : first;
    e.id = i ? 'mine' + i : 'mine';
    e.classList.add('crag');
    e.querySelector('em')!.textContent = p.name;
    if (i) first.parentElement!.append(e);
  });
}
export function panel() {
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
    const key = (S.dead ? 'pick' : '') + (q.tw ? q.tw.men.length : 'x');
    if (e.k === key) continue;
    e.k = key;
    e.className = 'pd' + (q.tw ? ' tw' : '');
    e.innerHTML = q.tw ? `<b>${q.tw.men.length}</b>${S.dead ? `<em>${towerName(q.tw)}</em>` : ''}` : '';
  }
  const marks: [HTMLElement, () => T.Vector3][] = [[$('post'), postAt], ...MOUNDS.map((i): [HTMLElement, () => T.Vector3] => [crag(i), () => moundAt(i)])];
  for (const [e, at] of marks) {
    if (!c || S.dead === 1) {
      if (!e.hidden) e.hidden = true;
      continue;
    }
    const s = at();
    e.hidden = s.z > 1 || s.z < -1;
    place(e, s);
  }
  if (!c || !p) {
    if (!el.hidden) el.hidden = true;
    markM.visible = false;
    return;
  }
  const delay = (p.ready || 0) - S.t,
    wait = Math.ceil(Math.max(delay, buildWait()));
  const s = scr(padCenter(p), cc);
  el.hidden = false;
  const x = s.x + 260 > innerWidth ? s.x - 232 : s.x + 32;
  el.style.transform = `translate(${clamp(x, 12 + safe.l, innerWidth - 212 - safe.r)}px,${clamp(s.y - 52, 60, innerHeight - (p.tw || wait > 0 ? 135 : 178))}px)`;
  const label = delay > 0 ? 'Rebuild in ' : 'Build in ';
  const key = p.tw ? 'tower' + (p.tw.grow >= 1) : wait > 0 ? label + wait : 'new';
  if (hc.pn !== key) {
    hc.pn = key;
    el.replaceChildren();
    const button = (label: string, action: (() => void) | null, enabled = true, note = '') => {
      const b = document.createElement('button');
      b.textContent = label;
      if (note) b.append(' ', Object.assign(document.createElement('small'), {textContent: note}));
      b.disabled = !enabled;
      b.onclick = e => {
        b.blur();
        e.stopPropagation();
        action!();
      };
      el.append(b);
    };
    const w = p.tw;
    if (!w && wait > 0) button(label + wait + 's', null, false);
    else if (!w) {
      button('Arbalest tower', () => build(p), true, 'Tall, sees far');
      button('Archer tower', () => build(p, false, false, true), true, 'Low, sturdy, quick');
    } else {
      button('Shoot from here', () => enter(w), w.grow >= 1);
    }
  }
  const t = p.tw && (p.tw.focus ? p.tw.focus.p : p.tw.pt);
  markM.visible = !!t;
  if (t) {
    markM.position.copy(t);
    markM.position.y += 0.15;
    markM.rotation.y += 0.03;
  }
}
