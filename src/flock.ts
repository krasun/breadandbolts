import * as T from 'three';
import {sstep} from './core.ts';
import {LIGHT} from './light.ts';
import {eagles} from './eagle.ts';

// Golden eagles over the basin. They ride the warm air in circles and beat their wings now and then.
export function birds(scene: T.Scene){
  const count=8,mesh=eagles(count,LIGHT?0:1);scene.add(mesh);
  const at=Array.from({length:count},()=>new T.Vector3()),M=new T.Matrix4(),E=new T.Euler(0,0,0,'YXZ'),Q=new T.Quaternion(),ONE=new T.Vector3(1,1,1);
  const fly=(t: number)=>{
    for(let i=0;i<count;i++){
      const phase=i*2.43,near=i===7; // one of them circles over the ledge
      const a=t*(.217+i*.004)+i*.23+.44,c=Math.cos(a),s=Math.sin(a),r=34+6*Math.cos(phase);
      at[i].set((near?20:i<5?-48:42)+c*r,(near?31:28)+3*Math.sin(phase)+2.5*Math.sin(a*1.53),(near?-34:i<5?-124:-86)+s*r);
      // four or five beats, then a long glide
      const wave=Math.sin(t*.43+phase),beat=sstep(.55,.80,wave),climb=2.5*1.53*Math.cos(a*1.53)*.23;
      E.set(climb*.10+.10*beat,Math.atan2(s,-c),-.30-.10*Math.sin(phase+t*.7)-.05*Math.sin(t*1.9+phase));
      mesh.set(i,M.compose(at[i],Q.setFromEuler(E),ONE),t*14.5+phase,.06+.80*beat,t+phase,.10+.10*Math.sin(t*.31+phase))
    }
  };
  fly.at=at;
  return fly
}
