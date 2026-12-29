import type * as T from 'three';
// Only for `make.ts --approved`. The current game brings its own eagle, src/eagle.ts.
// A golden eagle in layered feathers, each cut and shaded by a painted feather texture. Forward is -Z.
window.makeEagle=()=>{
const {T,V,scene}=G;
const col=(h: number)=>new T.Color(h),rand=(a: number,b: number)=>a+(b-a)*Math.random();
const hash=(n: number)=>{const x=Math.sin(n*127.1)*43758.5453;return x-Math.floor(x)};
const tex=(()=>{const W=1024,H=256,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),d=g!.createImageData(W,H),VH=224;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4;let k=1,a=1;if(y<VH){const t=x/W,s=y/(VH-1)*2-1,m=Math.abs(s),side=s>0?1:0;
   const p=Math.min(1,.30+Math.sqrt(t*5)*.7)*(t>.62?Math.sqrt(Math.max(0,1-((t-.62)/.38)**2.3)):1)*.96;
   const b=t-m*.16,n=Math.floor(b*150),fr=b*150-n;a=m<p-.05*hash(n+side*999)?1:0;
   const q=Math.floor(b*34);if(hash(q*3.7+side*51)<.13&&m>.42&&(b*34-q)<.16*(m-.4)/.6+.03)a=0;
   k=.80+.14*Math.sin(fr*Math.PI)+.14*(hash(n*1.3+side*77)-.5);k*=side?1:.88;k*=1-.22*Math.max(0,(m-p+.22)/.22);if(m<.035*(1-t)+.012)k=1.25}
  const v=Math.min(255,k*205);d.data[i]=v;d.data[i+1]=v;d.data[i+2]=v;d.data[i+3]=a*255}
 g!.putImageData(d,0,0);const x=new T.CanvasTexture(c);x.colorSpace=T.SRGBColorSpace;x.anisotropy=16;x.generateMipmaps=true;x.minFilter=T.LinearMipmapLinearFilter;return x})();
const SOLID=[.5,.04];
class Geo{declare p: number[];declare c: number[];declare i: number[];declare u: number[];constructor(){this.p=[];this.c=[];this.i=[];this.u=[]}
 // root o, direction d, across a, half width w. Roots are dark, as if shaded by the row above.
 feather(o: T.Vector3,d: T.Vector3,a: T.Vector3,len: number,w: number,c0: number,c1: number,{curl=.06,n=6,root=.30,cup=.16,bar=0}={}){const up=a.clone().cross(d).normalize();if(up.y<0)up.negate();const b=this.p.length/3,tone=rand(.76,1.2),flip=Math.random()<.5;
  for(let i=0;i<=n;i++){const t=i/n;for(const s of[-1,0,1]){const q=o.clone().addScaledVector(d,len*t).addScaledVector(a,s*w).addScaledVector(up,(s?-cup*w:0)-curl*len*t*t);this.p.push(q.x,q.y,q.z);
    const v=(flip?-s:s)*.5+.5;this.u.push(Math.min(.998,t+.001),1-(.004+v*.866));
    const k=col(c0).lerp(col(c1),t),m=tone*(root+(1-root)*Math.min(1,t*1.55))*(bar&&Math.sin(t*bar)>.35?.62:1);this.c.push(k.r*m,k.g*m,k.b*m)}}
  for(let i=0;i<n;i++)for(const s of[0,1]){const q=b+i*3+s;this.i.push(q,q+3,q+1,q+1,q+3,q+4)}}
 add(g: T.BufferGeometry,c: number | ((x: number,y: number,z: number)=>T.Color)){const b=this.p.length/3,p=g.attributes.position;for(let i=0;i<p.count;i++){this.p.push(p.getX(i),p.getY(i),p.getZ(i));this.u.push(...SOLID);const k=typeof c==='function'?c(p.getX(i),p.getY(i),p.getZ(i)):col(c);this.c.push(k.r,k.g,k.b)}for(const j of g.index!.array)this.i.push(b+j)}
 mesh(o={}){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));g.setAttribute('uv',new T.Float32BufferAttribute(this.u,2));g.setIndex(this.i);g.computeVertexNormals();const m=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,map:tex,alphaTest:.42,side:T.DoubleSide,roughness:.72,metalness:0,envMapIntensity:.7,...o}));m.frustumCulled=false;m.castShadow=true;return m}}
