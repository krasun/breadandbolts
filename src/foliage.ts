// What grows at the Crossing: umbrella pines, holm oaks, olives, planes, cypresses and the scrub of the hills. Crowns are
// cards that carry a painted spray of leaves. Light graphics have no pictures on leaves, so leafy() in coast.ts makes theirs.
import * as T from 'three';
import {U,V,clamp} from './core.ts';
import {leafMat} from './world.ts';

// ---------- the picture ----------
// Four sprays, one in each quarter: pine tufts, olive twigs, round leaves and cypress or heather.
const N=512;
let picture: T.DataTexture | null=null;
let seed=5;const own=(a=0,b=1)=>{seed=(seed*48271)%2147483647;return a+(b-a)*(seed/2147483647)};
function sprays(){
  if(picture)return picture;
  const e=document.createElement('canvas');e.width=e.height=N*2;const c=e.getContext('2d',{willReadFrequently:true})!;c.lineCap='round';seed=5;
  const tile=(x: number,y: number,draw: ()=>void)=>{c.save();c.beginPath();c.rect(x*N,y*N,N,N);c.clip();c.translate(x*N+N/2,y*N+N/2);draw();c.restore()};
  const tone=(h: number,s: number,l: number)=>`hsl(${h} ${s}% ${l}%)`;
  // One leaf: a pointed oval with a lit half.
  const leaf=(x: number,y: number,a: number,l: number,w: number,h: number,s: number,b: number)=>{c.save();c.translate(x,y);c.rotate(a);for(const k of[1,-1]){c.fillStyle=tone(h,s,b*(k>0?1.12:.86));c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(l*.45,w*k,l,0);c.closePath();c.fill()}c.restore()};
  const twig=(a: number,l: number,bend: number,wide: number,each: (x: number,y: number,a: number,u: number)=>void,n: number,x0=0,y0=0,col=tone(30,22,24))=>{let x=x0,y=y0;c.strokeStyle=col;for(let i=0;i<n;i++){const u=i/n,X=x+Math.cos(a)*l/n,Y=y+Math.sin(a)*l/n;c.lineWidth=wide*(1-.7*u);c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();x=X;y=Y;a+=bend/n;each(x,y,a,u)}};
  // Tufts of needles, dark ones first.
  tile(0,0,()=>{for(let k=0;k<62;k++){const q=k/62,r=N*.36*Math.sqrt(own()),a=own(0,6.283),x=Math.cos(a)*r,y=Math.sin(a)*r*.92,up=Math.atan2(y-N*.22,x)*.5-1.5708*.5;
    for(let i=0;i<46;i++){const w=up+own(-1.5,1.5),l=own(30,64);c.strokeStyle=tone(own(74,98),own(30,46),(13+24*q)*own(.75,1.2));c.lineWidth=own(1.5,2.9);c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+Math.cos(w)*l*.6,y+Math.sin(w)*l*.6,x+Math.cos(w+.12)*l,y+Math.sin(w+.12)*l);c.stroke()}}});
  tile(1,0,()=>{for(let k=0;k<30;k++){const q=k/30,a=k*2.39996,r=own(0,N*.17);twig(a+own(-.5,.5),own(110,190),own(-.7,.7),4,(x,y,d,u)=>{for(const s of[-1,1])leaf(x,y,d+s*own(.45,1.0),own(34,54)*(1-.35*u),own(7,10.5),own(68,92),own(9,22),(17+27*q)*own(.72,1.4))},9,Math.cos(a)*r,Math.sin(a)*r)}});
  tile(0,1,()=>{for(let k=0;k<30;k++){const q=k/30,a=k*2.39996,r=own(0,N*.20);twig(a+own(-.5,.5),own(90,160),own(-.8,.8),4,(x,y,d,u)=>{for(const s of[-1,1])leaf(x,y,d+s*own(.5,1.3),own(34,52)*(1-.25*u),own(17,25),own(78,104),own(28,46),(13+22*q)*own(.72,1.3))},6,Math.cos(a)*r,Math.sin(a)*r)}});
  tile(1,1,()=>{for(let k=0;k<64;k++){const q=k/64,x=own(-N*.34,N*.34),y=N*.40-own(0,N*.42);twig(-1.5708+x/N*1.3+own(-.25,.25),own(110,230)*(1-.9*Math.abs(x)/N),own(-.3,.3),3.4,(X,Y,d)=>{for(const s of[-1,1])leaf(X,Y,d+s*own(.25,.6),own(18,32),own(5,8),own(84,112),own(24,40),(12+20*q)*own(.7,1.25))},13,x,y)}});
  // Clear pixels take the colour of the leaves around them, or every edge would be dark.
  const at=c.getImageData(0,0,N*2,N*2),d=at.data;
  for(let q=0;q<4;q++){const X=(q&1)*N,Y=(q>>1)*N,m=[0,0,0,0];for(let y=0;y<N;y+=3)for(let x=0;x<N;x+=3){const i=((Y+y)*N*2+X+x)*4;if(d[i+3]>200){for(let k=0;k<3;k++)m[k]+=d[i+k];m[3]++}}
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=((Y+y)*N*2+X+x)*4,a=d[i+3]/255;if(a<1)for(let k=0;k<3;k++)d[i+k]=d[i+k]*a+m[k]/m[3]*(1-a)}}
  for(let y=0;y<N*2;y++)for(let x=0;x<2;x++)d[(y*N*2+x)*4+3]=255;// bark reads the edge when it casts its shadow
  const t=picture=new T.DataTexture(new Uint8Array(d.buffer),N*2,N*2);t.colorSpace=T.SRGBColorSpace;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=8;t.needsUpdate=true;return t
}
// Leaves let the sun through. The cut widens with distance, so that crowns keep their mass.
export function sprigMat(sway: string){
  const m=leafMat(sway) as T.MeshStandardMaterial,base=m.onBeforeCompile;m.map=sprays();m.alphaTest=.45;m.alphaToCoverage=true;m.roughness=.8;m.envMapIntensity=.7;
  m.onBeforeCompile=(s,r)=>{base.call(m,s,r);s.uniforms.tN=U.tN;s.fragmentShader='uniform sampler2D tN;\n'+s.fragmentShader;
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`vec4 leaf;if(vMapUv.x<0.){float q=abs(vMapUv.x+.52);leaf=vec4(vec3(.35+1.3*texture2D(tN,vec2(q*1.3,vMapUv.y*.13)).r)*(.75+.5*texture2D(tN,vec2(q*3.1,vMapUv.y*.5)).a),1.);}else leaf=texture2D(map,vMapUv,-1.2);float vd=length(vViewPosition);
     leaf.a*=1.+.5*smoothstep(12.,120.,vd);diffuseColor*=leaf;`)
     .replace('vec3(.55,.75,.05)*back;}','vec3(.45,.55,.05)*back;}')};
  m.customProgramCacheKey=()=>'sprig';return m}

