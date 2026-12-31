// The showcase film: node trailer/showcase/direct.ts [--final] [places…] [intro] [map] [mix]
// With `sound` it only records the sound again and puts it under the finished picture.
// Without --final it is a small, quick copy for review. The final film is drawn at 4K and scaled down to 1440p at 60 fps.
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {BLEND, INTRO, LEAD, LENGTH, MAP, RELEASE, maps, shots, voices} from './cut.ts';
import type {Shot} from './cut.ts';
import {prepare} from './map.ts';
import {mixdown, sound} from './shots.ts';
import {stages} from './stages.ts';
import type {Camera, Flight} from './stages.ts';

const out = fileURLToPath(new URL('../out/', import.meta.url)),
  FINAL = process.argv.includes('--final'),
  work = out + (FINAL ? 'showcase-final/' : 'showcase-v6/'),
  film6 = out + (FINAL ? 'Bread-and-Bolts-The-Road-Home.mp4' : 'showcase-v6.mp4'),
  game = work + 'game.html';
const fps = FINAL ? 60 : 30,
  rate = 48000,
  END = Math.round(LENGTH * fps),
  AUDIO = 14;
fs.mkdirSync(work + 'seq', {recursive: true});
if (!fs.existsSync(game)) execFileSync(process.execPath, [fileURLToPath(new URL('../game.ts', import.meta.url)), game, '--sound', ...(FINAL ? ['--uhd'] : [])]);
const pick = process.argv.slice(2).filter((a) => a !== '--final' && a !== 'sound'),
  SOUND = process.argv.includes('sound'),
  places = [...new Set(shots.map((s) => s.place))],
  want = (n: string) => (!pick.length && !(SOUND && ['map', 'intro', 'mix'].includes(n))) || pick.includes(n);
const pad = (i: number) => String(i).padStart(4, '0') + '.jpg';
// Numbered within its place, so a shot added elsewhere leaves these frames alone.
const still = (s: Shot, f: number) => `${work}${s.place}.${shots.filter((o) => o.place === s.place).indexOf(s)}-${pad(f)}`;
const frames = (s: Shot) => [Math.round(s.from * fps), Math.min(END, Math.round(s.to * fps))];
const tickAt = (s: Shot, f: number) => {
  const tick = Math.round(LEAD[s.place] + s.tick + (f / fps - s.on) * 60);
  if (tick < 0) throw Error(s.place + ' would stand still at ' + f / fps + '. Raise its LEAD');
  return tick;
};
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--allow-file-access-from-files']
});
const page = () => browser.newPage({viewport: {width: 1280, height: 720}, deviceScaleFactor: FINAL ? 2 : 0.5});

async function film(place: string) {
  const p = await page();
  const errors: string[] = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(sound, AUDIO);
  await p.goto(pathToFileURL(game).href + '#test&full&' + place);
  await p.waitForFunction(() => window.G, null, {timeout: 60000});
  await p.waitForSelector('#load', {state: 'detached', timeout: 60000});
  await p.evaluate(stages, {place, lead: LEAD[place as Shot['place']]});
  await p.evaluate(async () => void (await document.fonts.ready));
  if (FINAL) {
    const size = await p.evaluate(() => [G.R.domElement.width, G.R.domElement.height, G.post.w, G.post.h, G.post.rt.samples].join());
    if (size !== '3840,2160,3840,2160,4') throw Error('The final film must be drawn at 4K, not ' + size);
  }
  // All cameras of a place share one battle, so film them in the order in which it happens.
  const takes = shots
    .filter((s) => s.place === place)
    .flatMap((s) => {
      const [a, b] = frames(s);
      return Array.from({length: b - a}, (_, i) => ({s, f: a + i, tick: tickAt(s, a + i)}));
    })
    .sort((a, b) => a.tick - b.tick || a.f - b.f);
  let last: Shot | undefined;
  for (const {s, f, tick} of takes) {
    let c: Camera | Flight | 'farm' | 'gate' | null = s.camera === 'eagle' ? {flight: f / fps - s.from} : (s.camera ?? null);
    if (c === 'gate') {
      // At the entrance the camera drifts a hand's breadth or two to the left, at one slow speed.
      const x = 0.3 - (0.6 * (f / fps - s.from)) / (s.to - s.from);
      c = {from: [x, 4.26, 42.6], at: [5.5 + x, -1.83, -23.5], fov: 53};
    }
    if (c === 'farm') {
      // One slow, straight pull back over the farm. It has all but settled when the cut comes.
      const t = Math.min(1, f / fps / 7.9),
        // It starts far enough away to show the whole house.
        pull = 0.323 + 0.677 * t * t * (3 - 2 * t),
        r = 26.5 * (76 / 26.5) ** pull,
        a = Math.atan2(9, 67.05),
        eye = [9 - r * Math.sin(a), 18.66 + 22 * pull, -23.5 + r * Math.cos(a)],
        k = 0.36 * pull;
      c = {from: eye as [number, number, number], at: [9 + (eye[0] - 9) * k, 3.8 - 1.6 * pull, -23.5 + (eye[2] + 23.5) * k], fov: 32 + 10 * pull};
    }
    await p.evaluate(
      async ([tick, c, cut]) => {
        await window.advanceTo(tick);
        window.STAGE.film(c);
        // The game blends frames in motion. A cut must not carry the last picture over.
        if (cut) window.STAGE.film(c);
      },
      [tick, c, s !== last] as [number, Camera | Flight | null, boolean]
    );
    last = s;
    if (!SOUND) await p.screenshot({path: still(s, f), type: 'jpeg', quality: FINAL ? 98 : 92, timeout: 90000});
    if (errors.length) throw Error(place + ': ' + errors[0]);
  }
  await p.evaluate(() => window.advanceTo(740));
  fs.writeFileSync(work + place + '.f32', Buffer.from(await p.evaluate(mixdown), 'base64'));
  console.log(place, takes.length, 'frames', await p.evaluate(() => JSON.stringify(window.STAGE.info())));
  await p.close();
}

