// The body mesh, packed. Every point, face and weight has a mirror twin, so only one side is stored,
// as differences from its neighbours, one kind of number after another. pack.ts writes it.
export const KINDS=120;
// Kinds that behave alike share a column.
export const column=(k: number)=>k<16?k:k<32?16+k%4:k<96?20+(k>>4):k<106?30+((k-96)/3|0):k;
// Both directions run one walk: it is given each number to write, or handed the one that was read.
export interface Tape{byte:(k: number,v: number)=>number;num:(k: number,v: number)=>number}
export function walk({byte,num}: Tape,n: number,f: number,out: Uint8Array,given?: Uint8Array){
  const P=new Int16Array(out.buffer,0,n*3),Q=new Uint16Array(f),W=new Uint8Array(n*8);
  const gp=given&&new Int16Array(given.buffer,0,n*3),gq=given&&new Uint16Array(given.slice(n*6,n*6+f*2).buffer),gw=given&&given.slice(n*6+f*2);
  // Faces. A new point always has the next number.
  const twin=new Int32Array(n).fill(-1),faces=f/4,mirrored=new Int32Array(faces).fill(-1);
  const source=given&&twins(n,gp!,gq!);
  let next=0,from=-1;const v=[0,0,0,0];
  for(let j=0;j<faces;j++){
    const at=j*4;
    let s=source?source[j]:0;
    if(s>=j)s=-1;
    if(byte(from<0?0:1,s>=0?1:0)){
      s=(from+1)+num(2,s-from-1);from=s;
      const turn=byte(3,given?turned(gq!,source!.points,s,j):0);
      for(let k=0;k<4;k++){
        const o=Q[s*4+(turn-k+4)%4];
        let x=twin[o];
        if(x<0)x=pick(6,given?gq![at+k]:0,o);
        v[k]=x;twin[o]=x;twin[x]=o
      }
    }else{
      from=-1;
      let hit=127;
      if(given)for(let h=0;h<Math.min(120,j*4)&&hit===127;h++){const o=(j-1-(h>>2))*4;if(Q[o+(h+1&3)]===gq![at]&&Q[o+(h&3)]===gq![at+1])hit=h}
      hit=byte(4,hit);
      const o=(j-1-(hit>>2))*4,old=hit<127;
      if(old){v[0]=Q[o+(hit+1&3)];v[1]=Q[o+(hit&3)]}
      else{v[0]=pick(8,given?gq![at]:0,j?Q[at-4]:0);v[1]=pick(10,given?gq![at+1]:0,v[0])}
      v[2]=pick(12,given?gq![at+2]:0,old?v[1]+Q[o+(hit+2&3)]-v[0]:v[1]);
      v[3]=pick(14,given?gq![at+3]:0,v[2])
    }
    for(let k=0;k<4;k++)Q[at+k]=v[k];
  }
  function pick(k: number,v: number,near: number){
    if(byte(k+1,v===next?1:0))return next++;
    return near+num(k,v-near)
  }
  // Points on the middle line are their own twins.
  // Neighbours by face: [beside, across, beside].
  const first=new Uint32Array(n+1),round=new Uint16Array(f*3);
  for(let i=0;i<f;i++)first[Q[i]]+=3;
  for(let i=0,s=0;i<=n;i++)first[i]=s+=first[i];
  for(let i=f-1;i>=0;i--){const b=i&~3,a=first[Q[i]]-=3;round[a]=Q[b+(i+1&3)];round[a+1]=Q[b+(i+2&3)];round[a+2]=Q[b+(i+3&3)]}
  const done=new Uint8Array(n),rank=new Uint8Array(n);
  const visit=(v: number)=>{
    const guess=[0,0,0],r=round,start=first[v],end=first[v+1];let k=0,c=2,like=-1;
    for(let i=start;i<end;i+=3){
      const a=r[i],b=r[i+1],d=r[i+2];
      if(done[a])like=a;else if(done[d])like=d;
      if(done[a]&&done[b]&&done[d]){for(let j=0;j<3;j++)guess[j]+=P[a*3+j]+P[d*3+j]-P[b*3+j];k++}
    }
    if(k>1)c=3;
    else if(!k){c=1;for(let i=start;i<end;i++)if((i-start)%3!==1&&done[r[i]]){for(let j=0;j<3;j++)guess[j]+=P[r[i]*3+j];k++}}
    const t=twin[v];
    for(let j=0;j<3;j++){
      if(!j&&t===v)continue;
      const g=k?Math.round(guess[j]/k):0;
      P[v*3+j]=g+num(16+c*3+j,given?gp![v*3+j]-g:0)
    }
    let left=255;
    for(let i=0;i<4;i++)W[v*8+i]=byte(32+i*16+(like<0?15:W[like*8+i]),given?gw![v*8+i]:0);
    for(let i=0;i<3&&left;i++){
      const w=given?gw![v*8+4+i]:0,p=like<0?0:W[like*8+4+i],kind=byte(96+i*3+(p===255?0:p?2:1),w===left?1:w?0:2);
      left-=W[v*8+4+i]=kind===1?left:kind===2?0:p+num(106+i,w-p)
    }
    W[v*8+7]=left;
    done[v]=1;
    if(t!==v){
      done[t]=1;P[t*3]=-P[v*3];P[t*3+1]=P[v*3+1];P[t*3+2]=P[v*3+2];
      // The pairs of bones 3 and 4, 5 and 6 and so on are left and right.
      for(let i=0;i<4;i++){const b=W[v*8+i];W[t*8+i]=b>2?(b-1^1)+1:b;W[t*8+4+i]=W[v*8+4+i]}
    }
  };
  const waiting: number[][]=[[],[],[]];
  for(let s=0;s<n;s++){
    waiting[0].push(s);
    for(;;){
      let v=-1;
      for(let l=2;l>=0&&v<0;l--)while(waiting[l].length){const x=waiting[l].pop()!;if(!done[x]&&rank[x]>=l){v=x;break}}
      if(v<0)break;
      visit(v);
      for(const c of twin[v]===v?[v]:[v,twin[v]])for(let e=first[c];e<first[c+1];e++){
        const t=round[e],r=round;if(done[t])continue;
        let l=1;
        for(let i=first[t];i<first[t+1];i+=3)if(done[r[i]]&&done[r[i+1]]&&done[r[i+2]])l=2;
        rank[t]=l;waiting[l].push(t)
      }
    }
  }
  out.set(new Uint8Array(Q.buffer),n*6);out.set(W,n*6+f*2);
  return out
}
// For the packer: the mirror twin of every face, and of every point.
export function twins(n: number,p: Int16Array,q: Uint16Array){
  const at=new Map<string,number>(),key=(i: number,s: number)=>s*p[i*3]+','+p[i*3+1]+','+p[i*3+2],points=new Int32Array(n);
  for(let i=0;i<n;i++)at.set(key(i,1),i);
  for(let i=0;i<n;i++)points[i]=at.get(key(i,-1))!;
  const id=(v: number[])=>v.sort((a,b)=>a-b).join(),faces=new Map<string,number>(),list=(i: number)=>[...q.subarray(i*4,i*4+4)];
  const out=new Int32Array(q.length/4) as Int32Array & {points:Int32Array};
  for(let i=0;i<out.length;i++)faces.set(id(list(i)),i);
  for(let i=0;i<out.length;i++)out[i]=faces.get(id(list(i).map(v=>points[v])))!;
  out.points=points;
  return out
}
const turned=(q: Uint16Array,points: Int32Array,s: number,j: number)=>[0,1,2,3].findIndex(t=>[0,1,2,3].every(k=>points[q[s*4+(t-k+4)%4]]===q[j*4+k]));
export function unpack(data: Uint8Array,n: number,f: number){
  const at=new Uint32Array(KINDS),of=Uint8Array.from(at,(_,k)=>column(k));
  let start=KINDS*2;for(let k=0;k<KINDS;k++){at[k]=start;start+=data[k*2]|data[k*2+1]<<8}
  const next=(k: number)=>data[at[of[k]]++];
  return walk({byte:next,num(k){
    let z=next(k);
    if(z===255)z=next(k)|next(k)<<8|next(k)<<16;else if(z>=192)z=(z-192)<<8|next(k);
    return z&1?-(z+1>>1):z>>1
  }},n,f,new Uint8Array(n*14+f*2))
}
