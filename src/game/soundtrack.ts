// The music, the volume and what the browser allows before the first input.
import {initAudio, onLive, setVol} from '../audio.ts';
import {keep, recall} from '../light.ts';
import {HOME} from '../place.ts';
import {ROUND} from './rules.ts';
import {$, S, mobile} from './state.ts';

export const track = $('soundtrack');
export const TRACK = 75;
export const cue = () => S.clock % TRACK;
let level = 0.8;
const trackLevel = () => {
  track.volume = level * 0.28;
};
let loud = 0.8;
// Muting also sets the player's own flag, which iOS does respect.
let music = true;
export const mix = (v: number, settled = true) => {
  level = v;
  if (v && settled) loud = v;
  track.muted = !v || !music;
  trackLevel();
  setVol(v);
  $('vol').value = String(v);
  for (const id of ['mute', 'speaker']) $(id).setAttribute('aria-pressed', String(!v));
};
// The volume before muting is kept as well, so unmuting on a later visit brings it back.
const SOUND = 'bread-and-bolts-sound';
export const setMix = (v: number) => {
  mix(v);
  keep(SOUND, JSON.stringify({level, loud, music}));
};
const toggleMute = () => setMix(level ? 0 : loud);
$('mute').onclick = toggleMute;
// A switch, because iOS ignores volume changes from scripts.
$('music').onchange = e => {
  music = (e.target as HTMLInputElement).checked;
  setMix(level);
};
try {
  const saved: {level: number; loud: number; music?: boolean} | null = JSON.parse(recall(SOUND)!),
    ok = (v: number) => v >= 0 && v <= 1;
  if (saved && ok(saved.level) && ok(saved.loud)) {
    level = saved.level;
    loud = saved.loud || loud;
    music = saved.music !== false;
  }
} catch {}
$('music').checked = music;
mix(level);
// Until the browser lets sound through, the speaker shows as silent. The input that
// starts the sound must not mute it again, even when it lands on the speaker.
let waiting = true;
let woke = false;
const showWait = () => {
  $('speaker').classList.toggle('wait', waiting);
  $('speaker').title = waiting ? 'Sound starts with your first input' : 'Mute';
};
showWait();
onLive(() => {
  waiting = false;
  showWait();
});
export const tapSpeaker = () => {
  if (woke && level) woke = false;
  else toggleMute();
};
function unlock(e: Event) {
  const playing = S.mode === 'play' && !S.over;
  if (e.type !== 'touchend') woke = waiting && playing;
  if (playing && (e as KeyboardEvent).code !== 'Escape') initAudio();
}
for (const event of ['pointerdown', 'keydown', 'touchend']) addEventListener(event, unlock, true);
let fetching = false;
export function playTrack(event?: Event) {
  if (HOME || S.mode !== 'play' || S.over || !track.paused || track.error || S.clock >= ROUND) return;
  if (!track.hasAttribute('src')) {
    if (!event || !track.dataset.src) return; // A build without the music has no address for it.
    track.load(); // Safari then lets the track start outside this gesture.
    if (fetching) return;
    fetching = true;
    // Hosts without range requests make a streamed file unseekable, which breaks
    // following the clock. A complete download can always seek.
    fetch((mobile && track.dataset.phone) || track.dataset.src)
      .then(r => {
        if (!r.ok) throw new Error(String(r.status));
        return r.blob();
      })
      .then(b => {
        track.src = URL.createObjectURL(b);
        playTrack();
      })
      .catch(() => {
        fetching = false;
      }); // The next input tries again.
    return;
  }
  trackLevel();
  const at = cue();
  if (Math.abs(track.currentTime - at) > 0.05) track.currentTime = at;
  // Browsers can require a user gesture. If the music may start alone, so may the effects.
  track
    .play()
    .then(() => {
      if (!track.muted && S.mode === 'play') initAudio();
    })
    .catch(() => {});
}
for (const event of ['pointerdown', 'keydown', 'touchend']) addEventListener(event, playTrack, true);
