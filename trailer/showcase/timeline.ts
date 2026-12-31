// Four seconds to rise, 0.4 seconds to hold, then cut to the four-second approach.
export const opening = {gateCut: 4.4, release: 8.4, impact: 10};
export const takes = [
  {name: 'hook', seconds: opening.impact + 20 / 15, gain: 2.85},
  {name: 'caravan', seconds: 5.2, gain: 0.8},
  {name: 'village', seconds: 6.2, gain: 2.35},
  {name: 'ship', seconds: 5.2, gain: 0.8},
  {name: 'arena', seconds: 7.2, gain: 1.85},
  {name: 'home', seconds: 3.4, gain: 2.85}
];

export function timeline(fps: number) {
  const overlap = Math.round((10 * fps) / 15);
  let end = 0;
  const edit = takes.map(({name, seconds, gain}, index) => {
    const start = index === 0 ? 0 : end - overlap;
    const frames = Math.round(seconds * fps);
    end = start + frames;
    return {name, frames, gain, start};
  });
  return {end, overlap, edit};
}
