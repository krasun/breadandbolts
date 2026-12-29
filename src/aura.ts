import * as T from 'three';

import type {Husk} from './types.ts';
// A faint blue light around defenders played by other people. It grows with distance so a
// teammate stays easy to find, and the body and terrain still cover it.
export function auras(scene: T.Scene,max=9){
  const geometry=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(2,2);
  geometry.setIndex(quad.index);geometry.setAttribute('position',quad.attributes.position);
  const at=new T.InstancedBufferAttribute(new Float32Array(max*3),3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('anchor',at);geometry.instanceCount=0;
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:{value:0}},
    vertexShader:`attribute vec3 anchor;varying vec2 v;
      void main(){v=position.xy;vec4 p=viewMatrix*vec4(anchor,1.);float d=-p.z;
        p.xy+=position.xy*vec2(.7,1.2)*max(1.,d/75.);
        p.xyz*=1.+.6/max(d,1.); // Sit just behind the body.
        gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying vec2 v;uniform float time;
      void main(){float m=max(0.,1.-dot(v,v));
        gl_FragColor=vec4(vec3(.3,.95,2.3),m*m*(.26+.03*sin(time*2.4)));}`});
  const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh);
  return {mesh,update(people: Husk[],t: number){let n=0;
    for(const h of people)if(n<max&&!h.gone&&h.st!=='dead')at.setXYZ(n++,h.p.x,h.p.y+.95*(h.scale||1),h.p.z);
    geometry.instanceCount=n;mesh.visible=n>0;at.needsUpdate=true;material.uniforms.time.value=t}}
}
