// Native UHD capture, using the same timeline and sound mix as the approved cut.
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {opening, takes, timeline} from './timeline.ts';
import {setup, sound} from './shots.ts';
import {transitions} from './map.ts';

const out = fileURLToPath(new URL('../out/', import.meta.url));
const work = out + 'showcase-4k/';
const game = work + 'game.html';
const fps = 60;
const frame = (name: string, i: number) => work + name + '-' + String(i).padStart(4, '0') + '.jpg';
const options = {viewport: {width: 1280, height: 720}, deviceScaleFactor: 3};
const launch = () =>
  chromium.launch({
    channel: 'chrome',
    args: ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--allow-file-access-from-files']
  });
fs.mkdirSync(work, {recursive: true});
const pick = process.argv.slice(2);
const queue = takes.filter(({name}) => !pick.length || pick.includes(name)).sort((a, b) => b.seconds - a.seconds);
if (queue.length) {
  execFileSync(process.execPath, [fileURLToPath(new URL('../game.ts', import.meta.url)), game, '--uhd']);
}
async function capture() {
  const browser = await launch();
  try {
    while (queue.length) {
      const {name, seconds} = queue.shift()!;
      const p = await browser.newPage(options);
      const errors: string[] = [];
      p.on('pageerror', (e) => errors.push(e.message));
      p.on('console', (m) => {
        if (m.text().startsWith('take ')) console.log(m.text());
        if (m.type() === 'error') console.warn(name, m.text().slice(0, 160));
      });
      await p.addInitScript(sound, seconds);
      await p.goto(pathToFileURL(game).href + '#test&full&' + (name === 'hook' ? 'home' : name));
      await p.waitForSelector('#load', {state: 'detached', timeout: 120000});
      await p.evaluate(setup, name === 'hook' ? {name: 'straight', seconds, steady: true, timing: opening} : {name, seconds});
      const size = await p.evaluate(async () => {
        await document.fonts.ready;
        return [G.R.domElement.width, G.R.domElement.height, G.post.w, G.post.h, G.post.rt.samples];
      });
      console.log(name, size);
      if (size.join() !== '3840,2160,3840,2160,4') throw Error('Unexpected rendering size');
      const frames = Math.round(fps * seconds);
      for (let i = 0; i < frames; i++) {
        await p.evaluate((t) => window.frameAt(t), i / fps);
        if (errors.length) throw Error(errors[0]);
        const shot = await p.screenshot({type: 'jpeg', quality: 98, timeout: 90000});
        fs.writeFileSync(frame(name, i), shot);
        if ((i + 1) % 60 === 0) console.log(name, i + 1, '/', frames);
      }
      if (await p.evaluate(() => G.R.getContext().isContextLost())) throw Error(name + ' lost its graphics context');
      await p.close();
      console.log('Captured', name, frames);
    }
  } finally {
    await browser.close();
  }
}
await Promise.all(Array.from({length: Math.min(2, queue.length)}, capture));

const {edit, overlap, end} = timeline(fps);
const mix = out + 'showcase-v5-music.mp4';
const master = out + 'Bread-and-Bolts-4K60.mp4';

async function dissolve(indices: number[]) {
  const browser = await launch();
  try {
    const p = await browser.newPage(options);
    // Use a file origin so Chrome can decode full-resolution frames from disk.
    const blank = work + 'map-' + indices[0] + '.html';
    fs.writeFileSync(blank, '<!doctype html><title>Road home</title>');
    await p.goto(pathToFileURL(blank).href);
    await transitions(p, edit, frame, fps, overlap, indices);
  } finally {
    await browser.close();
  }
}

function encode() {
  // Assemble by hard link, leaving only one copy of each original 4K frame.
  const seq = fs.mkdtempSync(work + 'seq-') + '/';
  const files: string[] = [];
  for (const {name, start, frames} of edit) {
    for (let i = 0; i < frames; i++) files[start + i] = frame(name, i);
  }
  const fade = Math.round((8 * fps) / 15);
  for (const {start} of edit.slice(1)) {
    for (let i = start - fade; i < start + overlap + fade; i++) files[i] = frame('cut', i);
  }
  if (files.length !== end || end !== 2112) throw Error('Music and picture durations differ');
  try {
    for (let i = 0; i < end; i++) fs.linkSync(files[i], seq + String(i).padStart(4, '0') + '.jpg');
    const duration = end / fps;
    execFileSync(
      'ffmpeg',
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-progress',
        work + 'encode.log',
        '-stats_period',
        '5',
        '-framerate',
        String(fps),
        '-i',
        seq + '%04d.jpg',
        '-i',
        mix,
        '-map',
        '0:v:0',
        '-map',
        '1:a:0',
        '-vf',
        `scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709,fade=out:st=${duration - 0.94}:d=0.72`,
        '-c:v',
        'libx264',
        '-crf',
        '12',
        '-preset',
        'fast',
        '-profile:v',
        'high',
        '-g',
        '120',
        '-colorspace',
        'bt709',
        '-color_primaries',
        'bt709',
        '-color_trc',
        'bt709',
        '-c:a',
        'copy',
        '-movflags',
        '+faststart',
        seq + 'master.mp4'
      ],
      {stdio: 'inherit'}
    );
    fs.renameSync(seq + 'master.mp4', master);
    console.log(master);
  } finally {
    fs.rmSync(seq, {recursive: true, force: true});
  }
}

if (!pick.length || pick.includes('map')) {
  await Promise.all([dissolve([0, 2, 4]), dissolve([1, 3])]);
}
if (!pick.length || pick.includes('encode')) encode();
