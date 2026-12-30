// The defenders' roster: ten seats to begin with. Seat 0 is the player. Each other seat binds
// to one defender, a caravan guard or a tower crewman. A soldier who dies leaves the roster
// for good. Later defenders fill seats nobody has held, and once those run out every new
// tower crewman gets a seat of his own. Later a joining player will take over a seat.
import {SAY} from './place.ts';
import type {Husk, Seat, SeatInfo} from './types.ts';
export const SEATS: SeatInfo[]=([
  ['Lucius Aemilius',0],['Gaius Valerius',1],['Marcus Junius',4],['Fabia Prisca',8],
  ['Annia Marcella',9],['Publius Decius',5],['Aulus Caecilius',2],['Vibia Paulla',11],
  ['Gnaeus Domitius',6],['Laelia Severa',10]
] as [string,number][]).map(([name,face])=>({name,face}));
const FIRST=['Servius','Manius','Spurius','Tiberius','Numerius','Lucius','Appius'];
const LAST=['Cornelius','Fulvius','Sergius','Papirius','Horatius','Livius','Claudius','Octavius','Tullius','Minucius'];
const BYNAME=['Galla','Tertia','Procula','Rufina','Secunda','Lucilla','Maura'];
// Faces from 8 up are women. A Roman woman went by the family name, then one of her own.
export const woman=(face: number) =>face>7;
// The list lengths share no factor, so the first seventy recruits all have different names.
const recruit=(n: number) =>{const face=[2,9,0,8,5,1,10,4,11,6][n%10],family=LAST[n%LAST.length],k=n%FIRST.length;
  return {name:woman(face)?family.replace(/us$/,'a')+' '+BYNAME[k]:FIRST[k]+' '+family,face}};

// Set to a seat from 1 to 9 to dress that AI soldier as a human teammate and try out the
// markings. 0 marks nobody.
export const TEST_MATE=0;

// The crowd shader picks a portrait from the signs of sin(id*2.3) and sin(id*3.7):
// top left, top right, bottom left, bottom right of the face atlas. Faces 4 to 7 and 8 to 11 sit
// in two more squares beside it, which only the defenders use (h.set).
export function faceId(face: number,seed: number){const right=face&1,low=face>>1&1;
  for(let id=seed;;id++)if((Math.sin(id*2.3)<0)==!!right&&(Math.sin(id*3.7)<0)==!!low)return id}

// Soft backdrop colours, one per seat, painted over the portrait's grey studio wall.
const TINT=[[222,182,78],[150,128,74],[112,128,82],[72,124,120],[82,104,140],[124,90,124],[160,138,104],[96,118,92],[150,88,70],[104,112,124]];
// Other people share one blue, so they never look like the player's yellow.
const FRIEND=[62,126,214];
// Flood the uniform background from the canvas edge, then recolour it keeping its shading.
function backdrop(c: HTMLCanvasElement,tint: number[]){const g=c.getContext('2d'),N=c.width,d=g!.getImageData(0,0,N,N),p=d.data,seen=new Uint8Array(N*N),q=[];
  let r0=0,g0=0,b0=0;for(let y=0;y<4;y++)for(let x=0;x<4;x++){const o=(y*N+x)*4;r0+=p[o]/16;g0+=p[o+1]/16;b0+=p[o+2]/16}
  const bg=(i: number) =>{const o=i*4;return Math.abs(p[o]-r0)+Math.abs(p[o+1]-g0)+Math.abs(p[o+2]-b0)<54};
  for(let k=0;k<N;k++)for(const i of[k,(N-1)*N+k,k*N,k*N+N-1])if(!seen[i]&&bg(i)){seen[i]=1;q.push(i)}
  while(q.length){const i: number=q.pop()!,x: number=i%N,y=i/N|0;for(const j of[x>0&&i-1,x<N-1&&i+1,y>0&&i-N,y<N-1&&i+N])if(j!==false&&!seen[j]&&bg(j)){seen[j]=1;q.push(j)}}
  const L0=(r0+g0+b0)/3;for(let i=0;i<N*N;i++)if(seen[i]){const o=i*4,l=(p[o]+p[o+1]+p[o+2])/3/L0;for(let k=0;k<3;k++)p[o+k]=p[o+k]*.35+tint[k]*l*.65}
  g!.putImageData(d,0,0)}

