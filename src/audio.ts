import {HOME} from './place.ts';
import {clamp} from './core.ts';
import voices from './voices.m4a';
import type {SoundOptions} from './types.ts';
let A: AudioContext,out: GainNode,bed: GainNode,bedWet: GainNode,rev: ConvolverNode,nb: AudioBuffer,wind: { b: BiquadFilterNode; v: GainNode; }[],rum: { b: BiquadFilterNode; v: GainNode; },volume=.8,rest: ReturnType<typeof setTimeout> | 0=0;
// Browsers hold sound back until the first input. This runs whenever it is really playing.
let live: () => void;
export const onLive=(f: () => void)=>{live=f};
// Pausing fades out, then stops the audio thread until the game resumes.
export function hush(){
  if(!A||rest)return;
  out.gain.setTargetAtTime(0,A.currentTime,.05);
  rest=setTimeout(()=>A.suspend(),350)
}
export function initAudio(){
  if(A){
    // Safari still calls it running for a moment after it was told to stop, so a pause is always taken back.
    const paused=!!rest;
    if(rest){clearTimeout(rest);rest=0;out.gain.cancelScheduledValues(0);out.gain.value=volume}
    if(paused||A.state!=='running')A.resume();
    return
  }
  // Longer buffers wake the audio thread less often.
  A=new AudioContext({latencyHint:'balanced'});A.onstatechange=()=>{if(A.state==='running')live?.()};const c=A.createDynamicsCompressor();c.threshold.value=-14;c.ratio.value=5;c.attack.value=.002;c.release.value=.18;out=A.createGain();out.gain.value=volume;out.connect(c).connect(A.destination);
  nb=A.createBuffer(1,A.sampleRate*3,A.sampleRate);const d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  // canyon impulse: sparse slap-back echoes into a dark tail
  const L=A.sampleRate*3.2|0,ir=A.createBuffer(2,L,A.sampleRate);for(let ch=0;ch<2;ch++){const q=ir.getChannelData(ch);let lp=0;for(let i=0;i<L;i++){const t=i/A.sampleRate;lp+=(Math.random()*2-1-lp)*(.5*Math.exp(-t*1.5)+.03);q[i]=lp*Math.exp(-t*2.1)*.55}for(const[t,g]of[[.19,.9],[.43,.7],[.78,.5],[1.24,.3]]){const o=(t+ch*.023)*A.sampleRate|0;for(let i=0;i<2400;i++)q[o+i]+=(Math.random()*2-1)*g*Math.exp(-i/500)*.5}}
  rev=A.createConvolver();rev.buffer=ir;const rg=A.createGain();rg.gain.value=.55;rev.connect(rg).connect(out);
  bed=A.createGain();bed.connect(out);bedWet=A.createGain();bedWet.connect(rev);
  const loop=(f: number,q: number,g: number,type: BiquadFilterType='bandpass')=>{const s=A.createBufferSource();s.buffer=nb;s.loop=true;const b=A.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q;const v=A.createGain();v.gain.value=g;s.connect(b).connect(v).connect(out);s.start();return{b,v}};
  wind=[loop(320,.8,.014),loop(900,3,.0035)];rum=loop(95,1,0,'lowpass');
  // Two bands of cicadas along the track, swelling and fading out of step.
  if(HOME)for(const f of [4020,5430]){
    const insect=loop(f,14,.009), pulse=A.createOscillator(),depth=A.createGain();
    depth.gain.value=.006; pulse.frequency.value=f===4020?16:21;
    pulse.connect(depth).connect(insect.v.gain);pulse.start();
    const swell=A.createOscillator(), level=A.createGain();level.gain.value=.003;
    swell.frequency.value=f===4020?.16:.21;swell.connect(level).connect(insect.v.gain);swell.start();
  }
  const l=A.createOscillator(),lg=A.createGain();l.frequency.value=.09;lg.gain.value=140;wind[0].b.frequency.automationRate='k-rate';l.connect(lg).connect(wind[0].b.frequency);l.start();loadVoices(A)}
