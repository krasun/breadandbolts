// Local music pass for prototype 5. Keep the original video and the effects-only cut.
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const film = fileURLToPath(new URL('../out/showcase-v5', import.meta.url));
const music = process.argv[2] ?? film + "/The Lyre's Last Note.m4a";
const mix = [
  // Reprise four bars at the breath before the last drum. The two cuts are
  // 6.4 seconds apart after accounting for the 170 ms crossfade.
  '[2:a]asplit[lead][repeat]',
  '[lead]atrim=end=25.5[first]',
  '[repeat]atrim=start=18.93,asetpts=PTS-STARTPTS[last]',
  '[first][last]acrossfade=d=0.17:c1=qsin:c2=qsin[cue]',
  // Lower the voice around the first bolt. Let the last drum ring over the
  // home marker, then leave just the cicadas and the strike at the gate.
  "[cue]volume='0.72-0.32*clip(min((t-7.8)/0.55,(11.2-t)/1.05),0,1)+0.10*clip(t-25,0,1)':eval=frame,afade=out:st=32.45:d=1.2[music]",
  '[1:a]volume=1.7,alimiter=limit=0.89:level=0:latency=1,volume=0.88,afade=out:st=34.26:d=0.44[game]',
  '[game][music]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.79:level=0:latency=1[mix]'
];

execFileSync('ffmpeg', [
  '-v',
  'error',
  '-y',
  '-i',
  film + '.mp4',
  '-f',
  'f32le',
  '-ar',
  '48000',
  '-ac',
  '2',
  '-i',
  film + '/cut.f32',
  '-i',
  music,
  '-filter_complex',
  mix.join(';'),
  '-map',
  '0:v:0',
  '-map',
  '[mix]',
  '-c:v',
  'copy',
  '-c:a',
  'aac',
  '-b:a',
  '192k',
  '-movflags',
  '+faststart',
  film + '-music.mp4'
]);
