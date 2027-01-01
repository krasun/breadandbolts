import type * as T from 'three';
// Three.js projectile queries. Positions are metres, velocities m/s, time seconds.
// Directions passed to the collision routines must be normalized.
import {Vector3} from 'three';
import type {Tower} from './towers.ts';
import type {Flag, Height, Hit, Shot, Vec} from './types.ts';

function sphereEntry(x: number,y: number,z: number,d: T.Vector3,r: number){
  const c=x*x+y*y+z*z-r*r;
  if(c<=0)return 0;
  const b=x*d.x+y*d.y+z*d.z,disc=b*b-c;
  return b>=0||disc<0?null:-b-Math.sqrt(disc)
}

// First surface intersection, including parallel rays, rounded ends, and spheres.
export function capsule(o: T.Vector3,d: T.Vector3,a: T.Vector3,b: T.Vector3,r: number){
  const x=o.x-a.x,y=o.y-a.y,z=o.z-a.z;
  const u=b.x-a.x,v=b.y-a.y,w=b.z-a.z;
  const ll=u*u+v*v+w*w;
  if(ll<1e-12)return sphereEntry(x,y,z,d,r);
  const along=x*u+y*v+z*w, slope=d.x*u+d.y*v+d.z*w;
  const c=x*x+y*y+z*z-r*r-along*along/ll;
  if(c<=0&&along>=0&&along<=ll)return 0;
  const m=1-slope*slope/ll, n=x*d.x+y*d.y+z*d.z-along*slope/ll;
  const disc=n*n-m*c;
  if(m>1e-10&&disc>=0){
    const t=(-n-Math.sqrt(disc))/m, axis=along+t*slope;
    if(t>=0&&axis>=0&&axis<=ll)return t
  }
  const first=sphereEntry(x,y,z,d,r),last=sphereEntry(x-u,y-v,z-w,d,r);
  return first===null?last:last===null?first:Math.min(first,last)
}

export function terrainEntry(o: T.Vector3,d: T.Vector3,max: number,height?: Height){
  for(let start=0;start<max;start++){
    let end=Math.min(start+1,max);
    if(o.y+d.y*end>=height!(o.x+d.x*end,o.z+d.z*end))continue;
    for(let i=0;i<8;i++){
      const t=(start+end)*.5;
      if(o.y+d.y*t<height!(o.x+d.x*t,o.z+d.z*t))end=t;
      else start=t
    }
    return end
  }
  return null
}

// Arc points and live projectiles use the same constant-acceleration step.
// The collision callback returns {t: distance, ...} or null. It can attach
// arbitrary game data; the solver has no dependency on actors, UI or audio.
// Who shot, and from which tower, if any.
export type Query=Pick<Shot,'who'>&{from?:Tower | null};
export function ballistics(gravity: number,intersect: (p: Vec,d: Vec,length: number,query: Query)=>Hit | null){
  const preview={p:new Vector3(),v:new Vector3(),d:new Vector3()};
  function advance(shot: { p: T.Vector3; v: T.Vector3; d: T.Vector3; },dt: number){
    shot.d.copy(shot.v);
    shot.d.y-=gravity*dt*.5;
    const length=shot.d.length()*dt;
    shot.d.normalize();
    shot.v.y-=gravity*dt;
    return length
  }
  function predict(origin: Vec,velocity: Vec,query: Query,seconds=7){
    const {p,v,d}=preview;
    p.copy(origin);v.copy(velocity);
    // At Earth gravity this bounds the chord error to under 6 mm.
    for(let t=0;t<seconds;){
      // Short first steps keep that error small in screen pixels at close range.
      const dt=Math.min(1/15,1/60+t,seconds-t);
      const length=advance(preview,dt),hit=intersect(p,d,length,query);
      if(hit){
        p.addScaledVector(d,hit.t);
        return {point:p.clone(),time:t+dt*hit.t/length,hit}
      }
      p.addScaledVector(d,length);
      t+=dt;
    }
    return null
  }
  function step(shot: Shot,dt: number,impact: (shot: Shot,hit: Hit)=>Flag){
    let left=advance(shot,dt);
    while(left>0){
      const hit=intersect(shot.p,shot.d,left,shot);
      if(!hit){shot.p.addScaledVector(shot.d,left);return}
      shot.p.addScaledVector(shot.d,hit.t);
      if(impact(shot,hit)){shot.dead=true;return}
      // A penetrating hit must remove or exclude the collider for the next query.
      left-=hit.t;
      const offset=Math.min(.001,left);
      shot.p.addScaledVector(shot.d,offset);left-=offset
    }
  }
  return {predict,step}
}
