// Surface swatches for people: one small texture array, one kind per material.
import * as T from 'three';
import {clamp} from './core.ts';
export const KIND={PLAIN:0,LINEN:1,WOOL:2,MAIL:3,LEATHER:4,HAIR:5,SKIN:6,METAL:7,CALIGA:8,PLAID:9,CARD:10};
// Kit and layer options. In a Crowd geometry aMat is roughness, metalness, kind, occlusion.
const mt=(e: number,ro: number,m=0)=>({e,ro,m,w:1});
export const MT={wood:mt(0,.7),linen:mt(1,.94),wool:mt(2,.97),mail:mt(3,.36,.95),leather:mt(4,.58),hair:mt(5,.62),skin:mt(6,.56),steel:mt(7,.34,.92),bronze:mt(7,.33,.92),caliga:mt(8,.60),plaid:mt(9,.97)};
const S=256,N=8,P=S/12,TAU=Math.PI*2;
// Every pattern repeats at the edge, so mipmaps average it cleanly and nothing shimmers far away.
export function weave(){
  const D=new Uint8Array(S*S*4*N),R=new Float32Array(65536);let s=9;for(let i=0;i<R.length;i++)R[i]=(s=s*16807%2147483647)/2147483647;
  const r2=(i: number,j: number,p: number)=>R[((i%p+p)%p)+((j%p+p)%p)*(p+7)&65535];
  // value noise with period p over the tile, stretched by a and b (whole numbers)
  const pn=(x: number,y: number,p: number,a=1,b=1)=>{const X=x/S*p*a,Y=y/S*p*b,i=Math.floor(X),j=Math.floor(Y),f=X-i,g=Y-j,u=f*f*(3-2*f),v=g*g*(3-2*g),P=p*a,Q=p*b,h=(i: number,j: number)=>R[(i%P)+(j%Q)*257&65535],q=h(i,j),t=h(i,j+1);return (q+(h(i+1,j)-q)*u)*(1-v)+(t+(h(i+1,j+1)-t)*u)*v};
  const ridge=(...a: Parameters<typeof pn>)=>1-Math.abs(2*pn(...a)-1);
  // height -> slopes in RG, shade in B (mean one half, so the average colour never moves), gloss in A
  const put=(l: number,amp: number,f: (x: number, y: number) => number[])=>{const H=new Float32Array(S*S),C=new Float32Array(S*S),G=new Float32Array(S*S);let m=0;for(let y=0,i=0;y<S;y++)for(let x=0;x<S;x++,i++){const [h,c,g]=f(x,y);H[i]=h;C[i]=c;G[i]=g;m+=c}m/=S*S;
    for(let y=0,i=0;y<S;y++)for(let x=0;x<S;x++,i++){const k=(i+l*S*S)*4,a=H[y*S+(x+1)%S]-H[y*S+(x+S-1)%S],b=H[(y+1)%S*S+x]-H[(y+S-1)%S*S+x];D[k]=clamp(a*amp*.5+.5)*255;D[k+1]=clamp(b*amp*.5+.5)*255;D[k+2]=clamp(C[i]/m*.5)*255;D[k+3]=clamp(G[i])*255}};
  // linen: plain weave with uneven, slubby thread
  put(0,1.1,(x: number,y: number)=>{const i=x>>2,j=y>>2,a=Math.sin(((x&3)+.5)*.7854),b=Math.sin(((y&3)+.5)*.7854),up=i+j&1,t=up?a*(.55+.45*b):b*(.55+.45*a),w=up?r2(i,3,64)+pn(x,y,16,4,1):r2(5,j,64)+pn(x,y,16,1,4),h=t*(.45+.45*w);return[h,.62+.38*t+.42*(w*.5-.5),.3]});
  // wool: soft diagonal twill under a nap of loose fibre
  put(1,1.2,(x: number,y: number)=>{const d=((x+y*2)%16+16)%16/16,t=Math.sin(d*3.1416),f=pn(x,y,64)*.6+pn(x,y,32,1,2)*.4;return[t*.5+f*.7,.62+.22*t+.5*(f-.5),.2]});
  // mail: rows of linked rings that lean left, then right
  put(2,.52,(x: number,y: number)=>{const r=Math.floor(y/P);let h=0;for(let q=r-1;q<=r+1;q++){const o=(q&1)*16,c=Math.floor((x-o)/32);for(let e=c-1;e<=c+1;e++){const X=x+.5-(e*32+16+o),Y=(y+.5-(q+.5)*P)*1.1,d=Math.hypot(X,Y)-14.2,t=4.4;if(Math.abs(d)<t)h=Math.max(h,Math.sqrt(1-d*d/t/t)*1.5+1.9+(q&1?1:-1)*X*.10+Y*.06)}}return[h,h?.10+.27*h:.16,h?.75:.2]});
  // leather: pebbled grain, long creases, scuffs that shine
  put(3,2.2,(x: number,y: number)=>{const g=ridge(x,y,32)*.6+ridge(x,y,64)*.4,c=Math.pow(ridge(x,y,4,1,2),20),s=pn(x,y,8);return[.55*g-.6*c,.62+.3*g-.24*c+.42*(s-.5),.25+.75*s*g]});
  // hair and fleece: strands that wander along y
  put(4,.8,(x: number,y: number)=>{const w=x+10*pn(x,y,4),k=((w%S)+S)%S,a=pn(k,y,64,1,1/32),b=pn(k,y,32,1,1/16),c=pn(k,y,8,1,1/4);return[a*.9+b*1.1+c*.8,.15+.5*a+.5*b+.5*c,a]});
  // skin: pores and fine crossed lines
  put(5,1.0,(x: number,y: number)=>{const a=ridge(x,y,32),b=pn(x,y,64),c=pn(x,y,16);return[b*.7-a*.35+c*.4,.86+.10*b+.16*(c-.5)-.07*a,.35+.5*c]});
  // drape: soft valleys and pulled ridges
  put(6,7.,(x: number,y: number)=>{const w=x/S*TAU,k=y/S*TAU,a=.5+.5*Math.sin(w*3+5*pn(x,y,3)),b=.5+.5*Math.sin(w*2-k*3+5*pn(x,y,4)),c=pn(x,y,6),h=a*a*.50+b*b*.28+c*.30;return[h*2.6,.62+.5*h,.5]});
  // worked metal: shallow hammer marks and hairline scratches
  {const L=new Float32Array(S*S);for(let i=0;i<90;i++){let x=R[i*7]*S,y=R[i*7+1]*S;const a=R[i*7+2]*6.283,n=20+R[i*7+3]*90,d=.3+.7*R[i*7+4];for(let j=0;j<n;j++){L[((y|0)%S+S)%S*S+((x|0)%S+S)%S]=d*Math.sin(j/n*3.14);x+=Math.cos(a);y+=Math.sin(a)}}
  put(7,1.6,(x: number,y: number)=>{const c=L[y*S+x],d=pn(x,y,8)*.7+pn(x,y,16)*.3,s=pn(x,y,32);return[d*3.4-c*.22,.72+.3*d-.12*c+.15*s,clamp(.62+.5*(d-.5)-.5*c+.35*(s-.5))]})}
  return D}
export function swatches(D=weave()){const t=new T.DataArrayTexture(D,S,S,N);t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t}
