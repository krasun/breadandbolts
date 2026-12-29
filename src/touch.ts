// Keep aim and movement on independent pointers so either thumb can fire.
import type {PerspectiveCamera} from 'three';
import type {Flag, GameState, View} from './types.ts';
interface Controls{S:GameState;K:Record<string,Flag>;cam:PerspectiveCamera;sensitivity:()=>number;cmdClick:(x: number,y: number)=>void;trigger:()=>void;jump:()=>void;toggleView:()=>void;zoomMap:()=>void;initAudio:()=>void;tapSpeaker:()=>void}
export function touchControls({S,K,cam,sensitivity,trigger,jump,toggleView,cmdClick,zoomMap,initAudio,tapSpeaker}: Controls){
  const $=(id: string)=>document.getElementById(id)!;
  const stick=$('stick'),canvas=$('c');
  const active=()=>S.mode==='play'&&!S.over&&S.dead!==1;
  const touch=(e: PointerEvent)=>e.pointerType!=='mouse'&&active();
  let moveId: number | null,aim: {id:number;x:number;y:number;view:View;moved?:boolean} | null;
  function move(x: number,y: number){
    const r=Math.hypot(x,y),scale=Math.min(1,34/(r||1));
    (stick!.firstElementChild as HTMLElement).style.transform='translate('+x*scale+'px,'+y*scale+'px)';
    const dead=Math.max(7,r*.38);
    K.KeyA=x<-dead;K.KeyD=x>dead;K.KeyW=y<-dead;K.KeyS=y>dead;
    K.ShiftLeft=r>39;
  }
  function steer(e: PointerEvent){
    const rect=stick!.getBoundingClientRect();
    move(e.clientX-rect.left-rect.width/2,e.clientY-rect.top-rect.height/2)
  }
  stick!.onpointerdown=e=>{
    if(!touch(e)||moveId!=null)return;
    moveId=e.pointerId;stick!.setPointerCapture(moveId);steer(e)
  };
  stick!.onpointermove=e=>{if(e.pointerId===moveId)steer(e)};
  stick!.onlostpointercapture=e=>{if(e.pointerId===moveId){moveId=null;move(0,0)}};
  canvas!.onpointerdown=e=>{
    if(!touch(e))return;
    e.preventDefault();
    if(aim)return;
    initAudio();canvas!.setPointerCapture(e.pointerId);
    aim={id:e.pointerId,x:e.clientX,y:e.clientY,view:S.view}
  };
  canvas!.onpointermove=e=>{
    if(e.pointerId!==aim?.id||!active()||aim.view!==S.view||S.ac)return;
    const dx=e.clientX-aim.x,dy=e.clientY-aim.y;
    if(S.view==='cmd'){
      if(Math.hypot(dx,dy)>10)aim.moved=true;
      return
    }
    const k=1.35*sensitivity()*cam.fov/58/Math.min(innerWidth,innerHeight);
    S.yaw-=dx*k;S.pitch=Math.max(-1.3,Math.min(1.2,S.pitch-dy*k));
    aim.x=e.clientX;aim.y=e.clientY
  };
  canvas!.onpointerup=e=>{
    if(e.pointerId!==aim?.id)return;
    if(active()&&S.view==='cmd'&&aim.view==='cmd'&&!aim.moved)cmdClick(e.clientX,e.clientY);
    aim=null
  };
  canvas!.onlostpointercapture=e=>{if(e.pointerId===aim?.id)aim=null};
  // Respond when the finger lands. Browsers also send no click while another
  // finger holds the stick. A click without detail comes from a keyboard.
  function press(id: string,action: () => void){
    const el=$(id),click=el!.onclick;
    let handled=false;
    el!.onpointerdown=e=>{handled=touch(e);if(handled){e.preventDefault();action()}};
    el!.onclick=e=>{
      if(!e.detail||!handled)((click||action) as (e: Event)=>void)(e);
      else el!.blur();
      handled=false
    }
  }
  $('shoot')!.onpointerdown=e=>{if(touch(e)){e.preventDefault();trigger()}};
  press('modes',toggleView);
  press('speaker',tapSpeaker);
  press('focus',()=>{
    if(!active()||S.ac)return;
    if(S.view==='cmd')zoomMap();
    else S.want=!S.want
  });
  press('pose',()=>{if(active()&&!S.ac)S.pose=(S.pose+1)%3});
  press('jump',()=>{
    if(!active()||S.ac)return;
    if(S.pose)S.pose=0;else if(!S.air)jump();else S.jumpBuffer=.12
  });
  // iOS Safari applies :active only when the page listens for touches.
  document.addEventListener('touchstart',()=>{},{passive:true});
}
