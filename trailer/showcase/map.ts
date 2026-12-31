import type {Page} from 'playwright-core';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
declare global {
  interface Window {
    routeFrame: (index: number, t: number, opacity: number) => void;
  }
}

// Animate the menu drawing itself, so the film follows every bend and every stop.
export function prepare() {
  const svg = document.getElementById('way') as unknown as SVGSVGElement;
  const road = svg.querySelectorAll(':scope>g')[1];
  const [dashes, arrows] = road.querySelectorAll('path');
  const inkColor = '#fffaf0';
  const el = (type: string, attrs: Record<string, string | number>) => {
    const child = document.createElementNS(svg.namespaceURI, type);
    for (const [k, v] of Object.entries(attrs)) child.setAttribute(k, String(v));
    svg.append(child);
    return child;
  };
  const stops = ['caravan', 'village', 'ship', 'arena'].map((n) => document.querySelector('#at-' + n + ' circle:not(.reach)'));
  const parts = (p: Element) =>
    p
      .getAttribute('d')!
      .split(/(?=M)/)
      .map((d) => d.match(/-?[\d.]+/g)!.map(Number));
  // Dashes are ordered east to west. Each arrow fills the gap halfway along one leg.
  const lines = parts(dashes),
    tips = parts(arrows);
  const vertices = lines.flatMap((a) => [
    [a[0], a[1]],
    [a[2], a[3]],
    [a[4], a[5]]
  ]);
  const pin = (x: number, y: number) => {
    let closest = 1;
    const dist = ([u, v]: number[]) => Math.hypot(x - u, y - v);
    vertices.forEach((a, i) => {
      if (i > 0 && i < vertices.length - 1 && dist(a) < dist(vertices[closest])) closest = i;
    });
    vertices.splice(closest + (dist(vertices[closest + 1]) > dist(vertices[closest - 1]) ? 0 : 1), 0, [x, y]);
  };
  for (const [x, y] of tips) pin(x, y);
  const coords = stops.map((s) => [Number(s.getAttribute('cx')), Number(s.getAttribute('cy'))]);
  for (const [x, y] of coords.slice(1)) pin(x, y);
  const home = document
    .getElementById('home')
    .getAttribute('transform')!
    .match(/[\d.]+/g)!
    .map(Number);
  const path = el('path', {
    d: 'M' + [coords[0], ...vertices, home].map((v) => v.join(' ')).join('L'),
    fill: 'none'
  }) as SVGPathElement;
  const len = path.getTotalLength();
  const near = ([x, y]: number[]) => {
    let at = 0,
      best = Infinity;
    for (let k = 0; k < len; k += 2) {
      const p = path.getPointAtLength(k),
        d = Math.hypot(p.x - x, p.y - y);
      if (d < best) {
        best = d;
        at = k;
      }
    }
    return at;
  };
  const arrivals = [...coords.map(near), len];
  const ink = [dashes, arrows].flatMap((p, i) => {
    return parts(p).map((a) => {
      const d = 'M' + a.join(' ') + (i ? 'Z' : '');
      const part = el('path', {
        d,
        fill: i ? inkColor : 'none',
        stroke: inkColor,
        'stroke-width': i ? 1 : 3,
        'stroke-linecap': 'round'
      });
      return {part, at: near(a)};
    });
  });
  const places = [...coords, home];
  const halo = el('circle', {fill: 'none', stroke: '#fffaf0', 'stroke-width': 3});
  const ring = el('circle', {fill: 'none', stroke: '#fffaf0', 'stroke-width': 3});
  const traveller = el('circle', {r: 9, fill: '#e8402a', stroke: '#fffaf0', 'stroke-width': 2});
  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));
  const move = (e: Element, x: number, y: number) => {
    e.setAttribute('cx', String(x));
    e.setAttribute('cy', String(y));
  };
  const sheet = document.getElementById('sheet');
  const footage = document.getElementById('footage');
  window.routeFrame = (index, t, opacity) => {
    // Keep the action visible through the same soft edges and sea as the menu.
    footage.style.filter = 'blur(' + 4.4 * opacity + 'px) brightness(' + (1 - 0.42 * opacity) + ')';
    sheet.style.opacity = String(opacity);
    // The game drawing stays still while the marker follows the next leg.
    const prev = arrivals[Math.max(0, index - 1)],
      dest = arrivals[index];
    const u = index ? smooth((t + 0.04) / 0.69) : 1,
      at = prev + (dest - prev) * u;
    for (const {part, at: start} of ink) part.setAttribute('opacity', String(clamp((at - start) / 10)));
    stops.forEach((s, i) => {
      s.parentElement!.classList.toggle('here', i === index && u === 1);
      // As in the game, the places already won are gold. The opening map passes no stop yet.
      s.parentElement!.classList.toggle('done', i < index && !document.body.classList.contains('intro'));
    });
    document.getElementById('home').classList.toggle('here', index === 4 && u === 1);
    const [x, y] = places[index],
      pos = path.getPointAtLength(at);
    move(traveller, u === 1 ? x : pos.x, u === 1 ? y : pos.y);
    traveller.setAttribute('opacity', String(index === 4 ? 1 - smooth((u - 0.88) / 0.12) : 1));
    const landed = index ? t - 0.61 : t,
      r = index === 4 ? 34 : 18;
    move(ring, x, y);
    move(halo, x, y);
    ring.setAttribute('r', String(r + (index ? 6 * (1 - smooth(landed / 0.22)) : 0)));
    ring.setAttribute('opacity', String(smooth((landed + 0.1) / 0.16)));
    const pulse = clamp(landed / (index ? 0.64 : 1.06));
    halo.setAttribute('r', String(r + pulse * 39));
    halo.setAttribute('opacity', String(landed < 0 ? 0 : 1 - pulse));
  };
}

