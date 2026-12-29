// node pack.ts   Writes BODY.pack from BODY.bin and checks that it unpacks to the same bytes.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {KINDS, column, unpack, walk} from './src/unpack.ts';
const at=(name: string)=>new URL('src/tex/'+name,import.meta.url).pathname;
const raw=new Uint8Array(fs.readFileSync(at('BODY.bin'))),{n,f}=JSON.parse(fs.readFileSync(at('body.json'),'utf8')) as {n:number;f:number};
const columns: number[][]=Array.from({length:KINDS},()=>[]),put=(k: number,...v: number[])=>columns[column(k)].push(...v);
walk({byte(k,v){put(k,v);return v},num(k,v){
  const z=v<0?-v*2-1:v*2;
  if(z<192)put(k,z);else if(z>>8<63)put(k,192+(z>>8),z&255);else put(k,255,z&255,z>>8&255,z>>16);
  return v
}},n,f,new Uint8Array(raw.length),raw);
const packed=Uint8Array.from([...columns.flatMap(c=>{assert(c.length<65536);return [c.length&255,c.length>>8]}),...columns.flat()]);
assert.deepEqual(Buffer.from(unpack(packed,n,f)),Buffer.from(raw));
fs.writeFileSync(at('BODY.pack'),packed);
console.log(raw.length,'->',packed.length,'bytes, identical');
