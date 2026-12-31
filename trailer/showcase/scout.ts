// Location scouting: node trailer/showcase/scout.ts place '[[tick,[from],[at],fov]|[tick], ...]' writes one contact sheet.
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {LEAD} from './cut.ts';
import {sound} from './shots.ts';
import {stages} from './stages.ts';
import type {Camera, Flight} from './stages.ts';

const work = fileURLToPath(new URL('../out/showcase-v6/', import.meta.url));
const game = work + 'game.html';
if (!fs.existsSync(game)) execFileSync(process.execPath, [fileURLToPath(new URL('../game.ts', import.meta.url)), game, '--sound']);
const [place, list] = process.argv.slice(2);
const views = JSON.parse(list) as [number, Camera['from']?, Camera['at']?, number?][];
const browser = await chromium.launch({channel: 'chrome', args: ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--allow-file-access-from-files']});
try {
  const p = await browser.newPage({viewport: {width: 1280, height: 720}, deviceScaleFactor: 0.5});
  p.on('pageerror', (e) => console.error(e.message.slice(0, 400)));
  await p.addInitScript(sound, 60);
  await p.goto(pathToFileURL(game).href + '#test&full&' + place);
  await p.waitForFunction(() => window.G, null, {timeout: 60000});
  await p.waitForSelector('#load', {state: 'detached', timeout: 60000});
  await p.evaluate(stages, {place, lead: LEAD[place as keyof typeof LEAD]});
  // With "probe", list the ticks at which something is hit, to lay them on the beats of the music.
  if (process.argv[4] === 'probe')
    console.log(
      place,
      await p.evaluate(() => {
        const seen: string[] = [];
        let was = '';
        for (let i = 0; i < 660; i++) {
          window.STAGE.run(i);
          const now = [G.S.shots, G.S.kills, G.stuck.length && G.S.clock < 9 ? 1 : 0, G.fleet.vessels.filter((v) => v.st === 'sinking').length].join();
          if (now !== was) seen.push(i + ':' + now);
          was = now;
        }
        return seen.join(' ');
      })
    );
  for (const [i, [tick, from, at, fov]] of views.entries()) {
    const info = await p.evaluate(([tick, c]) => {
      window.STAGE.run(tick);
      window.STAGE.film(c);
      window.STAGE.film(c);
      return JSON.stringify(window.STAGE.info());
    }, [tick, from !== undefined ? typeof from === 'number' ? {flight: from, fov: 56} : {from, at: at!, fov: fov!} : null] as [number, Camera | Flight | null]);
    console.log(i, tick, info);
    await p.screenshot({path: `${work}scout-${place}-${i}.jpg`, type: 'jpeg', quality: 90});
  }
  if (!views.length) process.exit();
  const across = views.length > 4 ? 3 : 2;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${work}scout-${place}-%d.jpg`, '-frames:v', '1', '-vf', `trim=end_frame=${views.length},tile=${across}x${Math.ceil(views.length / across)}`, `${work}scout-${place}.jpg`]);
} finally {
  await browser.close();
}
