// The light of each place: where the sun stands, the colour of its sky and air, and how the picture is graded.
// The desert keeps the numbers the game was made with. No three.js here, so the light path and the workers can read it too.
import {ARENA,GATES,GREEN,HOME,SHIP} from './place.ts';
import type {XYZ} from './types.ts';
// Toward the sun. It also decides the shadows the workers bake into the cliffs, but nothing in the fight reads it.
// The Gates: ahead and to the left, so it rakes down the valley through the pass and rims whoever comes. Any lower or
// further to the side, and the west wall puts the field in its shadow. The Crossing: lower than in the desert and
// further ahead, so the water glitters and every wave and rock has a dark side.
export const TOSUN: XYZ=HOME?[-.435,.294,-.851]:ARENA?[-.79,.41,-.53]:GATES?[-.50,.56,-.67]:SHIP?[-.72,.50,-.52]:[-.74,.61,-.36];
// The sky without clouds: at the horizon, a hand above it and overhead, each away from the sun and toward it.
const vault=(far: string,near: string,mid: string,warm: string,top: string,halo: string)=>`
vec3 skyBase(vec3 d,vec3 sun){float y=max(d.y,0.),k=dot(d,sun),s=max(k,0.),h=.5+.5*k,w=h*h*(.8+.2*h),q=s*s*s*s*s*s;
 vec3 c=mix(mix(${far},${near},w),mix(${mid},${warm},w),smoothstep(0.,.26,y));c=mix(c,${top},smoothstep(.10,.80,y));
 c+=${halo}*(q*.16+q*q*q*q*q*q*s*s*s*s*.34);return c;}`;
export const VAULT=HOME?vault('vec3(.48,.64,.79)','vec3(1.43,.96,.51)','vec3(.11,.294,.57)','vec3(.35,.415,.525)','vec3(.028,.115,.271)','vec3(.85,.53,.25)')
 :GATES?vault('vec3(.42,.56,.76)','vec3(1.42,.96,.52)','vec3(.15,.30,.58)','vec3(.60,.58,.56)','vec3(.035,.115,.330)','vec3(1.,.70,.38)')
 :ARENA?vault('vec3(.56,.69,.85)','vec3(1.26,.96,.65)','vec3(.11,.34,.65)','vec3(.43,.59,.75)','vec3(.027,.127,.295)','vec3(1.,.76,.46)')
 :SHIP?vault('vec3(.42,.62,.84)','vec3(1.02,.98,.88)','vec3(.16,.36,.70)','vec3(.44,.60,.80)','vec3(.030,.130,.400)','vec3(1.,.84,.60)'):'';
// Colours and strengths of the last pass, and of the light itself.
export const GRADE=HOME?{occlusion:'.13,.16,.21',rays:'7.2,4.73,2.34',mist:'',bloom:'.115',edge:'.31',shade:'.856,.992,1.155',light:'1.044,1.,.919',curve:'1.68',colour:'1.20',exposure:2.14}
 :GATES?{occlusion:'.20,.21,.24',rays:'7.4,5.4,3.3',mist:'+vec3(.30,.42,.60)*(1.-exp(-ry.y*.5))',bloom:'.20',edge:'.25',shade:'.95,1.,1.08',light:'1.035,1.,.95',curve:'1.62',colour:'1.24',exposure:2.0}
 :ARENA?{occlusion:'.275,.255,.235',rays:'9.5,8.1,5.8',mist:'',bloom:'.15',edge:'.26',shade:'.95,1.,1.035',light:'1.035,1.,.955',curve:'1.61',colour:'1.23',exposure:1.92}
 :SHIP?{occlusion:'.18,.20,.25',rays:'8.6,7.9,6.9',mist:'',bloom:'.18',edge:'.25',shade:'.94,.99,1.08',light:'1.045,1.,.93',curve:'1.58',colour:'1.36',exposure:1.95}
 :{occlusion:'.24,.19,.20',rays:'10.8,8.2,5.4',mist:'',bloom:'.20',edge:'.25',shade:'.93,.99,1.09',light:'1.05,1.,.92',curve:'1.50',colour:'1.30',exposure:2.05};
export const LAMPS=HOME?{sun:0xffd294,power:8.45,gun:0xffdba8,gunPower:4.15}:GATES?{sun:0xffc78a,power:7.7,gun:0xffcf98,gunPower:3.4}:ARENA?{sun:0xffd39d,power:7.6,gun:0xffdeae,gunPower:4.3}:SHIP?{sun:0xffe6c0,power:5.9,gun:0xffe8c8,gunPower:4}:{sun:0xffdcb0,power:5.6,gun:0xffdfba,gunPower:4};

