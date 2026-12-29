// Hand in foregrip space. Measurements in mm. Fuse the palm, tendons and
// phalanges once so joints stay continuous in the close first-person camera.
import * as T from 'three';
import {V,Kit,clamp,lerp,sstep} from './core.ts';
import {sdf,net} from './human.ts';
import type {Geometry, PartOptions, Stuff, Vec, XYZ} from './types.ts';
const {sm,cone,ell}=sdf;
// Surfaces of the first-person arbalest. aMat.w picks the shader branch, and aQ
// carries what each one needs: metres along and around it, metres to the
// nearest edge (or turns per metre on a cord), and baked occlusion.
export const ID: Record<Stuff,number>={wood:1,steel:2,brass:3,bone:4,cord:5,leather:6,skin:7,nail:8,feather:9,wool:10};
// Strips of points across the piece at t. A point may carry its own finish after x, y and z.
export type Loft=(t: number)=>number[][][];
type Finish=(t: number,v: number,a: number[],along: number)=>number[];
export interface FineOptions extends PartOptions{uv?:Finish;cap?:boolean;closed?:boolean}
// How a point of the skin follows a finger: which one, which joint, and its share of the joints beside it.
interface Grip{f:number;s:number;prev:number;next:number}
// A tapered lump of flesh: from, to, both radii and how softly it blends in.
type Tissue=[a: number[],b: number[],r: number,t: number,s: number];
interface Knot{w:Vec;q:number[];n?:Vec}
export class Fine extends Kit{
  add(g: Geometry,o: FineOptions={}){
    g=g.index?g.toNonIndexed():g;
    if(!g.attributes.aQ){
      const p=g.attributes.position,q=new Float32Array(p.count*4);
      for(let i=0;i<p.count;i++)q.set([p.getY(i),p.getX(i)+p.getZ(i),(o.edge as number | undefined)??1,o.ao??1],i*4);
      g.setAttribute('aQ',new T.BufferAttribute(q,4))
    }
    return super.add(g,{...o,w:ID[o.id!]})
  }
  // Skin a run of cross-sections. ring(t) returns strips of [x,y,z,edge,ao];
  // corners stay crisp between strips and smooth inside one.
  loft(n: number,ring: Loft,o: FineOptions={}){
    const rows: {m: Vec; s: Knot[][]}[]=[],P: number[]=[],N: number[]=[],Q: number[]=[],A=V(),B=V(),C=V(),mid=V();let along=0,sign=0;
    for(let i=0;i<=n;i++){
      const strips=ring(i/n),flat=strips.flat();mid.set(0,0,0);
      for(const a of flat)mid.add(A.set(a[0],a[1],a[2]));mid.divideScalar(flat.length);
      if(i)along+=mid.distanceTo(C);C.copy(mid);
      let v=0;
      rows.push({m:mid.clone(),s:strips.map(s=>s.map((a,j: number)=>{const w=V(a[0],a[1],a[2]);if(j)v+=w.distanceTo(V(...s[j-1]));return{w,q:o.uv?o.uv(i/n,v,a,along):[along,v,a[3]??1,a[4]??1]}}))})
    }
    // A strip that ends where it began is a closed ring, smooth across the seam.
    const shut=rows[0].s.map((r,s)=>rows[n>>1].s[s][0].w.distanceToSquared(rows[n>>1].s[s].at(-1)!.w)<1e-12);
    const normal=(i: number,s: number,j: number)=>{
      const r=rows[i].s[s],l=r.length-1,a=rows[Math.max(0,i-1)].s[s][j].w,b=rows[Math.min(n,i+1)].s[s][j].w;
      return V().crossVectors(A.subVectors(b,a),B.subVectors(r[j<l?j+1:shut[s]?1:l].w,r[j?j-1:shut[s]?l-1:0].w)).normalize()
    };
    for(let i=0;i<=n;i++)rows[i].s.forEach((r,s)=>r.forEach((a,j: number)=>{a.n=normal(i,s,j);sign+=a.n.dot(A.subVectors(a.w,rows[i].m))}));
    const flip=sign<0,put=(a: Knot)=>{a.w.toArray(P,P.length);(flip?a.n!.clone().negate():a.n)!.toArray(N,N.length);Q.push(...a.q)};
    for(let i=0;i<n;i++)rows[i].s.forEach((r,s)=>{for(let j=0;j+1<r.length;j++){
      const a=r[j],b=rows[i+1].s[s][j],c=rows[i+1].s[s][j+1],d=r[j+1];
      (flip?[a,c,b,a,d,c]:[a,b,c,a,c,d]).forEach(put)
    }});
    if(o.cap)for(const i of [0,n]){
      const f=rows[i].s.flat(),nn=rows[i].m.clone().sub(rows[i?n-1:1].m).normalize(),hub={w:rows[i].m,n:nn,q:[along,0,.01,.8]};
      f.forEach((a,j: number)=>{
        const c=f[(j+1)%f.length],t=[hub,a,c].map(e=>({w:e.w,n:nn,q:e===hub?hub.q:[along,0,0,.8]}));
        if(A.subVectors(a.w,hub.w).cross(B.subVectors(c.w,hub.w)).dot(nn)<0)t.reverse();
        for(const e of t){e.w.toArray(P,P.length);nn.toArray(N,N.length);Q.push(...e.q)}
      })
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(P,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(N,3));
    g.setAttribute('aQ',new T.Float32BufferAttribute(Q,4));
    return this.add(g,o)
  }
  // Laid cord through points; turns is strands per metre along it.
  cord(pts: number[][],r: number,turns: number,o: FineOptions={},n=pts.length*5,sides=8){
    const c=new T.CatmullRomCurve3(pts.map(a=>V(...a)),!!o.closed),g=new T.TubeGeometry(c,n,r,sides,!!o.closed),L=c.getLength(),u=g.attributes.uv,q=new Float32Array(u.count*4);
    for(let i=0;i<u.count;i++)q.set([u.getX(i)*L,u.getY(i),turns,o.ao??1],i*4);
    g.setAttribute('aQ',new T.BufferAttribute(q,4));
    return this.add(g,{id:'cord',ro:.9,m:0,c:0xb89a68,...o})
  }
}
// Smooth interpolation through [x, value] pairs.
export const keys=(x: number,k: number[][])=>{let i=0;while(i<k.length-2&&x>k[i+1][0])i++;return k[i][1]+(k[i+1][1]-k[i][1])*sstep(k[i][0],k[i+1][0],x)};

export const WRIST=[-85,-53,65],FOREARM=[-.63,-.39,.67],PINCHARM=[0,-.61,.8];
export function grip(){
  const k=new Fine(),bones: [a: number[],b: number[],r: number,t: number][]=[],chains: number[][][]=[],extra: Tissue[]=[],veins: Tissue[]=[];
  function finger(points: number[][]){
    chains.push(points);
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      bones.push([a,b,a[3],b[3]])
    }
  }
  // Thenar pad and thumb rest on the near side. The four fingertips wrap
  // under the stock and finish on the far side, below the string.
  finger([[-56,-26,30,18],[-44,-13,9,16],[-38,0,-12,13],[-35,3,-34,11],[-33,4,-49,10]]);
  for(let i=0;i<4;i++){
    const z=-33+i*21,r=[10,10,9.5,8.5][i];
    finger([[-31,-33,z*.65+9,14],[-11,-37,z,11],[14,-35,z-3,r],[29,-24,z-6,r],[32,-6-i*3,z-8,r*.84]])
  }
  // The back of a finger faces away from whatever the hand holds.
  const back=(f: number,p?: number[])=>f?V(p![0],p![1]+3,0).normalize():V(-.93,.34,.12).normalize();
  const off=(p: number[],d: T.Vector3,s: number)=>[p[0]+d.x*s,p[1]+d.y*s,p[2]+d.z*s];
  // Joints swell, the shafts between them narrow, and the pads fill the front.
  chains.forEach((c,f)=>{
    for(let j=1;j+1<c.length;j++){const d=back(f,c[j]);extra.push([off(c[j],d,c[j][3]*.34),off(c[j],d,c[j][3]*.3),c[j][3]*.8,c[j][3]*.8,3])}
    for(let j=1;j+1<c.length;j++){const a=c[j],b=c[j+1],d=back(f,a),m=[0,1,2].map(i=>(a[i]+b[i])/2),r=(a[3]+b[3])/2;const p=off(m,d,-r*.26);extra.push([p,p,r*.86,r*.86,4])}
  });
  // Extensor tendons fan from the wrist to the knuckles.
  for(let i=1;i<5;i++){const c=chains[i][1],d=V(-.25,-.95,0).normalize();extra.push([[-70+i*2,-66,54+i*4],off(c,d,c[3]*.80),3.5,3.1,3.6])}
  extra.push([[-86,-40,42],off(chains[0][2],back(0),chains[0][2][3]*.72),3.2,2.6,5]);
  const wrist=WRIST,pad=[-42,-33,28];
  function field(x: number,y: number,z: number){
    let d=cone(x,y,z,wrist,pad,29,26);
    d=sm(d,ell(x,y,z,-32,-30,1,22,22,45),11);
    d=sm(d,ell(x,y,z,-17,-35,2,27,14,43),9);
    for(const [a,b,r,t] of bones){
      if(Math.abs(z-b[2])>45)continue;
      d=sm(d,cone(x,y,z,a,b,r-.5,t-.5),a[3]>12?7:2.2)
    }
    if(d<9)for(const [a,b,r,t,s] of extra)if(Math.abs(z-b[2])<50)d=sm(d,a===b?Math.hypot(x-a[0],y-a[1],z-a[2])-r:cone(x,y,z,a,b,r,t),s);
    return d
  }
  // Veins lie just under the skin: drop each point onto the bare surface first.
  for(const line of [[[-92,-22,66],[-76,-8,44],[-64,-4,20],[-56,2,2]],[[-76,-8,44],[-72,-26,20],[-58,-44,2],[-40,-56,-10]],[[-88,-60,40],[-62,-66,24],[-34,-62,14],[-14,-56,10]]]){
    const seat=line.map(p=>{let q=p;for(let i=0;i<6;i++){const [x,y,z]=q,d=field(x,y,z)+.5,n=V(field(x+1,y,z)-field(x-1,y,z),field(x,y+1,z)-field(x,y-1,z),field(x,y,z+1)-field(x,y,z-1)).normalize();q=off(q,n,-d)}return q});
    for(let i=1;i<seat.length;i++)veins.push([seat[i-1],seat[i],1.7,1.5,2.4])
  }
  extra.push(...veins);
  const g=net(field,[-121,-88,-64],[47,22,100],2.25);
  {
    const p=g.attributes.position,m=g.attributes.normal,q=new Float32Array(p.count*4),D=V(),E=V(),W=V();
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),nx=m.getX(i),ny=m.getY(i),nz=m.getZ(i);
      let ao=1;for(const [h,w] of [[3,.16],[7,.3],[14,.34]])ao-=w*clamp(1-field(x+nx*h,y+ny*h,z+nz*h)/h);
      // Skin pressed to the stock sits in shade.
      ao*=.62+.38*clamp(clamp((Math.abs(x)-21)/11)+clamp((-y-23)/12));
      // Signed distance along the finger from its nearest joint drives the
      // wrinkles. Knuckles and fingertips also run redder.
      let bd=1e9,s=0,top=0,red=0;
      chains.forEach((c,f)=>{for(let j=1;j<c.length;j++){
        const d=Math.hypot(x-c[j][0],y-c[j][1],z-c[j][2])-c[j][3];if(d>=bd)continue;bd=d;
        E.set(...c[j] as XYZ).sub(W.set(...c[j-1] as XYZ)).normalize();s=D.set(x-c[j][0],y-c[j][1],z-c[j][2]).dot(E);
        const o=back(f,c[j]).dot(W.set(nx,ny,nz)),tip=j+1==c.length;
        top=tip?0:.35+.65*sstep(-.1,.7,o);red=(tip?.8:sstep(.1,.9,o))*(1-sstep(5,14,Math.abs(s)))
      }});
      const near=1-sstep(1,8,bd);
      q.set([s*.001,top*near,red*near,ao],i*4)
    }
    g.setAttribute('aQ',new T.BufferAttribute(q,4))
  }
  k.add(g.scale(.001,.001,.001),{c:0x9c6d4c,ro:.56,m:0,id:'skin'});
  // Nails are thin shells bent round the last joint of each finger.
  chains.forEach((c,f)=>{
    const b=V(...c.at(-1)!),E=b.clone().sub(V(...c.at(-2)!)).normalize(),D=back(f,c.at(-1));D.addScaledVector(E,-D.dot(E)).normalize();
    const S=V().crossVectors(E,D),r=c.at(-1)![3],L=r*(f?1.25:1.4),half=f?.74:.8;
    k.loft(8,(t: number)=>{
      const w=half*(.8+.2*sstep(0,.3,t))*(1-.22*sstep(.75,1,t)),y=(t-.80)*L,lift=Math.sqrt(r*r-Math.max(0,y*.8)**2)-.62+.5*sstep(0,.3,t);
      return [Array.from({length:9},(_,j)=>{const a=(j/4-1)*w,rim=Math.abs(j/4-1)>.9?.7:0;
        const p=b.clone().addScaledVector(E,y).addScaledVector(D,Math.cos(a)*(lift-rim)).addScaledVector(S,Math.sin(a)*(lift-rim)).multiplyScalar(.001);
        return [p.x,p.y,p.z,j/4-1]})]
    },{id:'nail',c:0xc48f74,m:0,ro:.34,uv:(t,v,a)=>[t,a[3],0,1]})
  });
  // A laced vambrace over a wool sleeve. The sleeve shows at the wrist, through
  // the lacing and past the elbow end, where it bunches.
  const start=V(...wrist).multiplyScalar(.001),axis=V(...FOREARM).normalize();
  const q=new T.Quaternion().setFromUnitVectors(V(0,1,0),axis);
  const at=(t: number,x=0,z=0)=>V(x,t,z).applyQuaternion(q).add(start).toArray();
  const bore=(t: number)=>keys(t,[[-.03,.0275],[-.012,.0325],[.015,.0335],[.10,.043],[.19,.0475],[.25,.0475],[.28,.047],[.42,.051],[.54,.043]]);
  const oval=(t: number,a: number)=>1+.05*Math.cos(2*a+.6)+.012*Math.sin(a*3+t*31)*Math.sin(t*47);
  // Angles are measured from the side the archer sees.
  const eye=V(.09,.26,.49).applyQuaternion(q.clone().invert()),face=Math.atan2(eye.z,eye.x),seam=face-.62,LO=-.004,HI=.152,R=.04;
  const crease=(t: number,a: number)=>{const w=Math.exp(-(((t-.046)/.020)**2))*(.45+.55*Math.cos(a-face-.5)),s=Math.sin(t*620+2.2*Math.sin(a*1.3)+Math.sin(a*3.1));return -.0017*w*(.5+.5*s)**2+.0009*Math.sin(t*63+a*2.)*Math.sin(a*3.+t*24)};
  const on=(t: number,a: number,lift: number,...v: number[])=>{const r=bore(t)*oval(t,a)+lift;return [...at(t,Math.cos(a)*r,Math.sin(a)*r),...v]};
  const given=(t: number,v: number,a: number[])=>a.slice(3);
  k.loft(92,(t: number)=>{
    const y=t*t*.10+t*.47-.030,out=sstep(HI-.004,HI+.016,y),hem=y<-.012?.0012*Math.sqrt(Math.max(0,1-((y+.022)/.009)**2)):0;
    return [Array.from({length:49},(_,j)=>{
      const a=seam+j*Math.PI/24,w=y*128+2.2*Math.sin(a+.7)+.9*Math.sin(a*2+y*26),f=.5+.5*Math.sin(w+.6*Math.sin(w)),g=.5+.5*Math.sin(a*4+y*31+Math.sin(y*57));
      const soft=out*(.0074*f*(.45+.55*g)*(1.15-.35*sstep(.24,.4,y))-.0026),near=y>HI?.42+.58*sstep(HI,HI+.012,y):.62;
      return on(y,a,t?-.0010+soft+hem:-.004,y,(a-face)*R,1,near*(y>HI?.42+.58*sstep(.05,.7,f*(.45+.55*g)*1.3):1))
    })]
  },{c:0xa08a66,m:0,id:'wool',ro:.95,uv:given});
  const hide: FineOptions={m:0,id:'leather',ro:.70,uv:given},brass: FineOptions={c:0xb8894a,m:.9,id:'brass',ro:.34};
  const slit=(t: number)=>(.0050+.0012*Math.sin(t*41+1)+.0016*sstep(.12,HI,t))/bore(t),THICK=.0032;
  // The hide itself, its cut edges beside the slit, and a rolled binding at either end.
  k.loft(60,(t: number)=>{
    const y=lerp(LO,HI,t),g=slit(y),n=52,a0=seam+g,a1=seam+2*Math.PI-g,r=bore(y),seat=1-.45*Math.exp(-(((y-.020)/.0085)**4));
    const face_=Array.from({length:n+1},(_,j)=>{const a=lerp(a0,a1,j/n),e=Math.min(a-a0,a1-a)*r;return on(y,a,THICK+crease(y,a)-.0011*Math.exp(-e/.0012),y,(a-face)*R,Math.min(e,y-LO,HI-y),seat)});
    return [[on(y,a0,-.0014,y,0,0,.35),on(y,a0,THICK-.0011+crease(y,a0),y,0,0,.8)],face_,[on(y,a1,THICK-.0011+crease(y,a1),y,0,0,.8),on(y,a1,-.0014,y,0,0,.35)]]
  },{...hide,c:0x8a5630,e:1});
  for(const [y,w] of [[LO,.0042],[HI,.0050]])k.loft(8,(t: number)=>{const c=t*2-1,g=slit(y);
    return [Array.from({length:49},(_,j)=>{const a=lerp(seam+g,seam+2*Math.PI-g,j/48);return on(y+c*w,a,-.0008+.0060*Math.pow(1-c*c,.5),a*R,y,1,.62+.38*sstep(0,.5,1-Math.abs(c)))})]},{...hide,c:0x3f2414});
  // Rawhide thong crossed through brass eyelets.
  const eyes: number[][][]=[];for(let y=.040;y<HI-.008;y+=.0172)eyes.push([-1,1].map(s=>[y,seam+s*(slit(y)+.0062/bore(y))]));
  const thong=(pts: number[][],o: FineOptions={})=>k.cord(pts,.00165,1,{id:'leather',c:0xb48d5e,m:0,ro:.70,...o},pts.length*4,6);
  eyes.forEach((p,i)=>{
    for(const [y,a] of p)k.cord(Array.from({length:8},(_,j)=>{const w=j*Math.PI/4;return on(y+.0027*Math.cos(w),a+.0027*Math.sin(w)/bore(y),THICK+.0004)}),.0009,1,{...brass,closed:true},12,5);
    const n=eyes[i+1];if(!n)return;
    for(const s of [0,1]){const [y0,a0]=p[s],[y1,a1]=n[1-s],m=(y0+y1)/2,b=(a0+a1)/2;thong([on(y0,a0,THICK-.0012),on(lerp(y0,m,.4),lerp(a0,b,.4),THICK+.0019),on(m,b,THICK+.0010+s*.0030),on(lerp(m,y1,.6),lerp(b,a1,.6),THICK+.0019),on(y1,a1,THICK-.0012)])}
  });
  // The ends are tied off and hang over the sleeve.
  {const y=eyes.at(-1)![0][0];
    for(const s of [-1,1]){const o=(x: number)=>seam+s*x;
      thong([on(y,o(.24),THICK),on(y+.006,o(.10),THICK+.0035),on(y+.012,o(-.03),THICK+.0050),on(y+.021,o(.06),THICK+.0040),on(y+.034,o(.13+.05*s),.0058),on(y+.052,o(.10-.09*s),.0052),on(y+.064,o(.16),.0050)]);
      thong([on(y+.012,o(0),THICK+.0050),on(y+.019,o(.20),THICK+.0075),on(y+.017,o(.38),THICK+.0050),on(y+.010,o(.30),THICK+.0035),on(y+.012,o(.02),THICK+.0062)])}
    k.ball(.0036,{id:'leather',c:0xa47d50,m:0,ro:.7,p:on(y+.012,seam,THICK+.0050)},10)}
  // One strap closes the wrist: a brass buckle, its tongue, the loose end and a keeper.
  {const y=.020,W=.0068,b=face+.20,belt=THICK+.0004;
    const band=(a0: number,a1: number,lift: (() => number) | ((t: number) => number),n: number,tip=0)=>k.loft(n,(t: number)=>{const a=lerp(a0,a1,t),w=W*(tip?Math.sqrt(1-sstep(.72,1.02,t)**2*.97):1),h=.0020;
      return [Array.from({length:11},(_,j)=>{const c=j/5-1;return on(y+c*w,a,lift(t)+h*Math.pow(1-c**8,.5)-.0004,y+c*w,(a-face)*R,Math.min((1-Math.abs(c))*w,tip?(1-t)*.03+.0002:1),.62+.38*sstep(0,.3,1-Math.abs(c)))})]},
      {...hide,c:0x4a2a17,ro:.60});
    band(b,b+2*Math.PI,()=>belt,64);band(b+.10,b+.86,(t: number)=>belt+.0020+.0016*Math.sin(Math.min(1,t*2)*Math.PI/2)*(1-t*.6),18,1);
    for(let i=0;i<3;i++)k.ball(.0010,{id:'leather',c:0x120a05,m:0,ro:.9,ao:.3,p:on(y,b+.36+i*.15,belt+.0052-i*.0004)},7);
    const B=(u: number,v: number,l: number)=>on(y+u,b+v/bore(y),belt+l),hoop=(p: number[][],r: number,o: FineOptions={})=>k.cord(p,r,1,{...brass,...o},p.length*5,8);
    hoop([B(-.0098,-.0062,.0030),B(-.0104,0,.0034),B(-.0098,.0078,.0040),B(-.0060,.0098,.0046),B(.0060,.0098,.0046),B(.0098,.0078,.0040),B(.0104,0,.0034),B(.0098,-.0062,.0030),B(.0060,-.0076,.0026),B(-.0060,-.0076,.0026)],.00145,{closed:true});
    hoop([B(0,-.0078,.0030),B(0,-.0030,.0058),B(0,.0040,.0060),B(0,.0112,.0062)],.0011);
    k.cord([B(-.0082,.0215,.0010),B(-.0080,.0215,.0044),B(0,.0215,.0060),B(.0080,.0215,.0044),B(.0082,.0215,.0010)],.0017,1,{id:'leather',c:0x3a2012,m:0,ro:.70},18,7);
    for(let j=0;j<7;j++)k.ball(.0021,{...brass,s:[1,1,1],p:on(y,b+1.35+j*.62,belt+.0014)},8)
  }
  const hand=k.done();
  articulate(hand,chains,V(...wrist));
  return hand
}

