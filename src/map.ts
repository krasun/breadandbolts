import type * as T from 'three';
import {COLUMNS,RX,RZ} from './arena.ts';
import {ARENA,GATES,SHIP,GOAT,HOUSES,ISLANDS,PERCHES,stream} from './place.ts';
import {GATE,JETTY,LONG,MOLES,STACKS,farShore,ship,shore} from './strait.ts';
import {chart as fleet} from './game/boats.ts';
import type {Engine, GameState, Husk, Pad} from './types.ts';
// North is -Z. Both axes share one scale.
// A phone draws the map small, so there the paper is denser and less worn, the markers are larger and nobody leaves the sheet.
const phone=matchMedia('(pointer: coarse)').matches,big=phone?1.35:1;
const hold=(v: number,max: number)=>phone?Math.max(20,Math.min(max-20,v)):v;
const canvas=document.getElementById('map') as HTMLCanvasElement,ctx=canvas.getContext('2d')!;
const chart=document.createElement('canvas');
chart.width=canvas.width;chart.height=canvas.height;
// The strait is wide, so its map shows more.
const SCALE=ARENA?1.74:SHIP?.6:.94,x=(v: number)=>100+v*SCALE,y=(v: number)=>(ARENA?105:SHIP?172:182)+v*SCALE;
const ink='#47281b',gold='#f9d989',sea='#035259',red='#ad2315';
function disk(c: CanvasRenderingContext2D,u: number,v: number,r: number,fill: string|null,stroke?: string|null,width=1){
  c.beginPath();c.arc(u,v,r,0,2*Math.PI);
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}
// Smooth random blotches in 0..1, with cells of the given size in pixels.
function blotches(size: number){
  const n=Math.ceil(Math.max(chart.width,chart.height)/size)+2,g=Float32Array.from({length:n*n},Math.random);
  const ease=(t: number)=>t*t*(3-2*t);
  return (u: number,v: number)=>{
    const i=u/size|0,j=v/size|0,s=ease(u/size-i),t=ease(v/size-j),k=j*n+i;
    return (g[k]*(1-s)+g[k+1]*s)*(1-t)+(g[k+n]*(1-s)+g[k+n+1]*s)*t
  }
}
// Wear the paper away unevenly so the map has no straight edge.
function wear(c: CanvasRenderingContext2D){
  const {width:w,height:h}=chart,image=c.getImageData(0,0,w,h),large=blotches(46),small=blotches(13);
  for(let v=0;v<h;v++)for(let u=0;u<w;u++){
    const dx=Math.min(u,w-1-u),dy=Math.min(v,h-1-v),edge=dx*dy/(Math.hypot(dx,dy)||1);
    const t=Math.max(0,Math.min(1,(edge-(phone?14:46)*large(u,v)-(phone?6:14)*small(u,v))/34));
    image.data[(v*w+u)*4+3]*=t*t*(3-2*t)
  }
  c.putImageData(image,0,0)
}
function background(){
  const c=chart.getContext('2d')!;c.scale(2,2);
  const paper=c.createRadialGradient(95,102,15,100,106,145);
  paper.addColorStop(0,SHIP?'#efe2b8':GATES?'#e6dcab':'#f4d8a1');paper.addColorStop(1,GATES?'#97905c':'#b2824b');
  c.fillStyle=paper;c.fillRect(0,0,200,210);
  for(let i=0;i<3600;i++){
    c.fillStyle=i%2?'#63280c15':'#ffedc622';c.fillRect(Math.random()*200,Math.random()*210,1.1,1)
  }
  c.strokeStyle='#71351125';c.lineWidth=.65;
  for(let i=-100;i<=100;i+=25){c.beginPath();c.moveTo(x(i),0);c.lineTo(x(i),210);c.moveTo(0,y(i-75));c.lineTo(200,y(i-75));c.stroke()}
  if(ARENA){
    for(const r of [3,0]){
      c.beginPath();c.ellipse(x(0),y(0),(RX+r)*SCALE,(RZ+r)*SCALE,0,0,2*Math.PI);
      c.strokeStyle=ink;c.lineWidth=r?1:2;c.stroke()
    }
    for(const o of COLUMNS)disk(c,x(o.x),y(o.z),3,ink);
    wear(c);return
  }
  if(SHIP){
    // The sea between the two shores, the moles, the pier, the posts and the houses.
    c.beginPath();for(let i=-180;i<=180;i+=3)c.lineTo(x(i),y(shore(i)));for(let i=180;i>=-180;i-=3)c.lineTo(x(i),y(farShore(i)));c.closePath();c.fillStyle='#2f6379d8';c.fill();c.lineWidth=1.2;c.strokeStyle='#1f4654';c.stroke();
    c.strokeStyle='#8a6b46';c.lineWidth=2.4;for(const [[a,b],[d,e]] of [...MOLES,JETTY]){c.beginPath();c.moveTo(x(a),y(b));c.lineTo(x(d),y(e));c.stroke()}
    for(const [a,b] of GATE){c.fillStyle='#6b4a2e';c.fillRect(x(a)-3,y(b)-3,6,6)}for(const [a,b,r] of STACKS)disk(c,x(a),y(b),r*SCALE*.9,'#c9b58c','#6b4a2e');
    for(const [a,b] of ISLANDS)disk(c,x(a),y(b),7*SCALE,'#efe2b8','#6b4a2e');
    // Her way to the village.
    c.beginPath();for(let t=0;t<=LONG;t+=6){const {p}=ship(t);c.lineTo(x(p[0]),y(p[2]))}c.setLineDash([4,3]);c.lineWidth=1.8;c.strokeStyle='#fff3cf';c.stroke();c.setLineDash([]);
    for(const p of PERCHES){const u=x(p.x),v=y(p.z);c.beginPath();c.moveTo(u-5,v+3);c.lineTo(u,v-5);c.lineTo(u+5,v+3);c.closePath();c.fillStyle='#6b4a2e';c.fill()}
    for(const o of HOUSES){c.save();c.translate(x(o.x),y(o.z));c.rotate(-o.ry);c.fillStyle='#8f4a30';c.fillRect(-o.w/2,-o.d/2,o.w,o.d);c.restore()}
  }
  c.beginPath();
  if(!SHIP)for(let z=-200;z<-40;z++)c.lineTo(x(4+22*Math.sin((z+62)*.017)),y(z));
  c.lineWidth=6;c.strokeStyle='#ffefbd9e';c.stroke();
  c.setLineDash([3,2]);c.lineWidth=1.3;c.strokeStyle='#82401b99';c.stroke();c.setLineDash([]);
  if(GATES){
    // The stream, the goat path and the houses.
    c.beginPath();for(let i=-110;i<=110;i+=4)c.lineTo(x(i),y(stream(i)));c.lineWidth=11;c.strokeStyle='#3f7f8ccc';c.stroke();
    c.beginPath();for(const [u,v] of GOAT)c.lineTo(x(u),y(v));c.setLineDash([2,2]);c.lineWidth=1.2;c.strokeStyle='#5a3418';c.stroke();c.setLineDash([]);
    for(const p of PERCHES){const u=x(p.x),v=y(p.z);c.beginPath();c.moveTo(u-6,v+4);c.lineTo(u,v-6);c.lineTo(u+6,v+4);c.closePath();c.fillStyle='#6b4a2e';c.fill()}
    for(const o of HOUSES){c.save();c.translate(x(o.x),y(o.z));c.rotate(-o.ry);c.fillStyle='#8f4a30';c.fillRect(-o.w/2,-o.d/2,o.w,o.d);c.restore()}
  }
  for(const [u,v,r] of SHIP?[[0,6,20]]:[[-60,-58,16],[0,6,30]]){
    for(let j=0;j<3;j++){
      c.beginPath();
      for(let i=0;i<=64;i++){
        const a=i*Math.PI/32,d=r*(1+.08*Math.sin(7*a)+.09*Math.cos(4*a))*.85+j*3;
        c.lineTo(x(u)+d*Math.cos(a),y(v)+d*Math.sin(a))
      }
      c.fillStyle='#81421720';c.strokeStyle='#65341555';c.fill();c.stroke()
    }
  }
  wear(c);
}
function labels(){
  const c=chart.getContext('2d')!;
  c.fillStyle=ink;c.textAlign='center';c.font='800 13px "Sofia Sans Condensed",sans-serif';
  c.fillText('N',170,28);c.beginPath();c.moveTo(170,31);c.lineTo(175,49);c.lineTo(170,45);c.lineTo(165,49);c.fill();
  if(SHIP){c.font='800 12px "Sofia Sans Condensed",sans-serif';c.fillText('Village',x(118),y(-42))}
  c.fillRect(22,182,25*SCALE,1.6);c.font='800 11px "Sofia Sans Condensed",sans-serif';c.fillText('25 m',34,178);
}
background();
// Canvas text does not redraw when a font arrives, so wait for it.
document.fonts.load('800 13px "Sofia Sans Condensed"').then(labels,labels);
let next=-1;
export function map(s: GameState,raiders: Husk[],pads: Pad[],station: T.Vector3,friends: Husk[]=[],engines: Engine[]=[]){
  if(canvas.parentElement!.hidden||s.t<next&&next-s.t<.09)return;
  next=s.t+.08;
  const c=ctx;
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,canvas.width,canvas.height);
  // Only the paper is see-through, so the markers stay legible.
  c.globalAlpha=phone?.86:.58;c.drawImage(chart,0,0);c.globalAlpha=1;c.scale(2,2);
  for(const p of pads){
    const u=x(p.x),v=y(p.z);
    if(!p.tw){disk(c,u,v,2.4,p===s.sel?gold:null,'#523218aa');continue}
    c.fillStyle=sea;c.fillRect(u-3.5,v-4,7,8);
    for(let i=-4;i<=4;i+=3)c.fillRect(u+i,v-6,2.1,3)
  }
  if(!ARENA){
    const u=x(station.x),v=y(station.z);
    disk(c,u,v,7,ink,gold);c.fillStyle=gold;
    if(SHIP){c.beginPath();c.moveTo(u-4.6,v);c.lineTo(u+4.6,v);c.lineTo(u+3,v+3);c.lineTo(u-3,v+3);c.closePath();c.fill();c.fillRect(u-.5,v-4.4,1,4)}
    else{c.fillRect(u-4,v-3,8,4);for(const i of [-2.5,2.5])disk(c,u+i,v+2.6,1.25,gold)}
  }
  // Boats with anyone aboard stand for their crews. A fire ship is orange.
  if(SHIP)for(const b of fleet()){const k=b.kind==='galley'?1.9:1;c.save();c.translate(hold(x(b.p.x),200),hold(y(b.p.z),210));c.rotate(-b.yaw);c.scale(big*k,big*k);c.beginPath();c.moveTo(0,5);c.quadraticCurveTo(2.6,1,1.8,-4);c.lineTo(-1.8,-4);c.quadraticCurveTo(-2.6,1,0,5);c.fillStyle=b.kind==='fire'?'#f07a1c':red;c.strokeStyle='#ffde9a';c.lineWidth=.85/k;c.fill();c.stroke();c.restore()}
  for(const h of raiders)if(h.st!=='dead'&&!h.gone&&h.st!=='crew'&&!(h.boat&&h.boat.kind!=='ship'))
    h.type==='standard'?disk(c,hold(x(h.p.x),200),hold(y(h.p.z),210),4*big,'#f2bd45',ink,1.2):
      disk(c,hold(x(h.p.x),200),hold(y(h.p.z),210),(h.type==='chief'?5:3)*big,red,'#ffde9a',.85);
  // A siege engine with anyone at work on it: a frame on two wheels, and an arm for an onager. It stands for its crew.
  for(const m of engines)if(m.crew.some(h=>h.st==='crew')){
    c.save();c.translate(hold(x(m.p.x),200),hold(y(m.p.z),210));c.scale(big,big);
    c.beginPath();c.rect(-5,-3,10,5);
    if(m.type==='onager'){c.moveTo(-3,-3);c.lineTo(3.5,-8);c.lineTo(5,-6);c.lineTo(1,-3)}
    c.fillStyle=red;c.strokeStyle='#ffde9a';c.lineWidth=1.6;c.stroke();c.fill();
    for(const i of [-3.2,3.2])disk(c,i,3,2.1,ink,'#ffde9a',.85);
    c.restore()
  }
  // Human teammates, in the blue of their icon and field light.
  for(const h of friends)if(h.st!=='dead'&&!h.gone)
    disk(c,hold(x(h.p.x),200),hold(y(h.p.z),210),4*big,'#5aa9ff',ink,1.2);
  if(s.dead)return;
  c.save();c.translate(x(s.p.x),y(s.p.z));c.rotate(-s.yaw);
  c.beginPath();c.moveTo(0,0);c.arc(0,0,31,-2.17,-.97);c.fillStyle='#00646d40';c.fill();
  c.beginPath();c.moveTo(0,-8);c.lineTo(5,5);c.lineTo(0,3);c.lineTo(-5,5);c.closePath();
  c.fillStyle=sea;c.fill();c.strokeStyle='white';c.lineWidth=1.4;c.stroke();c.restore()
}
