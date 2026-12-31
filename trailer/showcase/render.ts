// A local prototype. Capture the action first so editing a map dissolve never requires re-shooting gameplay.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';
import {takes, opening, timeline} from './timeline.ts';
import {transitions} from './map.ts';
import {setup, sound, mixdown} from './shots.ts';

const root = new URL('../../', import.meta.url);
const path = (file: string) => fileURLToPath(new URL(file, root));
const film = path('trailer/out/showcase-v5'),
  work = film + '/';
fs.mkdirSync(work, {recursive: true});
const fps = 15,
  rate = 48000;
const {end, overlap, edit} = timeline(fps);
const pick = process.argv.slice(2);
for (const n of pick) if (n !== 'map' && !takes.some((s) => s.name === n)) throw Error('Unknown scene ' + n);
const frame = (name: string, i: number) => work + name + '-' + String(i).padStart(4, '0') + '.jpg';
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--allow-file-access-from-files']
});
const page = () => browser.newPage({viewport: {width: 1280, height: 720}, deviceScaleFactor: 0.5});
try {
  for (const {name, seconds} of takes) {
    if (pick.length && !pick.includes(name)) continue;
    const p = await page();
    const errors: string[] = [];
    p.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(name, e.message.slice(0, 300));
    });
    p.on('console', (m) => {
      if (m.text().startsWith('take ')) console.log(m.text());
    });
    await p.addInitScript(sound, seconds);
    await p.goto(new URL('bread-and-bolts.html#test&light&' + (name === 'hook' ? 'home' : name), root).href);
    await p.waitForFunction(() => window.G, null, {timeout: 60000});
    await p.waitForSelector('#load', {state: 'detached', timeout: 60000});
    await p.evaluate(setup, name === 'hook' ? {name: 'straight', seconds, steady: true, timing: opening} : {name, seconds});
    await p.evaluate(async () => {
      await document.fonts.ready;
    });
    for (let f = 0; f < Math.round(fps * seconds); f++) {
      await p.evaluate((t) => window.frameAt(t), f / fps);
      await p.screenshot({path: frame(name, f), type: 'jpeg', quality: 88});
      if (errors.length) throw Error(errors[0]);
    }
    const data = await p.evaluate(mixdown);
    fs.writeFileSync(work + name + '.f32', Buffer.from(data, 'base64'));
    await p.close();
    console.log('Captured', name, seconds * fps);
  }
  if (!takes.every((s) => fs.existsSync(work + s.name + '.f32'))) {
    console.log('Selected takes saved. The edit needs all six takes.');
  } else {
    const stride = (rate * 2) / fps;
    const mix = new Float32Array(end * stride);
    for (const [index, {name, frames, gain, start}] of edit.entries()) {
      const samples = fs.readFileSync(work + name + '.f32');
      const a = new Float32Array(samples.buffer, samples.byteOffset, samples.length / 4);
      if (a.length !== frames * stride) throw Error('Recapture ' + name + ' after changing its duration');
      for (let i = 0; i < a.length; i += 2) {
        const phase = Math.min(
          1,
          index ? i / (overlap * stride) : 1,
          index < edit.length - 1 ? (a.length - i) / (overlap * stride) : 1
        );
        const volume = gain * Math.sin((phase * Math.PI) / 2);
        mix[start * stride + i] += a[i] * volume;
        mix[start * stride + i + 1] += a[i + 1] * volume;
      }
      for (let f = 0; f < frames; f++) fs.copyFileSync(frame(name, f), frame('cut', start + f));
    }
    fs.writeFileSync(work + 'cut.f32', new Uint8Array(mix.buffer));
    await transitions(await page(), edit, frame, fps, overlap);
    const duration = end / fps;
    execFileSync('ffmpeg', [
      '-loglevel',
      'error',
      '-y',
      '-framerate',
      String(fps),
      '-i',
      work + 'cut-%04d.jpg',
      '-f',
      'f32le',
      '-ar',
      String(rate),
      '-ac',
      '2',
      '-i',
      work + 'cut.f32',
      '-t',
      String(duration),
      '-vf',
      `scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709,fade=out:st=${duration - 0.94}:d=0.72`,
      '-af',
      `volume=1.7,alimiter=limit=0.89:level=0:latency=1,afade=out:st=${duration - 0.94}:d=0.44`,
      '-c:v',
      'libx264',
      '-crf',
      '25',
      '-preset',
      'veryfast',
      '-colorspace',
      'bt709',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      '-c:a',
      'aac',
      '-b:a',
      '112k',
      '-movflags',
      '+faststart',
      film + '.mp4'
    ]);
    console.log(film + '.mp4');
  }
} finally {
  await browser.close();
}
