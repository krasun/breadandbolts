import {LIGHT,COARSE,lit,hands,simplify} from './light.ts';
import {grip,fingers,Fine,keys,ID,WRIST,FOREARM,PINCHARM} from './grip.ts';
import * as T from 'three';
import {V,U,Kit,lerp,clamp,sstep} from './core.ts';
import {BUILT} from './built.ts';
import type {FineOptions} from './grip.ts';
const WOOD=0x6b3d22,HORN=0x2d1f17,SIN=0xc7a878;
const BOWP=[[0,.665,-.115],[0,.60,-.165],[0,.47,-.095],[0,.28,.025],[0,.10,.035],[0,0,.015]];
export function bowGeo(){const k=new Kit(),pts=[...BOWP,...BOWP.slice(0,-1).reverse().map(([x,y,z])=>[x,-y,z])];const c=new T.CatmullRomCurve3(pts.map(a=>V(...a)));const g=new T.TubeGeometry(c,60,1,9),p=g.attributes.position;
  for(let i=0;i<p.count;i++){const u=Math.floor(i/10)/60,q=c.getPointAt(u),e=Math.abs(u-.5)*2,w=lerp(.017,.0085,e),d=lerp(.013,.0065,e);p.setXYZ(i,q.x+(p.getX(i)-q.x)*w*1.15,q.y+(p.getY(i)-q.y)*d,q.z+(p.getZ(i)-q.z)*d)}g.computeVertexNormals();k.add(g,{c:WOOD,m:0,ro:.45,w:.16});
  for(const e of[-1,1]){for(const y of[.17,.30,.44,.56]){const q=c.getPointAt(.5-e*y/1.52);k.tor(lerp(.0165,.010,y),.0035,{p:[q.x,q.y,q.z],r:[1.5708,0,0],s:[1.1,.85,1.6],c:SIN,m:0,ro:.9,w:0},14)}k.ball(.010,{p:[0,e*.665,-.118],s:[1,1.6,1],c:HORN,m:0,ro:.3,w:0},10)}
  k.cyl(.0195,.0195,.13,{p:[0,0,.018],s:[1.05,1,.9],c:0x4a2414,m:0,ro:.85,w:.15},14);for(let i=0;i<9;i++)k.tor(.0197,.0028,{p:[0,-.056+i*.014,.018],r:[1.5708,0,0],s:[1.05,.9,1],c:0x351a0e,m:0,w:0},12);return k.done()}
export function xbowGeo(){const k=new Kit(); // +Z forward, origin at the trigger hand
  k.box(.046,.052,.72,{p:[0,.02,.20],c:WOOD,m:0,ro:.5,w:.16,b:.012});k.box(.044,.075,.17,{p:[0,-.005,-.20],r:[.10,0,0],c:WOOD,m:0,ro:.5,w:.16,b:.014});k.box(.012,.006,.46,{p:[0,.047,.26],c:HORN,m:0,ro:.35,w:0});
  const pts=[[.36,0,.36],[.27,.004,.455],[.13,.006,.525],[0,.006,.545],[-.13,.006,.525],[-.27,.004,.455],[-.36,0,.36]].map(([x,y,z])=>[x,y+.02,z]);k.tube(pts,.0135,{c:0x4c4742,m:.75,ro:.4,w:.5},40);for(const e of[-1,1])k.ball(.016,{p:[e*.36,.02,.36],c:HORN,m:0,w:0},9);for(let i=-2;i<3;i++)k.tor(.032,.005,{p:[i*.011,.02,.535],r:[0,1.5708,0],c:SIN,m:0,ro:1,w:0},14);
  k.tor(.045,.006,{p:[0,.02,.60],r:[0,0,0],c:0x3a3735,m:.8},18);k.bar([0,-.005,-.02],[0,-.055,-.10],.0055,{c:0x3a3735,m:.8});k.cyl(.013,.013,.03,{p:[0,.055,.06],r:[0,0,1.5708],c:0xc9b48f,m:0,ro:.4,w:0},12);return k.done()}
// Bolt in flight and stuck in things: socketed square head, whipped shaft, three
// trimmed vanes with a split in the barbs.
export function arrowGeo(L=.80){const k=new Kit(),r=.0045,WHIP={c:0x6a4a2c,m:0,ro:.9,w:0},IRON={c:0x6f6860,m:.85,ro:.38,w:0};
  k.bar([0,0,.010],[0,0,L],r,{c:0xb98a55,m:0,ro:.7,w:0},7);k.cyl(.0056,.0050,.014,{p:[0,0,.006],r:[1.5708,0,0],c:0x35261a,m:0,ro:.5,w:0},7);
  k.cyl(.0052,.0074,.036,{p:[0,0,L-.002],r:[1.5708,0,0],...IRON},7);k.add(new T.ConeGeometry(.0108,.012,4).rotateX(-1.5708),{p:[0,0,L+.020],...IRON});k.add(new T.ConeGeometry(.0108,.048,4).rotateX(1.5708),{p:[0,0,L+.050],...IRON,ro:.3});
  for(const z of[.024,.140,L-.030])k.cyl(.0060,.0060,.012,{p:[0,0,z],r:[1.5708,0,0],...WHIP},7);
  for(const a of[1.5708,3.665,5.76])for(const [z0,z1,h0,h1,c] of[[0,.040,.0195,.0180,1],[.041,.112,.0172,.0005,.86]]){const s=new T.Shape();s.moveTo(.003,z0);s.lineTo(h0,z0+(z0?.007:.004));s.lineTo(h1,z1+(z0?0:.0065));s.lineTo(.003,z1);
    const g=new T.ShapeGeometry(s),b=g.clone().scale(1,1,-1);b.index!.array.reverse();for(const q of[g,b]){q.rotateX(1.5708);q.computeVertexNormals();q.rotateZ(a);k.add(q,{p:[0,0,.025],c:new T.Color(a<2?0x9c3324:0xcfc2a6).multiplyScalar(c),m:0,ro:1,w:0})}}return k.done()}
