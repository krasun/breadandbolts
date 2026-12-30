import {TABLE_Z} from './farm.ts';

// Only the last afternoon. Let the distant Apennines go blue while the low air over
// the wheat catches the sun. Use the same optical depth on geometry and particles.
export const valleyAir = `
vec4 air(vec3 d,float distance,float density,vec3 sun){
  float toward=max(0.,dot(d,sun)),forward=toward*toward*toward;
  float altitude=clamp(cameraPosition.y/14.,-1.,5.);
  float rise=clamp(d.y*distance/14.,-4.,18.);
  float low=exp(-altitude)*(abs(rise)<.01?1.-.5*rise:(1.-exp(-rise))/rise);
  float blue=density*distance*(.44+1.58*smoothstep(60.,395.,distance));
  float gold=density*distance*min(low,1.8)*(.11+.90*smoothstep(45.,260.,distance));
  vec3 ridges=mix(vec3(.155,.305,.55),vec3(.47,.515,.55),forward);
  vec3 valley=mix(vec3(.49,.56,.61),vec3(1.15,.81,.43),toward);
  float depth=max(0.,blue+gold);
  return vec4(mix(ridges,valley,gold/max(.00001,depth)),1.-exp(-depth));
}`;

// The openings in the two buildings admit sky light. Attenuate only the indirect
// component so that actual patches of sun stay bright as they cross the boards.
export const shelter = `
float daylight(vec3 p){
  if(p.z>-5.5 || p.z< -31.8 || p.y>6.7)return 1.;
  vec2 barn=vec2(7.)-abs(p.xz-vec2(-23.,-13.));
  vec2 house=vec2(7.,5.)-abs(p.xz-vec2(9.,-26.));
  float b=smoothstep(-.2,.19,min(barn.x,barn.y))*(1.-smoothstep(4.56,4.81,p.y));
  float h=smoothstep(-.24,.25,min(house.x,house.y))*(1.-smoothstep(6.26,6.60,p.y));
  float gate=length(vec3(max(abs(p.x+23.)-1.8,0.),max(p.y-3.,0.),barn.y));
  float window=length(vec2(max(abs(p.y-1.48)-.36,0.),barn.x));
  float loft=length(vec2(max(abs(p.y-5.)-.75,0.),p.z+21.));
  float stair=length(vec2(p.x-16.,p.z+27.));
  float kitchen=length(vec2(p.x-9.,p.z+21.));
  float openBarn=.249+.51*exp(-.66*gate)+.23*exp(-1.6*window);
  float upstairs=.29+.53*exp(-loft*.65)+.42*exp(-stair*.64);
  float below=.55+.50*exp(-kitchen*.45);
  return mix(mix(1.,openBarn,b),mix(below,upstairs,step(3.13,p.y)),h);
}

// Broad reflected daylight enters through the door, with the warmer afternoon
// key from the left. Project the two lights of the window across the room.
vec3 windowLight(vec3 p,vec3 n){
  if (p.z> -21.24 || p.z< -30.94 || p.x<2.21 || p.x>15.79 || p.y>3.) return vec3(0.);
  vec3 q=p-vec3(9.,.92,${TABLE_Z});
  vec2 pane=vec2(q.z+.4*q.x,q.y+.54*q.x);
  float light=(1.-smoothstep(1.,1.4,abs(pane.x)))*(1.-smoothstep(.81,1.18,abs(pane.y)));
  light*=.75+.25*smoothstep(.055,.185,abs(pane.x-.51));
  float sky=max(0.,dot(n,normalize(vec3(.75,1.,1.65))));
  float side=max(0.,dot(n,normalize(vec3(-1.,.54,.4))));
  vec3 fill=vec3(.35,.34,.307)*(.18+sky)*exp(-.13*dot(q,q));
  // Light from the other shutter grazes the plaster behind the shelf.
  float beam=p.x+1.34*p.y+.35*(p.z+30.)-9.25;
  float stripe=(1.-smoothstep(1.29,1.7,abs(beam)))*(.35+.65*smoothstep(.045,.18,abs(beam-.46)));
  float back=smoothstep(25.,30.,-p.z)*(.42+.58*max(0.,n.z));
  fill+=vec3(.85,.517,.218)*back*(.26+.86*stripe)*(.68+.32*smoothstep(.15,1.6,p.y));
  float floorShade=(1.-smoothstep(.4,.99,abs(q.z+.26)))*(1.-smoothstep(1.,1.85,abs(q.x-.4)));
  light*=1.-.94*floorShade*(1.-smoothstep(.25,.74,p.y));
  return fill+vec3(2.27,1.59,.87)*light*(side+.045);
}`;

// The sky used for reflections omits the solar disc. The direct light already
// supplies those highlights and, unlike a reflection probe, knows about walls.
export const summerSun = `
if(fill<.5) {
  float l=length(n-sun);
  float halo=exp(-l*6.8);
  vec2 p=n.xz/max(.045,n.y+.088);
  vec2 w=vec2(p.x+.37*p.y,p.y*.29-.08*p.x);
  float high=textureLod(tN,w*vec2(.13,.41),2.).r;
  float low=textureLod(tN,w*vec2(.063,.29)+.18,1.).r;
  float veil=smoothstep(.505,.74,.34*high+.66*low)*smoothstep(.035,.24,n.y);
  c=mix(c,vec3(.91,.858,.776),veil*.19);
  c+=vec3(1.,.656,.307)*(.79*halo+3.8*exp(-l*29.)+14.*exp(-l*99.));
  float disc=1.-smoothstep(.010,.010+max(fwidth(l),.0012),l);
  c+=vec3(58.,40.,21.)*disc;
}`;

// On Light graphics keep the broadest strokes of the sawn grain. Read the
// direction already encoded by Timber so crossbars and uprights differ.
export const grainUV = `
  float axis=floor((-aMat.z-1.)/4096.);
  vec2 v=vec2(floor(axis/64.),mod(axis,64.))/31.-1.;
  vec2 xz=vec2(v.x+v.y,v.x-v.y)*.5;
  vec3 along=normalize(vec3(xz.x,1.-abs(xz.x)-abs(xz.y),xz.y));
  board=vec3(dot(position,along),dot(position,cross(along,objectNormal)),float(aMat.z<=-1.&&aMat.w>.145));
  board.y+=fract(-aMat.z*.015625);
`;
export const grainColour = `
  varying vec3 c,board;
  uniform sampler2D tN;
  void main(){
    vec2 uv=board.xy*vec2(.053,1.27);
    float grain=texture2D(tN,uv).r;
    float fine=texture2D(tN,uv*vec2(1.5,2.85)+.05*grain).a;
    gl_FragColor=vec4(c*mix(1.,.50+.63*grain+.32*fine,board.z),1.);
  }`;
