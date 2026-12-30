// Pula. The plan is shared by the masons, the map, the raiders and the collision tests.
// Bay zero faces the opening view. Every sixth bay has a passage under the seats.
import type {Vec, XZ} from './types.ts';

export const RX = 36, RZ = 46, BAYS = 48, RIM = 4.6;
export const angle = (bay: number) => bay * 2 * Math.PI / BAYS;
export function oval(bay: number, out = 0): XZ {
  const a = angle(bay);
  return [Math.sin(a) * (RX + out), -Math.cos(a) * (RZ + out)];
}
export const inside = (x: number, z: number, margin = 0) =>
  (x / (RX - margin)) ** 2 + (z / (RZ - margin)) ** 2 < 1;
export const GALLERY = {z: RZ - 2, y: 6.4, half: 4};
export const START = 16;
export const SWITCH = 8;
export const HEAL = 35;
// Tall fluted columns break lines of sight. The broken ones only cover a seated player.
export const COLUMNS = [
  [-10, -10, 3.6], [10, -10, 3.6], [-10, 11, 3.1], [10, 11, 3.1],
  [-18, 0, 1.3], [18, 0, 1.3], [0, -20, 1.3], [0, 25, 1.3]
].map(([x, z, top]) => ({x, z, top, r: 1.05}));
export function walkable(x: number, z: number, high: boolean) {
  return high ? Math.abs(x) < GALLERY.half && z > GALLERY.z - 0.5 && z < GALLERY.z + 2 :
    inside(x, z, 1.4) && COLUMNS.every(o => Math.hypot(x - o.x, z - o.z) > o.r + 0.4);
}
// Where the team stands around you: five with swords on the outside, then four arbalesters. The posts leave
// your first view north open and keep clear of the bull and the chariot.
export const SWORDS = 5;
export const STANDS: XZ[] = [
  [-7, 7], [7, 7], [-14, 18], [14, 18], [0, 29],
  [-8, 13.5], [8, 13.5], [-6, 22], [6, 22]
];
// They go no farther than this after a raider, well short of the wheel tracks and the awnings.
export const held = (x: number, z: number) => (x / 21) ** 2 + (z / 31) ** 2 < 1;
// Four rigged awnings over the diagonal entrances. A fifth ring lifts the bull pen.
export const TRAPS = [6, 18, 30, 42].map(bay => {
  const [x, z] = oval(bay, -6);
  return {x, z, yaw: -angle(bay)};
});
export const PEN = [-RX + 0.6, 0] as XZ;
// Tacfarinas comes straight out of the north tunnel, then turns onto the oval wheel tracks.
export function chariot(t: number) {
  // A cubic approach joins the first bend with the same velocity and heading.
  const bend=0.38, duration=2.7, speed=0.32;
  const a=bend+speed*Math.max(0,t-duration);
  const endX=26*Math.sin(a),endZ=-36*Math.cos(a),vx=26*speed*Math.cos(a),vz=36*speed*Math.sin(a);
  if (t>=duration) return {x:endX,z:endZ,yaw:Math.atan2(vx,vz)};
  const u=t/duration,v=1-u, start=-RZ-2.6;
  const join=(p:number,q:number,m:number,n:number)=>[
    p+(q-p)*u*u*(3-2*u)+duration*(m*v-n*u)*u*v,
    (q-p)*6*u*v/duration+m*v*(1-3*u)+n*u*(3*u-2)
  ];
  const [x,dx]=join(0,endX,0,vx),[z,dz]=join(start,endZ,8,vz);
  return {x,z,yaw:Math.atan2(dx,dz)};
}

export function charge(x:number) {
  const a=Math.PI*Math.max(-1,Math.min(1,x/RX));
  return {x,z:7*Math.sin(a),yaw:Math.atan2(1,7*Math.PI/RX*Math.cos(a))};
}

