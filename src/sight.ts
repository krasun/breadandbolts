import type * as T from 'three';
import {Matrix4,Vector3} from 'three';
import type {Actors, GameState, Hit, Husk, Side, Vec} from './types.ts';
import {G} from './game/rules.ts';
import {GREEN} from './place.ts';
import type {Tower} from './towers.ts';
import type {ballistics} from './physics.ts';
import type {Query} from './physics.ts';

type Trace=(o: Vec,d: Vec,max: number,who: Side,from?: Tower | null)=>Hit | null;
type Flight=Pick<ReturnType<typeof ballistics>,'predict'>;
// Beyond long-shot range a low post sees almost every ground hit on the
// horizon. Show the bolt crossing that range unless it hits something solid.
const guideRange=75;
export function sightPoint(flight: Flight,origin: Vec,velocity: Vec,query: Query){
  const landing=flight.predict(origin,velocity,query);
  const time=(guideRange-.5)/velocity.length(); // release is half a metre ahead of the eye
  if(landing&&(landing.time<=time||!['ground','water'].includes(landing.hit.part)))return landing;
  const point=origin.clone().addScaledVector(velocity,time);
  point.y-=G*time*time/2;
  return {point,hit:null}
}
const $=(id: string)=>document.getElementById(id)!;
// Romans, and the villagers at the Mountain Gates.
const friend=(h: Husk)=>!!h.guard||h.job!==undefined;
export function createSight(camera: T.PerspectiveCamera,trace: Trace,flight: Flight){
  const aim=new Vector3(),projected=new Vector3(),point=new Vector3();
  const origin=new Vector3(),velocity=new Vector3(),query: Query={who:'p',from:null},tip=$('landing');
  const meter=$('health'),bar=$('life'),who=$('who');
  let cursorX=0,cursorY=0,hover=null,hitTarget: Husk | undefined | null=null,hitTime=0;
  let target: null | Husk=null,previous=-1,beforeHit=0;
  const view=new Matrix4();
  function project(p: Vec){
    projected.copy(p).applyMatrix4(view);
    projected.x=(projected.x+1)*innerWidth/2;
    projected.y=(1-projected.y)*innerHeight/2;
    return projected
  }
  function place(el: HTMLElement,v: Vec,dy=0){
    el.style.left=Math.round(v.x)+'px';el.style.top=Math.round(v.y+dy)+'px'
  }
  function visible(v: Vec){
    return v.z>=-1&&v.z<=1&&v.x>=0&&v.y>=0&&v.x<=innerWidth&&v.y<=innerHeight
  }

  // A small screen-space tolerance keeps a moving, distant target selectable.
  // Validate the candidate against world geometry before showing its health.
  function pick(actors: Actors,x: number,y: number,from: Tower | null){
    let best=null,dist=Infinity;
    const n=actors.L.length,m=n+actors.G.length,folk=actors.V||[];
    for(let i=0;i<m+folk.length;i++){
      const h=i<n?actors.L[i]:i<m?actors.G[i-n]:folk[i-m];
      if(h.st==='dead'||h.gone)continue;
      const head=project(h.pts[4]);
      if(head.z>1||head.z< -1)continue;
      const hx=head.x,hy=head.y,feet=project(h.p);
      const dx=feet.x-hx,dy=feet.y-hy;
      const t=Math.max(0,Math.min(1,((x-hx)*dx+(y-hy)*dy)/(dx*dx+dy*dy||1)));
      const d=Math.hypot(hx+t*dx-x,hy+t*dy-y);
      if(d<Math.max(7,Math.hypot(dx,dy)*.21)&&d<dist){
        best=h;dist=d;
        point.copy(h.pts[4]).lerp(h.p,Math.min(.83,t))
      }
    }
    if(!best)return null;
    aim.subVectors(point,camera.position);
    const len=aim.length();
    const obstruction=trace(camera.position,aim.normalize(),len,'p',from);
    // The fallen do not hide a target.
    return obstruction&&obstruction.h?.st!=='dead'?obstruction.h:best
  }

  function health(h: Husk | null | undefined,active: boolean){
    if(!h||h.gone){if(!meter!.hidden)meter!.hidden=true;target=null;return}
    const v=project(h.pts[4]);
    if(!visible(v)){meter!.hidden=true;return}
    const hp=h.st==='dead'?0:Math.ceil(100*h.hp/h.maxHP);
    if(target!==h||hp!==previous||active!==meter!.classList.contains('recent')){
      const change=target===h&&hp<previous;
      meter!.setAttribute('aria-valuenow',hp as unknown as string);
      if(target!==h){
        bar!.getAnimations().forEach(a=>a.cancel());
        meter!.classList.toggle('friendly',friend(h));
        meter!.classList.toggle('human',!!h.seat?.human);
        // Only people show a name. The AI's soldiers and the raiders stay anonymous.
        const name=h.seat?.human?h.seat.seat.name:GREEN&&h.name||'';
        who!.textContent=name;who!.hidden=!name;
        meter!.setAttribute('aria-label',name?name+', health':h.guard?'Roman health':'Raider health')
      }
      meter!.classList.toggle('recent',active);
      bar!.style.transition=change?'transform .15s ease-out':'none';
      bar!.style.transform='scaleX('+hp/100+')';
      if(active&&hitTime>.8&&!change&&hp<beforeHit){
        bar!.animate([{transform:'scaleX('+beforeHit/100+')'},{transform:'scaleX('+hp/100+')'}],
          {duration:190,easing:'ease-out'})
      }
      target=h;previous=hp
    }
    if(meter!.hidden)meter!.hidden=false;
    place(meter,v,-Math.max(10,innerHeight*.14/(Math.tan(camera.fov*Math.PI/360)*Math.max(1,camera.position.distanceTo(h.p)))))
  }
  function update(s: GameState,actors: Actors,dt: number,speed: number){
    hitTime=Math.max(0,hitTime-dt);
    view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const command=s.view==='cmd';
    const x=command?cursorX:innerWidth/2,y=command?cursorY:innerHeight/2;
    const cursor=command||(!document.pointerLockElement&&cursorX);
    hover=s.ac||s.over||s.dead===1?null:cursor?pick(actors,cursorX,cursorY,s.at):null;
    if(!hover&&!command&&!s.ac&&!s.over&&!s.dead)hover=pick(actors,x,y,s.at);
    s.onT=!!hover&&!friend(hover)&&s.foc>.5;
    let landing=null;
    if(speed&&!command&&!s.ac&&!s.over){
      camera.getWorldDirection(velocity);
      origin.copy(camera.position).addScaledVector(velocity,.5);
      query.from=s.at;
      landing=sightPoint(flight,origin,velocity.multiplyScalar(speed),query)
    }
    if(landing&&visible(project(landing.point))){
      if(tip!.hidden)tip!.hidden=false;
      place(tip,projected);
      const hit=landing.hit;
      tip!.classList.toggle('guide',!hit);
      const h=hit?.h?.st==='dead'?null:hit?.h;
      tip!.classList.toggle('target',!!(h||hit?.latch!==undefined||hit?.bal||hit?.aim!>=0));
      tip!.classList.toggle('friendly',!!(h&&friend(h)||hit?.convoy));
      tip!.classList.toggle('human',!!h?.seat?.human);
      const text=(hit?Math.round(landing.point.distanceTo(camera.position)):guideRange)+' m';
      if(tip!.textContent!==text)tip!.textContent=text;
      hover=hover||h
    }else if(!tip!.hidden)tip!.hidden=true;
    const active=hitTime>0&&(!hover||hover===hitTarget||hitTime>.75);
    health(active?hitTarget:hover,active)
  }
  return {
    update,
    cursor(x: number,y: number){cursorX=x;cursorY=y},
    hit(h: Husk | undefined,oldHP: number){
      beforeHit=100*oldHP/h!.maxHP;
      hitTarget=h;hitTime=1
    },
    reset(){hitTime=0;target=hitTarget=hover=null;meter!.hidden=tip!.hidden=true}
  }
}