// A ring that shows health and flushes red with every loss.
export type Portraits=ImageBitmap | HTMLImageElement;
interface Gauge{r:HTMLElement;w:number;raw?:number;hurt?:number}
export function makeTeam(root: HTMLElement,wagon: HTMLElement,faces: () => Portraits | null,{player,caravan,role}: {player:()=>{hp:number;role:string};caravan:()=>number;role:(h: Husk)=>string}){
  const row=(seat: SeatInfo,i: number)=>{const r=document.createElement('div'),pic=document.createElement('canvas'),tag=document.createElement('span');r.className='mate';pic.width=pic.height=96;
    r.setAttribute('role','listitem');tag.className='tag';tag.ariaHidden='true';tag.textContent=seat.name.split(' ').pop()!;r.append(pic,tag);root.append(r);
    // Seat 0 is the player. Other seats become human through join().
    return {r,pic,i,seat,tint:TINT[i&&1+(i-1)%(TINT.length-1)],human:i===0,test:false,h:null,st:'',label:'',w:-1}};
  let rows: Seat[]=SEATS.map(row),recruits=0;
  const cart: Gauge={r:wagon,w:-1};
  wagon.title=wagon.ariaLabel=SAY.charge;
  // Crop portraits from the atlas the crowd already loaded, so the file is fetched once.
  // Centre each crop on the face, from the eye marks the crowd shader uses (3762 by 1254 px atlas).
  // The lower faces sit a little low so no crop reaches the portrait above, which would spoil the backdrop.
  const EYES=[[324,228],[944,227],[320,852],[952,852],[1572,245],[2203,247],[1576,869],[2204,870],[2834,232],[3454,237],[2836,857],[3460,850]];
  const paint=(x: Seat) =>{const img=faces();if(!img)return;x.painted=true;const k=(img.width||3762)/3762,c=540*k,[ex,ey]=EYES[x.seat.face];
    const g=x.pic.getContext('2d',{willReadFrequently:true})!,y=(ey+50)*k-c/2;
    // A decoded picture is stored upside down, see game/loading.ts.
    if('close' in img){g.setTransform(1,0,0,-1,0,96);g.drawImage(img,ex*k-c/2,img.height-y-c,c,c,0,0,96,96);g.resetTransform()}
    else g.drawImage(img,ex*k-c/2,y,c,c,0,0,96,96);backdrop(x.pic,x.tint)};
  // Health is a ring around the picture. Any loss reddens the circle with the strength and
  // fade of the screen's own hit effect. A steady drain holds it red instead of flickering.
  const glow=(x: Gauge,v: number)=>{if(x.hurt!==v)x.r.style.setProperty('--hurt',(x.hurt=v) as unknown as string)};
  const life=(x: Gauge,w: number,dt: number)=>{w=Math.max(0,w);const lost=x.raw!-w;x.raw=w;
    glow(x,Math.max(0,x.hurt!-dt*1.6,lost>1e-6?.35+.65*Math.min(1,lost/.22):0));
    w=Math.round(w*40)/40;if(x.w!==w){x.r.style.setProperty('--hp',w*100+'%');x.w=w}};
  const fresh=(x: Gauge) =>{x.raw=0;glow(x,0)};
  const show=(x: Seat,st: string,role: string)=>{if(x.st!==st){x.r.dataset.st=st;x.st=st;x.r.classList.toggle('human',x.human);x.r.classList.toggle('friend',x.human&&x.i>0)}
    const label=x.seat.name+(x.i?'':' (you)')+', '+role;if(x.label!==label)x.r.title=x.r.ariaLabel=x.label=label};
  return {
    // For multiplayer: a person takes over seat i. Their icon and field light turn blue, and
    // from the next wave the raiders come in greater numbers and aim better.
    // A chosen name replaces the soldier's and shows in full under the circle.
    // A test seat only looks human: the AI still plays it and the attack stays at solo strength.
    join(i: number,test=false,name=''){const x=rows[i];if(!i||!x||x.dead||(x.human&&!x.test))return false;
      x.human=true;x.test=test;x.st='';x.tint=FRIEND;x.painted=false;
      if(name){x.seat={...x.seat,name};x.r.querySelector('.tag')!.textContent=name}return true},
    get humans(){return rows.filter((x: Seat) =>x.human&&!x.test&&!x.dead).length},
    get friends(){return rows.flatMap((x: Seat,i: number)=>i&&x.human&&x.h?[x.h]:[])},
    reset(){rows.splice(SEATS.length).forEach((x: Seat) =>x.r.remove());recruits=0;fresh(cart);cart.r.classList.remove('low');rows.forEach((x: Seat,i: number)=>{fresh(x);x.h=null;x.dead=0;x.r.hidden=i>0})},
    // Run before the crowd draws, so a new defender wears its seat's face from its first frame.
    // A crewman hidden while the player takes his place in a tower keeps his seat.
    step(defenders: Husk[],dt: number){const on=new Set(defenders.filter(h=>h.st!=='dead'));
      for(const x of rows)if(x.h&&!on.has(x.h)){x.dead=1;x.h=null}
      // The killing blow still shows red before the soldier's circle goes.
      for(const x of rows)if(x.dead&&!x.r.hidden){life(x,0,dt);if(!x.hurt)x.r.hidden=true}
      rows=rows.filter((x: Seat) =>x.i<SEATS.length||!x.r.hidden||(x.r.remove(),false));
      for(const h of on){if(h.seat?.h===h)continue;
        let x=rows.find((x: Seat) =>x.i&&!x.h&&!x.dead);
        if(!x){if(!h.tower)continue;rows.push(x=row(recruit(recruits),SEATS.length+recruits++))}
        fresh(x);x.h=h;x.r.hidden=false;h.seat=x;h.hp0??=h.hp;h.set=x.seat.face>>2;h.id=faceId(x.seat.face,700+x.i*40);
        if(woman(x.seat.face)&&!h.woman){h.woman=true;h.scale*=.95;h.wd=Math.min(h.wd,1)*.94}}
      // One portrait a frame, those on show first, so the arrival of the faces is not felt as a stall.
      const bare=rows.find((x: Seat)=>!x.painted&&!x.r.hidden)||rows.find((x: Seat)=>!x.painted);if(bare)paint(bare);
      root.parentElement!.parentElement!.classList.toggle('two',rows.filter((x: Seat) =>!x.r.hidden).length>SEATS.length);
      const p=player();show(rows[0],p.hp>0?'live':'down',p.hp>0?p.role:'Down');life(rows[0],p.hp/100,dt);
      const c=caravan();life(cart,c,dt);cart.r.classList.toggle('low',c<.35);
      rows.forEach((x: Seat) =>{if(x.h){show(x,'live',role(x.h));life(x,x.h.hp/(x.h.hp0||1),dt)}})},
    get seats(){return rows.flatMap((x: Seat) =>x.r.hidden||x.dead?[]:[{...x.seat,human:x.human,state:x.st,role:x.label.split(', ')[1]}])}}}