// ---------- clouds ----------
// The desert has a photograph of its sky. The other places get cumulus worked out once, while the game loads: the ray goes
// through a layer of air, and every spot in a cloud asks how much cloud lies between it and the sun. tN is tiled noise.
// Kept like the photograph, brightness squeezed below one, with how much of the sky the cloud hides in alpha.
export const CLOUDS=!GREEN&&!ARENA&&!HOME?'':`varying vec2 v;uniform sampler2D tN;uniform vec3 sun;
 float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
 float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+1.),f.x),f.y),f.z);}
 // Folded noise: round heads with creases between them, as cauliflower.
 // Always the same size of the noise: in a loop the graphics card cannot tell which one fits.
 float cover(vec2 p){return textureLod(tN,p,1.).r;}
 float puff(vec3 p){return abs(n3(p)*2.-1.);}
 const float LOW=${HOME?'1.73':GATES?'1.5':'1.1'},DEEP=${HOME?'2.88':GATES?'2.6':ARENA?'3.1':'4.6'};
 float front(vec2 q){${SHIP?`// A storm stands far out over the sea, ahead and to the right.
  vec2 e=q-vec2(9.,-14.);e=vec2(e.x*.86+e.y*.5,e.y*.86-e.x*.5)/vec2(10.,5.);return exp(-dot(e,e));`:'return 0.;'}}
 float heap(vec2 q){${HOME?'q=vec2(.78*q.x+.33*q.y,q.y*1.24+1.1);':''}float s=front(q);return sqrt(smoothstep(0.,1.,(cover(q*${GATES?'.0150+.37':'.0115+.12'})*.62+cover(q.yx*.041+.2)*.38-${GATES?'.515':HOME?'.551':ARENA?'.568':'.545'})*${GATES?'7.':'8.5'}+s*1.5))*${SHIP?'(.80+.45*s)':'.86'};}
 // Above zero inside a cloud, below it a rough distance outside, in heights of the layer. Creases finer than a pixel at
 // distance t are left out, or they would turn to grain.
 float body(vec3 p,float t){float h=(p.y-LOW)/DEEP,e=heap(p.xz)-h;if(e<-.58)return e+.52;
  e+=(puff(p*.62)-.42)*.46+(puff(p*1.45+4.)-.42)*.24;if(t<0.)return min(e,h*7.);
  e+=((puff(p*3.3+7.)-.42)*.13+(puff(p*7.1+3.)-.42)*.065*smoothstep(60.,25.,t)+(puff(p*15.)-.42)*.035*smoothstep(26.,8.,t))*smoothstep(-.30,-.10,e);return min(e,h*7.);}
 void main(){
  float a=v.x*6.2831853,el=pow(v.y,1./.70)*1.5707963;vec3 d=vec3(cos(a)*cos(el),max(sin(el),.012),sin(a)*cos(el));
  float g=dot(d,sun),t=LOW/d.y,end=min((LOW+DEEP)/d.y,95.),clear=1.;vec3 sum=vec3(0.);
  float ph=.42+.34*pow(.5+.5*g,3.)+1.7*pow(max(g,0.),14.);
  vec3 glow=${HOME?'vec3(4.4,3.48,2.42)':GATES?'vec3(4.0,2.75,1.60)':'vec3(3.7,3.25,2.6)'}*ph,air=${GATES?'vec3(.33,.40,.52)':'vec3(.36,.46,.60)'};
  t+=h3(vec3(gl_FragCoord.xy,1.))*(.01+t*.0004);
  for(int i=0;i<230;i++){if(t>end||clear<.02)break;vec3 p=d*t;float e=body(p,t),step_=e>0.?.035+t*.0032:max(.05+t*.0050,-e*DEEP*.40);
   if(e>0.){float k=min(e*7.,1.)*(6.+22.*front(p.xz)),dark=0.;
    float r=.10;for(int j=0;j<4;j++){dark+=max(body(p+sun*r,-1.),0.)*r*13.;r*=2.1;}
    float open=clamp((p.y-LOW)/DEEP,0.,1.),through=exp(-dark*2.2)+.22*exp(-dark*.45);
    // Roll the silver lining off gradually. A hard cutoff draws a circle across
    // any bank of cloud which straddles the edge of the sun's halo.
    vec3 c=glow*through*(1.-.55*exp(-e*22.)*(1.-smoothstep(.42,.78,g)))+air*(.26+.86*open)*(1.-.62*front(p.xz)*(1.-open));
    // far clouds sink into the colour of the sky behind them
    c=mix(${GATES?'vec3(.70,.70,.72)':'vec3(.56,.72,.90)'},c,exp(-t*.013));
    float gone=1.-exp(-k*step_);sum+=c*gone*clear;clear*=1.-gone;}
   t+=step_;}
  ${SHIP?`// Rain hangs under the storm in slanting curtains.
  float w=1.-dot(normalize(d.xz),normalize(vec2(9.,-14.))),fall=cover(vec2(a*2.1+d.y*.9,.3))*.6+cover(vec2(a*7.+d.y*3.,d.y*.4+.7))*.4;
  float rain=clamp(exp(-w*26.)*1.7*smoothstep(.36,.60,fall),0.,.86)*smoothstep(.125,.075,d.y);sum+=vec3(.17,.25,.36)*rain*clear;clear*=1.-rain;`:''}
  // Thin ice high above everything
  vec2 q=d.xz/(d.y+.09);float veil=smoothstep(.50,.78,cover(vec2(q.x*.9+q.y*.35,q.y*.22-q.x*.10)*.16+.15)+.22*(cover(q*vec2(.13,.61))-.5))*.30*smoothstep(.06,.30,d.y);
  sum+=mix(vec3(1.),glow,.45)*veil*clear;clear*=1.-veil;
  float A=1.-clear;vec3 c=(sum+(glow*.4+air)*.01)/(A+.01);// clear sky keeps the colour of cloud, so no dark rim shows between the two
  gl_FragColor=vec4(sqrt(c/(1.+c)),A);}`;
