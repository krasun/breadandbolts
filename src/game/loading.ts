// Textures, and the bar while they arrive.
import * as T from 'three';
import {PH} from '../core.ts';
import {LIGHT, SHARP, SOFTWARE} from '../light.ts';
import {wake} from './loop.ts';
import {R} from './stage.ts';
import {$, S, mobile} from './state.ts';

export const ld = $('load');
export function tick(p: number, m: string) {
  showProgress(p, m);
  return new Promise(r => requestAnimationFrame(r));
}
// Flat colours stand in for textures until they arrive.
export const STAND: Record<TextureKey, number> = {
  pFaces: 0x976a5a,
  pS: 0,
  pR: 0x7c5233,
  pP: 0,
  pL: 0,
  nR: 0x8080ff,
  nS: 0x8080ff,
  nP: 0x8080ff,
  sky: 0x808080,
  pQuill: 0x3a3028
};
// The cliffs, the faces and the eagles are far off in the opening view, and they are most of the
// download, so they come last and never hold up the start.
export const LATE: TextureKey[] = ['nR', 'pR', 'pFaces', ...(LIGHT ? [] : (['pQuill'] as const))];
const images = new T.TextureLoader();
// Pictures decode away from this thread where the browser can also turn them upside down there, as
// the graphics card wants them. Elsewhere they decode when they are first drawn, as before.
const HOW = {imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none'} as const;
const flips = (async () => {
  try {
    const two = await createImageBitmap(new ImageData(new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255]), 1, 2), HOW),
      c = document.createElement('canvas').getContext('2d', {willReadFrequently: true})!;
    c.drawImage(two, 0, 0);
    return c.getImageData(0, 0, 1, 1).data[2] > 200;
  } catch {
    return false;
  }
})();
async function picture(url: string) {
  if (!(await flips)) return images.loadAsync(url);
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(url);
  const t = new T.Texture(await createImageBitmap(await answer.blob(), HOW));
  t.flipY = false;
  t.needsUpdate = true;
  return t;
}
export async function texture(k: TextureKey) {
  const t = await picture(TEX[k]);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = LIGHT && SOFTWARE ? 1 : mobile && !SHARP ? 4 : 8;
  if (k[0] === 'p') t.colorSpace = T.SRGBColorSpace;
  if (k === 'sky') {
    t.wrapT = T.ClampToEdgeWrapping;
    t.generateMipmaps = false;
    t.minFilter = T.LinearFilter;
  }
  return t;
}
export function use(k: TextureKey, t: T.Texture) {
  PH[k].value?.dispose();
  PH[k].value = t;
}
export function standIn(k: TextureKey) {
  const c = STAND[k],
    t = new T.DataTexture(new Uint8Array([c >> 16, (c >> 8) & 255, c & 255, 255]), 1, 1);
  if (k[0] === 'p') t.colorSpace = T.SRGBColorSpace;
  t.needsUpdate = true;
  PH[k].value = t;
}
// One late texture per frame at most, so decoding never piles up during play.
export async function late(k: TextureKey): Promise<void> {
  for (let wait = 1000; ; wait = Math.min(wait * 2, 15000)) {
    try {
      const t = await texture(k);
      await t.image.decode?.().catch(() => {});
      swaps = swaps
        .then(() => new Promise<number>(requestAnimationFrame))
        .then(() => {
          R.initTexture(t);
          use(k, t);
          if (k === 'pFaces') faces = t.image;
          S.dirty = 1;
          wake();
        });
      return swaps;
    } catch {
      await new Promise(r => setTimeout(r, wait));
    }
  }
}
let swaps: Promise<void> = Promise.resolve();
export let faces: ImageBitmap | HTMLImageElement | null = null;
