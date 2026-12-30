// Moving pieces at Pula. The carpenters, harness and bronze share the caravan's materials.
import * as T from 'three';
import {PEN, RZ, TRAPS} from './arena.ts';
import {V, clamp, hullMat, noise, sstep} from './core.ts';
import {net, sdf} from './human.ts';
import {LIGHT} from './light.ts';
import {Timber, coil, cord, hue, nail, ox, paint, sheet, sway, wheel} from './wagons.ts';
import {indexed} from './weld.ts';

const red={c:0xae2216,m:0,w:0.1}, gold={c:0xffc24d,m:0.52,ro:0.32,w:0.18};
const wood={c:0x62422a,m:0,w:0.16};
function part(k:Timber){
  const mesh=new T.Mesh(indexed(k.done()),hullMat({side:T.DoubleSide}));
  mesh.castShadow=mesh.receiveShadow=true;
  return mesh;
}
const bronze={c:0xb58443,m:0.82,ro:0.39,w:0.2}, iron={c:0x463932,m:0.74,ro:0.5,w:0.28};
// A painted buckler on each release. The polished bead catches the light even
// from the back of the arena. Leave the ochre ring clear from every perch.
function latch(k:Timber,y:number,z:number){
  const r=[Math.PI/2,0,0];
  k.lathe([[0,-0.08],[0.5,-0.08],[0.58,-0.047],[0.58,0.04],[0.49,0.08],[0.13,0.12],[0,0.14]],{...red,c:0x8c160e,p:[0,y,z],r},32);
  k.tor(0.572,0.033,{...bronze,p:[0,y,z+0.025]},24);
  k.tor(0.492,0.081,{...gold,e:0.36,p:[0,y,z+0.081]},36);
  k.tor(0.403,0.018,{...bronze,p:[0,y,z+0.098]},32);
  k.lathe([[0.198,0.107],[0.198,0.133],[0.156,0.146],[0.14,0.212],[0.107,0.25],[0.054,0.27],[0,0.274]],{...gold,m:0.84,e:0.145,p:[0,y,z],r},24);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,c=Math.cos(a),s=Math.sin(a);
    k.ball(0.023,{...gold,p:[0.49*c,y+0.49*s,z+0.155]},5);
    if(!LIGHT)k.add(new T.ConeGeometry(0.033,0.163,4),{...bronze,p:[c*0.274,y+s*0.274,z+0.107],r:[0,0,a-Math.PI/2],s:[1,1,0.38]});
  }
}

