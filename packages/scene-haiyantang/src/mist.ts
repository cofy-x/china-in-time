import * as T from 'three';

// Moving on software: use mean light between the eye and the surface.
// Keep the angular profile and height, without treating it as a new shadow.
export const swiftAir = /* glsl */ `
  float airyPath(vec3 p,vec3 sun){
    vec3 v=p-cameraPosition;
    float d=max(length(v),.01);
    float mu=clamp(dot(v,sun)/d,0.,1.);
    float phase=smoothstep(.54,1.,mu)/(1.+11.*(1.-mu));
    float h=.5*(p.y+cameraPosition.y);
    return min(d,39.)*phase*.54*exp2(-.1*max(0.,h-1.));
  }
`;
export function movingLeaves(mat: T.MeshBasicMaterial, sun: T.DirectionalLight) {
  mat.customProgramCacheKey = () => 'haiyantang-travel-air';
  mat.onBeforeCompile = (s) => {
    s.uniforms.uSun = { value: sun.position.clone().normalize() };
    s.vertexShader =
      'uniform vec3 uSun; varying float air;\n' +
      swiftAir +
      s.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nair=airyPath((modelMatrix*vec4(position,1.)).xyz,uSun);',
      );
    s.fragmentShader =
      'varying float air;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        'outgoingLight+=air*vec3(.012,.0072,.0033);\n#include <opaque_fragment>',
      );
  };
}

// A view-dependent integral of illuminated air, shared between the masonry
// and the tree canopy. Four *disjoint* depth bands in metres, with the
// visible part of the final interval reconstructed at the shaded surface.
const integral = /* glsl */ `
  uniform sampler2D uMist;
  uniform vec2 uMistPixel;
  vec3 veil(vec3 c,vec3 eye) {
    if(uMistPixel.x==0.)return c;
    float d=length(eye);
    vec4 weights=clamp(vec4(d)-vec4(0.,4.,11.,21.),vec4(0.),vec4(4.,7.,10.,18.));
    vec4 haze=textureLod(uMist,gl_FragCoord.xy*uMistPixel,.62);
    float t=dot(haze,weights);
    return c*exp(-t*.007)+vec3(1.,.603,.273)*t*.012;
  }
`;
const integrate = /* glsl */ `
  varying vec3 ray;
  uniform mat4 sunCamera;
  uniform highp sampler2DShadow shade;
  uniform vec3 light;
  void main(){
    vec3 line=normalize(ray);
    float mu=max(0.,dot(line,light));
    float phase=smoothstep(.54,1.,mu)/(1.+11.*(1.-mu));
    if(phase<.003){gl_FragColor=vec4(0.);return;}
    vec3 start=(sunCamera*vec4(cameraPosition,1.)).xyz;
    vec3 delta=mat3(sunCamera)*line;
    vec4 totals=vec4(0.);
    vec4 from=vec4(0.,4.,11.,21.);
    vec4 lengthM=vec4(4.,7.,10.,18.);
    // Pixel-stable stratification avoids rings and temporal accumulation.
    float offset=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    for(int j=0;j<4;j++){
      for(int k=0;k<STEPS;k++){
        float t=from[j]+lengthM[j]*(float(k)+offset)/float(STEPS);
        vec3 q=start+delta*t;
        float visible=texture(shade,q);
        float dist=max(abs(q.x-.5),abs(q.y-.5));
        visible=mix(visible,.33,smoothstep(.42,.5,dist));
        float h=cameraPosition.y+line.y*t;
        totals[j]+=visible*exp2(-.1*max(0.,h-1.));
        offset=fract(offset+.618034);
      }
    }
    gl_FragColor=totals*(phase/float(STEPS));
  }
`;

export function mist(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera, low: boolean) {
  const sheet = new T.WebGLRenderTarget(1, 1, {
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  });
  const tex = { value: null as T.Texture | null },
    pixel = { value: new T.Vector2() };
  const depth = { value: null as T.Texture | null };
  const inverse = { value: new T.Matrix4() },
    projection = { value: new T.Matrix4() },
    towards = { value: new T.Vector3() };
  const material = new T.ShaderMaterial({
    uniforms: { unproject: inverse, sunCamera: projection, shade: depth, light: towards },
    defines: { STEPS: low ? 6 : 10 },
    toneMapped: false,
    depthTest: false,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform mat4 unproject;
      varying vec3 ray;
      void main(){
        gl_Position=vec4(position.xy,0.,1.);
        ray=(unproject*gl_Position).xyz;
      }
    `,
    fragmentShader: integrate,
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  const pass = new T.Scene();
  pass.add(quad);
  quad.frustumCulled = false;
  let requested = false;
  // Called once by the first participating material, after the shadow map
  // is current. Exclude the planar reflection, alternate cameras and travel.
  function resolve(sun: T.DirectionalLight) {
    requested = false;
    if (!sun.shadow.map?.depthTexture) return;
    const { width, height } = renderer.domElement;
    const scale = Math.min(0.26, (low ? 223 : 350) / Math.max(width, height));
    sheet.setSize(Math.ceil(width * scale), Math.ceil(height * scale));
    projection.value.copy(sun.shadow.matrix);
    inverse.value.extractRotation(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
    depth.value = sun.shadow.map.depthTexture;
    try {
      renderer.setRenderTarget(sheet);
      renderer.render(pass, camera);
      tex.value = sheet.texture;
      pixel.value.set(1 / width, 1 / height);
    } finally {
      renderer.setRenderTarget(null);
      depth.value = null;
    }
  }
  function bind(root: T.Object3D, sun: T.DirectionalLight) {
    const used = new Set<T.Material>();
    root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      const m: T.Material = o.material;
      if (!(m instanceof T.MeshStandardMaterial || m instanceof T.MeshLambertMaterial) || used.has(m))
        return;
      used.add(m);
      const key = m.customProgramCacheKey() + '-rain-air';
      const compile = m.onBeforeCompile;
      m.customProgramCacheKey = () => key;
      m.onBeforeCompile = (s, r) => {
        compile.call(m, s, r);
        Object.assign(s.uniforms, { uMist: tex, uMistPixel: pixel });
        s.fragmentShader =
          integral +
          s.fragmentShader.replace(
            '#include <opaque_fragment>',
            'outgoingLight=veil(outgoingLight,vViewPosition);\n#include <opaque_fragment>',
          );
      };
      const prior = m.onBeforeRender;
      m.onBeforeRender = (...args) => {
        prior.apply(m, args);
        if (requested && args[2] === camera && renderer.getRenderTarget() === null) resolve(sun);
      };
    });
  }
  function start(sun?: T.DirectionalLight) {
    requested = false;
    pixel.value.set(0, 0);
    tex.value = null;
    if (!sun) return;
    towards.value.copy(sun.position).normalize();
    const half = Math.atan(Math.hypot(1, camera.aspect) * Math.tan((Math.PI * camera.fov) / 360));
    const angle = towards.value.angleTo(camera.getWorldDirection(new T.Vector3()));
    requested = angle < half + 0.99;
  }
  return {
    bind,
    start,
    dispose() {
      quad.geometry.dispose();
      material.dispose();
      sheet.dispose();
    },
  };
}
