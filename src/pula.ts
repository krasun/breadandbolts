// Pula, abandoned in the middle of construction.
import * as T from 'three';
import {BAYS, COLUMNS, GALLERY, RIM, RZ, angle, courses, oval, wallTop} from './arena.ts';
import {pennant, vexillum} from './banners.ts';
import {solid} from './bodies.ts';
import {V, noise} from './core.ts';
import {coast} from './pula-coast.ts';
import {crane} from './monuments.ts';
import {LIGHT} from './light.ts';
import {Timber, coil, crate} from './wagons.ts';
import {indexed} from './weld.ts';
import {Masonry, aside, halfway, joinStill, lr, mark, skin} from './world.ts';
import type {Built, Part} from './world.ts';

const limestone = [0xd9cbb1, 0xe5d9c0, 0xcfc4b2, 0xd5c6ab, 0xe0d2b8].map(c => new T.Color(c));
const lime = () => limestone[Math.floor(lr(0, limestone.length))];
const wood = {c:0x805436, m:0, ro:0.86, w:0.16};
const scarlet = 0xa72419;
function add(scene: T.Scene, g: T.BufferGeometry, kind: string) {
  // The carpenters build loose triangles. Weld matching corners once, before the
  // worker hands the meshes to the renderer. The masonry already has indices.
  const mesh = new T.Mesh(indexed(g), skin(kind));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.userData.sheer = kind === 'awning';
  scene.add(mesh);
  return mesh;
}
export function sand(scene: T.Scene) {
  const g = new T.PlaneGeometry(116, 136, 48, 56).rotateX(-Math.PI/2);
  const p=g.attributes.position,count=p.count;
  // Roll the edge of the headland down into the sea.
  for(let i=0;i<count;i++){
    const x=p.getX(i),z=p.getZ(i);
    const edge=Math.hypot(x/54,z/64)+0.055*noise(x*0.2,z*0.2);
    if(edge>0.94)p.setY(i,-135*(edge-0.94));
  }
  g.computeVertexNormals();
  g.setAttribute('aOcc', new T.BufferAttribute(new Float32Array(count), 1));
  g.setAttribute('aCl', new T.BufferAttribute(new Float32Array(3*count), 3));
  const mesh = add(scene, g, 'rock') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
  mesh.castShadow = false;
  // There are no mountains beyond the shadow map.
  const rim = new T.DataTexture(new Uint16Array(256*256),256,256,T.RedFormat,T.HalfFloatType);
  rim.needsUpdate = true;
  return {ground:[mesh],rim};
}
// Shape a curved course. Neighbours share the same end planes, even at the ends of the oval.
function block(m: Masonry, a: number, b: number, y: number, h: number, from: number, to: number, shade=1, vis=63) {
  const worn=from>=-0.08 && h>0.3, bevel=worn?lr(0.025,0.042):Math.min(h*0.15,0.026);
  m.hexa(Array.from({length:8},(_,i)=>{
    const [x,z] = oval(i&1?b:a,i&4?from:to);
    return [x,i&2?y+h:y,z];
  }),{tint:lime(),b:bevel,chip:worn?1.08:0.54,out:bevel*0.43,ero:LIGHT?0:worn?0.039:0.009,
    shade:shade*lr(0.84,1.07),stain:worn?lr(0.26,0.64):0.32,floor:0,vis});
}
// The voussoirs are cut radially. The mason builds the haunch around them
// in horizontal beds, projecting the keystone and the last course of coping.
function arcade(m:Masonry,bay:number,out:number,h:number,gate=false,stopped=0) {
  const [x,z]=oval(bay-0.5,out),[u,v]=oval(bay+0.5,out);
  const span=Math.hypot(x-u,z-v), r=span*(gate?0.375:0.35), top=h-0.57, spring=top-r-0.6;
  const to=out+(gate?3:1.65);
  for(const side of [-1,1]) {
    const a=bay+side*r/span,at=bay+side*0.5;
    const n=gate?4:7;
    for(let i=0;i<n;i++) block(m,Math.min(a,at),Math.max(a,at),i*spring/n,spring/n,out,to,0.95);
    // A pair of neighbouring arches shares the projecting pilaster.
    const shared=stopped ? side===stopped : side<0&&spans.includes(bay-1);
    if(gate||!shared){
      block(m,at-0.097,at+0.097,0,0.3,out-0.38,to);
      block(m,at-0.084,at+0.084,0.3,0.13,out-0.32,out+0.2,0.79);
      const n=gate?2:4,step=(spring-0.75)/n;
      for(let i=0;i<n;i++)block(m,at-0.068,at+0.068,0.43+i*step,step,out-0.27,out+0.18,0.98);
      block(m,at-0.081,at+0.081,spring-0.32,0.16,out-0.34,out+0.13,0.69);
      block(m,at-0.117,at+0.117,spring-0.16,0.16,out-0.47,to,1.03);
    }
  }
  const n=gate?11:15;
  for(let j=0;j<n;j++){
    // On the working faces one side is a little further along than the other.
    if(stopped && (stopped>0?j>=3&&j<n-5:j>=5&&j<n-3))continue;
    const key=j===(n-1)/2;
    const points=Array.from({length:8},(_,i)=>{
      const a = Math.PI*((j+(i&1))/n-0.5), d = r+(i&2?0.53:0);
      const [x,z]=oval(bay+Math.sin(a)*d/span,i&4?out-(key?0.32:0.15):to);
      return [x,spring+Math.cos(a)*d,z];
    });
    m.hexa(points,{b:0.032,out:0.013,tint:lime(),floor:0,shade:key?1.15:lr(0.88,1.05),stain:0.34});
  }
  for(const side of [-1,1]){
    const n=gate?5:6, rows=stopped?side===stopped?3:2:n;
    const at=(y:number)=>Math.sqrt(Math.max(0,(r+0.52)**2-(y-spring)**2))/span;
    for(let i=0;i<rows;i++){
      const y=spring+i*(top-spring)/n,upper=spring+(i+1)*(top-spring)/n;
      const count=at(y)<0.18?2:1;
      for(let j=0;j<count;j++){
        const points=Array.from({length:8},(_,k)=>{
          const h=k&2?upper:y;
          const q=(j+(side>0?k&1:1-(k&1)))/count;
          const [x,z]=oval(bay+side*((1-q)*at(h)+q*0.5),k&4?out:to);
          return [x,h,z];
        });
        m.hexa(points,{b:0.034,out:0.014,chip:0.8,tint:lime(),floor:0,shade:lr(0.74,0.94),stain:0.56});
      }
    }
  }
  if(stopped)return;
  block(m,bay-0.5,bay+0.5,top,0.12,out-0.09,to,0.57);
  for(let i=0;i<3;i++){
    const u=bay-0.5+i/3;
    block(m,u,u+1/3,top+0.12,0.19,out-0.22,to,0.86);
    block(m,u,u+1/3,h-0.26,0.26,out-0.46,to+0.22);
  }
  // Projecting stones cast a band of shade under the cornice.
  if(!LIGHT){
    m.plain=true;
    for(let i=-5;i<=5;i++){
      const u=bay+i*0.09;
      block(m,u-0.022,u+0.022,top+0.13,0.18,out-0.38,out-0.2,0.9,47);
    }
    m.plain=false;
  }
}
// Only the eastern end has enough masonry to carry benches. Elsewhere there are
// isolated spans, piers waiting for a keystone, and open views down to the water.
const seats = (b:number) => (b>=7&&b<=10)||(b>=19&&b<=21)||(b>=25&&b<=26);
const spans = [2,3,7,8,9,10,15,16,19,20,21,25,26,27,43,44];
export function stands(scene: T.Scene) {
  aside(52,()=>{
    for(let sector=0;sector<8;sector++){
      const m = new Masonry();
      for(let j=0;j<6;j++) {
        const b = sector*6+j;
        if(!j) arcade(m,b,0,RIM,true);
        else {
          const a=b-0.5;
          // Offset headers and stretchers. Work has stopped at different
          // heights. A few heavy quoins are still proud of the face.
          for(let i=0;i<courses[b];i++) {
            const n=i%2?3:4;
            let lo=a;
            for(let j=1;j<=n;j++){
              const next=j===n?a+1:a+(j+lr(-0.18,0.18)-(n===4?0.36:0))/n;
              const face=lr(-0.075,0.024);
              const vis=LIGHT?63:32|16|(i===courses[b]-1?8:0)|(lo===a?1:0)|(j===n?2:0);
              block(m,lo,next,i*0.57,0.57,face,2.65,0.9,vis);
              if(!LIGHT&&lr()<0.13){
                const mid=(lo+next)/2;
                block(m,mid-0.035,mid+0.035,i*0.57+0.13,0.23,face-0.16,face+0.02,0.82);
              }
              lo=next;
            }
          }
          if(seats(b)){
            block(m,a,a+1,wallTop(b)-0.27,0.1,-0.12,0.15,0.67);
            block(m,a,a+1,wallTop(b)-0.17,0.17,-0.24,0.32);
          }
        }
        if(seats(b)){
          // Broad limestone tiers flank an aisle of half-height steps.
          const aisle=b===8||b===20||b===25;
          for(let i=0;i<5;i++) {
            const y=wallTop(b)+0.44*i, out=2.45+i*0.83;
            m.plain=true;
            block(m,b-0.5,b+0.5,0,y+0.44,out,out+0.85,0.79,43);
            m.plain=LIGHT;
            for(let j=0;j<4;j++){
              const a=b-0.5+j*0.25;
              block(m,a,a+0.25,y,0.44,out-0.08,out+0.8,0.91,43);
            }
            if(aisle)block(m,b-0.114,b+0.114,y,0.22,out-0.48,out,0.95,43);
          }
        }
        if(spans.includes(b)) arcade(m,b,8,7.8);
        else if([4,14,17,28,45].includes(b))arcade(m,b,8,7.8,false,spans.includes(b+1)?1:-1);
        else if(spans.includes(b-1)||spans.includes(b+1)) {
          const at=b+(spans.includes(b-1)?-0.5:0.5),n=2+(b*7)%5;
          for(let i=0;i<n;i++)block(m,at-0.14,at+0.14,i*0.69,0.69,7.8,9.7);
        }
      }
      add(scene,m.geometry(),'stone');
    }
  });
}
function scaffold(k:Timber,b:number) {
  const at=(x:number,y:number,d:number)=>{const [u,v]=oval(b+x,d);return [u,y,v]};
  const levels=b%2?2:3;
  // Curved timber centring under the unfinished arches. The radial struts
  // carry the voussoirs until the last stone locks the two flanks together.
  if(b!==34) {
    const u=oval(b-0.5,8),v=oval(b+0.5,8);
    const r=Math.hypot(u[0]-v[0],u[1]-v[1])*0.35,spring=6.63-r;
    const foot=at(0,spring,8.3), dark={...wood,c:0x583c26};
    const hoop=(i:number)=>at(Math.sin(i*Math.PI/12)*0.337,spring+Math.cos(i*Math.PI/12)*(r-0.11),8.3);
    k.bar(hoop(-6),hoop(6),0.125,dark);
    for(let i=-6;i<6;i++){
      k.bar(hoop(i),hoop(i+1),0.128,dark,6);
      if(i%2===0&&i!==-6)k.bar(foot,hoop(i),0.075,wood,5);
    }
    for(const u of [-0.29,0,0.29]) k.bar(at(u,0,8.3),at(u,spring,8.3),0.107,dark,6);
  }
  for(let j=0;j<=2;j++){
    const u=j*0.65-0.65;
    for(const d of [4,5.8])k.bar(at(u,0,d),at(u,levels*2.05+lr(0.4,1.6),d),0.108,{...wood,c:j%2?0x5e402a:0x735436,r2:0.073});
    for(let i=1;i<=levels;i++){
      const y=i*2.05;
      k.bar(at(u,y-0.15,3.7),at(u,y-0.15,6.1),0.09,wood);
      if(!LIGHT)coil(k,at(u,y-0.29,4),at(u,y-0.05,4),0.146,0.032,3,{c:0xbaa37b},6,3);
      if(!j)continue;
      if(i===levels){
        k.bar(at(u-0.68,y+0.66,4),at(u+0.05,y+0.59,4),0.047,wood);
        if(j===1 && b%2){
          const rope={c:0x9b845a,m:0,w:0.115};
          k.tube([at(u-0.49,y+0.64,4),at(u-0.47,y-0.84,3.82),at(u-0.31,y-1.16,3.77),at(u-0.23,y+0.62,4)],0.032,rope,10);
        }
      }
      const from=at(u-0.65,y-2.05,4),to=at(u,y,4);
      k.bar(from,to,0.083,{...wood,c:0x65432a});
      k.bar([from[0],y,from[2]],[to[0],y-2.05,to[2]],0.068,wood);
      for(let p=0;p<5;p++){
        const d=4.08+p*0.4;
        const a=at(u-0.7,y,d),z=at(u+0.05,y,d);
        k.add(new T.BoxGeometry(Math.hypot(z[0]-a[0],z[2]-a[2])+lr(-0.16,0.31),0.14,0.385),
          {...wood,p:at(u-0.325,y,d),r:[0,-Math.atan2(z[2]-a[2],z[0]-a[0]),0],c:p%2?0x91623e:0x795138});
      }
    }
  }
  // The top of a ladder projects a little above the working platform.
  const h=levels*2.05+0.84;
  for(const x of [-0.07,0.07])k.bar(at(x,0,2.8),at(x,h,4),0.054,wood);
  for(let y=0.28;y<h;y+=0.34)k.bar(at(-0.07,y,2.8+y*1.2/h),at(0.07,y,2.8+y*1.2/h),0.044,wood);
  const mast=at(0.65,h+1.15,4);
  k.bar(at(0.65,h-1,4),mast,0.05,wood);
  pennant(k,mast,{c:scarlet,l:2.6});
}
function carpentry(scene:T.Scene) {
  const still:[T.BufferGeometry,T.Matrix4][]=[];
  const platform=new Timber();
  for(const b of [2,11,22,29,40.2]){
    const [x,z]=oval(b,6.1);
    // A treadwheel above the north wall, on a temporary lifting platform.
    const raised=b===2;
    if(raised){
      for(const s of [-1,1]){
        const [u,v]=oval(b+s*0.56,3.7),[a,c]=oval(b+s*0.56,8.1);
        platform.bar([u,0,v],[u,3.5,v],0.19,wood);
        platform.bar([a,0,c],[a,3.5,c],0.19,wood);
        platform.bar([u,0,v],[a,3.4,c],0.15,wood);
        platform.bar([u,3.3,v],[a,3.3,c],0.18,wood);
      }
      const [left,near]=oval(b-0.56,3.7),[right,far]=oval(b+0.56,3.7);
      for(const side of [-1,1]){
        const x=side<0?left:right,z=side<0?near:far;
        const u=side<0?right:left,v=side<0?far:near;
        platform.bar([x,0.4,z],[u,3.36,v],0.112,wood);
        if(!LIGHT)coil(platform,[x,2.94,z],[x,3.4,z],0.218,0.048,4);
      }
      for(let i=0;i<11;i++){
        const [u,v]=oval(b,3.6+i*0.43);
        platform.box(7.55,0.22,0.42,{...wood,p:[u,3.59,v],r:[0,-angle(b),0]});
      }
    }
    crane(still,x,raised?3.7:0,z,-angle(b)+(b>30?-0.85:raised?1.09:0.62));
  }
  add(scene,platform.done(),'timber');
  scene.add(joinStill(still));
  for(let sector=0;sector<8;sector++) {
    const k=new Timber(), m=new Masonry();
    for(let j=0;j<6;j++){
      const b=sector*6+j, a=angle(b);
      if([4,14,17,28,34,45].includes(b))scaffold(k,b);
      if(seats(b))for(let i=0;i<5;i++){
        const out=2.71+i*0.83, y=wallTop(b)+0.44*(i+1);
        const gap=b===8||b===20||b===25?0.135:0.013;
        for(const s of [-1,1]){
          if(i>2&&((b+i)*3+s)%7===0)continue;
          const [x,z]=oval(b+s*gap,out),[u,v]=oval(b+s*0.486,out);
          const w=Math.hypot(x-u,z-v);
          const c=[0x885737,0x68452e,0x583b2a,0x955d33][(b+i*3+s)%4];
          k.add(new T.BoxGeometry(w,0.12,0.5),{p:[(x+u)/2,y+0.056,(z+v)/2],r:[0,-Math.atan2(v-z,u-x),0],...wood,c});
        }
      }
      if(!j){
        const [x,z]=oval(b,5);
        if(b){
          // Binding timbers and broad, dark boards still close the passage.
          for(let i=-5;i<=5;i++) k.add(new T.BoxGeometry(0.56,4.34,0.27),
            {p:[x+i*0.57*Math.cos(a),2,z+i*0.57*Math.sin(a)],r:[0,-a,0],...wood,c:i%2?0x211610:0x281b10});
          for(const y of [0.48,2.54])k.box(5.7,0.19,0.21,{...wood,c:0x392319,p:[x-0.19*Math.sin(a),y,z+0.19*Math.cos(a)],r:[0,-a,0]});
        }
        k.box(5.6,0.4,4,{p:[x,4.1,z],r:[0,-a,0],...wood});
        if(b===24)continue;
        for(const s of [-1,1]){
          const c=(b+s+BAYS)%BAYS,[u,v]=oval(b+s*0.72,0.34);
          const north=!b;
          vexillum(k,{at:[u,wallTop(c),v],ry:-a,tall:north?5.6:3.45,w:north?1.95:1.22,h:north?3.6:2.1,mark:sector%2?'wreath':'eagle',r:0.065,discs:2});
        }
      }else if(!seats(b)&&j%2){
        // Ashlar left on the coping, planks on the workmen's side.
        for(let i=0;i<(b%4===1?5:2);i++){
          const [x,z]=oval(b+(i%3-1)*0.26+(i>2?0.1:0),0.96);
          m.box(1.22,0.54,1.05,{p:[x,wallTop(b)+0.26+(i>2?0.54:0),z],r:[0,-a+lr(-0.12,0.12),0],tint:lime(),rough:0.02});
        }
        for(let i=0;i<6;i++){
          const [x,z]=oval(b,3.34+i%2*0.36);
          k.add(new T.BoxGeometry(4.3,0.19,0.34),{p:[x,0.095+Math.floor(i/2)*0.19,z],r:[0,-a+lr(-0.09,0.09),0],...wood});
        }
      }
    }
    add(scene,k.done(),'awning');
    add(scene,m.geometry(),'stone');
  }
}
function furniture(scene:T.Scene) {
  const m=new Masonry(), k=new Timber();
  const rope={c:0xb3986f,m:0,w:0.115};
  for(const {x,z,r,top} of COLUMNS){
    solid({x,z,r,top});
    // Each drum came off the same shaft. Cut twenty concave flutes through
    // the assembled column, so the arrises run straight across its joints.
    const tint=lime(),broken=top<2, foot={rows:1,seg:32,cap:false,tint};
    m.drum(1.18,1.15,0.22,{p:[x,0,z],tint,rows:1});
    m.drum(1.10,0.98,0.15,{p:[x,0.22,z],...foot,shade:0.63});
    m.drum(1.04,0.96,0.15,{p:[x,0.37,z],...foot});
    const n=broken?1:2, h=(top-0.52-(broken?0:0.48))/n;
    const start=m.P.length;
    for(let i=0;i<n;i++)m.drum(0.946-i*0.02,0.926-i*0.02,h,
      {p:[x,0.52+i*h,z],tint,seg:100,cap:broken,shade:lr(0.91,1.03)});
    for(let i=start;i<m.P.length;i+=3){
      const u=m.P[i]-x,v=m.P[i+2]-z,d=Math.hypot(u,v),y=m.P[i+1];
      if(broken && y>0.98)m.P[i+1]-=Math.max(0,0.22*u-0.1*v+noise(u*3,v*3)*0.13);
      if(d<0.7)continue;
      // In light mode a single drum has only ten sides. Edge shading
      // carries the worn profile there, with no additional geometry.
      const ph=Math.atan2(v,u)*(LIGHT?5:20),cut=0.033*(1-Math.cos(ph)),slope=0.66*Math.sin(ph);
      m.P[i]-=u*cut;m.P[i+2]-=v*cut;
      if(Math.abs(m.N[i+1])<0.8){
        m.N[i]=(u-v*slope)/d;m.N[i+2]=(v+u*slope)/d;
        for(let c=0;c<3;c++)m.C[i+c]*=1-cut*2.7;
      }
    }
    if(!broken){
      // A fillet and a flared echinus beneath the abacus.
      m.drum(0.92,0.92,0.09,{p:[x,top-0.48,z],...foot,shade:0.65});
      m.drum(0.89,1.035,0.19,{p:[x,top-0.39,z],...foot});
      m.drum(1.04,1.04,0.095,{p:[x,top-0.20,z],...foot,shade:0.75});
      m.box(2.14,0.25,2.14,{p:[x,top,z],r:[0,lr(-0.038,0.038),0],rough:0.02,tint,stain:0.55});
      if(x*z<0){
        // Packing boards keep the slings from crushing a newly cut edge.
        for(let j=0;j<6;j++){
          const a=j*Math.PI/3;
          k.box(0.19,0.62,0.082,{p:[x+Math.sin(a)*0.975,1.25,z+Math.cos(a)*0.975],r:[0,a,0.06],...wood});
        }
        // A six-sided helix would cut right through the shaft in light mode.
        if(LIGHT){
          for(const y of [1.12,1.25,1.38])k.tor(1.008,0.06,{...rope,p:[x,y,z],r:[Math.PI/2,0,0]},18);
        }else coil(k,[x,1.1,z],[x,1.41,z],1.005,0.04,4,rope,28,5);
        k.tube([[x-0.31,1.36,z+0.96],[x-0.13,1.39,z+1.07],[x-0.19,1.12,z+1.05],[x+0.04,0.89,z+1.02],[x+0.26,0.23,z+1.16],[x+0.5,0.034,z+1.31],[x+0.84,0.025,z+1.25]],0.034,rope,20);
      }
      for(let i=0;i<4;i++){
        const s=Math.sign(x),a=lr(-0.64,0.64);
        k.box(lr(1.2,2.9),0.08,lr(0.13,0.31),{...wood,p:[x+s*(1.7+i*0.35),0.025+i*0.016,z-0.8+i*0.43],r:[0,a,0]});
      }
    }
    // Small chips need a broken outline but no extra bevel faces.
    m.plain=true;
    for(let i=0;i<(LIGHT?12:24);i++){
      const a=lr(0,Math.PI*2),d=lr(1.2,3.15),s=lr(0.04,0.19);
      m.box(s*1.5,s,s,{p:[x+d*Math.cos(a),0.012,z+d*Math.sin(a)],r:[lr(),a,lr()],rough:s*0.25,tint:lime()});
    }
    m.plain=LIGHT;
  }
  // Chips from the stonecutters and loose boards around the edge. Keep the track clear.
  m.plain=true;
  for(let b=1;b<BAYS;b++){
    if(b%6===0)continue;
    const [x,z]=oval(b,-0.56);
    if(b%3===1)for(let j=0;j<3;j++){
      k.add(new T.BoxGeometry(3.5,0.18,0.27),{...wood,p:[x,j*0.17+0.08,z],r:[0,-angle(b)+lr(-0.14,0.14),0]});
    }
    for(let j=0;j<(LIGHT?3:10);j++){
      const [u,v]=oval(b+lr(-0.45,0.45),lr(-4,0)),s=lr(0.035,0.24);
      m.box(s*1.7,s,s,{p:[u,0.015,v],r:[lr(),lr(0,6),lr()],rough:s*0.28,tint:lime()});
    }
  }
  // The gallery projects clear of the benches, so even a low shot clears the front edge.
  const {y,z}=GALLERY;
  for(let i=0;i<20;i++)k.box(lr(9.96,10.23),0.18,0.39,{p:[0,y-0.09,z-1+i*0.4],...wood,c:[0x8e6040,0x70523c,0x70452a,0x976d46][i%4]});
  for(const x of [-4.7,-2.4,2.4,4.7]){
    // Splayed braces run all the way back to the masonry.
    k.bar([x,0,RZ+0.4],[x,y,RZ+0.4],0.19,wood);
    k.bar([x,0,z+6],[x,y,z+6],0.18,wood);
    if(!LIGHT)coil(k,[x,y-0.95,RZ+0.4],[x,y-0.54,RZ+0.4],0.209,0.045,4,rope);
    k.bar([x,1,z+6],[x,y-0.25,z+2.5],0.14,wood);
    k.bar([x,RIM+1,RZ+0.4],[x,y-0.25,z-0.8],0.16,wood);
    k.box(0.32,0.35,8.2,{p:[x,y-0.3,z+2.7],...wood});
  }
  // Cross-braced timber fascia beneath the shooting edge, held with iron dogs.
  for(const h of [0.54,1.24])k.box(10.14,0.2,0.26,{p:[0,y-h,z-0.86],...wood,c:0x543923});
  for(let i=0;i<=8;i++){
    const x=-4.8+i*1.2;
    k.box(0.17,0.94,0.18,{p:[x,y-0.89,z-1],...wood,c:0x5d422e});
    if(!LIGHT)for(const h of [0.54,1.24])k.bar([x,y-h,z-1.08],[x,y-h,z-1.12],0.06,{c:0x473a2d,m:0.62},6);
    if(i)for(const s of [-1,1])k.bar([x-1.2,y-0.89+s*0.31,z-0.86+s*0.05],[x,y-0.89-s*0.31,z-0.86+s*0.05],0.062,wood,5);
  }
  for(const s of [-1,1]){
    k.bar([s*4.6,y-0.4,z-0.77],[s*4.6,1.82,z+1.91],0.17,wood);
    k.bar([s*4.8,y-0.05,z-0.65],[s*4.8,y+1.04,z-0.65],0.11,wood);
    k.bar([s*4.8,y,z+6.65],[s*4.8,y+1.35,z+6.65],0.11,wood);
    k.tube([[s*4.8,y+0.91,z-0.65],[s*4.8,y+0.61,z+2.6],[s*4.8,y+1.05,z+6.65]],0.047,rope,12);
    k.bar([s*4.8,y+1.05,z+6.65],[0,y+1.05,z+6.65],0.08,wood);
    if(!LIGHT)coil(k,[s*4.8,y+0.74,z-0.65],[s*4.8,y+0.98,z-0.65],0.124,0.034,3,rope);
    vexillum(k,{at:[s*4.8,y,z],tall:4.8,w:1.3,h:2.3,r:0.055,mark:'eagle',discs:2});
    crate(k,1.3,1,1.25,[s*3,y+0.5,z+4],s*0.2,1);
  }
  add(scene,m.geometry(),'stone');
  add(scene,k.done(),'awning');
}
export function buildArena(scene:T.Scene,part?:Part): Built {
  if(part)mark(scene,'ground');
  const floor = part?{ground:[],rim:new T.DataTexture()}:sand(scene);
  if(part)mark(scene,'batch');
  else stands(scene);
  halfway.run();
  aside(17,()=>{carpentry(scene); furniture(scene)});
  aside(103,()=>coast(scene));
  return {...floor,cover:[],brazier:V(),mine:V(),solid:COLUMNS};
}