// Six lengths of dyed linen sewn along the slope. The weight of the cloth
// falls between the spars. Folds radiate from the ties at the ends.
function linen(k:Timber,seed:number){
  const roof=(u:number,v:number)=>{
    const a=Math.sin(v*Math.PI),b=Math.sin(u*Math.PI);
    const crease=0.11*Math.cos(12*Math.PI*u+0.7*Math.sin(7*v+seed)) + 0.04*Math.sin(u*67+v*7);
    const sag=0.29*b+0.21*noise(u*3+seed,v*4)+crease;
    return [9.98*(u-0.5),6.96-2.23*v-a*sag*sstep(0,0.089,Math.min(u,1-u)),10*v-5];
  };
  const fade=hue(0xb48460),rust=hue(0x59180d),ink=hue(0xd9ad5a);
  k.add(sheet(roof,60,12),{...red,w:0.121,ro:1});
  paint(k,(c,x,_,z)=>{
    const u=x/9.98+0.5,selvage=Math.abs(u*6-Math.round(u*6));
    const dust=noise(x*1.1+seed,z*0.8);
    c.lerp(fade,0.26*sstep(0.5,0.85,dust)).lerp(rust,0.28*noise(x*2,z*0.7));
    c.multiplyScalar(selvage<0.025?0.59:0.77+0.37*dust);
  });
  sway(k,(x,_,z)=>0.046*Math.max(0,Math.cos(z*Math.PI/10))*Math.cos(x*Math.PI/10));
  // An apron turned over the front spar, slit at its seams. The central opening
  // gives the iron bridle and release clear room. Dye the border in the weave.
  for(const s of [-1,1])for(let i=0;i<3;i++){
    const a=seed+3*i+s,w=1.485;
    const rag=(u:number,v:number)=>{
      const t=0.55+i*w+u*(w-0.015),b=Math.sin(u*Math.PI),flap=Math.sin(17*u+a+2*v);
      const tear=0.46*Math.max(0,1-13*Math.abs(u-noise(a,7)))*v**3;
      const length=0.45+0.36*b+0.20*noise(a,4)+0.12*noise(a,u*45)-tear;
      return [s*(t+0.025*v*flap),4.73-v*length,5.01+0.137*Math.min(1,v*7)+0.12*v*flap];
    };
    // One grid, with the two ochre bands following the same folds as the red.
    const points:number[][]=[];
    const grid=sheet((u,v)=>{points.push([u,v]);return rag(u,v)},21,10),index=grid.index!;
    k.add(grid,{...red,w:0.121,ro:1});
    const {position,color,aMat}=k.g.at(-1)!.attributes,c=new T.Color();
    for(let j=0;j<position.count;j++){
      const [u,v]=points[index.getX(j)];
      const shade=noise(a+u*4,v*2);
      c.set(i%2?0x9d2016:0xa92517).lerp(fade,shade*shade*0.3);
      if(Math.abs(v-0.7)<0.055||Math.abs(v-0.9)<0.025)c.copy(ink);
      c.multiplyScalar((0.76+0.35*shade)*(u===0||u===1||v===1?0.52:1));
      color.setXYZ(j,c.r,c.g,c.b);
      aMat.setZ(j,-0.5-0.105*v*v);
    }
    if(!LIGHT)for(let j=0;j<8;j++){
      const [x,y,z]=rag(Math.round((j+0.5)*21/8)/21,1);
      k.bar([x,y+0.025,z],[x+s*0.013,y-0.03-0.11*noise(j,a),z],0.009,{c:0xab7753,m:0,w:0.12,r2:0.004},3);
      const cloth=k.g.at(-1)!.attributes.aMat;
      for(let t=0;t<cloth.count;t++)cloth.setZ(t,-0.605);
    }
  }
}
function awning(scene:T.Scene,x:number,z:number,yaw:number) {
  const posts=new Timber(),k=new Timber();
  linen(k,x+z);
  for(const s of [-1,1]){
    const u=s*5.1,front=[u,4.62,5];
    posts.bar([u,0,-5.1],[u,7.42,-5.1],0.18,{...wood,r2:0.132},9);
    posts.bar([u,3,-5.1],[u,6.84,-1.3],0.115,wood);
    posts.bar([u,6.84,-5.47],[u,6.84,-0.87],0.143,wood,9);
    posts.bar([u,5.09,-5.1],[s*3.22,6.84,-5],0.102,wood);
    for(const y of [3.14,6.57,7.12])coil(posts,[u,y,-5.1],[u,y+0.17,-5.1],0.174,0.027,4,{},6,3);
    coil(posts,[u,6.84,-1.68],[u,6.84,-1.41],0.15,0.027,5,{},6,3);
    // A sheave in its block with both falls running down to the yard.
    posts.cyl(0.205,0.205,0.15,{...wood,p:[u,6.61,-1.11],r:[0,0,Math.PI/2]},10);
    for(const e of [-1,1]){
      posts.bar([u+e*0.083,6.88,-1.13],[u+e*0.083,6.54,-1.13],0.061,iron);
      posts.ball(0.061,{...bronze,p:[u+e*0.14,6.61,-1.11]},7);
      cord(k,[[u,6.61+e*0.16,-1.06],front],0.026,{},1,5);
    }
    // A light spar on each side holds the yard clear of the wall.
    k.bar([u,6.84,-5],front,0.116,{...wood,r2:0.106},8);
    for(const t of [0.12,0.48,0.86]){
      const y=6.84-2.22*t,z=10*t-5;
      coil(k,[u,y,z],[u,y-0.034,z+0.16],0.123,0.026,3,{},6,3);
    }
    // Loose tails hang off each cleat and twist in the wind.
    cord(k,[[u,7.31,-5.1],[u,5.92,-0.15],front],0.035,{},12,5);
    posts.bar([u,3.8,-5.02],[u,3.8,-4.49],0.061,wood);
    cord(posts,[[u,6.65,-1.16],[u,5.12,-3.09],[u,3.76,-4.69]],0.027,{},6,5);
    coil(posts,[u,3.8,-4.82],[u,3.8,-4.6],0.107,0.026,4,{},6,3);
    cord(posts,[[u,3.77,-4.62],[u,3.27,-4.56],[u+0.12*s,2.57,-4.68]],0.027);
    sway(posts,(_,y)=>0.08*clamp(3.77-y));
    coil(k,[s*4.91,4.62,5],[s*5.13,4.62,5],0.13,0.026,5,{},6,3);
    k.bar([s*5.17,4.62,5],[s*5.32,4.62,5],0.145,bronze);
    cord(k,[[s*1.53,4.62,5.12],[s*0.29,4.02,5.04]],0.035,{},1);
    if(!LIGHT)for(let j=1;j<=8;j++){
      const pin=s*j*0.55;
      k.add(new T.TorusGeometry(0.146,0.022,3,8),{p:[pin,4.62,5],r:[0,Math.PI/2,0],c:0xa58556,m:0,w:0.12});
    }
  }
  k.bar([-5.25,4.62,5],[5.25,4.62,5],0.115,wood,9);
  posts.bar([-5.25,6.84,-5],[5.25,6.84,-5],0.135,wood);
  coil(k,[-0.16,4.62,5],[0.16,4.62,5],0.14,0.034,5,{},7,3);
  k.tor(0.15,0.038,{...iron,p:[0,4.36,5]},12);
  latch(k,3.72,5);
  const roof=part(k),frame=part(posts);
  for(const mesh of [roof,frame]){
    mesh.position.set(x,0,z);
    mesh.rotation.y=yaw;
    scene.add(mesh);
  }
  return {mesh:roof,ring:V(x+5*Math.sin(yaw),3.72,z+5*Math.cos(yaw)),time:-1};
}
function pen(scene:T.Scene){
  const k=new Timber();
  for(let i=-5;i<=5;i++){
    const x=i*0.4;
    const h=3.36+0.18*noise(i*3,0);
    k.box(0.145,h,0.16,{...wood,p:[x,h*0.5,0],c:[0x654933,0x77583c,0x57402c][Math.abs(i)%3]});
    k.bar([x,0.03,0],[x,0.4,0],0.132,{...iron,r2:0.123},4);
  }
  for(const s of [-1,1]){
    k.bar([s*0.52,2.6,0.111],[s*1.96,0.38,0.111],0.065,wood);
    k.box(0.19,3.51,0.21,{...wood,p:[s*2.17,1.75,0]});
    k.box(0.093,2.98,0.078,{...iron,p:[s*1.62,1.78,0.206]});
  }
  for(const y of [0.31,2.61,3.19]){
    k.box(4.51,0.17,0.145,{...wood,p:[0,y,0.146],c:0x745137});
    for(const s of [-1,1]){
      k.box(0.77,0.125,0.052,{...iron,p:[s*1.83,y,0.233]});
      coil(k,[s*1.93,y,0.05],[s*2.08,y,0.05],0.19,0.026,4,{},7,3);
    }
    for(let j=-5;j<=5;j++)nail(k,[j*0.4,y,Math.abs(j)>3?0.255:0.22],[0,0,1],0.034);
  }
  latch(k,2.61,0.25);
  const mesh=part(k);
  mesh.position.set(PEN[0],0,PEN[1]);
  mesh.rotation.y=Math.PI/2;
  scene.add(mesh);
  return {mesh,ring:V(PEN[0]+0.23,2.61,PEN[1]),time:-1};
}
// A pair of bays. A broad chest and haunch support the narrower barrel.
// Set the hocks back behind the stifles and tuck the pasterns under the cannons.
function horse() {
  const {ell,cone,sm}=sdf;
  const g=net((x,y,z)=>{
    const u=Math.abs(x);
    let d=ell(x,y,z,0,1.195,0.04,0.316,0.394,0.872);
    d=sm(d,ell(x,y,z,0,1.287,-0.643,0.332,0.372,0.364),0.14);
    d=sm(d,ell(x,y,z,0,1.27,0.564,0.321,0.407,0.355),0.11);
    d=sm(d,cone(x,y,z,[0,1.41,0.48],[0,1.954,0.874],0.279,0.156),0.12);
    d=sm(d,ell(x,y,z,0,1.72,0.757,0.199,0.31,0.222),0.071);
    d=sm(d,ell(x,y,z,0,1.922,1.031,0.155,0.215,0.194),0.09);
    d=sm(d,cone(x,y,z,[0,1.971,1.117],[0,1.665,1.392],0.136,0.104),0.028);
    d=sm(d,ell(x,y,z,0,1.646,1.395,0.113,0.112,0.134),0.04);
    d=sm(d,ell(u,y,z,0.203,1.174,-0.64,0.163,0.349,0.25),0.085);
    d=sm(d,cone(u,y,z,[0.192,1.206,-0.63],[0.205,0.849,-0.444],0.161,0.092),0.081);
    d=sm(d,cone(u,y,z,[0.205,0.849,-0.444],[0.212,0.56,-0.787],0.101,0.066),0.053);
    d=sm(d,cone(u,y,z,[0.203,1.29,0.627],[0.205,0.853,0.515],0.141,0.099),0.093);
    d=sm(d,cone(u,y,z,[0.205,0.853,0.515],[0.215,0.52,0.644],0.084,0.057),0.038);
    for(const s of [-1,1]){
      const knee=[0.215,s>0?0.523:0.56,s>0?0.644:-0.79],fetlock=[0.216,0.19,s*0.66-0.068];
      d=sm(d,cone(u,y,z,knee,fetlock,0.053,0.044),0.035);
      d=sm(d,cone(u,y,z,fetlock,[0.216,0.069,s*0.66],0.052,0.049),0.021);
    }
    return d;
  },[-0.45,-0.06,-1.08],[0.45,2.28,1.59],LIGHT?0.056:0.035,true);
  const k=new Timber(),mane={c:0x251913,m:0,w:0.13},leather={c:0x432119,m:0,w:0.13};
  k.add(g,{c:0x844528,m:0,w:0.13});
  const soot=hue(0x211616),pale=hue(0xe2ca9d);
  paint(k,(c,x,y,z)=>{
    const a=noise(8*x+9*y,6*z);
    c.multiplyScalar(0.68+a*0.31+0.35*noise(y*2,z*2));
    c.lerp(soot,Math.max(sstep(0.74,0.36,y),sstep(1.27,1.48,z)));
    const forehead=1.38-(y-1.8)*0.8;
    if(z>forehead)c.lerp(pale,sstep(0.063,0.027,Math.abs(x+0.02*a-0.01))*sstep(1.68,1.9,y));
    if(x>0)c.lerp(pale,sstep(0.34,0.195,y+0.07*a));
  });
  for(const s of [-1,1]){
    for(const end of [-1,1])k.cyl(0.063,0.074,0.1,{...mane,p:[0.216*s,0.055,end*0.66+0.021],r:[-0.22,0,0],s:[1,1,1.26]},9);
    k.ball(1,{...mane,p:[s*0.101,2.134,0.945],s:[0.041,0.145,0.046],r:[-0.17,0,-s*0.38]},9);
    k.ball(1,{...leather,p:[s*0.104,2.153,0.959],s:[0.028,0.099,0.038],r:[-0.17,0,-s*0.38]},8);
    k.ball(0.033,{c:0x120d0c,m:0,ro:0.22,p:[s*0.138,1.99,1.128],s:[0.71,0.88,1.13]});
    k.ball(0.03,{...mane,p:[s*0.076,1.674,1.482],r:[0,s*0.63,0.3],s:[0.75,1.24,0.58]},8);
    // Brow strap, cheekpiece, bit ring and a hammered disc.
    cord(k,[[s*0.112,2.087,0.95],[s*0.173,1.936,1.052],[s*0.113,1.682,1.313]],0.022,leather);
    k.ball(0.041,{...bronze,p:[s*0.176,1.945,1.05]},9);
    k.tor(0.048,0.009,{...gold,p:[s*0.123,1.681,1.337],r:[0,Math.PI/2,0]},14);
    cord(k,[[s*0.176,1.914,1.036],[s*0.116,1.757,0.98],[0,1.67,0.962]],0.015,leather);
    // Traces and a triple-layered breast collar.
    cord(k,[[s*0.31,1.31,0.16],[s*0.337,1.21,0.64],[s*0.221,1.18,0.825],[0,1.13,0.914]],0.057,leather);
    for(const y of [-0.038,0.038])cord(k,[[s*0.336,1.31+y,0.16],[s*0.378,1.21+y,0.64],[s*0.243,1.18+y,0.855],[0,1.13+y,0.954]],0.013,bronze,10,4);
    for(const [x,z] of [[0.215,0.9],[0.335,0.796],[0.39,0.639]])k.ball(0.025,{...gold,p:[s*x,1.135+x*0.18,z]},7);
    k.tor(0.088,0.016,{...bronze,p:[s*0.387,1.27,0.21],r:[0,Math.PI/2,0]},12);
  }
  k.tor(0.121,0.021,{...leather,p:[0,1.72,1.34],r:[0.78,0,0]});
  k.tor(0.372,0.049,{...leather,p:[0,1.24,0.21],s:[0.92,1.14,1]});
  k.ball(0.094,{...bronze,p:[0,1.127,0.968],s:[1,1,0.35]},10);
  k.ball(0.052,{...gold,p:[0,1.127,0.988]},9);
  cord(k,[[-0.146,2.061,1.046],[0,2.063,1.224],[0.146,2.061,1.046]],0.022,red);
  // Short locks follow the crest of the neck. Comb the tail backwards in the rush.
  for(let i=0;i<22;i++){
    const t=i/22,x=0.093*(noise(i,9)-0.5),y=1.646+t*0.51,z=0.296+t*0.553;
    k.bar([x,y-0.071,z+0.05],[x+0.045,y+noise(i,3)*0.085,z-0.141],0.061,{...mane,r2:0.014},5);
    k.bar([x,1.435,-0.919],[x*1.8,1.011+t*0.235,-1.417],0.051,{...mane,r2:0.024},5);
    k.bar([x*1.8,1.011+t*0.235,-1.417],[x*2.2,0.849+t*0.292,-1.674-0.128*noise(i,7)],0.031,{...mane,r2:0.004},4);
  }
  return k;
}
// Swing each leg from its own shoulder or hip. A leading and trailing pair land at
// slightly different times. The hoof folds up on its return stroke.
function runner(k:Timber) {
  const mesh=part(k),p=mesh.geometry.getAttribute('position');
  const legs=Array.from({length:4},()=>[] as number[]);
  const rest=p.array.slice();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);
    if(p.getY(i)<1.02&&Math.abs(x)>0.086&&Math.abs(z)>0.34&&Math.abs(z)<1.03)
      legs[+(x>0)+2*+(z>0)].push(i);
  }
  function stride(t:number) {
    legs.forEach((leg,j)=>{
      const phase=t*14+(j%2)*1.3+(j>1?3.2:0);
      const swing=0.61*Math.cos(phase),fold=Math.max(0,-Math.sin(phase));
      for(const i of leg){
        const y=rest[3*i+1],r=clamp((1.02-y)*1.12);
        p.setY(i,y+r*(swing*swing*0.55+fold*fold*r*0.23));
        p.setZ(i,rest[3*i+2]+r*swing+fold*r*(1-r)*(j>1?0.42:-0.43));
      }
    });
    p.needsUpdate=true;
    mesh.rotation.x=0.048*Math.sin(14*t);
  }
  return {mesh,stride,rest:()=>{p.array.set(rest);p.needsUpdate=true;mesh.rotation.x=0}};
}
function cart(scene:T.Scene) {
  const group=new T.Group(),k=new Timber(),w=new Timber();
  k.box(1.46,0.16,1.48,{...wood,p:[0,0.72,0]});
  k.bar([-1,0.65,0],[1,0.65,0],0.091,wood);
  k.bar([0,0.69,0],[0,1.42,3.3],0.081,wood);
  k.bar([-1.15,1.42,3.3],[1.15,1.42,3.3],0.067,wood);
  for(const s of [-1,1])k.ball(0.08,{...bronze,p:[s*1.15,1.42,3.3]},8);
  const rail=(u:number,y:number)=>[0.74*Math.sin(u),y,0.83*Math.cos(u)];
  k.add(sheet((u,v)=>rail(4*u-2,0.78+0.69*v),20,3),red);
  for(const y of [0.8,1.47])cord(k,Array.from({length:17},(_,i)=>rail(i/4-2,y)),0.052,gold,24,7);
  for(const y of [0.883,1.388])cord(k,Array.from({length:17},(_,i)=>rail(i/4-2,y)),0.016,bronze,24,5);
  for(let i=-4;i<=4;i++){
    const a=i*0.441;
    k.tor(0.11,0.017,{...bronze,p:rail(a,1.14),r:[0,a,0]},12);
    k.ball(0.065,{...gold,p:rail(a,1.14)},9);
    for(const y of [0.887,1.386])k.ball(0.024,{...gold,p:rail(a, y)},5);
  }
  for(const s of [-1,1]){
    const [x,,z]=rail(s*2,0);
    k.bar([x,0.79,z],[x,1.47,z],0.045,bronze);
  }
  wheel(w,0,0,0,{R:0.59,w:0.065,n:8,bronze:gold});
  const left=part(w),right=left.clone();
  const team=runner(horse());
  const near=team.mesh,far=near.clone();
  if(!LIGHT)far.material=hullMat({side:T.DoubleSide,color:0xc7ac99});
  for(const s of [-1,1]){
    (s<0?left:right).position.set(s*0.9,0.65,0);
    (s<0?near:far).position.set(s*0.58,0,2.95);
    const strap={c:0x43261a,m:0,ro:0.82,w:0.13};
    cord(k,[[s*0.625,0.86,0.53],[s*1.012,0.948,1.95],[s*0.98,1.235,3.17]],0.026,strap,10,5);
    cord(k,[[s*0.452,1.51,0.66],[s*1.025,1.351,2.28],[s*1.02,1.48,3.421],[s*0.716,1.693,4.28]],0.012,strap,18,4);
    coil(k,[s*0.81,1.42,3.3],[s*0.96,1.42,3.3],0.081,0.018,5);
  }
  group.add(part(k),left,right,near,far);
  scene.add(group);
  return {group,roll(t:number,dist:number){
    left.rotation.x=right.rotation.x=dist/0.65;
    team.stride(t);
    far.rotation.x=near.rotation.x;
  }};
}
export function rig(scene:T.Scene){
  const awnings=TRAPS.map(({x,z,yaw})=>awning(scene,x,z,yaw));
  // The gate behind the chief lifts when help arrives.
  const boards=new Timber();
  for(let i=-6;i<=6;i++)boards.box(0.392,4.3,0.24,{...wood,p:[i*0.4,2.15,0],c:i%2?0x36241a:0x301f16});
  for(const y of [0.6,2.6,3.9])boards.box(5.2,0.26,0.18,{...wood,p:[0,y,0.2]});
  const exit=part(boards);
  exit.position.z=-RZ-5;
  scene.add(exit);
  const gate=pen(scene),k=new Timber();
  ox(k,0x352921);
  const bull=runner(k);
  bull.mesh.scale.setScalar(1.16);
  scene.add(bull.mesh);
  return {awnings,gate,exit,bull,cart:cart(scene)};
}
