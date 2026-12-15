import * as T from 'three';

// The floor belongs to the inspection room, never to the reconstructed court.
// Measure the bottom slice in the rotated display, so even unevenly weighted
// figures and long muzzles cast contact shade at the actual square base.
export function pedestal() {
  const extent = { value: new T.Vector4() };
  const m = new T.ShadowMaterial({ opacity: 0.41, color: 0x02090b, depthWrite: false });
  const floor = new T.Mesh(new T.PlaneGeometry(5.6, 5.6), m);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  m.onBeforeCompile = (source) => {
    source.uniforms.foot = extent;
    source.vertexShader =
      'varying vec2 studioPoint;\n' +
      source.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n studioPoint=vec2(position.x,-position.y);',
      );
    source.fragmentShader =
      'varying vec2 studioPoint; uniform vec4 foot;\n' +
      source.fragmentShader.replace(
        'gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );',
        /* glsl */ `
        vec2 d=abs(studioPoint-foot.xy)-foot.zw;
        float edge=max(min(max(d.x,d.y),0.)+length(max(vec2(0.),d)),0.);
        float width=.027+.071*smoothstep(.01,.72,edge);
        float keyVisibility=1.;
        #if defined(SHADOWMAP_TYPE_PCF) && NUM_DIR_LIGHT_SHADOWS > 0
          vec3 center=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w;
          if(all(lessThan(abs(center.xy-.5),vec2(.62)))){
            float roll=interleavedGradientNoise(gl_FragCoord.xy)*PI2;
            keyVisibility=0.;
            for(int i=0;i<24;i++){
              vec2 uv=center.xy+vogelDiskSample(i,24,roll)*width;
              keyVisibility+=texture(directionalShadowMap[0],vec3(uv,center.z-.0001));
            }
            keyVisibility/=24.;
          }
        #else
          keyVisibility=getShadowMask();
        #endif
        float key=opacity*(1.-keyVisibility)*(1.-smoothstep(.1,1.43,edge));
        float soft=.34*exp(-edge*4.1)+.44*exp(-edge*22.);
        gl_FragColor=vec4(color,1.-(1.-key)*(1.-soft));
      `,
      );
  };
  function place(display: T.Group, height: number) {
    const box = new T.Box3();
    const p = new T.Vector3();
    const base = -height * 0.5;
    display.updateMatrixWorld(true);
    display.traverse((node) => {
      if (!(node instanceof T.Mesh)) return;
      const xyz = node.geometry.getAttribute('position');
      for (let i = 0; i < xyz.count; i++) {
        p.fromBufferAttribute(xyz, i).applyMatrix4(node.matrixWorld);
        if (p.y <= base + 0.045) box.expandByPoint(p);
      }
    });
    const { min, max } = box;
    extent.value.set(min.x + max.x, min.z + max.z, max.x - min.x, max.z - min.z).multiplyScalar(0.5);
    floor.position.y = base - 0.001;
  }
  return { floor, place };
}
