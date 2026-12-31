// First-person opening studies. Reuse the identical incoming bolt in both edits.
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';
import {mixdown, setup, sound} from './shots.ts';

const root = new URL('../../', import.meta.url);
const version = ['cut', 'farm', 'slow', 'glide', 'steady', 'quick'].find((key) => process.argv.includes('--' + key)) ?? 'test';
const farm = version === 'cut' || version === 'farm';
const slow = version === 'slow';
const glide = farm || slow || version === 'glide';
const steady = glide || version === 'steady';
const quick = version === 'quick';
const dir = fileURLToPath(new URL(`trailer/out/walk-${version}/`, root));
const fps = 15,
  rate = 48000,
  stride = (rate * 2) / fps;
// At 15 fps each beat of the faster music brief is six frames.
const walkFrames = steady ? 18 : quick ? 24 : 51;
const houseFrames = steady || quick ? 12 : 24;
const release = steady || quick ? houseFrames + walkFrames : walkFrames;
const timing = farm
  ? {gateCut: version === 'cut' ? 3.6 : undefined, release: 7.6, impact: 9.2}
  : slow
    ? {release: 3.2, impact: 4.8}
    : undefined;
const takes = farm ? ['straight', 'turn'] : glide ? ['glide'] : ['walk', 'hook'];
const total = timing ? Math.round((timing.impact + 0.8) * fps) : steady || quick ? 60 : 90;
const frame = (name: string, i: number) => dir + name + '-' + String(i).padStart(4, '0') + '.jpg';
fs.mkdirSync(dir, {recursive: true});
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--allow-file-access-from-files']
});
try {
  for (const name of takes) {
    const seconds = (name === 'walk' ? walkFrames : total) / fps;
    const page = await browser.newPage({viewport: {width: 1280, height: 720}, deviceScaleFactor: 0.5});
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(sound, seconds);
    await page.goto(new URL('bread-and-bolts.html#test&light&home', root).href);
    await page.waitForSelector('#load', {state: 'detached', timeout: 60000});
    await page.evaluate(setup, {name, seconds, quick, steady, timing});
    for (let i = 0; i < seconds * fps; i++) {
      await page.evaluate((t) => window.frameAt(t), i / fps);
      if (name !== 'hook' || i < houseFrames || i >= release)
        await page.screenshot({path: frame(name, i), type: 'jpeg', quality: 90});
      if (errors.length) throw Error(errors[0]);
    }
    fs.writeFileSync(dir + name + '.f32', Buffer.from(await page.evaluate(mixdown), 'base64'));
    await page.close();
  }
} finally {
  await browser.close();
}

const samples = (name: string) => {
  const bytes = fs.readFileSync(dir + name + '.f32');
  return new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4);
};
if (glide) {
  for (const name of takes) encode(name, total / fps);
} else {
  const original = samples('hook'),
    walk = samples('walk');
  for (const [name, start] of [
    ['from-road', 0],
    ['from-house', houseFrames]
  ] as const) {
    if (steady && name === 'from-road') continue;
    const trim = start === 0 ? release - walkFrames : 0;

    const mix = original.slice(trim * stride);
    for (let i = trim; i < total; i++) {
      const walking = i >= start + trim && i < release;
      const source = walking ? frame('walk', i - (release - walkFrames)) : frame('hook', i);
      fs.copyFileSync(source, frame(name, i - trim));
    }
    for (let i = (start + trim) * stride; i < release * stride; i++) {
      const w = Math.min(1, (i - (start + trim) * stride) / (rate * 0.08), (release * stride - i) / (rate * 0.06));
      const dst = i - trim * stride;
      mix[dst] = mix[dst] * (1 - w) + walk[i - (release - walkFrames) * stride] * w;
    }
    fs.writeFileSync(dir + name + '.f32', new Uint8Array(mix.buffer));
    encode(name, (total - trim) / fps);
  }
}
function encode(name: string, duration: number) {
  execFileSync('ffmpeg', [
    '-loglevel',
    'error',
    '-y',
    '-framerate',
    String(fps),
    '-i',
    dir + name + '-%04d.jpg',
    '-f',
    'f32le',
    '-ar',
    String(rate),
    '-ac',
    '2',
    '-i',
    dir + name + '.f32',
    '-t',
    String(duration),
    '-vf',
    `scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709,fade=out:st=${duration - 0.56}:d=0.50`,
    '-af',
    `volume=4.8,alimiter=limit=0.89:level=0:latency=1,afade=out:st=${duration - 0.6}:d=0.5`,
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
    dir + name + '.mp4'
  ]);
}
