# Mixes music, game sounds and shouts. Times are in steps of the music (Q seconds each).
# python3 mix.py <sound folder> <music.f32> <effects.f32> <out.f32> [seconds of the map before it] [steps the last seconds add]
# The map opens with the legionary's voice over the bars of the same track that lead up to the first shot.
import numpy as np,sys
SND,MUSIC,FX,OUT=sys.argv[1:5];LEAD=float(sys.argv[5]) if len(sys.argv)>5 else 0;MORE=int(sys.argv[6]) if len(sys.argv)>6 else 0
sr=48000;B=.692;S=lambda a:round(sr*a);N=30*sr
rd=lambda f:np.fromfile(f,'<f4').reshape(-1,2).astype(float)
Q=.26772;B=Q;sc=rd(MUSIC);T0=55.78-42*Q
t=np.arange(N)/sr;music=sc[S(T0):S(T0)+N];music=np.pad(music,((0,N-len(music)),(0,0)))
# undo the start of the game's loop fade so the last hits land with full weight under the title
music=music*np.interp(t,[0,26.4,27.8,28.6,30],[2.05,2.05,3.0,3.4,3.4])[:,None]
# carry the quiet break a little louder for phones
music*=np.interp(t,[0,4.9,5.5,9.6,11.1,11.24],[1,1,1.45,1.45,1.1,1])[:,None]
# The last seconds repeat the 13 steps before them, where the drums fall the same way, so the pulse never breaks.
# The drums rise to the end of the clock, hold their breath for half a step, and land.
END=round(30*60+int(MORE*Q*60))/60;X=END-30;Z=lambda b:b+X/B
if MORE:
 a=S(101.5*B);n=S(MORE*B);f=S(.02);k=np.linspace(0,1,f)[:,None];loop=music[a-n:].copy();loop[:f]=loop[:f]*k+music[a:a+f]*(1-k);N=S(END);music=np.concatenate([music[:a],loop])[:N];t=np.arange(N)/sr
 music*=np.interp(t/B,[101.5,109.5,112.9,113.05,113.4,113.5,114.5,117],[1,1.12,1.3,.3,.3,1.3,1.1,1])[:,None]
fx=rd(FX);fx=np.pad(fx,((0,max(0,N-len(fx))),(0,0)))[:N]
vo=np.zeros_like(fx);duck=np.ones(N)
src={k:np.fromfile(SND+'/'+f+'.f32','<f4').astype(float) for k,f in(('7.5','orders'),('5.5','cries'))}
W=dict(road=('7.5',.055,1.81),hold=('7.5',2.3,3.95),loose=('7.5',5.21,6.15),ow=('5.5',.5,1.19),ugh=('5.5',3.42,4.14))
def lay(v,at,peak,pan,d):
 v=v*peak/np.abs(v).max()
 for o,g,p in((0,1,pan),(.077,.14,1-pan),(.162,.08,pan),(.241,.045,1-pan)):
  j=S(at+o);m=min(len(v),N-j)
  if m>0:vo[j:j+m]+=v[:m,None]*np.sqrt([[2*(1-p),2*p]])*g
 e=at+len(v)/sr;duck[:]*=1-d*np.clip((t-at+.08)/.08,0,1)*np.clip((e+.12-t)/.12,0,1)
def cast(w,at,peak,pan=.5,pitch=1.,d=.12):
 k,x,y=W[w];v=src[k][S(x):S(y)];v=np.interp(np.arange(0,len(v)-1,pitch),np.arange(len(v)),v);v[:600]*=np.linspace(0,1,600);v[-1800:]*=np.linspace(1,0,1800);lay(v,at,peak,pan,d)
def eagle(at,peak,pan,L=.95):
 u=np.arange(S(L))/sr/L;f=np.interp(u,[0,.10,.3,1],[2300,3350,3050,1950])*(1+.012*np.sin(2*np.pi*31*u*L));ph=2*np.pi*np.cumsum(f)/sr
 rg=np.random.default_rng(3).standard_normal(len(u));rg=np.convolve(rg,np.ones(24)/24,'same');rg/=rg.std()
 env=np.interp(u,[0,.05,.35,.8,1],[0,1,.8,.35,0]);lay((np.sin(ph)+.38*np.sin(2*ph+.5)+.16*np.sin(3*ph))*(1+.35*rg)*env,at,peak,pan,.05)
eagle(12.5*B,.22,.42);eagle(21.5*B,.13,.6,.8)
cast('road',29.2*B,.52,.45);cast('hold',35*B,.40,.55);cast('loose',42.3*B,.44,.45)
for w,b,g,p,q in[('ugh',45.2,.34,.55,1),('ow',51,.34,.6,1.05),('ugh',64.4,.40,.5,.92),('ow',74.6,.34,.6,.92),('ow',78.5,.32,.4,1.1),('ugh',84.5,.3,.7,.9),('ugh',94,.34,.45,1.05),('ow',96,.3,.35,1.05),('ugh',99.3,.42,.5,.8)]:cast(w,b*B,g,p,q)
rng=np.random.default_rng(4)
for at in(95*B,):
 for i in range(8):cast('loose',at+rng.uniform(0,.5),.04,rng.uniform(.1,.9),rng.uniform(.68,.98),0)
db=lambda a:round(20*np.log10(a.std()+1e-9),1)
fx*=np.interp(t,[0,57*B,58*B,71*B,72*B,Z(104)*B,Z(107)*B,END],[.85,.85,.5,.5,.85,.85,.3,.15])[:,None]
m=music*duck[:,None]*1.15
for x,y in((0,15),(15,33),(33,42),(42,57),(57,72),(72,90),(90,101.5),(101.5,Z(104)),(Z(104),Z(111))):z=slice(S(x*B),S(y*B));print(x,y,'music',db(m[z]),'fx',db(fx[z]),'voice',db(vo[z]))
mix=(m+fx+vo)*np.interp(t,[0,.01,END-.7,END-.02,END],[1 if LEAD else 0,1,1,0,0])[:,None]
if LEAD:
 n=S(LEAD);u=np.arange(n)/sr;v=np.fromfile(SND+'/story.f32','<f4').astype(float);v=np.pad(v,(0,max(0,n-len(v))))[:n]
 # rumble out, then even the quiet words up toward the loud ones
 F=np.fft.rfft(v);fr=np.fft.rfftfreq(n,1/sr);v=np.fft.irfft(F*(fr/70)**4/(1+(fr/70)**4),n);e=np.sqrt(np.convolve(v*v,np.ones(4800)/4800,'same'));ref=np.percentile(e[e>e.max()*.1],70)
 v*=np.where(e>ref*.06,(np.maximum(e,ref*.12)/ref)**-.45,1);loud=np.sqrt(np.mean(v[np.abs(e)>e.max()*.12]**2));v=v*.19/loud;p=np.abs(v);v=np.where(p>.6,np.sign(v)*(.6+.25*np.tanh((p-.6)/.25)),v)
 room=sum(np.concatenate([np.zeros(S(d)),v[:n-S(d)]])*g for d,g in((.031,.10),(.053,.07),(.089,.045)))
 bed=sc[S(T0)-n:S(T0)]*2.05*1.15*np.interp(u,[0,.5,LEAD-1.1,LEAD-.05,LEAD],[.42,.15,.15,1,1])[:,None]
 lead=bed+(v+room)[:,None];print('map music',db(bed),'voice',db(v));mix=np.concatenate([lead,mix])
mix.astype('<f4').tofile(OUT)