// Hand poses, baked as morph targets by forward kinematics. Every vertex
// follows its nearest phalanx and blends across the knuckle, so the fused skin
// bends instead of tearing. `straight` undoes the modelled curl, `flex` adds to
// it at the three knuckles, `thumb` swings the thumb out (+) or in (-), and
// `fore` re-aims the forearm by bending the wrist.
interface Pose{straight:number;flex:number[];thumb:number;fore?:number[]}
const POSES: Pose[]=[
  {straight:.45,flex:[-.13,0,0],thumb:.27},                       // half open
  {straight:1,flex:[-.28,0,0],thumb:.6},                          // open
  {straight:0,flex:[.25,.3,.2],thumb:-.2},                        // fist, 21 mm haft
  {straight:0,flex:[.5,.15,.05],thumb:-.2,fore:PINCHARM},      // pinch, 12 mm shaft
  {straight:.3,flex:[.2,0,0],thumb:.25,fore:PINCHARM}          // pinch let go
];
function articulate(g: T.BufferGeometry,chains: number[][][],wrist: T.Vector3){
  const A=V(),B=V(),Q=V(),pos=g.attributes.position,nrm=g.attributes.normal,n=pos.count;
  const axis=V(...FOREARM).normalize(),hinge=wrist.clone().addScaledVector(axis,-25);
  const segs: { f: number; s: number; a: T.Vector3; b: T.Vector3; r: number; }[]=[];
  chains.forEach((c,f)=>{for(let s=0;s+1<c.length;s++)segs.push({f,s,a:V(...c[s]),b:V(...c[s+1]),r:Math.max(c[s][3],c[s+1][3])})});
  const bind: (Grip | undefined)[]=new Array(n),fore=new Float32Array(n);
  for(let i=0;i<n;i++){
    Q.fromBufferAttribute(pos,i).multiplyScalar(1000);
    fore[i]=sstep(-45,-5,B.subVectors(Q,wrist).dot(axis));
    let best=null,bd=9,bt=0;
    for(const q of segs){
      A.subVectors(q.b,q.a);const t=clamp(B.subVectors(Q,q.a).dot(A)/A.lengthSq());
      const d=B.copy(q.a).addScaledVector(A,t).distanceTo(Q)-q.r;
      if(d<bd){bd=d;best=q;bt=t}
    }
    if(!best)continue;
    const len=best.a.distanceTo(best.b),W=6,last=best.s+2==chains[best.f].length;
    bind[i]={f:best.f,s:best.s,prev:best.s?1-sstep(-W,W,bt*len):0,next:last?0:sstep(-W,W,-(1-bt)*len)}
  }
  function pose({straight,flex,thumb,fore:aim}: Pose){
    const mats=chains.map((c,f)=>{
      const pts=c.map(a=>V(...a)),out=[new T.Matrix4()];
      const ax=f?V().crossVectors(V().subVectors(pts[2],pts[1]),V().subVectors(pts[3],pts[2])).normalize():V(.35*+(thumb>0),1,0).normalize();
      for(let j=1;j+1<pts.length;j++){
        let ang=f?flex[j-1]:thumb*[1,-.25,0][j-1];
        if(f){
          A.subVectors(pts[j],pts[j-1]).normalize();B.subVectors(pts[j+1],pts[j]).normalize();
          ang-=straight*Math.atan2(V().crossVectors(A,B).dot(ax),A.dot(B))
        }
        const prev=out[j-1],pv=pts[j].clone().applyMatrix4(prev);
        out.push(new T.Matrix4().makeTranslation(pv.x,pv.y,pv.z)
          .multiply(new T.Matrix4().makeRotationAxis(ax.clone().transformDirection(prev),ang))
          .multiply(new T.Matrix4().makeTranslation(-pv.x,-pv.y,-pv.z)).multiply(prev))
      }
      return out
    });
    const bend=new T.Quaternion(),still=new T.Quaternion(),turn=new T.Quaternion();
    if(aim)bend.setFromUnitVectors(axis,V(...aim).normalize());
    const pa=new Float32Array(n*3),na=new Float32Array(n*3),X=V(),Y=V(),Z=V();
    for(let i=0;i<n;i++){
      const b=bind[i];
      // The vambrace and wrist stay put unless this pose aims the forearm.
      if(!b&&!(aim&&fore[i])){for(let j=i*3;j<i*3+3;j++){pa[j]=pos.array[j];na[j]=nrm.array[j]}continue}
      Q.fromBufferAttribute(pos,i).multiplyScalar(1000);B.fromBufferAttribute(nrm,i);
      if(b){
        const m=mats[b.f];X.set(0,0,0);Y.set(0,0,0);
        for(const [w,mm] of [[1-b.prev-b.next,m[b.s]],[b.prev,m[b.s-1]],[b.next,m[b.s+1]]] as [number,T.Matrix4][]){
          if(!w)continue;
          X.addScaledVector(Z.copy(Q).applyMatrix4(mm),w);
          Y.addScaledVector(Z.copy(B).transformDirection(mm),w)
        }
        Q.copy(X);B.copy(Y).normalize()
      }
      if(aim&&fore[i]){
        turn.slerpQuaternions(still,bend,fore[i]);
        Q.sub(hinge).applyQuaternion(turn).add(hinge);B.applyQuaternion(turn)
      }
      const j=i*3;pa[j]=Q.x*.001;pa[j+1]=Q.y*.001;pa[j+2]=Q.z*.001;na[j]=B.x;na[j+1]=B.y;na[j+2]=B.z
    }
    return [new T.BufferAttribute(pa,3),new T.BufferAttribute(na,3)]
  }
  const all=POSES.map(pose);
  g.morphAttributes.position=all.map(a=>a[0]);
  g.morphAttributes.normal=all.map(a=>a[1])
}
// open: 0 keeps the closed hand, 1 spreads it. The closed hand is the stock
// grip unless fist or pinch says otherwise; ease lets a pinch go.
export function fingers(mesh: T.Mesh,open: number,fist=0,pinch=0,ease=0){
  const m=mesh.morphTargetInfluences!,k=1-pinch;
  m[0]=k*(open<.5?open*2:2-2*open);m[1]=k*Math.max(0,open*2-1);
  m[2]=fist*(k-m[0]-m[1]);m[3]=pinch*(1-ease);m[4]=pinch*ease
}