// ---------- plants ----------
type P3=[number,number,number];
class Plant{
  declare P: number[];
  declare N: number[];
  declare C: number[];
  declare W: number[];
  declare U: number[];
  declare I: number[];
  constructor(){this.P=[];this.N=[];this.C=[];this.W=[];this.U=[];this.I=[]}
  v(p: number[],n: number[],c: T.Color,s: number,w: number,u: number,v: number){this.P.push(p[0],p[1],p[2]);this.N.push(n[0],n[1],n[2]);this.C.push(c.r*s,c.g*s,c.b*s);this.W.push(w);this.U.push(u,v);return this.P.length/3-1}
  // A limb through some points, round or gnarled. Bark has no picture and says so with a negative u.
  limb(pts: number[][],r0: number,r1: number,seg: number,bark: T.Color,gnarl=0,foot=0){
    const n=pts.length-1,b=this.P.length/3,up=V();
    pts.forEach((p,j)=>{const q=pts[Math.min(n,j+1)],o=pts[Math.max(0,j-1)],t=j/n,r=(r0+(r1-r0)*t)*(1+foot*Math.max(0,1-t*4)**2)*(j===n?.3:1);up.set(q[0]-o[0],q[1]-o[1],q[2]-o[2]).normalize();const a=V(1,0,0).addScaledVector(up,-up.x).normalize(),c=V().crossVectors(up,a);
      for(let i=0;i<seg;i++){const f=i/seg*6.2832,w=1+gnarl*(Math.sin(f*3+t*5)*.6+Math.sin(f*5-t*9+1)*.4),x=Math.cos(f),y=Math.sin(f),n: P3=[a.x*x+c.x*y,a.y*x+c.y*y,a.z*x+c.z*y];
        this.v([p[0]+n[0]*r*w,p[1]+n[1]*r*w,p[2]+n[2]*r*w],n,bark,(gnarl?.5+.55*w:1)*own(.8,1.12)*(.7+.3*t),0,-.02-i/seg,t*pts.length*.5)}});
    for(let j=0;j<n;j++)for(let i=0;i<seg;i++){const p=b+j*seg+i,q=b+j*seg+(i+1)%seg;this.I.push(p,q,p+seg,q,q+seg,p+seg)}}
  // One card of leaves at p, facing about n. tile: which spray.
  card(p: number[],face: T.Vector3,light: number[],size: number,tile: number,c: T.Color,s: number,w: number,turn: number,tall=1,upright=false){
    const f=face.normalize(),a=(Math.abs(f.y)>.95?V(1,0,0):V(0,1,0)).cross(f).normalize(),b=V().crossVectors(f,a),x=Math.cos(turn),y=Math.sin(turn),u0=(tile&1)*.5,v0=(tile>>1)*.5,k=this.P.length/3;
    for(const [e,h] of[[-1,-1],[1,-1],[1,1],[-1,1]]){const m=upright?e:e*x-h*y,q=upright?h*tall:e*y+h*x,z=size/2;this.v([p[0]+(a.x*m+b.x*q)*z,p[1]+(a.y*m+b.y*q)*z,p[2]+(a.z*m+b.z*q)*z],light,c,s*(1+.12*h*(upright?1:0)),w,u0+.25+e*.246,v0+.25-h*.246)}
    this.I.push(k,k+1,k+2,k,k+2,k+3)}
  geometry(){const g=new T.BufferGeometry();for(const[k,a,n]of[['position',this.P,3],['normal',this.N,3],['color',this.C,3],['aW',this.W,1],['uv',this.U,2]] as [string,number[],number][])g.setAttribute(k,new T.Float32BufferAttribute(a,n));g.setIndex(this.I);return g}
}
export type Kind='pine'|'oak'|'olive'|'plane'|'cypress';
const color=(c: number)=>new T.Color(c);
// A crown of cards over boughs [x, y, z, radius]. flat: how much lower than wide a bough is.
function leaves(L: Plant,boughs: number[][],tile: number,each: number,size: number,tones: T.Color[],flat: number,o: {lift?: number;air?: number}={}){
  const low=Math.min(...boughs.map(b=>b[1]-b[3]*flat)),top=Math.max(...boughs.map(b=>b[1]+b[3]*flat)),mid=[0,1,2].map(k=>boughs.reduce((s,b)=>s+b[k],0)/boughs.length),e=V(),n=V(),{lift=.35,air=1}=o;
  boughs.forEach(([x,y,z,r],j)=>{const m=Math.max(4,Math.round(each*r*r));
    for(let i=0;i<m;i++){const v=1-1.75*(i+own())/m,a=i*2.39996+j,q=Math.sqrt(Math.max(0,1-v*v)),d=own(.62,1)*air;e.set(Math.cos(a)*q,v,Math.sin(a)*q);const p=[x+e.x*r*d,y+e.y*r*flat*d,z+e.z*r*d];
      // light falls on the crown as on one soft body, a little on each bough by itself
      n.set(e.x*.7+(p[0]-mid[0])*.35/r,e.y*.8+lift+(p[1]-mid[1])*.25/r,e.z*.7+(p[2]-mid[2])*.35/r).normalize();
      const s=(.70+.50*clamp((p[1]-low)/(top-low)))*(.72+.34*d/air*(.6+.4*v))*own(.86,1.14);e.y+=own(-.2,.7);e.x+=own(-.6,.6);e.z+=own(-.6,.6);
      L.card(p,e,[n.x,n.y,n.z],size*own(.8,1.2),tile,tones[i%tones.length],s,.15+.3*p[1]/top,own(0,6.283))}})
}
const bow=(a: number[],b: number[],sag: number,n=4)=>Array.from({length:n+1},(_,i)=>{const t=i/n;return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-sag*Math.sin(t*3.1416),a[2]+(b[2]-a[2])*t]});
// form: which individual. Those far away are made of fewer, larger cards.
export function grow(kind: Kind,fine: boolean,form=0){
  const L=new Plant(),seg=fine?9:5;seed=101+form*977+kind.length*31+(kind.charCodeAt(1)<<3);
  if(kind==='pine'){// Pinus pinea: a bare, leaning trunk that forks high up and carries flat, billowing layers
    const H=own(6.2,7.2),lx=own(-.9,.9),lz=own(-.7,.7),bark=color(0x8d6650),fork=[lx*.8,H*.56,lz*.8],arms=fine?8:6,boughs: number[][]=[];
    L.limb([[0,-.5,0],[lx*.05,H*.14,lz*.35],[lx*.45,H*.32,lz*.75],[lx*.72,H*.46,lz*.72],fork],.27,.18,seg,bark,.05,.5);
    for(let i=0;i<arms;i++){const a=i/arms*6.283+own(-.3,.3),R=own(1.5,2.5)*(i%3===2?.55:1),y=H*(i%3===2?.97:.86)+own(-.22,.22),t=[lx+Math.cos(a)*R,y,lz+Math.sin(a)*R];L.limb(bow([fork[0],fork[1]-own(0,.6),fork[2]],[t[0],y-.25,t[2]],.35,fine?3:1),.10,.04,fine?6:3,bark);boughs.push([t[0],t[1],t[2],own(1.0,1.35)]);if(i%2)boughs.push([lx+Math.cos(a+.4)*R*1.35,y-.18,lz+Math.sin(a+.4)*R*1.35,own(.7,.95)])}
    boughs.push([lx,H*.99,lz,1.35]);leaves(L,boughs,0,fine?38:6,fine?.86:1.72,[0xbfca8c,0xa9b67a,0xd2da9e].map(color),.36,{lift:.75})
  }else if(kind==='olive'){// a hollow, twisted trunk, and an open crown of silver twigs
    const bark=color(0x91867a),boughs: number[][]=[],n=fine?3:2;
    for(let i=0;i<n;i++){const a=i/n*6.283+form,x=Math.cos(a),z=Math.sin(a),o=own(.7,1.1);L.limb([[x*.15,-.4,z*.15],[x*.13-z*.10,.25,z*.13+x*.10],[x*.16+z*.05,.75,z*.16-x*.05],[x*.42*o,1.25,z*.42*o],[x*.85*o,1.75,z*.85*o]],.21,.09,seg,bark,.22,.55);
      for(let k=0;k<3;k++){const b=a+(k-1)*.75,R=own(.8,1.45),y=own(2.0,2.9);L.limb(bow([x*.42*o,1.25,z*.42*o],[Math.cos(b)*R,y,Math.sin(b)*R],-.15,2),.075,.025,fine?5:3,bark,.1);boughs.push([Math.cos(b)*R,y,Math.sin(b)*R,own(.55,.85)])}}
    boughs.push([0,3.0,0,.85],[.4,2.5,-.2,.8],[-.4,2.6,.3,.8]);leaves(L,boughs,1,fine?62:12,fine?.62:1.05,[0xf4f6e4,0xe4ebd8,0xffffff,0xcfd9bd].map(c=>color(c).multiplyScalar(1.35)),.92,{air:1.08})
  }else if(kind==='cypress'){// a dark flame, never quite straight
    const H=own(7.6,9),bark=color(0x6d5a49),tones=[0xa8c088,0x92ac78,0xb6c890].map(color),lx=own(-.2,.2);L.limb([[0,-.4,0],[0,.6,0],[lx*.5,H*.5,0],[lx,H*.9,0]],.13,.03,fine?7:4,bark,.05,.4);
    const rows=fine?22:13,m=fine?9:4,sz=fine?.95:1.9;for(let j=0;j<rows;j++){const t=j/(rows-1),y=.55+(H-.75)*t,r=.60*Math.sin(Math.min(1,.16+t*1.9)*1.5708)*(1-t**2.3*.97)+.03,k=Math.max(3,Math.round(m*(.45+r)));for(let i=0;i<k;i++){const a=i/k*6.283+j*1.1+own(-.2,.2),x=Math.cos(a),z=Math.sin(a),q=r*own(.62,1.02);L.card([lx*t+x*q,y+own(-.3,.3)*(1-t),z*q],V(x+own(-.5,.5),own(.05,.35),z+own(-.5,.5)),[x*.9,.35,z*.9],sz*(.55+.5*r),3,tones[i%3],own(.72,1.1)*(.62+.42*t),.1+.35*t*t,0,1.35,true)}}
  }else if(kind==='plane'){// an oriental plane: a short, thick, flaking trunk that parts low into a few heavy limbs, each with a crown of its own
    const bark=[0x9a8f7a,0x857a66].map(color),boughs: number[][]=[],arms=fine?5:4;
    L.limb([[0,-.5,0],[.05,.25,.04],[-.05,.8,.07],[.02,1.3,.03],[.02,1.75,.02]],.31,.23,seg,bark[0],.2,.45);
    for(let i=0;i<arms;i++){const a=i/arms*6.283+form*1.3+own(-.35,.35),x=Math.cos(a),z=Math.sin(a),far=own(1.5,2.5)*(i===1?.45:1),H=own(4.2,5.5)+(i===1?1.0:0),knee=[x*far*.45,own(2.4,2.9),z*far*.45],tip=[x*far,H,z*far];
      L.limb([[x*.05,.75,z*.05],[x*.16,1.45,z*.16],[x*far*.24,1.95,z*far*.24],knee,[x*far*.68+own(-.2,.2),(knee[1]+H)/2,z*far*.68+own(-.2,.2)],tip],.235,.05,fine?7:4,bark[i&1],.14);
      boughs.push([tip[0],H,tip[2],own(.85,1.25)]);
      for(let k=0;k<3;k++){const b=a+(k-1)*own(.7,1.1),R=own(.8,1.35),t=[knee[0]+Math.cos(b)*R*1.25,own(3.1,4.5),knee[2]+Math.sin(b)*R*1.25];if(fine)L.limb(bow(knee,t,-.12,2),.07,.02,4,bark[1]);boughs.push([...t,own(.55,.95)])}}
    boughs.push([.2,4.7,-.2,1.2]);leaves(L,boughs,2,fine?32:8,fine?.74:1.35,[0xb9c48e,0xa3b17c,0xccd09a,0x97a874].map(color),.78,{air:1.12})
  }else{// holm oak: many rounded boughs around a short, forked trunk
    const bark=color(0x74685a),H=4.6,R=1.75,n=9,boughs: number[][]=[];
    L.limb([[0,-.5,0],[.06,H*.15,.05],[-.08,H*.30,.1],[.05,H*.44,0]],.27,.17,seg,bark,.07,.5);
    for(let i=0;i<n;i++){const t=(i+.5)/n,a=i*2.39996+form,q=Math.sqrt(1-(t*1.15-.35)**2),x=Math.cos(a)*R*q*own(.72,1.02),z=Math.sin(a)*R*q*own(.72,1.02),y=H*(.50+.44*t)+own(-.2,.2);L.limb(bow([0,H*.36,0],[x,y,z],-.2,2),.085,.03,fine?5:3,bark);boughs.push([x,y,z,own(.42,.60)*R])}
    boughs.push([0,H*.72,0,R*.6]);leaves(L,boughs,2,fine?34:8,fine?.70:1.35,[0xb4c890,0xa0b67c,0xc6d49c].map(color),.82,{air:1.04})
  }
  return L.geometry()
}
// Low growth. mastic: round and dark. thyme: grey cushions with a breath of purple. broom: upright and yellow-green.
export function bush(kind: 'mastic'|'thyme'|'broom',form=0){
  const L=new Plant(),c=V();seed=733+form*131+kind.length*17;
  const [tile,n,size,tall,tones]=({mastic:[2,17,.62,.72,[0xaec084,0x98ae72,0xc2cc92]],thyme:[1,10,.46,.42,[0xd6cfd2,0xb9c4a2,0xcdb8cc]],broom:[3,13,.80,.85,[0xd2dc82,0xb8c878,0xeee27a]]} as Record<string,[number,number,number,number,number[]]>)[kind],T1=tones.map(color);
  for(let i=0;i<n;i++){const v=1-.95*(i+.5)/n,a=i*2.39996,q=Math.sqrt(1-v*v),x=Math.cos(a)*q,z=Math.sin(a)*q,d=own(.36,.5);c.set(x+own(-.4,.4),v*.7+own(-.1,.5),z+own(-.4,.4));
    if(kind==='broom')L.card([x*.26,.34+v*.16,z*.26],V(x+own(-.6,.6),.1,z+own(-.6,.6)),[x*.7,.65,z*.7],size,tile,T1[i%3],own(.8,1.15),.35,0,1.05,true);
    else L.card([x*d,.10+v*tall*d*1.25,z*d],c,[x*.75,.4+v*.6,z*.75],size*own(.8,1.15),tile,T1[i%3],own(.82,1.12)*(.55+.5*v),.12*v,own(0,6.28))}
  return L.geometry()}