// The masons have only finished the eight entrances. Between them the work stops at
// different courses. The outline used for shots follows the actual faces of the stones.
export const courses = [
  0,5,4,3,3,4, 0,6,6,6,5,5, 0,4,2,2,3,4, 0,6,6,5,4,6,
  0,6,4,4,3,5, 0,4,2,1,2,3, 0,3,2,2,1,4, 0,4,2,2,3,5
];
export const wallTop = (b:number) => courses[b] ? courses[b]*0.57 : RIM;
// Where archers climb onto the walls between the entrances: tall enough, and clear of loose stones and cranes.
export const LEDGES = [4, 7, 8, 9, 10, 19, 20, 21, 22, 25, 26, 46];
// Broad tiers of seats rise behind these. The others are plain walls.
export const seats = (b:number) => (b>=7&&b<=10)||(b>=19&&b<=21)||(b>=25&&b<=26);
// How far behind the face of a bay an archer appears, and where he has reached its top.
export const LIP = 0.45;
export const brink = (b:number) => seats(b) ? 6.6 : b%6 ? 2.65 : 7;
export const climb = (b:number) => brink(b)+0.5;
// The height under his feet on the way in: a ladder at the back, then the tiers, then the top of the wall.
export function ledgeFloor(b:number,out:number) {
  const top=wallTop(b), rung=4*Math.max(0,out-brink(b));
  if (!seats(b) || out<2) return Math.max(0.05,top-rung);
  if (out<2.45) return top+0.5*(out-2)/0.45;
  const t=Math.min(4.6,(out-2.45)/0.83), i=Math.floor(t), k=Math.max(0,Math.min(1,(t-i-0.6)/0.4));
  return top+0.06+0.44*(i+1+(i<4?k:0))-rung;
}
export function wallFloor(x:number,z:number) {
  if (inside(x,z,0.25)) return 0;
  const b=Math.round(Math.atan2(x/RX,-z/RZ)/angle(1));
  return wallTop((b+BAYS)%BAYS);
}
const faces = courses.flatMap((_,b) => {
  const gate=b%6===0;
  return (gate?[0,4.85]:[0]).map(out=>{
    const [x,z]=oval(b-0.5,out),[x1,z1]=oval(b+0.5,out);
    const dx=x1-x,dz=z1-z,span=Math.hypot(dx,dz);
    return {x,z,dx,dz,span,arch:gate&&!out,top:wallTop(b)};
  });
});
export function wallDistance(o:Vec,d:Vec,max:number,locked:boolean) {
  if (inside(o.x,o.z,0.25) && inside(o.x+d.x*max,o.z+d.z*max,0.25)) return null;
  let hit=null;
  for (const f of faces) {
    const det=d.x*f.dz-d.z*f.dx;
    if (det<1e-8) continue;
    const x=f.x-o.x,z=f.z-o.z;
    const t=(x*f.dz-z*f.dx)/det;
    if (t<0||t>max) continue;
    const y=o.y+t*d.y, u=(x*d.z-z*d.x)/det;
    if (u<0 || u>1 || y>f.top) continue;
    if (f.arch && !(locked && f.x < -RX+1)) {
      const r=f.span*0.375,w=(u-0.5)*f.span;
      if (Math.abs(w)<r && y<RIM-1.17-r+Math.sqrt(r*r-w*w)) continue;
    }
    hit=max=t;
  }
  return hit;
}
// A finite cylinder has a flat cap. Shots skimming the short drums must clear them.
export function columnDistance(o:Vec,d:Vec,max:number) {
  const a=d.x*d.x+d.z*d.z;
  let hit=null;
  for(const c of COLUMNS){
    const x=o.x-c.x,z=o.z-c.z;
    if(Math.abs(x)>max+c.r||Math.abs(z)>max+c.r)continue;
    const b=x*d.x+z*d.z, top=c.top+(c.top>2?0.12:0);
    const disc=b*b-a*(x*x+z*z-0.94**2);
    if(disc>=0 && a>1e-9){
      const t=(-b-Math.sqrt(disc))/a, y=o.y+t*d.y;
      if(t>=0&&t<=max&&y>=0&&y<=top)hit=max=t;
    }
    if(d.y<0){
      const t=(top-o.y)/d.y;
      if(t>=0&&t<=max&&(x+t*d.x)**2+(z+t*d.z)**2<=c.r*c.r)hit=max=t;
    }
  }
  return hit;
}
