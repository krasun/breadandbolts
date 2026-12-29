// The opening: the menu's map of the way home, laid over the first view of the game while the
// legionary speaks. paint(t) sets one moment. WORDS holds [word, start, end, caption number].
{
const $=(s: string)=>document.querySelector(s),cl=(x: number,a=0,b=1)=>Math.min(b,Math.max(a,x)),ss=(a: number,b: number,x: number)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)},NS='http://www.w3.org/2000/svg';
const say=(...w: string[])=>{const i=WORDS.findIndex((_,i)=>w.every((x,k)=>WORDS[i+k]?.[0].toLowerCase().replace('’',"'").replace(/[^a-z']/g,'')===x));if(i<0)throw Error('not spoken: '+w);return WORDS[i][1]};
const T={home:say('we','are'),caravan:say("there's"),gone:WORDS.find(w=>w[0].startsWith('ahead'))![2]};
// ---- the map, exactly as in the menu, taken apart so that it can move
const svg=$('#way'),[ground,road]=svg.querySelectorAll(':scope>g'),here=svg.querySelector(':scope>circle'),[dashes,heads]=road.querySelectorAll('path'),ring0=road.querySelector('circle'),home=road.querySelector('text');
const make=(n: string,a: Record<string,string | number | null>,to: Element=svg)=>{const e=document.createElementNS(NS,n);for(const k in a)e.setAttribute(k,String(a[k]));to.append(e);return e};
const pieces=(p: Element,o: Record<string,string | number>)=>{const L=p.getAttribute('d')!.split(/(?=M)/).map(d=>make('path',{d,...o},road));p.remove();return L};
const D=pieces(dashes,{fill:'none',stroke:'#fffaf0','stroke-width':3.4,'stroke-linecap':'round'}),A=pieces(heads,{fill:'#fffaf0'});
const start=(p: SVGElement)=>p.getAttribute('d')!.match(/-?[\d.]+/g)!.slice(0,2).map(Number),order=D.map(start);
const step=A.map(a=>{const [x,y]=start(a);let b=0,m=1e9;order.forEach(([u,v],i)=>{const d=Math.hypot(u-x,v-y);if(d<m){m=d;b=i}});return b});
ground.setAttribute('opacity',String(1));road.setAttribute('opacity',String(1));const X=+here.getAttribute('cx')!,Y=+here.getAttribute('cy')!;
// the march so far: from the eastern border to where he stands now
const came=make('path',{d:`M1172 372C1150 408 1168 436 1132 462S1096 500 1078 530S1048 556 ${X} ${Y}`,fill:'none',stroke:'#fffaf0','stroke-width':4,'stroke-linecap':'round'}) as SVGPathElement,long=came.getTotalLength();came.setAttribute('stroke-dasharray',String(long));
const rings=[0,1,2].map(()=>make('circle',{cx:X,cy:Y,fill:'none',stroke:'#e8402a'}));svg.append(here);
const glow=make('circle',{cx:ring0.getAttribute('cx'),cy:ring0.getAttribute('cy'),fill:'none',stroke:'#ffd277','stroke-width':3},road),man=make('path',{d:'M0 -15L10 10L0 5L-10 10Z',fill:'#fffaf0',stroke:'#141c28','stroke-width':1.5});
const name=make('text',{x:X,y:Y+44});name.textContent='Caravan';
// ---- captions: the colour runs through the letters as they are spoken
interface Said{w:string;a:number;b:number;e:HTMLElement}
const box=$('#say'),caps: Said[][]=[];for(const [w,a,b,n] of WORDS){(caps[n]??=[]).push({w,a,b} as Said)}
const lines=caps.map((L,n)=>{const d=box.appendChild(document.createElement('p'));for(const o of L){o.e=d.appendChild(document.createElement('span'));o.e.textContent=o.w;o.e.dataset.w=o.w;d.append(' ')}return{d,a:L[0].a-.18,b:Math.max(L.at(-1)!.b+.35,n+1<caps.length?Math.min(caps[n+1][0].a-.2,L.at(-1)!.b+1.1):L.at(-1)!.b+.5)}});
window.paint=(t: number)=>{
 const show=ss(.15,1.3,t)*(1-ss(T.gone,T.gone+3,t)),go=ss(.5,T.home-.15,t),at=T.home-.2,be=cl((t-at)/.45),way=ss(T.home,T.home+2.1,t);
 $('#shade').style.opacity=String(show);svg.style.opacity=String(show);svg.style.transform=`translate(-50%,-50%) scale(${1+.012*t/2})`;
 came.setAttribute('stroke-dashoffset',String(long*(1-go)));came.setAttribute('opacity',String(.95-.45*be));
 const p=came.getPointAtLength(long*go),q=came.getPointAtLength(Math.max(0,long*go-3));man.setAttribute('transform',`translate(${p.x} ${p.y}) rotate(${Math.atan2(p.y-q.y,p.x-q.x)*57.3+90}) scale(1.25)`);man.setAttribute('opacity',String(ss(.4,.8,t)*(1-cl(be*2))));
 // he arrives and becomes the red point
 here.setAttribute('opacity',String(be?1:0));here.setAttribute('r',String(11*(be<1?be*(1+1.4*(1-be)):1+.07*Math.sin(t*5))));
 rings.forEach((r,i)=>{const u=Math.max(cl((t-at-.05-i*.28)/1.3),0),k=u>0&&u<1?1:0;r.setAttribute('r',String(11+u*46));r.setAttribute('stroke-width',String(4*(1-u)+.5));r.setAttribute('opacity',String(k*(1-u)*.95))});
 const n=way*(D.length+1);D.forEach((d,i: number)=>d.setAttribute('opacity',String(cl(n-i)*.95)));A.forEach((d,i)=>d.setAttribute('opacity',String(cl(n-step[i]-.4))));
 const h=ss(T.home+1.7,T.home+2.3,t);ring0.setAttribute('opacity',String(.25+.75*h));home.setAttribute('opacity',String(.25+.75*h));home.style.fill=h>.5?'#ffd98c':'#fffaf0';const g=cl((t-T.home-1.9)/1.5);glow.setAttribute('r',String(8+g*48));glow.setAttribute('opacity',String(g>0&&g<1?1-g:0));
 name.setAttribute('opacity',String(ss(T.caravan-.1,T.caravan+.5,t)));
 for(const l of lines){const o=ss(l.a,l.a+.16,t)*(1-ss(l.b-.14,l.b,t));l.d.style.opacity=String(o);l.d.style.transform=`translate(-50%,${14*(1-ss(l.a,l.a+.25,t))}px)`}
 for(const c of caps)for(const o of c){const u=cl((t-o.a)/Math.max(.12,o.b-o.a)),live=t>=o.a-.05&&t<o.b+.08,k=ss(o.a-.08,o.a+.08,t)*(1-ss(o.b,o.b+.2,t));o.e.style.setProperty('--u',(u*112-6)+'%');o.e.style.transform=`scale(${1+.07*k})`;o.e.classList.toggle('live',live)}
};
}