const X=V(),Y=V(),Z=V(),M=new T.Matrix4();
// Moments in a reload, as fractions of its length: the lever takes the string,
// the nut catches it, the bolt leaves the fingers, the bolt is in the groove.
export const BEAT={pull:.2,latch:.5,drop:.835,seat:.875};
// Goat's-foot lever: lugs, crank radius to the fork hinge, fork length, handle.
const LEV: {y:number;z:number;r:number;c:number;grip:number;end:number;t0:number;t1?:number}={y:.03,z:-.068,r:.17,c:.155,grip:.242,end:.298,t0:.5},NUT=-.075,TIE=.052;
const claws=(t: number)=>{const h=LEV.y+LEV.r*Math.sin(t)-TIE;return LEV.z-LEV.r*Math.cos(t)-Math.sqrt(Math.max(0,LEV.c**2-h*h))};
LEV.z+=-.36-claws(LEV.t0);
LEV.t1=(()=>{let a=1.2,b=2.3;for(let i=0;i<40;i++){const m=(a+b)/2;claws(m)<NUT?a=m:b=m}return a})();
// The string does not stretch, so its nock point fixes how far the limbs bend.
const BEND_X=.06,BEND_Z=.09;
const bent=(z: number)=>{let a=0,b=1.4;for(let i=0;i<18;i++){const m=(a+b)/2;Math.hypot(.36-BEND_X*m,z+.36-BEND_Z*m)>.36?a=m:b=m}return a};
const flex=(x: number)=>(x/.36)**2;
function flexLimbs(g: T.BufferGeometry){
  const p=g.attributes.position,m=g.attributes.normal,q=p.clone(),o=m.clone(),N=V(),up=V(0,1,0);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);if(Math.abs(x)<=.03||z<=.3||z>=.57)continue;
    q.setX(i,x-Math.sign(x)*BEND_X*flex(x));q.setZ(i,z-BEND_Z*flex(x));
    N.fromBufferAttribute(m,i).applyAxisAngle(up,Math.atan(2*BEND_Z*x/.1296));o.setXYZ(i,N.x,N.y,N.z)
  }
  g.morphAttributes.position=[q];g.morphAttributes.normal=[o];return g
}
const STEEL: FineOptions={id:'steel',c:0x6d6963,m:.92,ro:.42},BRASS: FineOptions={id:'brass',c:0xb48a48,m:.9,ro:.32},BONE: FineOptions={id:'bone',c:0xd8c49c,m:0,ro:.42},OAK: FineOptions={id:'wood',c:0x6e4a2b,m:0,ro:.44},ROPE={c:0xa98a5a};
// Tiller outline over z: half width, top, underside, corner cut. Square where
// the hands and the lock sit, eight-sided behind them.
const TW=[[-.30,.017],[-.285,.0205],[-.262,.0165],[-.20,.0155],[-.13,.0185],[-.09,.0228],[0,.0235],[.10,.0235],[.20,.023],[.34,.023],[.40,.0225],[.53,.018]];
const TT=[[-.30,.018],[-.262,.022],[-.18,.034],[-.11,.044],[-.08,.046],[.53,.046]];
const TB=[[-.30,-.018],[-.262,-.012],[-.20,-.005],[-.10,-.007],[.34,-.0065],[.42,-.004],[.53,.004]];
const TC=[[-.30,.007],[-.13,.0075],[-.085,.0036],[.40,.0036],[.53,.006]];
const arc=(cx: number,cy: number,r: number,a0: number,a1: number,n: number,e=0)=>Array.from({length:n+1},(_,i)=>{const a=lerp(a0,a1,i/n);return [cx+r*Math.cos(a),cy+r*Math.sin(a),e]});
// Outline of the tiller at z, grown by g for anything wrapped round it.
function section(z: number,g=0,round=0){
  const w=keys(z,TW)+g,t=keys(z,TT)+g,b=keys(z,TB)-g,c=keys(z,TC)+round,d=c*1.7,h=Math.PI/2,m=(t+b)/2,e=w-c;
  const half=[[[0,t,e],[e,t,0]],arc(w-c,t-c,c,h,0,4),[[w,t-c,0],[w,m,.02],[w,b+d,0]],arc(w-d,b+d,d,0,-h,4),[[w-d,b,0],[0,b,w-d]]];
  return half.concat(half.map(s=>s.map(([x,y,e])=>[-x,y,e]).reverse()).reverse())
}
function stockGeo(){
  const k=new Fine(); // +Z forward, origin at the trigger hand
  const near=(z: number,c: number,w: number)=>Math.exp(-(((z-c)/w)**2)),shade=(y: number,z: number)=>(.5+.5*sstep(-.012,.03,y))*(1-.45*near(z,.266,.05)*sstep(.05,.03,y))*(1-.4*near(z,.53,.02));
  const wrap=(z0: number,z1: number,n: number,grow: (t: number) => number,o: FineOptions)=>k.loft(n,(t: number)=>{const z=lerp(z0,z1,t);return section(z,grow(t),.0015).map(s=>s.map(([x,y,e])=>[x,y,z,o.edge?Math.min(t,1-t)*(z1-z0):e,shade(y,z)]))},o);
  k.loft(150,(t: number)=>{const z=lerp(-.30,.532,t);return section(z).map(s=>s.map(([x,y,e])=>[x,y,z,e,shade(y,z)*(1-.35*near(z,-.165,.011))*(1-.35*near(z,.405,.011))]))},{...OAK,cap:true});
  // Bronze collars with a rolled bead at either lip, and a pommel cap.
  const collar=(a: number,b: number)=>wrap(a,b,14,(t: number)=>.0010+.0012*Math.max(near(t,.12,.1),near(t,.88,.1),.55*near(t,.5,.16)),{...BRASS,edge:1});
  collar(-.172,-.158);collar(.397,.413);
  k.ball(.0105,{...BRASS,p:[0,0,-.303],s:[1.2,1.2,.6]},16);
  // Leather lace under the leading hand.
  wrap(.222,.342,60,(t: number)=>.0011+.0007*Math.abs(Math.sin(t*Math.PI*15)),{id:'leather',c:0x4a2718,m:0,ro:.66,uv:(t: number,v,a,u)=>[u,v,Math.abs((t*15)%1-.5)*.008,(.5+.5*Math.abs(Math.sin(t*Math.PI*15)))*a[4]]});
  // Antler rail with a groove for the bolt.
  k.loft(40,(t: number)=>{const z=lerp(.099,.505,t),h=.0508-.002*sstep(.96,1,t);return [
    [[-.0082,.0455,0,0,.5],[-.0078,h-.0008,0,.0006]],[[-.0078,h-.0008,0,0],[-.0071,h,0,0]],[[-.0071,h,0,0],[-.0046,h,0,0]],
    [[-.0046,h,0,0,.85],[-.0025,h-.0014,0,.002,.6],[0,h-.0019,0,.003,.5],[.0025,h-.0014,0,.002,.6],[.0046,h,0,0,.85]],
    [[.0046,h,0,0],[.0071,h,0,0]],[[.0071,h,0,0],[.0078,h-.0008,0,0]],[[.0078,h-.0008,0,.0006],[.0082,.0455,0,0,.5]]].map(s=>s.map(([x,y,,e,a])=>[x,y,z,e,a]))},{...BONE,cap:true});
  // Shaped lock plates: one on top, one let into either cheek.
  const plate=(z0: number,z1: number,W: (t: number) => number,th: number,place: (x: number,y: number,z: number)=>number[])=>k.loft(44,(t: number)=>{const z=lerp(z0,z1,t),w=W(t),c=Math.min(.0009,w*.4);return [
    [[-w,0,0,.55],[-w,th-c,0]],[[-w,th-c,0],[-w+c,th,0]],[[-w+c,th,0],[0,th,w],[w-c,th,0]],[[w-c,th,0],[w,th-c,0]],[[w,th-c,0],[w,0,0,.55]]].map(s=>s.map(([x,y,e,a])=>[...place(x,y,z),e,a??1]))},{...BRASS,cap:true});
  const ogee=(t: number)=>keys(t,[[0,.0012],[.05,.0052],[.09,.0040],[.2,.0152],[.3,.0166],[1,.0166]]);
  plate(-.075,.098,ogee,.0013,(x,y: number,z)=>[x,.0455+y,z]);
  const cheek=(t: number)=>keys(Math.min(t,1-t),[[0,.0010],[.05,.0040],[.09,.0030],[.2,.0110],[.5,.0125]]);
  for(const s of [-1,1]){
    plate(-.045,.135,cheek,.0014,(x: number,y: number,z)=>[s*(.0233+y),.024+x*s,z]);
    for(const z of [-.018,.108])k.ball(.0026,{...BRASS,p:[s*.0246,.024,z],s:[.6,1,1]},10);
    // Lugs that take the goat's foot.
    k.cyl(.0062,.0062,.0028,{...STEEL,p:[s*.0256,.03,.068],r:[0,0,1.5708]},18);
    k.cyl(.0042,.0042,.009,{...STEEL,p:[s*.0295,.03,.068],r:[0,0,1.5708]},14);k.ball(.0050,{...STEEL,p:[s*.0345,.03,.068],s:[.36,1,1],edge:.0016},14);
    for(const z of [-.028,.018,.092])k.ball(.0021,{...BRASS,p:[s*(z<0?.0105:.0135),.0468,z],s:[1,.6,1]},9)
  }
  // The nut: an antler roller in a dark well. The string lies in its notch and
  // the bolt passes between the two horns in front.
  k.box(.0275,.004,.052,{id:'bone',c:0x0c0806,m:0,ro:.95,p:[0,.0452,.068],b:.0008,ao:.3});
  const roll=(pts: number[][],x: number,w: number)=>{const s=new T.Shape(),p=pts.map(([z,y])=>new T.Vector2(-z,y));s.moveTo(p[0].x,p[0].y);s.splineThru(p.slice(1));k.add(new T.ExtrudeGeometry(s,{depth:w-.0012,bevelEnabled:true,bevelThickness:.0006,bevelSize:.0006,bevelSegments:2,curveSegments:22}),{...BONE,c:0xb39566,p:[x-w/2+.0006,0,0],r:[0,1.5708,0]})};
  roll([[.0725,.044],[.0718,.0495],[.0698,.0538],[.0655,.0562],[.0595,.0565],[.0535,.0545],[.0492,.0505],[.0475,.044]],0,.025);
  for(const s of [-1,1])roll([[.0795,.044],[.0792,.0545],[.0812,.0575],[.0845,.0572],[.0875,.0540],[.0893,.0490],[.0898,.044]],s*.0099,.0052);
  roll([[.081,.044],[.0808,.0478],[.0850,.0475],[.088,.044]],0,.016);

  // Prod: a forged bow, lens-shaped in section with squared, polished edges. It
  // thins to a waist for the string loop, then flares into the nock.
  const limb=new T.CatmullRomCurve3([[.36,0,.36],[.27,.004,.455],[.13,.006,.525],[0,.006,.545],[-.13,.006,.525],[-.27,.004,.455],[-.36,0,.36]].map(([x,y,z])=>V(x,y+.02,z))),L=limb.getLength(),EAR=.021,A=V(),B=V(),UP=V(0,1,0);
  const spot=(s: number)=>{const u=clamp(s/L);limb.getPointAt(u,A);limb.getTangentAt(u,B);A.addScaledVector(B,s-u*L);return A};
  const rows=112;
  k.loft(rows,(t: number)=>{
    // Rows crowd toward the ends, where the outline changes fastest.
    const c=t*2-1,s=lerp(-EAR,L+EAR,.5+.5*Math.sign(c)*(1-Math.pow(1-Math.abs(c),1.6))),e=Math.min(s,L-s),d=clamp(1-e/(L/2));
    const waist=e>.02?1:keys(e,[[-EAR,.30],[-.015,.72],[-.006,1.12],[-.002,.70],[.002,.68],[.010,.98],[.02,1]]);
    const h=lerp(.0170,.0078,Math.pow(clamp(d),1.15))*waist,f=lerp(.0016,.0011,d),ridge=lerp(.0062,.0030,d)*(e>0?1:.55),hook=e<0?e*e*16:0;
    spot(s);const o=V().crossVectors(B,UP).normalize(),dark=1-.55*near(e,L/2,.034)-.3*near(e,0,.006);
    const pt=(y: number,n: number,e: number)=>[A.x+o.x*(n+hook),A.y+y,A.z+o.z*(n+hook),e,dark];
    // Two flats a side meet at a low ridge; the edges are filed square and broken.
    const E=Math.min(f*2.4,ridge*.8),b=E*.30,r=ridge*1.02,flat=(s: number,k: number)=>[[pt(-k*(h-b),s*E,0),pt(-k*h*.5,s*lerp(E,r,.55),h*.45),pt(0,s*r,.0008)]];
    const cap_=(k: number)=>[[pt(k*(h-b),E,0),pt(k*h,E-b,0)],[pt(k*h,E-b,0),pt(k*h,0,E-b),pt(k*h,b-E,0)],[pt(k*h,b-E,0),pt(k*(h-b),-E,0)]],rev=(a: number[][][])=>a.map(s=>s.slice().reverse()).reverse();
    return [...flat(1,1),...rev(flat(1,-1)),...cap_(1),...flat(-1,-1),...rev(flat(-1,1)),...rev(cap_(-1))]
  },{...STEEL,cap:true});
  for(const e of [-1,1]){
    // Eye of the string, seized below the nock.
    for(const [d,r] of [[-.0022,.0014],[.0008,.0015]]){spot(e<0?d:L-d);const o=V().crossVectors(B,UP).normalize(),c=A.clone();
      k.cord(Array.from({length:10},(_,i)=>{const a=i*Math.PI/5;return c.clone().addScaledVector(o,Math.cos(a)*.0052).add(V(0,Math.sin(a)*.0066,0)).toArray()}),r,420,{c:0xb39a6c,closed:true},30,7)}
    // Bridle: turns of hemp from a hole in the fore-end, round the limb and
    // back, drawn tight by a frapping at the waist.
    for(let i=0;i<5;i++){
      const x=e*(.0225+i*.0056),y=.024+(i%2?.0022:-.0022);
      spot(L/2-x*1.004);const z=A.z,w=e*(.0222+(i%3)*.0011);
      k.cord([[e*.0195,y+.003,.468],[w,.030+i*.0006,.492],[x*.98,.0425,z-.006],[x,.0375,z+.0085],[x,.024,z+.0106],[x,.0105,z+.0085],[x*.98,.0085,z-.006],[w,.014,.492],[e*.0195,y-.006,.468]],.0027,230,{...ROPE,ao:.86},32,7)
    }
    for(let i=0;i<4;i++){const z=.494+i*.0052;k.cord(Array.from({length:12},(_,j)=>{const a=j*Math.PI/6;return [e*(.0232+.0052*Math.cos(a)*(1-i*.1)),.0225+(.0135+i*.0012)*Math.sin(a),z+.0016*Math.sin(a)]}),.0022,260,{...ROPE,c:0x9c7d50,closed:true},30,7)}
    k.cyl(.0062,.0062,.0025,{...BRASS,c:0x8d6a36,p:[e*.0205,.024,.468],r:[0,0,1.5708]},16)
  }
  // Two turns cross the face of the bow.
  for(const s of [-1,1])for(const d of [0,.0055])k.cord([[-.024,.024-s*.013,.5555-d*.1],[-.012,.0245-s*.009+d*s,.5588],[0,.0245+d*s,.5602+(s>0?.0024:0)],[.012,.0245+s*.009+d*s,.5588],[.024,.024+s*.013,.5555]],.0026,230,ROPE,18,7);
  // Foot stirrup, lashed flat to the nose.
  {
    const c=new T.CatmullRomCurve3([[-.018,.560],[-.034,.572],[-.046,.602],[-.043,.636],[-.024,.655],[0,.659],[.024,.655],[.043,.636],[.046,.602],[.034,.572],[.018,.560]].map(([x,z])=>V(x,.024,z)));
    k.loft(54,(t: number)=>{const p=c.getPointAt(t),d=c.getTangentAt(t),n=V(d.z,0,-d.x),h=lerp(.0045,.0085,Math.sin(t*Math.PI)),w=.0030,b=.001;
      const o=(x: number,y: number,e: number)=>[p.x+n.x*x,p.y+y,p.z+n.z*x,e];
      return [[o(w,-h+b,0),o(w,0,.004),o(w,h-b,0)],[o(w,h-b,0),o(w-b,h,0)],[o(w-b,h,0),o(0,h+.0002,.001),o(-w+b,h,0)],[o(-w+b,h,0),o(-w,h-b,0)],[o(-w,h-b,0),o(-w,0,.004),o(-w,-h+b,0)],[o(-w,-h+b,0),o(w,-h+b,0)]]},{...STEEL,ro:.5,cap:true})
  }
  k.cord([[0,-.004,-.018],[0,-.030,-.050],[0,-.052,-.095],[0,-.055,-.130]],.0046,1,{...STEEL},18);
  return k.done()
}
// Blunt war bolt: ash shaft, socketed square head, three trimmed vanes bound on.
function boltGeo(L: number){
  const k=new Fine(),ring=(r: number,z: number,n=12)=>[Array.from({length:n+1},(_,j)=>{const a=j*2*Math.PI/n;return [Math.cos(a)*r,Math.sin(a)*r,z]})];
  k.loft(16,(t: number)=>ring(keys(t,[[0,.0056],[.03,.0060],[.5,.0064],[1,.0054]]),t*L),{id:'wood',c:0xb98a55,m:0,ro:.55,cap:true});
  for(const [a,b] of [[.012,.024],[.131,.142],[L-.040,L-.026]])k.loft(6,(t: number)=>ring(.0060+.0011*Math.sin(Math.PI*t)**.5,lerp(a,b,t)),{id:'cord',c:0x8f6a40,m:0,ro:.8,uv:(t,v: number,q,u)=>[u,v/.04,760,1]});
  // Socket, neck and a four-sided point.
  k.loft(10,(t: number)=>ring(keys(t,[[0,.0070],[.12,.0072],[.6,.0058],[1,.0046]]),L-.028+t*.034),{...STEEL,ro:.4});
  k.loft(9,(t: number)=>{const z=L+.004+t*.047,r=keys(t,[[0,.0046],[.22,.0094],[1,.0003]]),p=(i: number)=>{const a=i*Math.PI/2;return [Math.cos(a)*r,Math.sin(a)*r,z]};
    return [0,1,2,3].map(i=>{const a=p(i),b=p(i+1);return [[...a,0],[(a[0]+b[0])/2,(a[1]+b[1])/2,z,r*.6],[...b,0]]})},{...STEEL,ro:.34});
  // Horn nock, and the cut that sits over the string.
  k.loft(6,(t: number)=>ring(keys(t,[[0,.0058],[.2,.0064],[1,.0066]]),-.0006+t*.0095),{id:'bone',c:0x4a3524,m:0,ro:.35,cap:true});
  k.box(.0022,.0130,.0012,{id:'bone',c:0x080504,m:0,ro:.9,p:[0,0,-.0007],b:.0003,ao:.2});
  for(const a of [1.5708,3.665,5.76]){
    const C=Math.cos(a),S=Math.sin(a);
    k.loft(40,(t: number)=>{const z=.022+t*.112,h=.0055+.0165*keys(t,[[0,.70],[.10,1],[.55,.80],[1,.02]])-.0022*Math.max(Math.exp(-(((t-.36)/.022)**2)),.7*Math.exp(-(((t-.68)/.02)**2)));
      const o=(r: number,n: number)=>[C*r-S*n,S*r+C*n,z,r-.0055];
      return [[o(.0052,.0007),o((h+.0052)/2,.0005),o(h,.0002)],[o(h,-.0002),o((h+.0052)/2,-.0005),o(.0052,-.0007)]]},{id:'feather',c:a<2?0x6c2418:0xb0a084,m:0,ro:.85,uv:(t: number,v,q)=>[t*.112,q[3],q[3],.7+.3*sstep(0,.004,q[3])]})
  }
  return k.done()
}
// Half of the string, unit long from nock to centre: laid flax, whipped with
// fine thread at the eye and where the nut and the claws bear on it.
function stringGeo(){
  const k=new Fine(),len=.361;
  const run=(a: number,b: number,r: number | ((t: number) => number),turns: number,c: number,n: number)=>k.loft(n,(t: number)=>{const y=lerp(a,b,t),s=typeof r=='function'?r(t):r;return [Array.from({length:10},(_,j)=>{const q=j*2*Math.PI/9;return [Math.cos(q)*s,-y/len,Math.sin(q)*s]})]},{id:'cord',c,m:0,ro:.82,uv:(t: number,v: number)=>[lerp(a,b,t),(v/(2*Math.PI*(typeof r=='function'?r(t):r))),turns,1]});
  run(0,len,.0021,330,0xb39a6c,10);
  const lap=(t: number)=>.0021+.00070*Math.min(1,Math.sin(t*Math.PI)*6);
  run(.004,.040,lap,1000,0x5e3a22,14);run(len-.052,len,(t: number)=>.0021+.0010*Math.min(1,t*12),900,0x86643a,14);
  // Stray fibres.
  let seed=7;const own=(a: number,b: number)=>{seed=seed*16807%2147483647;return a+seed/2147483647*(b-a)};
  for(let i=0;i<46;i++){const y=own(.045,len-.055),a=own(0,6.283),l=own(.0035,.008),w=.00016,c=Math.cos(a),n=Math.sin(a),lean=own(-.8,.8)*l,g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute([c*.0018,-(y-w)/len,n*.0018,c*.0018,-(y+w)/len,n*.0018,c*(.0018+l*.55),-(y+lean)/len,n*(.0018+l*.55)],3));g.setAttribute('normal',new T.Float32BufferAttribute([c,0,n,c,0,n,c,0,n],3));k.add(g,{id:'feather',c:0xc7ad7c,m:0,ro:.9,edge:.01})}
  return k.done()
}
// Goat's foot in three rigid pieces: arms, crossbar and handle; fork; claws.
function leverGeo(){
  const bar=(k: Fine,a: number[],b: number[],w: number,h: number,o={})=>k.loft(12,(t: number)=>{
    const p=lerp(a[0],b[0],t),y=lerp(a[1],b[1],t),x=w*(1-.15*t),z=h*(1+.45*Math.max(Math.exp(-((t/.09)**2)),Math.exp(-(((1-t)/.09)**2)))-.25*Math.sin(t*Math.PI)),c=.0008;
    const q=(u: number,v: number,e: number)=>[p+u,y,v,e*2+.0018];
    return [[q(x,-z+c,0),q(x,0,z),q(x,z-c,0)],[q(x,z-c,0),q(x-c,z,0)],[q(x-c,z,0),q(0,z,x),q(-x+c,z,0)],[q(-x+c,z,0),q(-x,z-c,0)],[q(-x,z-c,0),q(-x,0,z),q(-x,-z+c,0)],[q(-x,-z+c,0),q(-x+c,-z,0)],[q(-x+c,-z,0),q(0,-z,x),q(x-c,-z,0)],[q(x-c,-z,0),q(x,-z+c,0)]]},{...STEEL,cap:true,...o});
  const turned=(k: Fine,y0: number,y1: number,r: (t: number) => number,o: FineOptions,n=26)=>k.loft(n,(t: number)=>[Array.from({length:17},(_,j)=>{const a=j*Math.PI/8,s=r(t);return [Math.cos(a)*s,-lerp(y0,y1,t),Math.sin(a)*s,1]})],{cap:true,...o});
  const k=new Fine(),f=new Fine(),h=new Fine();
  for(const s of [-1,1]){
    bar(k,[s*.0315,.006],[s*.0215,-LEV.r-.004],.0026,.0058);
    bar(f,[s*.017,.004],[s*.017,-LEV.c+.004],.0024,.0046);
    k.cyl(.0068,.0068,.0022,{...BRASS,p:[s*.0265,-LEV.r,0],r:[0,0,1.5708]},16);
    h.cord([[s*.017,.0030,.0060],[s*.017,.0052,.0010],[s*.017,.0040,-.0045],[s*.017,-.0010,-.0066],[s*.017,-.0050,-.0050]],.0027,1,STEEL,18,9)
  }
  k.cyl(.0046,.0046,.056,{...STEEL,p:[0,-LEV.r,0],r:[0,0,1.5708]},14);
  turned(k,LEV.r-.006,LEV.r+.022,(t: number)=>keys(t,[[0,.0085],[.3,.0088],[1,.0064]]),STEEL,10);
  turned(k,LEV.r+.016,LEV.r+.028,(t: number)=>.0098+.0012*Math.max(Math.exp(-(((t-.15)/.12)**2)),Math.exp(-(((t-.85)/.12)**2))),BRASS,14);
  turned(k,LEV.r+.027,LEV.end-.004,(t: number)=>keys(t,[[0,.0096],[.12,.0098],[.5,.0110],[.86,.0100],[1,.0106]])-.0009*(Math.exp(-(((t-.07)/.015)**2))+Math.exp(-(((t-.92)/.015)**2))),{...OAK,c:0x5d351c,e:1},40);
  turned(k,LEV.end-.005,LEV.end+.002,(t: number)=>.0112*Math.sqrt(1-(t*.9)**4),BRASS,8);
  return [k.done(),f.done(),h.done()]
}
// Every surface of the weapon and hands in one program, so the pieces batch.
const SURF=`
vec4 nT(vec2 p){return texture2D(tN,p);}
float gH;float gR;float gM;vec3 gA;
void surf(){
  float id=floor(vM.w+.5);vec2 q=vQ.xy;vec3 a=gA;float h=0.,ro=vM.x,me=vM.y,e=vQ.z,o=vQ.w;
  if(id==${ID.wood}.){
    // Solid timber: rings round a pith below the tiller show as long figure on
    // the faces and as arcs on a cut end. Fibres and pores follow the length.
    vec3 p=vM.z>.5?vO.xzy:vO;float cut=smoothstep(.75,.95,abs(vM.z>.5?vNo.y:vNo.z));
    vec2 c=p.xy+vec2(.034,.071);c+=(vec2(nT(vec2(p.z*.55,.13)).r,nT(vec2(p.z*.55,.61)).r)-.5)*.05+(nT(vec2(p.z*1.6,p.x*3.+p.y*3.)).r-.5)*.006;
    float r=length(c)*260.+nT(vec2(length(c)*3.,.7)).r*22.,f=fract(r),aa=fwidth(length(c)*290.),ring=mix(smoothstep(0.,.8,f)*(1.-smoothstep(.80-aa*.5,1.,f)),.42,smoothstep(.25,.8,aa))*(.35+.9*nT(vec2(p.z*1.3,r*.021)).r);
    float fib=nT(vec2(p.z*1.7,(p.x*1.3+p.y)*24.)).r,fine=nT(vec2(p.z*5.,(p.y-p.x)*31.)).a,pore=smoothstep(.60,.78,nT(vec2(p.z*1.1+p.x*.7,(p.x+p.y*1.2)*17.+p.z*.13)).b*2.2)*(1.-cut);
    a*=mix(1.28,.62,ring*.36+.64*smoothstep(.3,.7,fib));a*=.86+.28*fine;a=mix(a,a*vec3(.36,.29,.25),pore*.55);a=mix(a,a*.55,cut);
    // Drawknife facets, then a lighter rubbed arris.
    float tool=nT(vec2(p.z*3.2,(p.x+p.y)*2.3)).r;h=tool*.0011+fib*.00020;
    float rub=(1.-smoothstep(.0002,.0016+.0022*fib,e))*(1.-vM.z);a=mix(a,a*1.35+vec3(.045,.026,.012),rub*.6);
    ro=mix(ro-.03+.24*fib,.36,rub)+pore*.22+cut*.25;
    // Hand grease darkens the grip and the forehand; dents collect dirt.
    float grime=nT(vec2(p.z*2.1+.3,(p.x-p.y)*4.)).r,hold=max(smoothstep(.10,.0,abs(p.z+.02)),smoothstep(.09,.0,abs(p.z-.23)))*step(vM.z,.5),dent=smoothstep(.70,.76,nT(vec2(p.z*7.,(p.x+p.y)*9.)).r);
    a*=1.-(.30*hold+.10)*smoothstep(.35,.65,grime);a=mix(a,a*.45,dent*.6);h-=dent*.0005;ro-=hold*.05;
    // Antler stringing and ring-and-dot on top, behind the lock plate.
    if(vNo.y>.9&&p.z<-.03&&vM.z<.5){
      // Bone let in flush: a dark glue seam, then strips and ring-and-dot roundels.
      float fw=fwidth(e)+length(fwidth(p.xz))*.6+1e-5,s1=abs(e-.0036);
      vec2 m=vec2(p.x,mod(p.z,.0125)-.00625);float d=length(m),on=step(p.z,-.0875)*step(-.25,p.z),end=step(-.262,p.z);
      float bone=max(1.-smoothstep(.00062,.00062+fw,s1),on*(1.-smoothstep(.0036,.0036+fw,d)))*end,seam=max(1.-smoothstep(.0010,.0012+fw,s1),on*(1.-smoothstep(.0041,.0043+fw,d)))*end;
      float cut2=on*max(1.-smoothstep(.0005,.0005+fw,d),1.-smoothstep(.00026,.00026+fw,abs(d-.0022)));
      a*=1.-.72*seam*(1.-bone);a=mix(a,mix(vec3(.50,.40,.255),vec3(.30,.20,.105),smoothstep(.40,.68,fib*.6+fine*.35))*(.86+.24*fine),bone);a=mix(a,vec3(.055,.032,.018),cut2*bone*.9);
      h-=(seam-bone)*.00005+cut2*.00004;ro=mix(ro,.30+.2*fib,bone);
    }
  }else if(id==${ID.steel}.){
    // Hammer dimples under fire scale, filed bright on the edges, rust in the pits.
    vec2 g=q*vec2(62.,96.),gi_=floor(g),gf=g-gi_;float d1=9.,d2=9.,rnd=0.,sm=0.;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=vec2(x,y),j=fract(sin(vec2(dot(gi_+c,vec2(127.1,311.7)),dot(gi_+c,vec2(269.5,183.3))))*43758.5);c+=.15+.7*j-gf;float d=dot(c,c);if(d<d1){d2=d1;d1=d;rnd=j.x;}else d2=min(d2,d);sm+=exp(-d*7.);}
    float far=1.-smoothstep(.25,.7,fwidth(g.x)+fwidth(g.y)*.5),crown=(1.-smoothstep(.0,.55,sqrt(d2)-sqrt(d1)))*far;
    float draw=nT(vec2(q.x*2.,q.y*26.)).r,ham=nT(q*vec2(7.,9.)).r,pit=nT(q*21.).r,fine=nT(q*64.).r,sc=nT(vec2(q.x*2.,q.y*5.)).b;
    float bright=1.-smoothstep(.0003,.0012+.0050*pit*pit,e),file=nT(vec2(q.x*90.,q.y*6.)).r;
    vec3 scale=mix(vec3(.105,.099,.094),vec3(.200,.190,.178),smoothstep(.36,.70,pit*.55+rnd*.08+ham*.32));
    float rubbed=clamp(crown*.22+smoothstep(.46,.80,draw)*.45,0.,1.)*smoothstep(.30,.62,ham);
    a=mix(scale,vec3(.33,.30,.27),rubbed*.75);a=mix(a,vec3(.50,.47,.43)*(.75+.5*file),bright*.85);a+=sc*.10;
    float rust=smoothstep(.57,.72,ham*.55+fine*.25+pit*.25)*(1.-bright);a=mix(a,vec3(.20,.085,.036)*(.5+fine),rust*.55);
    h=-log(sm+1e-4)*.00012*far+draw*.00022+pit*.00020+fine*.00006;float lit_=max(bright,rubbed*.7);ro=mix(.36+.22*fine,.22+.20*file,lit_)+rust*.2;me=mix(.84,1.,lit_)*(1.-rust*.6);
  }else if(id==${ID.brass}.){
    float t=nT(q*vec2(6.,8.)+vO.xy*5.).r,sc=nT(vec2(q.x*3.,q.y*11.)).b,p=nT(q*27.).r,edge=1.-smoothstep(.0003,.0016,e);
    float line=0.;
    // Flat plates: a running vine stands proud of a punched ground inside a plain border.
    if(e<.5&&e>.0012){float x=vNo.y>.7?vO.x:vO.y-.024,fw=length(fwidth(vec2(x,vO.z)))+1e-5,wide=vNo.y>.7?1.:.62,k=vO.z*115.,ck=cos(k),d=abs(x-.0056*wide*sin(k))/sqrt(1.+.41*wide*ck*ck);
      float si=sign(sin(k));vec2 m=vec2((mod(k,3.14159)-1.5708)/115.,(x*si+.0030*wide)/wide);
      // A curled leaf and two berries fill each bend.
      float leaf=1e3;for(int i=-1;i<=1;i++){float f=float(i);vec2 c=m-vec2(f*.0052,-abs(f)*.0026);float r=f==0.?.0:f;vec2 w=vec2(c.x*.80+c.y*.6*r,c.y*.80-c.x*.6*r);leaf=min(leaf,abs(w.x)-.0017*(1.-w.y*w.y/.0000109));}
      float up=max(1.-smoothstep(.00055,.00055+fw*1.4,d),1.-smoothstep(-fw,fw,leaf));up=max(up,1.-smoothstep(.0018,.0022+fw,e));
      float dots=smoothstep(.2,.8,.5+.5*sin(x*5200.)*sin(vO.z*5200.));line=(1.-up)*(.80+.2*dots);}
    a*=.80+.36*t;a=mix(a,vec3(.050,.034,.014),clamp(line*.86+smoothstep(.5,.85,p*.6+t*.45)*.32+(1.-o)*.6,0.,.93)*(1.-edge*.8));a=mix(a,vec3(.74,.51,.25),edge*.5);
    h=t*.0006-line*.0003+p*.00008;ro=.25+.30*p+edge*.10+line*.35+sc*.1;
  }else if(id==${ID.bone}.){
    float s=nT(vec2(vO.z*2.4,(vO.x+vO.y)*21.)).r,p=smoothstep(.62,.80,nT(vec2(vO.z*3.,(vO.x-vO.y)*21.)).a),y=nT(vO.xz*6.).r,c=1.-smoothstep(.0,.05,nT(vO.zx*vec2(5.,7.)).g);
    a*=mix(vec3(1.10,1.06,1.),vec3(.62,.47,.30),smoothstep(.36,.66,s*.55+y*.5));a=mix(a,a*vec3(.45,.33,.22),max(p*.5,c*.35));a*=.8+.2*smoothstep(0.,.0012,e);a*=.62+.38*smoothstep(.0455,.0520,vO.y);
    h=s*.0001;float gr=smoothstep(.45,.62,nT(vO.zx*vec2(9.,12.)+.3).r);a*=1.-.30*gr;ro=.34+.2*s+p*.2+gr*.1;
  }else if(id==${ID.cord}.){
    // Strands: a slow lay for rope and string, a tight one for whipping.
    if(vM.y>.5){float p=nT(vec2(q.x*8.,q.y)).r;a=vec3(.13,.12,.11)*(.6+p);ro=.45;}
    else{float k=vQ.z>700.?1.:vQ.z>500.?6.:3.,ph=q.x*vQ.z+q.y*k,fw=1.-smoothstep(.3,.9,fwidth(ph)),s=abs(sin(ph*3.14159265)),w=nT(vec2(ph*.31,q.x*7.+q.y*.4)).a,d=nT(vec2(q.x*4.,.3)).r;
      s=mix(.72,sqrt(s),fw);a*=mix(.34,1.12,s)*(.74+.42*w)*(.74+.5*d);h=(s*.62+w*.10)/vQ.z*.9*fw;ro=.84;}
  }else if(id==${ID.leather}.){
    // Pebbled grain, sweat-dark creases, scuffs to the raw hide, dust in the hollows.
    vec4 g=nT(q*31.),g2=nT(q*vec2(74.,66.)+.31);float cell=min(g.g,.55+.45*g2.g),big=nT(q*vec2(3.4,2.2)).r,mid=nT(q*13.).r,fold=nT(vec2(q.x*11.,q.y*1.7)).r,sc=nT(vec2(q.y*2.,q.x*5.)).b;
    float edge=1.-smoothstep(.0002,.0022,e),worn=smoothstep(.50,.72,big*.62+mid*.26+cell*.14),scuff=smoothstep(.56,.70,nT(vec2(q.x*26.,q.y*4.)).r*.6+mid*.45);
    a*=mix(.50,1.12,cell)*(.55+.90*big);a=mix(a,a*1.6+vec3(.055,.030,.014),worn*.6);a=mix(a,a*1.5+vec3(.10,.065,.036),scuff*.45);a*=1.-.45*smoothstep(.56,.70,fold);a=mix(a,a*.40,edge*.8);a+=sc*vec3(.09,.06,.035);
    h=cell*.00026+fold*.0011+mid*.0006-edge*.0002-sc*.0002;ro=.46+.22*(1.-cell)+.14*big-worn*.12+scuff*.15;
    if(e<.02&&vM.x<.65){
      float ph=q.y/.0046,s=fract(ph),fw=fwidth(ph),near=1.-smoothstep(.2,.6,fw);
      float th=(1.-smoothstep(.0005,.0008,abs(e-.0034+(s-.5)*.0005)))*smoothstep(.08,.16,s)*(1.-smoothstep(.80,.90,s)),slot=1.-smoothstep(.0008,.0018,abs(e-.0034));
      a=mix(a,a*.5,slot*.7);a=mix(a,vec3(.40,.29,.165)*(.6+.6*g.a),mix(.30*slot,th,near));h+=th*.0005*near-slot*.0004;ro=mix(ro,.75,th);
    }else if(vM.z>.5){
      // Tooled panel: a laurel spray raised from a punched, dye-dark ground.
      float y=q.y-.006,x=q.x-.052,s=abs(y),fw=length(fwidth(vec2(q.x,y)))+1e-5,f=min(min(x,.090-x),.0185-s);
      vec2 m=vec2(mod(x,.0140)-.0070,s-.0086);float l=dot(m,vec2(.80,.60)),w=dot(m,vec2(-.60,.80)),L=l/.0078;
      float leaf=smoothstep(-fw,fw,.0031*(1.-L*L)*(1.-.35*L)-abs(w)),rib=(1.-smoothstep(.00025,.00035+fw,abs(w)))*leaf,stem=1.-smoothstep(.0007,.0009+fw,s);
      float berry=1.-smoothstep(.0011,.0012+fw,length(vec2(mod(x+.0036,.0140)-.0070,s-.0040))),up=max(max(leaf,stem),berry),in_=smoothstep(-fw,fw,f);
      float dots=.5+.5*sin(q.x*3900.)*sin(y*3900.),gn=in_*(1.-up),rim=max(1.-smoothstep(.0004,.0006+fw,abs(f)),1.-smoothstep(.0003,.0005+fw,abs(f+.0024))*step(f,0.));
      a*=1.-gn*(.30+.18*dots);a*=1.-.55*max(rim,rib*.8);a=mix(a,a*1.35+vec3(.050,.028,.013),in_*up*(1.-rib)*.85);
      h+=in_*up*.00055-rim*.0004-rib*.0003-gn*dots*.00012;ro+=gn*.14-in_*up*.05;
      a=mix(a,a*.35,1.-smoothstep(.0,.0016,e));
    }
    float dust=smoothstep(.46,.66,big*.55+nT(q*6.+.5).r*.5)*(1.-.6*worn);a=mix(a,vec3(.36,.25,.155),dust*.30);ro=mix(ro,.85,dust*.4);
  }else if(id==${ID.wool}.){
    // Twill, felted with wear, dusty on the crests.
    vec2 t=q/vec2(.00125,.00155);float row=floor(t.x),ph=t.y+row*.5,fw=1.-smoothstep(.30,.85,max(fwidth(t.x),fwidth(t.y))),yarn=abs(sin(t.x*3.14159))*(.55+.45*abs(sin(ph*3.14159)));
    vec4 n=nT(q*9.),fz=nT(vec2(q.x*37.,q.y*29.));yarn=mix(.62,yarn,fw);a*=(.60+.55*yarn)*(.62+.72*n.r)*(.80+.40*fz.a);a=mix(a,a*vec3(1.25,1.12,1.),smoothstep(.5,.7,fz.r)*.5);
    a=mix(a,vec3(.34,.23,.145),smoothstep(.44,.68,nT(q*4.+.2).r)*.26);a*=1.-.5*(1.-smoothstep(.0003,.0009,abs(q.x+.0135)));h=yarn*.00018*fw+fz.r*.0005;ro=.95;
  }else if(id==${ID.skin}.){
    vec3 b=abs(vNo);b/=b.x+b.y+b.z;
    #define SK(k) (nT(vO.yz*k)*b.x+nT(vO.xz*k)*b.y+nT(vO.xy*k)*b.z)
    vec4 blot=SK(5.),mid=SK(17.),lin=SK(46.),pr=SK(104.);float s=q.x,w=q.y*exp(-pow(s/.0066,2.));
    float wr=.5+.5*cos(s*2050.+mid.r*16.+blot.a*3.),cre=w*pow(wr,5.)*smoothstep(.25,.6,mid.g+.3*mid.r);
    // Fine cross-hatched relief, open pores, and dirt that stays in both.
    float net_=min(lin.g,.35+.65*pr.g),pore=smoothstep(.60,.74,pr.a)*(1.-smoothstep(.0005,.0011,fwidth(vO.x)+fwidth(vO.y)+fwidth(vO.z)));
    a*=mix(vec3(.76,.72,.69),vec3(1.20,1.15,1.09),smoothstep(.32,.68,blot.r));a=mix(a,a*vec3(1.06,.80,.74),clamp(vQ.z*.75+smoothstep(.50,.70,mid.r)*.32,0.,1.));
    a*=.80+.22*net_+.10*lin.a;a*=1.-.34*cre;a*=1.-.22*pore;a*=mix(vec3(.66,.52,.46),vec3(1.),smoothstep(.2,.85,o));
    // Freckles, an old pale nick across the thumb pad, ground-in dust.
    a=mix(a,a*vec3(.58,.46,.38),smoothstep(.63,.70,mid.a*.5+blot.a*.5)*.5);
    vec3 sa=vO-vec3(-.0665,-.013,.030),sd=vec3(.0105,.0035,-.0155);float st=clamp(dot(sa,sd)/dot(sd,sd),0.,1.),scar=(1.-smoothstep(.0004,.0013,length((sa-sd*st).xz)+(mid.r-.5)*.0012))*step(-.03,vO.y);
    a=mix(a,vec3(.56,.37,.27),scar*.42);
    float dirt=smoothstep(.50,.70,blot.r*.45+SK(9.).r*.6);a=mix(a,mix(a*.62,vec3(.30,.20,.13),.35),dirt*(.28+.35*(1.-net_)));
    h=net_*.00028+pr.r*.00026+mid.r*.00045-cre*.00036-pore*.00010+scar*.00012;ro=.45+.18*lin.r+.16*(1.-net_)-vQ.z*.05+dirt*.14;
  }else if(id==${ID.nail}.){
    float r=nT(vec2(q.y*3.,q.x*.3)).r,rim=max(smoothstep(.72,.98,abs(q.y)),1.-smoothstep(0.,.12,q.x)),tipn=smoothstep(.84,.89,q.x),moon=(1.-smoothstep(.10,.16,length(vec2(q.y*.42,q.x-.06)))) ;
    a*=.86+.28*r;a=mix(a,vec3(.72,.56,.46),moon*.4);a=mix(a,vec3(.46,.36,.25),tipn*.75);a=mix(a,vec3(.10,.055,.032),max(rim*.85,smoothstep(.93,.99,q.x)*.8));h=r*.00012;ro=.30+rim*.3;
  }else if(id==${ID.feather}.){
    float b=sin((q.x-q.y*.75)*4200.),n=nT(vec2((q.x-q.y*.75)*16.,q.y*4.)).r,fw=1.-smoothstep(.8,2.4,fwidth(q.x*4200.));
    a*=.55+.75*n;a*=1.+.22*b*fw;a*=1.-.45*smoothstep(.35,.75,sin((q.x-q.y*.75)*330.)*.5+.5)*smoothstep(.002,.012,q.y);a=mix(vec3(.30,.20,.11),a,smoothstep(.0006,.0014,q.y));a*=1.-.5*smoothstep(.62,.70,nT(vec2((q.x-q.y*.75)*7.,.4)).r);h=b*.00006*fw;
  }
  gA=a;gH=h;gR=clamp(ro,.16,1.);gM=me;
}
// Soft sun shadow of a capsule. What lies on the capsule itself is let off.
float cap(vec3 p,vec3 l,vec3 a,vec3 b,float r){
  vec3 ba=b-a,oa=p-a;float bb=dot(ba,ba),k=dot(oa,ba),own=length(oa-ba*clamp(k/bb,0.,1.))-r;
  float od=dot(oa,l),lb=dot(l,ba);vec2 t=vec2(k*lb-od*bb,k-od*lb)/max(bb-lb*lb,1e-7);t.x=max(t.x,.0005);t.y=clamp(t.y,0.,1.);
  float s=smoothstep(-.10,.10,(length(p+l*t.x-a-ba*t.y)-r)/t.x);return mix(1.,s,smoothstep(.001,.012,own));
}
float sunlit(vec3 p,vec3 l){
  float s=cap(p,l,vec3(0.,.018,-.50),vec3(0.,.018,-.06),.0255);
  s=min(s,cap(p,l,vec3(0.,.018,-.06),vec3(0.,.008,.27),.019));
  s=min(s,cap(p,l,vec3(0.,.026,-.54),vec3(tipX,.022,tipZ),.009));s=min(s,cap(p,l,vec3(0.,.026,-.54),vec3(-tipX,.022,tipZ),.009));
  s=min(s,cap(p,l,vec3(-.042,-.010,-.250),vec3(-.036,.004,-.310),.012));s=min(s,cap(p,l,vec3(-.085,-.051,-.201),vec3(-.406,-.250,.141),.041));
  if(boltR>0.)s=min(s,cap(p,l,boltA,boltB,boltR));
  s=min(s,cap(p,l,palm,wristP,.027));return min(s,cap(p,l,wristP,elbow,.043));
}`;
// The hands have their own camera. Carry the world's shadow map into that camera
// so passing under an awning or behind a tower cuts the same sunlight off the stock.
const shade={
  shadeMap:{value:null as T.Texture|null},
  toShade:{value:new T.Matrix4()},
  shadeTexel:{value:0}
};
export function shadeHands(cam:T.Camera,sun:T.DirectionalLight){
  shade.shadeMap.value=sun.shadow.map?.texture??null;
  shade.shadeTexel.value=shade.shadeMap.value?1/sun.shadow.mapSize.x:0;
  shade.toShade.value.multiplyMatrices(sun.shadow.matrix,cam.matrixWorld);
}
// On the light path, retain the highlights of the polished edges, wood grain
// and antler inlay with one texture lookup. No reflection or shadow pass.
function lightWeapon(){
  const mat=lit({side:T.DoubleSide,frame:hands,head:'attribute vec4 aQ; varying vec3 grain; varying vec2 edge;',tint:`
    col*=mix(.32,1.,aQ.w);
    vec3 halfLight=normalize(key-normalize((M*vec4(transformed,1.)).xyz));
    glow+=pow(max(dot(n,halfLight),0.),20.)*(.12+.86*aMat.y);
    grain=position;edge=vec2(aMat.w,aQ.z);`});
  mat.uniforms.tN=U.tN;
  mat.fragmentShader=`varying vec3 c,grain; varying vec2 edge; uniform sampler2D tN;
  void main(){
    vec3 col=c;
    vec2 p=vec2(grain.x+grain.y,grain.z);
    if(abs(edge.x-${ID.wood}.)<.5){
      float line=texture2D(tN,p*vec2(48.,2.4)).r;
      col*=.71+.50*line;
      float d=length(vec2(grain.x,mod(grain.z,.0125)-.00625));
      float raised=1.-smoothstep(.0003,.0006+fwidth(d),abs(d-.0023));
      col=mix(col,vec3(.96,.84,.61),raised*step(-.25,grain.z)*step(grain.z,-.0875)*.76);
    }else{
      vec4 q=texture2D(tN,p*33.);
      col*=.87+q.r*.23;
      if(abs(edge.x-${ID.steel}.)<.5||abs(edge.x-${ID.brass}.)<.5)
        col+=vec3(.18,.155,.132)*(1.-smoothstep(0.,.0016,edge.y));
    }
    gl_FragColor=vec4(col,1.);
  }`;
  return mat;
}
export function gunMat(){if(LIGHT)return {mat:lightWeapon(),update(){}};
  const u={tN:U.tN,gi:{value:new T.Matrix4()},tipX:{value:.36},tipZ:{value:-.36},boltR:{value:0},boltA:{value:V()},boltB:{value:V()},palm:{value:V()},wristP:{value:V()},elbow:{value:V()}};
  const mat=new T.MeshStandardMaterial({vertexColors:true,envMapIntensity:1,side:T.DoubleSide});
  mat.customProgramCacheKey=()=>'arbalest';
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,u,shade);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aMat,aQ;uniform mat4 gi;varying vec4 vM,vQ;varying vec3 vO,vNo,vP;')
      .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nvM=aMat;vQ=aQ;vO=position;vNo=normal;')
      .replace('#include <project_vertex>','#include <project_vertex>\nvP=(gi*mvPosition).xyz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D tN,shadeMap;uniform mat4 gi,toShade;uniform float shadeTexel;uniform float tipX,tipZ,boltR;uniform vec3 boltA,boltB,palm,wristP,elbow;varying vec4 vM,vQ;varying vec3 vO,vNo,vP;'+SURF)
      .replace('#include <color_fragment>','#include <color_fragment>\ngA=diffuseColor.rgb;surf();diffuseColor.rgb=gA;')
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=gR;')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=gM;')
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      {vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),r1=cross(py,normal),r2=cross(normal,px);float dt=dot(px,r1);vec3 gr=sign(dt)*(dFdx(gH)*r1+dFdy(gH)*r2);normal=normalize(abs(dt)*normal-gr*faceDirection);}`)
      .replace('#include <lights_fragment_begin>',`#include <lights_fragment_begin>
      #if NUM_DIR_LIGHTS>0
      {vec3 l=directionalLights[0].direction;float sh=sunlit(vP,normalize(mat3(gi)*l)),nl=dot(normal,l);
       vec3 q=(toShade*vec4(-vViewPosition,1.)).xyz;
       if(shadeTexel>0.&&all(greaterThan(q,vec3(0.)))&&all(lessThan(q,vec3(1.)))){
         // Bilinear filtering of the four comparisons keeps the penumbra stable in motion.
         vec2 px=q.xy/shadeTexel-.5,f=fract(px),base=(floor(px)+.5)*shadeTexel;
         vec4 depths=vec4(unpackRGBAToDepth(texture2D(shadeMap,base)),
           unpackRGBAToDepth(texture2D(shadeMap,base+vec2(shadeTexel,0.))),
           unpackRGBAToDepth(texture2D(shadeMap,base+vec2(0.,shadeTexel))),
           unpackRGBAToDepth(texture2D(shadeMap,base+shadeTexel)));
         vec4 light=step(vec4(q.z-.00007),depths);
         sh*=mix(mix(light.x,light.y,f.x),mix(light.z,light.w,f.x),f.y);
       }
       reflectedLight.directDiffuse*=sh;reflectedLight.directSpecular*=sh*vQ.w;
       // Light bleeds red through skin where it turns away from the sun.
       if(vM.w>6.5&&vM.w<8.5)reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*vec3(.044,.015,.007)*exp(-pow((nl+.04)/.30,2.))*mix(.35,1.,sh)*vQ.w;}
      #endif`)
      .replace('#include <aomap_fragment>',`{float o=vQ.w;reflectedLight.indirectDiffuse*=o;reflectedLight.indirectSpecular*=o*o;if(abs(vM.w-2.)<.5)reflectedLight.indirectSpecular*=vec3(1.18,1.,.80);else if(vM.w<1.5||abs(vM.w-6.)<.5)reflectedLight.indirectSpecular*=vec3(1.05,.86,.66);if(vM.w>9.5)reflectedLight.indirectDiffuse*=1.+1.6*pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);reflectedLight.directDiffuse*=.35+.65*o;}`)
  };
  const hand=V(-.012,-.024,-.004),wrist=V(...WRIST).multiplyScalar(.001),fore=V(...FOREARM).normalize(),pinch=V(...PINCHARM).normalize(),A=V();
  // Shadow casters that move, in the frame of the weapon.
  function update(g: T.Object3D,right: T.Mesh,bolt: T.Object3D){
    g.updateMatrix();u.gi.value.copy(g.matrix).invert();
    const w=g.userData.parts.stock.morphTargetInfluences[0],m=right.morphTargetInfluences!;
    u.tipX.value=.36-BEND_X*w;u.tipZ.value=-.36+BEND_Z*w;
    right.updateMatrix();u.palm.value.copy(hand).applyMatrix4(right.matrix);u.wristP.value.copy(wrist).applyMatrix4(right.matrix);
    u.elbow.value.copy(wrist).addScaledVector(A.copy(fore).lerp(pinch,m[3]+m[4]),.47).applyMatrix4(right.matrix);
    u.boltR.value=bolt.visible?.0055:0;
    if(bolt.visible){bolt.updateMatrix();u.boltA.value.set(0,0,.02).applyMatrix4(bolt.matrix);u.boltB.value.set(0,0,.40).applyMatrix4(bolt.matrix)}
  }
  return {mat,update}
}
const cubic=(o: T.Vector3,t: number,a: T.Vector3,b: T.Vector3,c: T.Vector3,d: T.Vector3)=>{const s=1-t;return o.set(0,0,0).addScaledVector(a,s*s*s).addScaledVector(b,3*s*s*t).addScaledVector(c,3*s*t*t).addScaledVector(d,t*t*t)};
// First-person arbalest. Archers in the world still use bowGeo.
// Everything the weapon is made of.
export function arbalestShapes(){return {farm:grip(),stock:flexLimbs(stockGeo()),bolt:boltGeo(.40),string:stringGeo(),lever:leverGeo() as T.BufferGeometry[]}}
export function makeArbalest(){
  const made=BUILT.arbalest??arbalestShapes(),farm=made.farm,lean=new Map<T.BufferGeometry,T.BufferGeometry>();
  const g=new T.Group(),shade=gunMat(),hm=shade.mat;
  function mesh(geo: T.BufferGeometry){
    if(LIGHT&&geo.attributes.position.count>3000)geo=lean.get(geo)??lean.set(geo,simplify(geo,.0065*COARSE,(i: number)=>{const id=geo.attributes.aMat.getW(i);return geo===farm&&(id===ID.cord||id===ID.leather&&geo.attributes.color.getX(i)>.2)?-1:id})).get(geo)!;
    const m=new T.Mesh(geo,hm);
    m.frustumCulled=false;g.add(m);return m
  }
  const stock=mesh(made.stock),bolt=mesh(made.bolt);
  stock.rotation.y=bolt.rotation.y=Math.PI;
  const left=mesh(farm),right=mesh(farm);right.scale.x=-1;
  const string=made.string,st=[mesh(string),mesh(string)];
  // The lever turns as one piece; the fork swings from it, the claws stay level.
  const [body,prongs,hooks]=made.lever.map(mesh),lever=[body,prongs,hooks];
  const str=(m: T.Object3D,a: T.Vector3,b: T.Vector3)=>{Y.subVectors(a,b);const l=Y.length();Y.divideScalar(l);X.set(0,0,1);if(Math.abs(Y.z)>.999)X.set(1,0,0);X.cross(Y).normalize();Z.crossVectors(X,Y);M.makeBasis(X,Y,Z);m.quaternion.setFromRotationMatrix(M);m.scale.set(1,l,1);m.position.copy(a)};
  const a=V(),b=V(),P=V(),D=V(),J=V(),tip=V(),c=V(),d=V(),O=V();
  const at=V(),lp=V(),bp=V(),lq=new T.Quaternion(),bq=new T.Quaternion(),rq=new T.Quaternion(),q=new T.Quaternion(),e=new T.Euler();
  const NONE=V(),UP=V(0,.075,0),OVER=V(.22,.05,.10),BELT=V(.30,-.26,.22);
  const HIP=V(.30,-.26,.10),LIFT=V(.26,.10,.02),ABOVE=V(.05,.12,-.03),LAID=V(0,.0575,NUT-.002),HELD=V(0,.0815,NUT-.002);
  const ELBOW=V(.36,-.26,.34),REST=V(.004,.002,.052),CLEAR=V(.15,.10,.02),ASIDE=V(.15,-.02,.06);
  const FIST=V(.002,-.012,-.004),PINCH=V(.006,.008,0),HOLD=.165;
  rq.setFromEuler(e.set(0,0,.1));
  // Close a fist round a rod: thumb toward dir, rolled so the arm leads to the elbow.
  const wrap=(o: T.Vector3,rot: T.Quaternion,p: T.Vector3,dir: T.Vector3)=>{
    Z.copy(dir).negate();X.subVectors(ELBOW,p);X.addScaledVector(Z,-X.dot(Z)).normalize();
    Y.crossVectors(Z,X);const k=.85,n=-.527,f=X.clone();
    X.copy(f).multiplyScalar(k).addScaledVector(Y,-n);Y.multiplyScalar(k).addScaledVector(f,n);
    rot.setFromRotationMatrix(M.makeBasis(X,Y,Z));
    o.copy(p).sub(c.copy(FIST).applyQuaternion(rot))
  };
  const span=(x: number,y: number,u: number)=>clamp((u-x)/(y-x));
  g.userData.parts={stock,bolt,left,right,lever,st};
  g.userData.bolt=bolt;
  // u runs 0..1 through a reload and rests at 1.
  const move=(hasAmmo: boolean,u: number)=>{
    const bring=sstep(.07,BEAT.pull,u),stow=sstep(BEAT.latch+.035,.675,u);
    const v=span(BEAT.pull,BEAT.latch,u),pull=lerp(sstep(0,1,v),v*v,.4);
    // A hair past the nut, then the handle settles as the string lets go of it.
    const slip=sstep(.95,1,v)*(1-sstep(BEAT.latch,BEAT.latch+.03,u));
    const th=lerp(LEV.t0,LEV.t1!,pull)+.05*slip-1.3*stow,hooked=u>=BEAT.pull&&u<=BEAT.latch;
    // The string is slack until the claws have it, and quivers after a shot.
    let z=!hasAmmo?-.36:u<BEAT.pull?-.36:hooked?Math.min(NUT,claws(th)):NUT;
    if(u<BEAT.pull)z+=.016*Math.exp(-u*30)*Math.sin(u*230);
    const w=z<-.36?(z+.36)*2:bent(z);
    stock.morphTargetInfluences![0]=w;
    b.set(0,TIE+(u<BEAT.pull?.007*Math.exp(-u*24)*Math.sin(u*310):0),z);
    for(const s of [-1,1])str(st[s>0?0:1],a.set(s*(.36-BEND_X*w),.02,-.36+BEND_Z*w),b);
    left.position.set(0,.002,-.266);

    const away=u<.4?1-bring:stow;
    cubic(O,away,NONE,UP,OVER,BELT);
    P.set(0,LEV.y,LEV.z).add(O);D.set(0,Math.sin(th),-Math.cos(th));
    J.copy(P).addScaledVector(D,LEV.r);
    // On the string the fork swings freely; off it, it hangs from the hinge.
    const y=LEV.y+LEV.r*Math.sin(th)-TIE;
    const fold=Math.atan2(-y,Math.sqrt(LEV.c**2-y*y))*(1-.4*away);
    tip.set(0,Math.sin(fold),-Math.cos(fold)).multiplyScalar(LEV.c).add(J);
    str(body,P,a.copy(P).add(D));
    str(prongs,J,a.copy(tip).sub(J).divideScalar(LEV.c).add(J));
    hooks.position.copy(tip);
    for(const m of lever)m.visible=hasAmmo&&u>.05&&u<.68;

    // The bolt comes up from the hip nose high, over the string, and drops the
    // last inch into the groove.
    const rise=sstep(.685,BEAT.drop-.02,u),fall=span(BEAT.drop,BEAT.seat,u);
    cubic(bp,rise,HIP,LIFT,ABOVE,HELD);
    bolt.position.copy(bp).lerp(LAID,fall*fall);
    const nose=1-sstep(.35,1,rise);
    bq.setFromEuler(e.set(.42*nose,-.16*nose,0,'YXZ'));
    bolt.quaternion.copy(bq).multiply(q.setFromAxisAngle(a.set(0,1,0),Math.PI));
    bolt.visible=hasAmmo&&u>.69;

    // Hand: belt, lever, belt, quiver, groove, stock.
    if(u>=1||!hasAmmo){right.position.copy(REST);right.quaternion.copy(rq);fingers(right,0);return}
    if(u<.682){
      wrap(lp,lq,at.copy(P).addScaledVector(D,LEV.grip),D);
      const go=sstep(0,.075,u);
      cubic(right.position,go,REST,ASIDE,lp,lp);
      right.quaternion.slerpQuaternions(rq,lq,go);
      fingers(right,sstep(0,.025,u)*(1-sstep(.055,.075,u)),sstep(.03,.05,u))
    }else{
      // Pinched from the right, thumb on top, so the arm clears the string.
      lq.copy(bq).multiply(q.setFromAxisAngle(a.set(0,0,1),1.75));
      lp.set(0,0,-HOLD).applyQuaternion(bq).add(bp).sub(c.copy(PINCH).applyQuaternion(lq));
      const home=sstep(BEAT.seat-.015,1,u),turn=sstep(.05,.8,home),ease=sstep(BEAT.drop-.012,BEAT.drop+.012,u);
      // Lift off the bolt as the fingers part, so they clear the rail.
      lp.x+=.012*ease;lp.y+=.016*ease;
      cubic(right.position,home,lp,CLEAR,ASIDE,REST);
      right.quaternion.slerpQuaternions(lq,rq,turn);
      fingers(right,.5*(1-sstep(.955,1,u)),0,1-turn,ease)
    }
  };
  g.userData.pose=(hasAmmo: boolean,u: number)=>{move(hasAmmo,u);shade.update(g,right,bolt)};
  return g
}
