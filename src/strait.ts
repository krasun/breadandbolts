// The plan of the Crossing: where land ends, how deep the sea is, how it moves and the way the ship drifts. Plain numbers,
// so the workers, the water's shader, the boats and the tests all ask the same place.
import {fbm,noise,sstep} from './core.ts';
import {ISLANDS,PERCHES,SHELF} from './place.ts';
import type {XYZ,XZ} from './types.ts';

// ---------- the coast ----------
const bell=(x: number,at: number,wide: number)=>Math.exp(-(((x-at)/wide)**2));
// Where the water begins, north of your beach and south of the far shore. The lighthouse stands on a headland to the west,
// the harbour lies in a bay to the east.
export const shore=(x: number)=>-83+3*Math.sin(x*.045+1)+1.6*Math.sin(x*.11)-50*bell(x,-108,20)-21*bell(x,112,13)-92*sstep(168,214,x);
export const farShore=(x: number)=>-264+8*Math.sin(x*.03+2)+5*Math.sin(x*.09)-22*sstep(120,165,x);
// Rocks in the sea that hide the boats until they set out: [x, z, reach, height].
export const STACKS: [number,number,number,number][]=[[-124,-240,9,7.5],[-60,-236,8.5,6.5],[14,-229,9,7],[84,-232,8.5,6.5],[150,-226,14,15]];
// Great rocks far outside the way of any boat, only to look at: [x, z, reach, height, how much longer than wide, turn].
export const SPIRES: [number,number,number,number,number,number][]=[[-236,-196,14,54,1.15,.5],[-262,-228,11,38,1.2,-.3],[-259,-163,7,25,1.1,.2],[272,-236,13,40,1.2,.4],[299,-207,6.5,21,1.1,0]];
// Out of sight behind each, as seen from the ledge.
export const COVES: XZ[]=STACKS.map(([x,z,r])=>{const l=Math.hypot(x,z+13);return[x+x/l*(r+8),z+(z+13)/l*(r+8)]});
// The two moles of the harbour, and the towers at their ends.
export const MOLES: [XZ,XZ][]=[[[113,-101],[126,-133]],[[146,-173],[206,-181]]];
export const GATE: [XZ,XZ]=[[126,-133],[146,-173]];
export const JETTY: [XZ,XZ]=[[36,-76],[36,-99]];
// Where landing parties run their boats ashore.
export const BEACHES: number[]=[-74,-38,-14,14,62,86];
// Including the submerged shelf around each island.
export const ISLAND_RADIUS=12;
// Two landmarks on the far shore, on ground of their own: the temple of Athena at Assos, y: how high it stands, and the burial
// mound of Protesilaos, across the strait from Troy.
export const TEMPLE={x:-46,z:-346,y:23},TOMB={x:-104,z:-291,r:17,h:9.5};
// The village lies around the harbour too, on level ground by the water. Small buildings of the time stand between its
// houses: a market porch, a fountain house and the tomb of Publius Varus from Assos.
export const QUARTER={x:142,z:-66,y:2.5},PORCH={x:139,z:-72,ry:.1},FOUNTAIN={x:124.5,z:-72,ry:.35},SHRINE={x:171,z:-73,ry:-.35};
// Nothing else grows or lies there: [x, z, reach].
export const SITES: [number,number,number][]=[[TEMPLE.x,TEMPLE.z,25],[TOMB.x,TOMB.z,18],[PORCH.x,PORCH.z,8],[FOUNTAIN.x,FOUNTAIN.z,3.5],[SHRINE.x,SHRINE.z,4]];
const along=(x: number,z: number,[[a,b],[c,d]]: [XZ,XZ])=>{const u=c-a,v=d-b,t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v)));return Math.hypot(x-a-u*t,z-b-v*t)};
// The ground, above the water and below it.
export function coast(x: number,z: number){
  const s=shore(x),n=farShore(x),land=z-s,rough=(noise(x*.09,z*.09)-.5);let h: number;
  if(land>0){
    // A beach with a village on it, and low hills on both sides, as along the Dardanelles.
    const flat=2.5+(10+25*bell(x,0,52))*(1-bell(x,-108,20)),rise=sstep(flat,flat+27+12*noise(x*.05,z*.05)-19*bell(x,-108,24),land)*Math.max(sstep(27,50,Math.abs(x)),sstep(24,70,z));
    h=1.7*sstep(-1,13,land)+rough*.24+rise*(9+9*fbm(x*.017+3,z*.017+9,3)+5*bell(x,-108,30)+13*sstep(30,150,land)+1.6*(noise(x*.13,z*.13)-.5))
  }else if(z<n){
    const d=n-z;const bluff=sstep(.45,.62,fbm(x*.016+20,3,2));// a flat shore with a town, and clay bluffs beside it
    h=1.4*sstep(-1,9,d)+bluff*sstep(1,9,d)*(5+4*noise(x*.07,z*.07))+sstep(16,250,d)*(26+40*fbm(x*.0062+3,z*.0062+7,3))+rough*.5
  }else{
    const d=Math.min(-land,z-n);h=-.11*Math.min(d,9)-6.2*sstep(5,38,d)+rough*.35*sstep(0,6,d)
  }
  // Far to both sides the shores close, so the strait ends in hills and not in nothing.
  const far=Math.abs(x);if(far>330)h=Math.max(h,h+sstep(330,560,far)*(24+34*fbm(x*.006,z*.006+4,3)));
  for(const [a,b,r,top] of STACKS){if((x-a)**2+(z-b)**2>r*r*2.45)continue;const d=Math.hypot(x-a,z-b)/(r*(.75+.5*noise(x*.16+a,z*.16)));if(d<1.25)h=Math.max(h,-6+(top+6)*(sstep(1.25,.86,d)*.72+sstep(.7,.45,d)*.28)+(noise(x*.5,z*.5)-.5)*1.4)}
  const strip=(line: [XZ,XZ],half: number,top: number,skirt: number)=>{const k=1-sstep(half,half+skirt,along(x,z,line));if(k)h=h!+(Math.max(top,h!)-h!)*k};
  if(x>100&&z<-90){for(const m of MOLES)strip(m,2.1,2,2.6);for(const [a,b] of GATE)strip([[a,b],[a,b]],5,2.1,2.8)}
  if(Math.abs(x-36)<8)strip(JETTY,1.5,1.9,.9);
  // Level stone for the tower and its ladder, then a broken lip down to the sea.
  for(const [a,b] of ISLANDS){
    const d2=(x-a)**2+(z-b)**2;if(d2>ISLAND_RADIUS**2)continue;
    const r=Math.sqrt(d2),edge=ISLAND_RADIUS-4*noise(x*.24,z*.24),k=sstep(SHELF,edge,r);
    h=2.4+(h-2.4)*k+4*k*(1-k)*(noise(x*.65,z*.65)-.5)*1.6
  }
  const level=(o: {x:number;z:number;y:number},w: number,d: number,skirt: number)=>{const u=Math.max(0,Math.abs(x-o.x)-w),v=Math.max(0,Math.abs(z-o.z)-d);if(u<skirt&&v<skirt)h+=(o.y-h)*(1-sstep(0,skirt,Math.hypot(u,v)))};
  if(z<-255){level(TEMPLE,18,10,26);const d=Math.hypot(x-TOMB.x,z-TOMB.z)/TOMB.r;if(d<1)h+=TOMB.h*(1-d*d)**1.3}
  else if(x>95&&z>-90)level(QUARTER,33,8,17);
  for(const p of PERCHES){const u=x-p.x,v=z-p.z;if(u*u+v*v>400)continue;
    const r=Math.hypot(u,v),wide=p.name==='Pier'?1:p.name==='Wreck'?4.5:8.5,k=1-sstep(SHELF,SHELF+wide+wide*.45*noise(x*.16+5,z*.16),r);
    if(k)h=r<SHELF?p.y:Math.max(h,h+(p.y-h)*k+1.3*(noise(x*.55,z*.55)-.5)*k*(1-k)*4)}
  return h
}

