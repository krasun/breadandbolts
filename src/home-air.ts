// A faint trace of the hearth and chaff drifting out of the fields. Neither
// effect uses the simulation's random stream, timers or particle budget.
import * as T from 'three';
import {U, hash} from './core.ts';
import {LIGHT} from './light.ts';

export function farmAir(scene: T.Scene, sun: T.DirectionalLight) {
  const smoke = new T.InstancedBufferGeometry();
  smoke.setAttribute('position', new T.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  smoke.setIndex([0, 1, 2, 0, 2, 3]);
  smoke.instanceCount = LIGHT ? 14 : 27;
  const hearth = new T.Mesh(
    smoke,
    new T.ShaderMaterial({
      uniforms: {time: U.time, tN: U.tN},
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying vec2 puff;
      varying float density,shift;
      uniform float time;
      void main(){
        float i=float(gl_InstanceID);
        float age=fract(i/${smoke.instanceCount}.+time*.107);
        float born=time-age/.107;
        float drift=age*age;
        vec3 wind=vec3(4.3*drift+.49*age*sin(born*1.8),
          6.8*age-.92*drift+.38*age*sin(.92*born),-1.43*age+.69*age*cos(1.04*born));
        vec4 center=modelViewMatrix*vec4(wind,1.);
        float a=3.*born+1.1*age;
        puff=mat2(cos(a),-sin(a),sin(a),cos(a))*position.xy;
        density=smoothstep(.0,.078,age)*(1.-smoothstep(.09,1.,age));
        shift=i*.267+time*.02;
        center.xy+=position.xy*(.61+age*4.4);
        gl_Position=projectionMatrix*center;
      }`,
      fragmentShader: `
      varying vec2 puff;
      varying float density,shift;
      uniform sampler2D tN;
      void main(){
        float r=dot(puff,puff);
        float swirls=texture2D(tN,puff*.16+shift).r+.38*texture2D(tN,puff*.54-shift).r;
        float a=1.-smoothstep(.002,.238,r);
        gl_FragColor=vec4(vec3(${LIGHT ? '.82,.78,.71' : '.98,.828,.665'}),a*density*smoothstep(.38,1.,swirls)*.137);
      }`
    })
  );
  hearth.position.set(11.735, 10.12, -26.545);
  smoke.boundingSphere = new T.Sphere(new T.Vector3(2, 3, -1), 7);
  scene.add(hearth);
  if (LIGHT) return;

  // A repeating patch in world space, with a soft fade before it wraps.
  // Sample the existing sun map so only flecks in a shaft of sunlight shine.
  const points = new T.BufferGeometry();
  const field = new Float32Array(1024 * 3);
  for (let i = 0; i < field.length; i++) field[i] = hash(i, 171);
  points.setAttribute('position', new T.BufferAttribute(field, 3));
  const dust = new T.Points(
    points,
    new T.ShaderMaterial({
      uniforms: {time: U.time, sun: U.sun, shade: {value: null}, intoLight: {value: sun.shadow.matrix}, pixels: {value: 0}},
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `
      #include <packing>
      uniform float time,pixels;
      uniform vec3 sun;
      uniform sampler2D shade;
      uniform mat4 intoLight;
      varying float glow;
      void main(){
        vec3 box=vec3(24.,10.,24.);
        float a=position.z*73., t=time*(.6+.5*position.y);
        vec3 drift=vec3(.37*t+.22*sin(t+a),.19*sin(t*1.26+a)+.105*t,-.11*t+.23*cos(t*.8+a));
        vec3 r=mod(position*box-cameraPosition+drift+.5*box,box)-.5*box;
        vec3 p=cameraPosition+r;
        vec4 q=intoLight*vec4(p,1.);
        float d=length(r);
        float fade=(1.-smoothstep(6.,11.95,d))*(1.-smoothstep(3.7,5.,abs(r.y)))*smoothstep(.52,1.66,d);
        float seen=smoothstep(.26,.98,dot(r/max(d,.001),sun));
        float lit=smoothstep(q.z-.0002,q.z+.0002,unpackRGBAToDepth(texture2D(shade,q.xy)));
        float sz=pixels*(.002+.004*position.x)*projectionMatrix[1].y/max(1.,d);
        glow=fade*lit*(.11+.95*seen)*(.4+.6*abs(sin(a+time*2.1)))*min(.81,sz*.27);
        gl_PointSize=clamp(1.15+sz,1.,6.);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
      fragmentShader: `
      varying float glow;
      void main(){
        vec2 r=gl_PointCoord-.5;
        gl_FragColor=vec4(1.38,1.04,.53,glow*(1.-smoothstep(.0,.25,dot(r,r))));
      }`
    })
  );
  dust.frustumCulled = false;
  dust.onBeforeRender = r => {
    dust.material.uniforms.shade.value = sun.shadow.map?.texture;
    dust.material.uniforms.pixels.value = (r.getRenderTarget()?.height ?? 0) * 0.5;
  };
  scene.add(dust);
}
