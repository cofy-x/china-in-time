import * as T from 'three';

// A single-sample linear colour target for slow rasterisers and low quality. The default
// canvas keeps MSAA for stationary stonework and close examination.
export function movementPass(renderer: T.WebGLRenderer) {
  const target = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: true, samples: 0 });
  const scene = new T.Scene();
  const material = new T.ShaderMaterial({
    uniforms: { screen: { value: target.texture } },
    depthTest: false,
    depthWrite: false,
    vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `
      uniform sampler2D screen;
      void main(){
        // Blend only edges with a strong local step. Keep low-contrast
        // plaster grain and the interior of the stone carvings in focus.
        ivec2 p=ivec2(gl_FragCoord.xy);
        ivec2 hi=textureSize(screen,0)-1;
        vec3 middle=texelFetch(screen,p,0).rgb;
        vec3 sides=texelFetch(screen,min(hi,p+ivec2(1,0)),0).rgb
          +texelFetch(screen,max(ivec2(0),p-ivec2(1,0)),0).rgb
          +texelFetch(screen,min(hi,p+ivec2(0,1)),0).rgb
          +texelFetch(screen,max(ivec2(0),p-ivec2(0,1)),0).rgb;
        vec3 delta=sides*.25-middle;
        float edge=abs(dot(delta,vec3(.22,.71,.07)));
        gl_FragColor=vec4(middle+delta*(.46*smoothstep(.04,.22,edge)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  scene.add(quad);
  function render(world: T.Scene, camera: T.Camera) {
    target.setSize(renderer.domElement.width, renderer.domElement.height);
    try {
      renderer.setRenderTarget(target);
      renderer.render(world, camera);
    } finally {
      renderer.setRenderTarget(null);
    }
    renderer.render(scene, camera);
  }
  return {
    render,
    dispose() {
      target.dispose();
      quad.geometry.dispose();
      material.dispose();
    },
  };
}