// ---------- the sea ----------
// A few long waves roll from the west. Each is [height, length, way x, way z]. The shader draws them and the boats ride
// them, both worked out from this list.
const WAVES=[[.23,33,.93,.37],[.13,18.5,.62,-.78],[.07,9.7,.99,.12]].map(([a,l,x,z])=>{const k=6.2832/l;return{a,x:x*k,z:z*k,w:Math.sqrt(9.8*k)*.82}});
export const swell=(x: number,z: number,t: number)=>{let h=0;for(const o of WAVES)h+=o.a*Math.sin(x*o.x+z*o.z-t*o.w);return h};
const f=(v: number)=>v.toFixed(5);
// The same in GLSL: height in x, slopes in y and z.
export const SWELL=`vec3 swell(vec2 p,float t){vec3 s=vec3(0.);float q;${WAVES.map(o=>`q=p.x*${f(o.x)}+p.y*${f(o.z)}-t*${f(o.w)};s+=vec3(${f(o.a)}*sin(q),${f(o.a*o.x)}*cos(q),${f(o.a*o.z)}*cos(q));`).join('')}return s;}
float calm(float d){return smoothstep(.05,2.2,d);}`;
// Waves die out where the water is shallow.
export const calm=(depth: number)=>sstep(.05,2.2,depth);

// ---------- the ship's way ----------
// She drifts in with the current from the west, passes below your cliff and reaches the harbour as the round ends. The last
// points lie in the sheltered water behind the gate.
const WAY: XZ[]=[[-176,-226],[-150,-213],[-98,-180],[-42,-146],[12,-122],[62,-125],[104,-141],[136,-152],[166,-152],[186,-146]];
const LINE: XYZ[]=[];// x, z and the metres so far, from the second point on
{let m=0;for(let i=1;i<WAY.length-2;i++)for(let j=0;j<40;j++){const t=j/40,[a,b,c,d]=[WAY[i-1],WAY[i],WAY[i+1],WAY[i+2]],q=(k: 0|1)=>.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(3*b[k]-a[k]-3*c[k]+d[k])*t*t*t),x=q(0),z=q(1),p=LINE.at(-1);if(p)m+=Math.hypot(x-p[0],z-p[1]);LINE.push([x,z,m])}}
const HOME=LINE.reduce((a,b)=>Math.hypot(a[0]-136,a[1]+152)<Math.hypot(b[0]-136,b[1]+152)?a:b)[2];
export const LONG=300;
// The people on her: six passengers and two sailors.
export const SOULS=8;
// Where she is after t seconds of the round, and which way her bow points. She has no helm, so she swings a little.
export function ship(t: number): {p: XYZ;yaw: number}{
  const m=Math.max(0,Math.min(LINE.at(-1)![2],t/LONG*HOME));let i=1;while(i<LINE.length-1&&LINE[i][2]<m)i++;
  const [a,b,s]=LINE[i-1],[c,d,e]=LINE[i],k=(m-s)/(e-s||1),n=LINE[Math.min(LINE.length-1,i+12)],o=LINE[Math.max(0,i-12)];
  return{p:[a+(c-a)*k,0,b+(d-b)*k],yaw:Math.atan2(n[0]-o[0],n[1]-o[1])+.16*Math.sin(t*.047+.6)*(1-sstep(250,290,t))}
}