const root=new T.Group() as T.Group&Eagle,BK=0x0d0806,DK=0x1d110a,MD=0x352013,BR=0x4d311c,BF=0x7c5834,GO=0x9a6426,GL=0xc08a45;
// body: narrow at the neck, full at the shoulders, tapering into the tail
const prof=(t: number)=>.128*Math.pow(Math.sin(Math.PI*Math.min(1,.10+t*.86)),.62)*(1.08-.42*t)*(1-.72*Math.pow(Math.max(0,(t-.62)/.38),1.3)),L=.72,Z0=-.25;
{const g=new Geo(),geo=new T.SphereGeometry(1,24,24),p=geo.attributes.position;for(let i=0;i<p.count;i++){const t=(p.getY(i)+1)/2,r=prof(t)/Math.max(.05,Math.sqrt(1-p.getY(i)**2)+.02);p.setXYZ(i,p.getX(i)*r*.97,p.getZ(i)*r*.76,Z0+t*L)}g.add(geo,DK);
 const R=30,C=30;for(let k=R-1;k>=0;k--)for(let j=0;j<C;j++){const t=.01+k/R*.90,a=(j+(k%2)*.5+rand(-.14,.14))/C*6.283,r=prof(t),o=V(Math.cos(a)*r,Math.sin(a)*r*.78,Z0+t*L+rand(-.006,.006)),out=V(Math.cos(a),Math.sin(a),0),d=V(out.x*.13+rand(-.07,.07),out.y*.13+.02,1).normalize(),ac=V(-Math.sin(a),Math.cos(a),0);
  const f=t<.13?GO:t<.2?BR:MD,e=t<.10?GL:t<.2?GO:Math.random()<.22?BF:BR;g.feather(o,d,ac,lerpN(.055,.095,t),lerpN(.013,.024,t),f,e,{curl:.05,n:4,root:.38})}
 root.add(g.mesh())}
function lerpN(a: number,b: number,k: number){return a+(b-a)*Math.min(1,k*1.6)}
// head: long lanceolate golden hackles
const head=new T.Group();head.position.set(0,.035,-.285);root.add(head);
{const g=new Geo(),s=new T.SphereGeometry(.058,22,18);s.scale(.86,.84,1.26);s.translate(0,.010,-.062);g.add(s,0x6b4219);
 const nk=new T.CylinderGeometry(.056,.092,.17,20,3,true);nk.rotateX(-Math.PI/2);nk.scale(1,.9,1);nk.translate(0,-.014,.035);g.add(nk,0x5a3617);
 for(let k=17;k>=0;k--)for(let j=0;j<24;j++){const z=-.112+k*.0145,a=(j+(k%2)*.5+rand(-.2,.2))/24*6.283,q=Math.min(1,Math.max(0,(z+.06)/.19)),r=z<-.05?.052*Math.sqrt(Math.max(.1,1-((z+.062)/.076)**2)):.050+.036*q;if(z<-.075&&Math.sin(a)<.15)continue;
  g.feather(V(Math.cos(a)*r*.9,.008-.026*q+Math.sin(a)*r*.86,z),V(Math.cos(a)*.13+rand(-.09,.09),Math.sin(a)*.13,1).normalize(),V(-Math.sin(a),Math.cos(a),0),.05,.0068,0x7d4c1c,Math.random()<.4?0xd8a45c:0xb27a36,{curl:.04,n:3,root:.45})}
 head.add(g.mesh());
 const b=new Geo(),P=[],I=[],n=14,m=14;for(let i=0;i<=n;i++){const t=i/n,ang=t*1.5,z=-.122-.050*Math.sin(ang),y=.004-.046*(1-Math.cos(ang))*1.15,r=.022*Math.pow(1-t,.6)+.001;for(let j=0;j<=m;j++){const a=j/m*6.283;P.push(Math.cos(a)*r*.7,y+Math.sin(a)*r*Math.cos(ang*.7),z-Math.sin(a)*r*Math.sin(ang*.7))}}
 for(let i=0;i<n;i++)for(let j=0;j<m;j++){const q=i*(m+1)+j;I.push(q,q+1,q+m+1,q+1,q+m+2,q+m+1)}
 const bg=new T.BufferGeometry();bg.setAttribute('position',new T.Float32BufferAttribute(P,3));bg.setIndex(I);b.add(bg,(x: number,y: number,z: number)=>col(0xc98a16).lerp(col(0x15120f),Math.min(1,Math.max(0,(-z-.130)/.014))));head.add(b.mesh({roughness:.35}))}
// tail: a dozen broad feathers, faintly barred, with a dark end
const tail=new T.Group();tail.position.set(0,-.004,.37);root.add(tail);
{const g=new Geo();for(const i of[0,11,1,10,2,9,3,8,4,7,5,6]){const x=i-5.5,a=x/5.5*.40;g.feather(V(Math.sin(a)*.045,-.0025*Math.abs(x),0),V(Math.sin(a),0,Math.cos(a)),V(Math.cos(a),0,-Math.sin(a)),.36-.004*Math.abs(x),.036,0x57483a,BK,{curl:.05,n:16,root:.35,bar:26})}
 for(const [z,l,n,h,wd] of[[-.02,.17,9,.020,.034],[-.06,.15,9,.034,.042],[-.10,.14,9,.047,.050],[-.14,.13,9,.058,.056]])for(let i=0;i<n;i++){const a=(i/(n-1)*2-1)*.42;g.feather(V(Math.sin(a)/.41*wd,h-.75*h*(a/.42)**2,z),V(Math.sin(a),0,Math.cos(a)),V(Math.cos(a),0,-Math.sin(a)),l,.021,DK,BR,{n:5,curl:.12})}tail.add(g.mesh())}
