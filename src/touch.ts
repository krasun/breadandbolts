// Keep aim and movement on independent pointers so either thumb can fire.
import type {PerspectiveCamera} from 'three';
import type {Flag, GameState, View} from './types.ts';
interface Controls{S:GameState;K:Record<string,Flag>;cam:PerspectiveCamera;sensitivity:()=>number;cmdClick:(x: number,y: number)=>void;trigger:()=>void;jump:()=>void;toggleView:()=>void;zoomMap:()=>void;initAudio:()=>void;tapSpeaker:()=>void}
export function touchControls({S,K,cam,sensitivity,trigger,jump,toggleView,cmdClick,zoomMap,initAudio,tapSpeaker}: Controls){
  const $=(id: string)=>document.getElementById(id)!;
  const stick=$('stick'),canvas=$('c');
  const active=()=>S.mode==='play'&&!S.over&&S.dead!==1;
  const touch=(e: PointerEvent)=>e.pointerType!=='mouse'&&active();
  let moveId: number | null,aim: {id:number;x:number;y:number;view:View;moved?:boolean;shoot?:boolean;held?:boolean;t:number;pace:number} | null;
  function move(x: number,y: number){
    const r=Math.hypot(x,y),scale=Math.min(1,34/(r||1));
    (stick!.firstElementChild as HTMLElement).style.transform='translate('+x*scale+'px,'+y*scale+'px)';
    const dead=Math.max(7,r*.38);
    K.KeyA=x<-dead;K.KeyD=x>dead;K.KeyW=y<-dead;K.KeyS=y>dead;
    K.ShiftLeft=r>39;
  }
  // The stick centres itself under the thumb, on its ring or anywhere in the lower left corner.
  let home={x:0,y:0};
  const steer=(e: PointerEvent)=>move(e.clientX-home.x,e.clientY-home.y);
  function take(e: PointerEvent,on: HTMLElement){
    const r=stick!.getBoundingClientRect();
    moveId=e.pointerId;on.setPointerCapture(e.pointerId);home={x:e.clientX,y:e.clientY};
    stick!.style.translate=(e.clientX-r.left-r.width/2)+'px '+(e.clientY-r.top-r.height/2)+'px'
  }
  function drop(e: PointerEvent){
    if(e.pointerId!==moveId)return;
    moveId=null;move(0,0);stick!.style.translate=''
  }
  const corner=(e: PointerEvent)=>S.view==='archer'&&e.clientX<innerWidth*.38&&e.clientY>innerHeight*.55;
  stick!.onpointerdown=e=>{if(touch(e)&&moveId==null)take(e,stick)};
  stick!.onpointermove=e=>{if(e.pointerId===moveId)steer(e)};
  stick!.onlostpointercapture=drop;
  canvas!.onpointerdown=e=>{
    if(!touch(e))return;
    e.preventDefault();
    if(moveId==null&&corner(e)){initAudio();return take(e,canvas)}
    // A finger on the scene takes over from one resting on Shoot.
    if(aim&&!aim.shoot)return;
    initAudio();canvas!.setPointerCapture(e.pointerId);
    aim={id:e.pointerId,x:e.clientX,y:e.clientY,view:S.view,t:e.timeStamp,pace:0}
  };
  function drag(e: PointerEvent){
    if(e.pointerId!==aim?.id||!active()||aim.view!==S.view)return;
    // The bolt camera ignores the finger. Keep up with it, so the aim does not jump afterwards.
    if(S.ac){aim.x=e.clientX;aim.y=e.clientY;return}
    let dx=e.clientX-aim.x,dy=e.clientY-aim.y;
    if(S.view==='cmd'){
      if(Math.hypot(dx,dy)>10)aim.moved=true;
      return
    }
    // A tap on Shoot must not nudge the aim.
    if(aim.held){const l=Math.hypot(dx,dy);if(l<8)return;aim.held=false;dx-=dx*8/l;dy-=dy*8/l}
    // Slower over a raider in Focus, as on a trackpad.
    // A slow drag is exact and a flick turns farther, by the speed of the finger in pixels a millisecond.
    const dt=Math.max(4,Math.min(150,e.timeStamp-aim.t));aim.t=e.timeStamp;
    aim.pace+=(Math.hypot(dx,dy)/dt-aim.pace)*Math.min(1,dt/30);
    const flick=.8+.9*Math.max(0,Math.min(1,(aim.pace-.15)/1.35));
    const k=1.35*flick*sensitivity()*(S.onT?.55:1)*cam.fov/58/Math.min(innerWidth,innerHeight);
    S.yaw-=dx*k;S.pitch=Math.max(-1.3,Math.min(1.2,S.pitch-dy*k));
    aim.x=e.clientX;aim.y=e.clientY
  }
  canvas!.onpointermove=e=>e.pointerId===moveId?steer(e):drag(e);
  canvas!.onpointerup=e=>{
    if(e.pointerId!==aim?.id)return;
    if(active()&&S.view==='cmd'&&aim.view==='cmd'&&!aim.moved)cmdClick(e.clientX,e.clientY);
    aim=null
  };
  canvas!.onlostpointercapture=e=>{if(e.pointerId===aim?.id)aim=null;drop(e)};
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
  // Shoot also aims, so one thumb can fire and follow the target.
  const shoot=$('shoot')!;
  shoot.onpointerdown=e=>{
    if(!touch(e))return;
    e.preventDefault();trigger();
    if(aim)return;
    shoot.setPointerCapture(e.pointerId);
    aim={id:e.pointerId,x:e.clientX,y:e.clientY,view:S.view,t:e.timeStamp,pace:0,shoot:true,held:true}
  };
  shoot.onpointermove=drag;
  shoot.onlostpointercapture=e=>{if(e.pointerId===aim?.id)aim=null};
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
  // Safari has its own pinch event.
  document.addEventListener('gesturestart',e=>{if(document.body.classList.contains('touch'))e.preventDefault()},{passive:false});
  // iOS Safari applies :active only when the page listens for touches.
  document.addEventListener('touchstart',()=>{},{passive:true});
}