// Fade the menu map in over the outgoing action, blend the two live cameras
// underneath the route, then fade the drawing off the incoming shot.
export async function transitions(
  p: Page,
  edit: {name: string; start: number; frames: number}[],
  frame: (name: string, i: number) => string,
  fps: number,
  overlap: number,
  selected?: number[]
) {
  const svg = fs.readFileSync(new URL('../../src/way-home.svg', import.meta.url), 'utf8');
  await p.setContent(`<style>
    body{margin:0;overflow:hidden;background:#141c28}
    #sheet,#footage,img{position:absolute;inset:0;width:100%;height:100%}
    #sheet{background:rgba(20,28,40,0.24)}
    #way{position:absolute;left:50%;top:50%;width:min(92vw,150vh);transform:translate(-50%,-50%);overflow:visible}
    #way text{display:none}
    .spot{opacity:.42}.spot circle{fill:#141c28;stroke:#fffaf0;stroke-width:2}
    .spot.here{opacity:.85}.spot.here :is(circle,.roof){fill:#e8402a}.spot .reach{fill:transparent!important;stroke:none}
  </style><div id="footage"><img id="outgoing"><img id="incoming"></div><main id="sheet">${svg}</main>`);
  await p.evaluate(prepare);
  // Load local frames directly when filming at UHD. Passing 4K JPEGs through
  // the automation connection would encode both sides of each dissolve twice.
  const local = p.url().startsWith('file:');
  const data = (name: string, i: number) =>
    local ? pathToFileURL(frame(name, i)).href : 'data:image/jpeg;base64,' + fs.readFileSync(frame(name, i)).toString('base64');
  const smooth = (x: number) => x * x * (3 - 2 * x);
  const fade = Math.round((8 * fps) / 15);
  for (const [index, next] of edit.slice(1).entries()) {
    if (selected && !selected.includes(index)) continue;
    const prev = edit[index];
    for (let i = -fade; i < overlap + fade; i++) {
      const opacity = smooth(Math.min(1, (i + fade + 1) / (fade + 1), (overlap + fade - i) / (fade + 1)));
      const blend = smooth(Math.min(1, Math.max(0, (i + 1) / (overlap + 1))));
      const from = blend < 1 ? data(prev.name, prev.frames - overlap + i) : '';
      const to = blend > 0 ? data(next.name, Math.max(0, i)) : '';
      await p.evaluate(
        async ({index, t, opacity, from, to, blend}) => {
          const load = async (id: string, src: string) => {
            const image = document.getElementById(id) as HTMLImageElement;
            image.hidden = !src;
            if (src) {
              image.src = src;
              await image.decode();
            }
          };
          await Promise.all([load('outgoing', from), load('incoming', to)]);
          document.getElementById('incoming').style.opacity = String(blend);
          window.routeFrame(index, t, opacity);
        },
        {index, t: i / fps + 2 / 15, opacity, from, to, blend}
      );
      await p.screenshot({path: frame('cut', next.start + i), type: 'jpeg', quality: local ? 98 : 92});
    }
    console.log('Map to', next.name);
  }
}