async function route() {
  const p = await page();
  const svg = fs.readFileSync(new URL('../../src/way-home.svg', import.meta.url), 'utf8');
  await p.setContent(`<style>
    body{margin:0;overflow:hidden;background:#141c28}
    #sheet,#footage,#veil,img{position:absolute;inset:0;width:100%;height:100%}
    #way{position:absolute;left:50%;top:50%;width:min(92vw,150vh);transform:translate(-50%,-50%);overflow:visible}
    #way text{display:none}
    .spot{opacity:.5}.spot circle{fill:#141c28;stroke:#fffaf0;stroke-width:2}
    .spot.here{opacity:1}.spot.here :is(circle,.roof){fill:#e8402a}.spot.done{opacity:1}.spot.done circle{fill:#f2c14e}.spot .reach{fill:transparent!important;stroke:none}
    .intro #way>:not(#home):not(circle){opacity:.34!important}.intro .spot:not(#home){opacity:.3!important}.intro #home{opacity:1}
  </style><div id="footage"><img id="outgoing"><img id="incoming"></div><div id="veil"></div><main id="sheet">${svg}</main>`);
  await p.evaluate(prepare);
  const smooth = (x: number) => ((x = Math.max(0, Math.min(1, x))), x * x * (3 - 2 * x));
  for (let f = Math.ceil(INTRO[0] * fps); f < INTRO[1] * fps; f++) {
    const t = f / fps;
    await p.evaluate(
      async ({src, t, opacity}) => {
        const image = document.getElementById('outgoing') as HTMLImageElement;
        document.getElementById('incoming')!.hidden = true;
        image.src = src;
        await image.decode();
        document.body.classList.add('intro');
        // The ring around Home beats once.
        window.routeFrame(4, 0.61 + (t - 0.5) * 0.45, opacity);
        document.getElementById('footage')!.style.filter = 'none';
      },
      {src: 'data:image/jpeg;base64,' + fs.readFileSync(still(shots[0], f)).toString('base64'), t: t - INTRO[0], opacity: smooth(Math.min((t - INTRO[0]) / 0.8, (INTRO[1] - t) / 1.5))}
    );
    await p.screenshot({path: `${work}map-${pad(f)}`, type: 'jpeg', quality: FINAL ? 98 : 94});
  }
  await p.evaluate(() => document.body.classList.remove('intro'));
  // The opening map needs only the frames of Home.
  if (!want('map')) return void (await p.close());
  const data = (s: Shot, f: number) => 'data:image/jpeg;base64,' + fs.readFileSync(still(s, f)).toString('base64');
  for (const [index, start] of maps.entries()) {
    const at = (t: number) => shots.filter((s) => frames(s)[0] <= Math.round(t * fps) && Math.round(t * fps) < frames(s)[1]);
    for (let f = Math.ceil(start * fps); f < (start + MAP) * fps; f++) {
      const t = f / fps - start,
        now = at(f / fps),
        blend = smooth((t - BLEND[0]) / (BLEND[1] - BLEND[0]));
      const opacity = smooth(Math.min(t / 0.4, (MAP - t) / 0.45));
      await p.evaluate(
        async ({index, t, opacity, from, to, blend}) => {
          for (const [id, src] of [['outgoing', from], ['incoming', to]]) {
            const image = document.getElementById(id) as HTMLImageElement;
            image.hidden = !src;
            if (!src) continue;
            image.src = src;
            await image.decode();
          }
          document.getElementById('incoming')!.style.opacity = String(blend);
          window.routeFrame(index, t, opacity);
          // The first map moves in a little on the caravan, where the journey starts, and holds still on every later leg.
          const way = document.getElementById('way')!,
            u = index ? 0 : Math.max(0, Math.min(1, (t + 0.4) / 1.7)),
            zoom = u * u * (3 - 2 * u);
          way.style.transformOrigin = `${((1026.4 + 15) / 1130) * 100}% ${((575.5 + 35) / 730) * 100}%`;
          way.style.transform = `translate(-50%, -50%) translate(${-13 * zoom}vw, ${-15 * zoom}vh) scale(${1 + 0.45 * zoom})`;
          // Blurring the footage itself would let the dark page shine through along the edges. A veil over it does not.
          document.getElementById('footage')!.style.filter = 'none';
          document.getElementById('veil')!.style.backdropFilter = `blur(${2.4 * opacity}px) brightness(${1 - 0.36 * opacity})`;
        },
        {index, t: t - 0.4, opacity, from: data(now[0], f), to: now[1] ? data(now[1], f) : '', blend: now[1] ? blend : 0}
      );
      await p.screenshot({path: `${work}map-${pad(f)}`, type: 'jpeg', quality: FINAL ? 98 : 94});
    }
  }
  await p.close();
  console.log('maps');
}

