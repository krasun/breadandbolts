// Photographs that only the Mountain Gates need: boughs of fir with clumps of grass below them, cracked rock, turf and
// river pebbles. The desert never downloads them. index.html holds their addresses.
import * as T from 'three';
import {GREEN} from './place.ts';
export const SCANS: Record<'gF'|'gC'|'gT'|'gP',T.IUniform>={gF:{value:null},gC:{value:null},gT:{value:null},gP:{value:null}};
export async function loadScans(){
  if(!GREEN)return;
  const from=(globalThis as unknown as {SCAN: Record<string,string>}).SCAN,loader=new T.TextureLoader();
  await Promise.all((Object.keys(SCANS) as (keyof typeof SCANS)[]).map(async k=>{
    const t=await loader.loadAsync(from[k]);
    // Rock holds a brightness and two slopes, so it is no colour.
    if(k!=='gC')t.colorSpace=T.SRGBColorSpace;
    if(k!=='gF')t.wrapS=t.wrapT=T.RepeatWrapping;
    t.anisotropy=8;SCANS[k].value=t
  }))
}
