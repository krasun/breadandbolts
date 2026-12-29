// The lookout's own camp behind you: a striped awning on guyed poles, a bed, jars, crates and a brazier.
import * as T from 'three';
import {V,hullMat,noise,sstep,lerp} from './core.ts';
import {Timber,amphora,block,coil,cord,crate,paint,hue,sheet,sway,nail} from './wagons.ts';
import type {Height} from './types.ts';

let dice=5;const own=(a=0,b=1)=>{dice=dice*16807%2147483647;return a+dice/2147483647*(b-a)};
const WOOD=0x6f5038,DARK=0x4a3222,IRON=0x2c2a29;
// x,z: where it stands, turned by ry. Every piece rests on the ground below it.
export function camp(scene: T.Scene,height: Height,x: number,z: number,ry: number){
  const k=new Timber(),C=Math.cos(ry),S=Math.sin(ry),y0=height(x,z),g=(u: number,v: number)=>height(x+u*C+v*S,z+v*C-u*S)-y0;
  const wood={m:0,ro:.9,w:.16};
  // poles, leaning out against the pull of their ropes
  const top: number[][]=[];for(const [u,v,h] of [[-3,0,2.62],[3,0,2.56],[-3,4,2.10],[3,4,2.16]]){const e=[u*1.015,h,v+(v?.05:-.05)];k.bar([u,g(u,v)-.35,v],e,.062,{...wood,c:WOOD,r2:.044},10);coil(k,[u*1.013,h-.17,e[2]],[u*1.015,h-.06,e[2]],.050,.011,5);top.push(e);
    const out=[u*1.62,0,v+(v?1.05:-1.05)];out[1]=g(out[0],out[2]);cord(k,[[e[0],h-.10,e[2]],[lerp(e[0],out[0],.5),lerp(h,out[1],.5)-.09,lerp(e[2],out[2],.5)],[out[0],out[1]+.06,out[2]]],.0105,{},14,5);
    k.bar([out[0]+Math.sign(u)*.05,out[1]-.12,out[2]],[out[0]-Math.sign(u)*.05,out[1]+.16,out[2]],.022,{...wood,c:DARK},6)}
  // The awning: linen dyed with madder, laced to the poles by its corners. It sags in the middle,
  // draws straight folds to every corner and has faded where the sun lies longest.
  const roof=(u: number,v: number)=>{const a=u*2-1,b=v*2-1,y=lerp(lerp(top[0][1],top[1][1],u),lerp(top[2][1],top[3][1],u),v)-.03,edge=Math.max(Math.abs(a),Math.abs(b));
    const X=a*(3.14-.20*(1-b*b)),Z=2+b*(2.16-.16*(1-a*a)),pull=Math.abs(a*b)**1.5;
    return [X,y-.34*(1-a*a)*(1-b*b)-.10*(1-pull)*edge**3+.022*Math.sin(Math.atan2(1-Math.abs(b),1-Math.abs(a)+1e-4)*13)*sstep(.15,.7,edge)*(1-pull)+.03*(noise(u*7+3,v*6)-.5),Z]};
  const dye=(c: T.Color,px: number,py: number,pz: number)=>{const s=Math.abs(((px+20)/.62)%2-1),band=sstep(.46,.54,s+.02*(noise(pz*9,px*3)-.5));c.copy(hue(0x8c3a2c)).lerp(hue(0xcdb892),band);
    c.lerp(hue(0xc9a98a),.30*sstep(.3,.8,noise(px*.9+4,pz*.9)));c.lerp(hue(0xa9835c),.45*sstep(.55,.85,noise(px*2.3,pz*2.1+9)));c.multiplyScalar(.86+.22*noise(px*6,pz*1.3))};
  const linen={m:0,ro:1,w:.121,c:0xffffff};
  k.add(sheet(roof,52,40),linen);paint(k,dye);sway(k,(px: number,py,pz)=>.012*(1-Math.min(1,Math.abs(px)/3.1)));
  // a short scalloped border hangs from the front and the back
  for(const v of [0,1]){k.add(sheet((u: number,w: number)=>{const p=roof(u,v),n=u*17,f=.10+.10*Math.sqrt(Math.abs(Math.sin(n*3.1416)));return [p[0],p[1]-w*f,p[2]+(v?1:-1)*(.012+.025*w)+.012*Math.sin(n*6.283)*w]},102,4),linen);paint(k,dye);sway(k,(px,py)=>.05);
    cord(k,Array.from({length:13},(_,i)=>{const p=roof(i/12,v);return [p[0],p[1]+.004,p[2]]}),.011,{},40,5)}
  // a woven mat on the sand
  k.add(sheet((u: number,v: number)=>{const a=-2.75+4.2*u,b=1.15+2.5*v;return [a,g(a,b)+.016+.012*noise(a*3,b*3),b]},40,26,true),{m:0,ro:1,w:.12,c:0xb59a6c});
  paint(k,(c,px: number,py,pz: number)=>{const e=Math.min(px+2.75,1.45-px,pz-1.15,3.65-pz),q=Math.abs(((px+9)/.34)%2-1);c.copy(hue(0xb49465));if(e>.10&&e<.20||e>.28&&q<.22)c.copy(hue(0x7a3a28));else if(e>.28&&q>.8)c.copy(hue(0x3d4a4a));c.lerp(hue(0xc08a5c),.55*sstep(.45,.75,noise(px*1.7,pz*1.9))).multiplyScalar(.80+.3*noise(px*5,pz*8))});
  // bed: a straw pallet, a wool blanket thrown over it and a rolled fleece for the head
  {const y=g(-1.6,3),soft=(w: number,h: number,d: number,p: number[],o: { c: number; w: number; },lump=.03)=>{const b=new T.BoxGeometry(w,h,d,18,5,10),q=b.attributes.position;for(let i=0;i<q.count;i++){const a=q.getX(i)/w*2,c=q.getY(i)/h*2,e=q.getZ(i)/d*2,r=Math.min(1,Math.pow(Math.abs(a)**6+Math.abs(e)**6,1/6)),f=1-.42*Math.max(0,r-.72)/.28*Math.abs(c);q.setXYZ(i,q.getX(i)*(1-.03*Math.abs(c)),q.getY(i)*f+lump*(noise(a*3+p[0],e*3+p[2])-.5)*(c>0?1:0),q.getZ(i)*(1-.05*Math.abs(c)))}b.computeVertexNormals();k.add(b,{p,m:0,ro:1,...o})};
   soft(2.0,.20,.88,[-1.6,y+.10,3],{c:0xa58a57,w:.12});soft(1.42,.085,.95,[-1.36,y+.225,3],{c:0x5d6660,w:.12},.05);paint(k,(c,px: number)=>{const q=Math.abs(((px+9)/.17)%2-1);if(px>-1.0&&px<-.72&&q<.5)c.copy(hue(0xc9b489))});
   const r=[-2.36,y+.30,3];k.cyl(.125,.125,.74,{p:r,r:[1.5708,0,0],c:0xcdbb98,m:0,ro:1,w:.13},18);for(const e of [-.2,.2])coil(k,[r[0],r[1],3+e-.02],[r[0],r[1],3+e+.02],.128,.010,2,{},14)}
  // wine and water, sunk a little way into the sand
  for(let i=0;i<5;i++){const u=1.25+(i%3)*.5+(i>2?.25:0)+own(0,.05),v=2.8+(i>2?.48:0)+own(0,.05);amphora(k,u,g(u,v)-.10,v,1,[own(-.09,.09),own(0,6),own(-.09,.09)])}
  // crates with a bowl, a loaf of salt and a spare quiver
  {const u=2.72,v=2.05,y=g(u,v);crate(k,.72,.46,.58,[u,y+.21,v],.35,1);crate(k,.50,.34,.42,[u+.03,y+.60,v-.02],-.25,2);block(k,.17,.12,.15,{p:[u-.02,y+.84,v+.05],r:[0,.4,0],c:0xf0ebe3});
   k.lathe([[0,0],[.05,.004],[.10,.05],[.115,.075],[.105,.075],[.09,.05],[0,.014]],{p:[u+.17,y+.775,v-.10],c:0xb5623a,m:0,ro:.8,w:.135},18);
   const q=[2.18,g(2.18,1.75),1.75];k.cyl(.085,.065,.52,{p:[q[0],q[1]+.25,q[2]],r:[.10,0,-.20],c:0x5b3823,m:0,ro:.8,w:.14},14);for(let i=0;i<9;i++){const a=i*2.4,r=.018*Math.sqrt(i),t=[q[0]+.075+Math.cos(a)*r,q[1]+.46,q[2]+.03+Math.sin(a)*r],e=[t[0]+.075,t[1]+.24,t[2]+.03+Math.sin(a)*.03];k.bar(t,e,.006,{...wood,c:0xa88460},5);k.box(.034,.07,.004,{p:[e[0]-.008,e[1]-.045,e[2]],r:[0,a,-.2],c:[0xb8a382,0x8a3b2c,0xd8ccb4][i%3],m:0,ro:1,w:.12,b:.001})}}
  // the brazier: a riveted iron bowl on three splayed legs, half ash and half glowing charcoal
  {const u=3.9,v=.2,y=g(u,v),iron={c:IRON,m:.8,ro:.6,w:.6};for(const a of [0,2.09,4.19]){const c=Math.cos(a),s=Math.sin(a);k.tube([[u+c*.45,y-.03,v+s*.45],[u+c*.33,y+.10,v+s*.33],[u+c*.21,y+.55,v+s*.21],[u+c*.27,y+.99,v+s*.27]],.018,iron,18);k.ball(.032,{...iron,p:[u+c*.45,y,v+s*.45],s:[1.2,.6,1.2]},8)}
   k.tor(.225,.010,{...iron,p:[u,y+.52,v],r:[1.5708,0,0]},28);k.lathe([[0,.86],[.16,.875],[.28,.95],[.345,1.055],[.365,1.06],[.36,1.075],[.33,1.07],[.265,.975],[.15,.91],[0,.90]],{...iron,p:[u,y,v]},30);for(let i=0;i<12;i++){const a=i*.5236;nail(k,[u+Math.cos(a)*.352,y+1.045,v+Math.sin(a)*.352],[Math.cos(a),.1,Math.sin(a)],.011)}
   for(let i=0;i<34;i++){const a=i*2.4,r=.255*Math.sqrt((i+.5)/34),hot=own()<.52,s=own(.028,.052);k.add(new T.IcosahedronGeometry(s,0),{p:[u+Math.cos(a)*r,y+.985+own(0,.03)+.03*(1-r*4),v+Math.sin(a)*r],r:[own(0,3),own(0,3),0],s:[1.5,.8,1],c:hot?[0xff6a20,0xff4a10,0xff8a3a][i%3]:[0x1a1716,0x5a534d,0x2a2522][i%3],e:hot?own(1.2,2.8):0,m:0,ro:1,w:0})}}
  const m=k.mesh(hullMat({side:T.DoubleSide}));m.position.set(x,y0,z);m.rotation.y=ry;m.userData.sheer=true;m.material.shadowSide=T.DoubleSide;scene.add(m);m.updateMatrixWorld();
  return V(3.9,g(3.9,.2)+1.05,.2).applyMatrix4(m.matrixWorld)
}