const GAIN = {home: 2.8, caravan: 0.75, 'mountain-gates': 1.5, ship: 0.75, arena: 1.5};
function mix() {
  const total = new Float32Array(Math.round(LENGTH * rate) * 2);
  const lay = (place: Shot['place'], from: number, to: number, start: number, gain: number, fadeIn: number, fadeOut: number) => {
    const b = fs.readFileSync(work + place + '.f32'),
      a = new Float32Array(b.buffer, b.byteOffset, b.length / 4);
    const n = Math.round((to - from) * rate),
      o = Math.round(from * rate),
      q = Math.round(start * rate);
    for (let i = 0; i < n; i++) {
      const g = gain * Math.min(1, i / (fadeIn * rate), (n - i) / (fadeOut * rate));
      for (const c of [0, 1]) {
        const v = a[(q + i) * 2 + c];
        if (v && (o + i) * 2 + c < total.length) total[(o + i) * 2 + c] += v * g;
      }
    }
  };
  const seen = new Set<string>();
  const list = shots.toSorted((a, b) => a.from - b.from);
  for (let i = 0; i < list.length; i++) {
    // Neighbouring cameras on one stretch of a battle share its sound without a seam.
    const s = list[i];
    let j = i;
    const shift = (x: Shot) => (LEAD[x.place] + x.tick) / 60 - x.on;
    while (list[j + 1]?.place === s.place && Math.abs(shift(list[j + 1]) - shift(s)) < 0.01) j++;
    const opens = list[i - 1]?.place !== s.place,
      ends = list[j + 1]?.place !== s.place;
    const tail = ends ? 0.6 : 0.12;
    const from = Math.max(s.from, -shift(s));
    lay(s.place, from, Math.min(LENGTH, list[j].to + (ends ? 0.1 : 0.1)), from + shift(s), GAIN[s.place], opens ? 0.6 : 0.03, tail);
    seen.add(s.place);
    i = j;
  }
  fs.writeFileSync(work + 'cut.f32', new Uint8Array(total.buffer));

  for (let f = 0; f < END && !SOUND; f++) {
    const map = `${work}map-${pad(f)}`,
      s = shots.filter((s) => frames(s)[0] <= f && f < frames(s)[1])[0];
    if (!s) throw Error('No picture at ' + f / fps);
    const inMap = (f >= Math.ceil(INTRO[0] * fps) && f < INTRO[1] * fps) || maps.some((m) => f >= Math.ceil(m * fps) && f < (m + MAP) * fps);
    fs.rmSync(work + 'seq/' + pad(f), {force: true});
    fs.linkSync(inMap ? map : still(s, f), work + 'seq/' + pad(f));
  }
  const music = out + "The Lyre's Last Note.m4a";
  const black = RELEASE + 1;
  // The music and the battle step back a little under a voice.
  const under = (depth: number) => `volume='1-${depth}*(${voices.map((v) => `clip((t-${v.at - 0.15})/0.15,0,1)*clip((${v.at + v.to - v.from + 0.2}-t)/0.2,0,1)`).join('+')})':eval=frame`;
  const encode = (picture: string[], video: string[], to: string) => execFileSync('ffmpeg', [
    '-v', 'error', '-y', ...picture,
    '-f', 'f32le', '-ar', String(rate), '-ac', '2', '-i', work + 'cut.f32', '-i', music,
    ...voices.flatMap((v) => ['-f', 'f32le', '-ar', '48000', '-ac', '1', '-i', fileURLToPath(new URL('../sound/' + v.file, import.meta.url))]),
    '-filter_complex',
    [
      ...(SOUND ? [] : [`[0:v]scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,fade=out:st=${black}:d=0.45[v]`]),
      // The same four-bar reprise as in the approved mix: the drums keep their grid across it.
      '[2:a]asplit=4[q][a][b][c]',
      // The singing before the drums is slowed by a seventh, at its own pitch, to fill the longer opening.
      `[q]atrim=end=11.88,asetpts=PTS-STARTPTS,atempo=${11.88 / 13.92}[quiet]`, '[a]atrim=start=11.84:end=25.5,asetpts=PTS-STARTPTS[drums]', '[quiet][drums]acrossfade=d=0.08:c1=qsin:c2=qsin[first]', '[b]atrim=start=18.93:end=25.5,asetpts=PTS-STARTPTS[again]',
      '[c]atrim=start=18.93,asetpts=PTS-STARTPTS[last]',
      '[first][again]acrossfade=d=0.17:c1=qsin:c2=qsin[most]', '[most][last]acrossfade=d=0.17:c1=qsin:c2=qsin[cue]',
      `[cue]volume=0.8,adelay=1000:all=1,afade=out:st=${RELEASE - 1.2}:d=1.1,${under(0.35)}[music]`,
      `[1:a]volume=1.5,alimiter=limit=0.89:level=0:latency=1,volume=0.85,afade=out:st=${black}:d=0.6,${under(0.45)}[game]`,
      // Rumble out, the quiet words brought up to the loud ones, and a short echo, as in the first trailer.
      ...voices.map((v, i) => `[${i + 3}:a]atrim=start=${v.from}:end=${v.to},asetpts=PTS-STARTPTS,afade=in:d=0.02,afade=out:st=${v.to - v.from - 0.12}:d=0.12,highpass=f=85,acompressor=threshold=0.05:ratio=3:attack=4:release=90,volume=${v.gain},aecho=1:1:77|162:0.13|0.07,aformat=channel_layouts=stereo,adelay=${Math.round(v.at * 1000)}:all=1[voice${i}]`),
      `[game][music]${voices.map((_, i) => `[voice${i}]`).join('')}amix=inputs=${voices.length + 2}:duration=first:normalize=0,alimiter=limit=0.82:level=0:latency=1[m]`
    ].join(';'),
    '-map', SOUND ? '0:v' : '[v]', '-map', '[m]', '-t', String(END / fps), ...video, '-c:a', 'aac', '-b:a', FINAL ? '256k' : '192k', '-movflags', '+faststart',
    to
  ], {cwd: work});
  // Two passes put the bits where the picture moves and keep the film near 100 MB.
  const colour = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709'],
    seq = ['-framerate', String(fps), '-i', work + 'seq/%04d.jpg'],
    x264 = ['-c:v', 'libx264', '-profile:v', 'high', ...colour];
  if (SOUND) {
    const next = work + 'sound.mp4';
    encode(['-i', film6], ['-c:v', 'copy'], next);
    fs.renameSync(next, film6);
    return console.log(film6);
  }
  const web = [...x264, '-preset', 'slow', '-b:v', '17000k', '-maxrate', '34000k', '-bufsize', '34000k', '-g', '120'];
  if (FINAL) {
    encode(seq, [...web, '-pass', '1'], work + 'first-pass.mp4');
    encode(seq, [...web, '-pass', '2'], film6);
    fs.rmSync(work + 'first-pass.mp4');
  } else encode(seq, [...x264, '-crf', '21', '-preset', 'fast'], film6);
  console.log(film6);
}
try {
  const queue = places.filter(want);
  await Promise.all((FINAL ? [0, 1] : [0, 1, 2]).map(async () => {
    while (queue.length) await film(queue.shift()!);
  }));
  if (want('map') || want('intro')) await route();
} finally {
  await browser.close();
}
if (SOUND || want('mix')) mix();
