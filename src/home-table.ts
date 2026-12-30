// The table is still. Bake its shadow from the side window once, at a scale
// where the cup's handle and even individual grapes can shade their neighbours.
import * as T from 'three';
import {TABLE_Z} from './farm.ts';
import {LIGHT} from './light.ts';

export function lightTable(scene: T.Scene, r: T.WebGLRenderer) {
  const table = scene.children.find(o => o.userData.supper) as T.Mesh<T.BufferGeometry, T.Material>;
  const resolution = LIGHT ? 512 : 1024;
  const depth = new T.DepthTexture(resolution, resolution, T.UnsignedIntType);
  depth.compareFunction = T.LessEqualCompare;
  depth.minFilter = depth.magFilter = T.LinearFilter;
  const image = new T.WebGLRenderTarget(resolution, resolution, {depthTexture: depth});
  const view = new T.OrthographicCamera(-1.95, 1.95, 1.95, -1.95, 0.1, 9);
  view.position.set(5, 3.08, TABLE_Z + 1.6);
  view.lookAt(9, 0.92, TABLE_Z);
  view.updateMatrixWorld();
  const depthScene = new T.Scene();
  const caster = new T.Mesh(table.geometry, new T.MeshDepthMaterial({side: T.DoubleSide, colorWrite: false}));
  depthScene.add(caster);
  function imprint() {
    const previous = r.getRenderTarget();
    r.setRenderTarget(image);
    r.clear();
    r.render(depthScene, view);
    r.setRenderTarget(previous);
  }
  imprint();
  r.domElement.addEventListener('webglcontextrestored', imprint);
  const material = table.material;
  const base = material.onBeforeCompile;
  material.customProgramCacheKey = () => 'home-table';
  material.onBeforeCompile = (s, renderer) => {
    base.call(material, s, renderer);
    s.uniforms.windowDepth = {value: depth};
    s.uniforms.intoWindow = {value: new T.Matrix4().multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse)};
    const glsl = `
      uniform highp sampler2DShadow windowDepth;
      uniform mat4 intoWindow;
      float tableShadow(vec3 point){
        vec3 p=(intoWindow*vec4(point,1.)).xyz*.5+.5;
        if(any(greaterThan(abs(p-.5),vec3(.49)))) return 1.;
        float shade=0.;
        for(int i=0;i<${LIGHT ? 4 : 12};i++){
          float f=float(i)+.5;
          vec2 offset=vec2(cos(f*2.4),sin(f*2.4))*sqrt(f)*.00099;
          shade+=texture(windowDepth,vec3(p.xy+offset,p.z-${LIGHT ? '.00265' : '.00113'}));
        }
        return shade/${LIGHT ? '4.' : '12.'};
      }`;
    if (LIGHT) {
      s.vertexShader = 'varying vec3 tablePoint;\n' + s.vertexShader.replace('gl_Position=', 'tablePoint=w; gl_Position=');
      s.fragmentShader =
        glsl +
        'varying vec3 tablePoint;\n' +
        s.fragmentShader.replace('vec4(c*mix', 'vec4(c*mix(.65,1.,tableShadow(tablePoint))*mix');
    } else {
      s.fragmentShader =
        glsl +
        '\n' +
        s.fragmentShader
          .replace(
            'float roughnessFactor=',
            `
        // The loaf is marked by the baker. Fine flour adheres in the scored cracks.
        if (abs(vM.w-.048)<.0004) {
          vec2 crust=vec2(vO.x+.31*vO.z,vO.z+vO.y*.92);
          vec4 grain=texture2D(tN,crust*13.);
          vec2 crack=texture2D(tN,crust*3.).rg;
          float dust=smoothstep(.50,.77,grain.a*.55+crack.r*.45);
          float pore=smoothstep(.61,.79,grain.g);
          diffuseColor.rgb*=.62+.68*grain.a-.37*pore;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.81,.625,.394),dust*.42);
          rel+=grain.a*.00094-.0011*pore+crack.x*.00072;
        }
        float roughnessFactor=`
          )
          .replace(
            '#include <lights_fragment_end>',
            `#include <lights_fragment_end>
        vec3 N=(vec4(normal,0.)*viewMatrix).xyz;
        vec3 L=normalize(vec3(-1.,.54,.4));
        vec3 E=normalize(cameraPosition-farmPoint);
        float litSide=tableShadow(farmPoint+N*.004);
        reflectedLight.directDiffuse*=.15+.85*litSide;
        reflectedLight.indirectDiffuse*=.64+.36*litSide;
        float gloss=1.-smoothstep(.3,.85,roughnessFactor);
        float gleam=pow(max(0.,dot(N,normalize(L+E))),mix(18.,109.,gloss));
        reflectedLight.directSpecular+=litSide*vec3(1.,.736,.45)*gleam*gloss;
        // A sliver of sky in the dark wine, split by the window's mullion.
        if(abs(vM.w-.047)<.0004){
          vec3 reflected=reflect(-E,N);
          vec2 glassUV=reflected.xy-vec2(.204,.259);
          float pane=(1.-smoothstep(.021,.03,abs(glassUV.x)))*(1.-smoothstep(.012,.025,abs(glassUV.y)));
          pane*=smoothstep(.001,.003,abs(glassUV.x));
          reflectedLight.directSpecular+=vec3(1.,.89,.73)*pane*.46;
          reflectedLight.indirectSpecular*=.23;
        }
      `
          );
    }
  };
}