// wings: humerus and forearm on one joint, the hand on another
const wings=[-1,1].map(s=>{const sh=new T.Group();sh.position.set(s*.070,.050,-.12);root.add(sh);const el=new T.Group();el.position.set(s*.52,0,0);sh.add(el);
 const bone=(g: Geo,a: T.Vector3,b: T.Vector3,r: number)=>{const c=new T.CylinderGeometry(r*.7,r,a.distanceTo(b),12,1);c.applyMatrix4(new T.Matrix4().compose(a.clone().lerp(b,.5),new T.Quaternion().setFromUnitVectors(V(0,1,0),b.clone().sub(a).normalize()),V(1,1,1)));g.add(c,MD)};
 const f=(g: Geo,x: number,z: number,y: number,a: number,len: number,w: number,c0: number,c1: number,o: {curl?:number;n?:number;root?:number;cup?:number;bar?:number})=>{a+=rand(-.035,.035);g.feather(V(s*x,y,z),V(s*Math.sin(a),0,Math.cos(a)),V(Math.cos(a),0,-s*Math.sin(a)),len*rand(.95,1.05),w,c0,c1,o)};
 const lead=(x: number)=>.045-.115*Math.sin(Math.min(1,x/.52)*1.75); // the leading edge runs forward to the wrist
 let g=new Geo();bone(g,V(0,0,lead(0)),V(s*.27,0,lead(.27)),.032);bone(g,V(s*.27,0,lead(.27)),V(s*.52,0,lead(.52)),.026);
 for(let i=0;i<17;i++){const x=.535-i*.0325;f(g,x,lead(x)+.075,-.006-i*.0005,.07+.12*(1-i/17),.36-.0035*i,.029,0x3a271a,BK,{curl:.05,n:14,bar:34,root:.45})}
 // coverts, long to short, each row shading the next
 const rows=[[.075,.21,.024,DK,BR],[.052,.165,.021,MD,BF],[.030,.125,.018,MD,0x8d683f],[.012,.095,.016,MD,BR],[-.003,.075,.014,DK,BR],[-.016,.060,.012,MD,BF],[-.027,.048,.011,DK,BR],[-.036,.038,.010,MD,GO]];
 rows.forEach(([z,l,w,a,b],r)=>{const n=Math.round(.56/(w*1.05));for(let i=0;i<n;i++){const x=.545-i*.56/(n-1);f(g,x,lead(x)+z+rand(-.006,.006),.004+r*.0048,.10,l,w,a,Math.random()<.25?BF:b,{curl:.09,n:4,root:.34})}});
 // scapulars cover the joint with the body
 for(let k=4;k>=0;k--)for(let i=0;i<6;i++)f(g,-.045+i*.030,.02+k*.040-.02,.032-k*.004-i*.0015,.06+.04*i,.12+.012*k,.021,MD,Math.random()<.35?BF:BR,{curl:.10,n:5,root:.36});
 sh.add(g.mesh());
 g=new Geo();const w0=lead(.52);bone(g,V(0,0,w0),V(s*.21,0,w0+.035),.021);
 for(let i=0;i<10;i++){const t=i/9,a=.20+1.10*Math.pow(t,.92);f(g,.02+.20*t,w0+.055-.02*t,-.003-i*.0012,a,.38+.20*Math.sin(.35+t*2.15),.0265-.0085*t,0x2a1a10,BK,{curl:-.13*t-.02,n:14,root:.5,cup:.10})}
 [[.055,.20,.021,DK,MD],[.034,.15,.018,DK,BR],[.014,.11,.016,MD,BR],[-.002,.08,.013,DK,BR],[-.014,.055,.011,MD,BF],[-.023,.04,.009,MD,GO]].forEach(([z,l,w,a,b],r)=>{const n=Math.round(.25/(w*.9));for(let i=0;i<n;i++){const t=i/(n-1);f(g,.225*t,w0+z+.034*t,.003+r*.0042,.16+.95*t,l,w,a,b,{curl:.08,n:4,root:.34})}});
 for(let i=0;i<3;i++)f(g,.015+.012*i,w0-.022,.030,.75+.12*i,.11,.010,DK,BK,{n:5});
 el.add(g.mesh());return{s,sh,el}});
scene.add(root);root.rotation.order='YXZ';
root.fly=(ph: number,amp: number,t: number)=>{const u=Math.sin(ph),v=Math.sin(ph-1.0);for(const {s,sh,el} of wings){sh.rotation.z=s*(.13+amp*.55*u);el.rotation.z=s*(-.07+amp*.50*v+.018*Math.sin(t*5+s));sh.rotation.x=amp*.16*Math.cos(ph)+.012*Math.sin(t*3.1+s);sh.rotation.y=s*amp*.10*Math.cos(ph);el.rotation.y=s*(-.05-amp*.12*Math.max(0,u));el.rotation.x=.03*Math.sin(t*6.1+s)}
 head.rotation.y=.16*Math.sin(t*1.5);head.rotation.x=-.04;tail.rotation.z=.10*Math.sin(t*2.3);tail.rotation.x=.04*Math.sin(t*3)};
return root};