// A voice unplugs itself once its last source ends. Connected nodes keep costing
// audio-thread time even when silent.
let voice: { left: number; far: boolean; nodes: (GainNode | StereoPannerNode)[]; },playing=0;
function sound(s: AudioBufferSourceNode | OscillatorNode,t: number,end: number){const v=voice;v.left++;s.onended=()=>{if(!--v.left)unplug(v)};s.start(t,(s as AudioBufferSourceNode).buffer?Math.random()*2:0);s.stop(end)}
const unplug=(v: typeof voice)=>{playing--;if(v.far)busy--;for(const n of v.nodes)n.disconnect()};
function nz(t: number,o: AudioNode,dur: number,g: number,f0: number,f1: number,type='lowpass',q=.7,at=.001){const s=A.createBufferSource();s.buffer=nb;const b=A.createBiquadFilter();b.type=type as BiquadFilterType;b.Q.value=q;if(dur>.12)b.frequency.automationRate='k-rate';b.frequency.setValueAtTime(f0,t);b.frequency.exponentialRampToValueAtTime(f1,t+dur);const v=A.createGain();v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g,t+at);v.gain.exponentialRampToValueAtTime(.0008,t+dur);s.connect(b).connect(v).connect(o);sound(s,t,t+dur+.02)}
function tn(t: number,o: AudioNode,dur: number,g: number,f0: number,f1: number,type: OscillatorType='sine',at=.002){const s=A.createOscillator();s.type=type;s.frequency.setValueAtTime(f0,t);s.frequency.exponentialRampToValueAtTime(f1,t+dur);const v=A.createGain();v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g,t+at);v.gain.exponentialRampToValueAtTime(.0008,t+dur);s.connect(v).connect(o);sound(s,t,t+dur+.02)}
// One falling eagle scream: a quick rise, then a long slide down with a rasp in the throat.
function scream(t: number,o: AudioNode,dur: number,g: number,f: number){
  const v=A.createGain();v.connect(o);
  v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g,t+.05);
  v.gain.setValueAtTime(g,t+dur*.45);v.gain.linearRampToValueAtTime(0,t+dur);
  const rasp=A.createOscillator(),depth=A.createGain();
  rasp.frequency.value=74;depth.gain.value=f*.045;rasp.connect(depth);sound(rasp,t,t+dur+.02);
  for(const [k,level] of [[1,1],[2,.22]]){
    const s=A.createOscillator(),l=A.createGain();s.type='triangle';l.gain.value=level;
    s.frequency.setValueAtTime(f*k*.72,t);
    s.frequency.exponentialRampToValueAtTime(f*k,t+.08);
    s.frequency.exponentialRampToValueAtTime(f*k*.6,t+dur);
    depth.connect(s.frequency);s.connect(l).connect(v);sound(s,t,t+dur+.02)
  }
  nz(t,o,dur*.8,g*.5,f*1.2,f*.8,'bandpass',3,.05)
}
// Short transient, material resonance and a quieter settling sound.
// Each contact gets a slightly different pitch and spacing.
const variation=()=>.88+Math.random()*.24;
function fragments(t: number,o: AudioNode,n: number,f: number,g: number){
  for(let i=0;i<n;i++){
    const d=.016+(i+Math.random())*.023;
    nz(t+d,o,.045*variation(),g/(1+i*.42),f*variation(),f*.52,'bandpass',2.4)
  }
}
// Six short shouts share one file: start, length.
type Shout='road'|'hold'|'loose'|'ow'|'ugh'|'friendly';
const SHOUTS: Record<Shout,[start: number,length: number]>={road:[.1,1.755],hold:[2.055,1.65],loose:[3.905,.94],ow:[5.045,.69],ugh:[5.935,.72],friendly:[6.855,1.32]};
let speech: AudioBuffer,high=1; // high: raises the next cry for a woman's voice.
function loadVoices(ctx: AudioContext){
  // Embedded in the standalone file, a separate download on the web.
  fetch(voices).then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).then(b=>{speech=b}).catch(()=>{})
}
function shout(name: Shout,t: number,o: AudioNode){
  if(!speech)return;
  const [start,length]=SHOUTS[name],s=A.createBufferSource(),cry=name==='ow'||name==='ugh';
  s.buffer=speech;s.playbackRate.value=cry?(.84+Math.random()*.28)*high:.94+Math.random()*.1;
  const v=voice;v.left++;s.onended=()=>{if(!--v.left)unplug(v)};
  s.connect(o);s.start(t,start,length)
}
// Every sound, by name: when it starts, where it goes, and how strong the act behind it was.
const S: Record<string,(t: number,o: AudioNode,k: number)=>void>={
 twang(t: number,o: AudioNode){
   const k=variation();
   nz(t,o,.045,.48,3200*k,520,'bandpass');
   tn(t,o,.12,.14,200*k,116*k);
   nz(t+.012,o,.135,.14,1340*k,380,'bandpass',3)
 },
 xbow(t: number,o: AudioNode){
   const k=variation();
   nz(t,o,.022,.84,5400*k,1300,'bandpass',1);
   nz(t+.006,o,.086,.66,1320*k,280);
   tn(t+.007,o,.085,.24,186*k,86*k);
   nz(t+.014,o,.135,.25,710*k,385,'bandpass',4);
   nz(t+.022,o,.18,.095,4900,850,'bandpass',.9,.016)
 },
 crash(t: number,o: AudioNode){
   const k=variation();
   nz(t,o,.037,.7,4400*k,870);
   nz(t+.005,o,.082,.48,1200*k,300,'bandpass',3);
   fragments(t,o,8,3900*k,.27);fragments(t+.064,o,4,1450*k,.15)
 },
 flutter(t: number,o: AudioNode){
   for(let i=0;i<12;i++)nz(t+i*.075+Math.random()*.04,o,.1,.15,1750,350,'bandpass',1.7,.012);
   for(let i=0;i<3;i++)tn(t+.14+i*.18,o,.12,.055,2300+i*160,3280)
 },
 pan(t: number,o: AudioNode){
   const k=variation();
   nz(t,o,.042,.63,5000,1200);
   for(const f of [487,916,1820,2962])tn(t,o,.24*variation(),.07,f*k,f*k*.987)
 },
 sword(t: number,o: AudioNode){
   const k=variation();
   nz(t,o,.052,.58,5800,1050,'bandpass');
   for(const f of [1420,2760,3970])tn(t,o,.15*variation(),.065,f*k,f*k*.974)
 },
 swish(t: number,o: AudioNode){nz(t,o,.17,.34,900,3400,'bandpass',2.2,.05)},
 // Goat's-foot lever: the prod creaks harder as it bends, then the nut catches.
 lever(t: number,o: AudioNode){
   const d=(o as {d?: number}).d||.54;
   for(let i=0;i<5;i++)nz(t+d*(i+.2)/5.4+Math.random()*.015,o,.11,.05+i*.022,360*variation()+i*95,240,'bandpass',3)
 },
 latch(t: number,o: AudioNode){
   nz(t,o,.045,.34,2300*variation(),900,'bandpass',2);
   nz(t+.012,o,.09,.22,520,190,'bandpass',2)
 },
 stick(t: number,o: AudioNode){
   const k=variation();
   nz(t,o,.024,.46,3250*k,650,'bandpass');
   nz(t+.004,o,.092,.8,790*k,165);
   tn(t+.006,o,.078,.19,131*k,63*k);
   nz(t+.009,o,.134,.19,1740*k,370,'bandpass',1.3,.009)
 },
 armor(t: number,o: AudioNode){
   S.stick(t,o,1);
   nz(t,o,.06,.33,3200*variation(),600,'bandpass',2.2);
   fragments(t,o,2,2500,.1)
 },
 wood(t: number,o: AudioNode){
   const k=variation();
   nz(t,o,.026,.62,3600*k,930,'bandpass');
   nz(t+.003,o,.093,.66,820*k,225,'bandpass',2);
   tn(t+.004,o,.074,.15,220*k,130*k);
   nz(t+.013,o,.11,.16,560*k,370,'bandpass',4)
 },
 stone(t: number,o: AudioNode){
   nz(t,o,.032,.72,5500*variation(),1550);
   nz(t+.002,o,.054,.44,1860,690,'bandpass',2.7);
   fragments(t,o,4,3600,.17)
 },
 dirt(t: number,o: AudioNode){
   nz(t,o,.093,.67,900*variation(),140);
   nz(t+.006,o,.17,.21,3100,630,'bandpass',.8,.01);
   fragments(t,o,3,1960,.08)
 },
 pop(t: number,o: AudioNode){nz(t,o,.05,.55,3100,620,'bandpass')},
 hammer(t: number,o: AudioNode){for(const d of[0,.17,.38]){nz(t+d,o,.05,.8,1700,400,'bandpass',1.5);tn(t+d,o,.08,.4,280,150,'triangle')}},fire(t: number,o: AudioNode){nz(t,o,.7,.7,1500,240,'bandpass',.6,.05)},
 boltU(t: number,o: AudioNode){nz(t,o,.042,.32,2500,950,'bandpass',2);nz(t+.04,o,.078,.21,1060,470)},
 click(t: number,o: AudioNode){nz(t,o,.03,.4,2600,1500,'bandpass',4)},
 tick(t: number,o: AudioNode){nz(t,o,.034,.14,1600,620,'bandpass',2)},
 scope(t: number,o: AudioNode){nz(t,o,.10,.10,900,2600,'bandpass',2)},
 // Wingbeats of a passing eagle, with its scream over them.
 eagle(t: number,o: AudioNode){
   const k=variation();
   for(let i=0;i<6;i++)nz(t+i*.29+Math.random()*.03,o,.24,2.2*Math.sin((i+1)/7*Math.PI),380*k,900*k,'bandpass',1.1,.08);
   scream(t+.5,o,1.05,.11,2700*k);
   if(Math.random()<.5)scream(t+1.75,o,.7,.075,2500*k)
 },
 // A soft bell under the impact, one step higher for each hit in a streak.
 chain(t: number,o: AudioNode,k: number){const f=523.25*2**([0,2,4,7,9][k]/12);tn(t+.02,o,.20,.085,f,f);tn(t+.02,o,.11,.022,f*2,f*2)},
 metal(t: number,o: AudioNode){nz(t,o,.08,.47,4200,900,'bandpass',2.4);fragments(t,o,3,2200,.13)},
 boom(t: number,o: AudioNode){nz(t,o,.10,1.6,6000,600);nz(t,o,1.9,1.7,1300,45);tn(t,o,.95,1.9,92,24);nz(t+.25,o,1.8,.35,2600,300,'bandpass',.6)},
 whiz(t: number,o: AudioNode){nz(t,o,.20,.45,4200,900,'bandpass',5,.03)},hurt(t: number,o: AudioNode){tn(t,o,.28,.8,120,42);nz(t,o,.14,.5,900,200)},
 thud(t: number,o: AudioNode){tn(t,o,.42,1.3,66,26);nz(t,o,.3,.5,420,70)},
 step(t: number,o: AudioNode,k: number){const v=.88+Math.random()*.22;
   nz(t,o,.095*v,.16,(740+k*290)*v,240);
   nz(t+.024*v,o,.125,.08,2600*v,540,'bandpass');
   tn(t,o,.105,.07*k,105*v,49)
 }
};
for(const name in SHOUTS)S[name]=(t,o)=>shout(name as Shout,t,o);
const last: Record<string,number>={};
// How much a sound matters. 'far' is the battle going on around you: crews, raiders and guards at
// work. It is capped, and dips for a moment under every 'key' sound: your own hits and what is
// about to hurt you or the caravan. Key sounds are never left out. The rest is neither.
const CROWD=9,GAP={far:.11,key:.025,near:.025},DIP=.4;
let busy=0;
function dip(t: number){
  for(const b of [bed,bedWet]){b.gain.cancelScheduledValues(t);b.gain.setTargetAtTime(DIP,t,.012);b.gain.setTargetAtTime(1,t+.22,.14)}
}
// distance: quieter, duller, and arrives late like the real thing
export function play(n: string,{d=0,pan=0,g=1,wet=.25,power=1,pitch=1,rank='near'}: SoundOptions={}){
  if(!A||rest||A.state!=='running')return;
  // In a crowded fight, far-off sounds give way, but never the warning about your own bolt.
  const far=rank==='far',key=rank==='key';
  if(playing>23&&(far||d>30)&&!key&&n!=='friendly')return;
  if(far&&busy>=CROWD)return;
  // Each rank keeps its own time, so somebody else's hit never swallows yours.
  const t=A.currentTime,id=rank+n;if(t-last[id]<GAP[rank])return;last[id]=t;high=pitch;
  const gain=A.createGain(),air=A.createBiquadFilter(),p=A.createStereoPanner(),w=A.createGain();
  gain.gain.value=g/(1+d*.011);air.type='lowpass';air.frequency.value=clamp(19000/(1+d*.018),700,19000);
  p.pan.value=clamp(pan||0,-1,1);w.gain.value=wet+(d>40?.16:0);
  gain.connect(air).connect(p).connect(far?bed:out);p.connect(w).connect(far?bedWet:rev);
  playing++;if(far)busy++;voice={left:0,far,nodes:[gain,air,p,w]};
  // Shots whistle past too often to dip for each.
  if(key&&n!=='whiz')dip(t+Math.min(1.2,d/343));
  S[n]?.(t+Math.min(1.2,d/343),gain,power);
  if(!voice.left)unplug(voice)
}
export const setVol=(v: number)=>{volume=v;if(out&&!rest)out.gain.value=v};
let mixAt=-1;
export function ambience(k: number,speed: number,hurt: number,flight: number){
  if(!A||A.state!='running')return;
  const t=A.currentTime;
  if(t>=mixAt){
    mixAt=t+.08;
    wind[1].v.gain.setTargetAtTime(.0035+.012*speed+.06*flight,t,.12);
    rum.v.gain.setTargetAtTime(.045*k*k+.23*hurt+.14*flight,t,.15)
  }
}
