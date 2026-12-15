import * as T from 'three';

// A stationary camera, a moving subject. Record reciprocal axial depth
// once for the opaque court AND the mean geometry of the jets and cascades.
// Gather the *finished*, moving image at half resolution. The resting court,
// study overlays and normal tour never allocate these buffers.
export function lens(renderer: T.WebGLRenderer, software: boolean) {
  const frame = { value: null as T.FramebufferTexture | null };
  // Capture the court separately, then continue the depth test with the
  // water. Through a clear, sharp jet the distant trees still scatter light.
  const dry = { value: null as T.FramebufferTexture | null };
  const behind = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  let renew = true;
  const focus = { value: new T.Vector2() };
  const distance = new T.WebGLRenderTarget(1, 1, { format: T.RGFormat });
  const field: T.IUniform<T.Texture> = { value: distance.texture };
  const scatter = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  let plate = new T.WebGLRenderTarget(1, 1, {
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  });
  // On software rasterisers, keep the preceding prefiltered image and
  // mark changed blocks on the GPU. No readback or camera-specific mask.
  const block = 10;
  const changes = software
    ? new T.WebGLRenderTarget(1, 1, { depthBuffer: false, format: T.RedFormat })
    : undefined;
  let previous = software ? plate.clone() : undefined;
  const light = { value: plate.texture };
  const prior = { value: previous?.texture };
  const reuse = { value: false };
  const mask = new T.ShaderMaterial({
    side: T.DoubleSide,
    toneMapped: false,
    vertexShader: /* glsl */ `
     varying float distanceZ;
     void main(){
       vec4 p=vec4(position,1.);
       #ifdef USE_INSTANCING
         p=instanceMatrix*p;
       #endif
       vec4 v=modelViewMatrix*p;
       distanceZ=-v.z;
       gl_Position=projectionMatrix*v;
       gl_PointSize=1.;
     }`,
    fragmentShader: /* glsl */ `
     varying float distanceZ;
     void main(){
       // Two bytes, linearly filterable. The closest camera study is
       // over two metres from its subject. Saturate below 25 cm.
       float value=255.*min(.25/distanceZ,1.);
       gl_FragColor=vec4(floor(value)/255.,fract(value),0.,1.);
     }`,
  });
  function pass(fragmentShader: string) {
    return new T.ShaderMaterial({
      uniforms: {
        frame,
        dry,
        backgroundDisc: { value: behind.texture },
        focus,
        field,
        diffusePlate: { value: scatter.texture },
        light,
        prior,
        reuse,
        changed: { value: changes?.texture },
      },
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
      vertexShader: /* glsl */ `
       varying vec2 at;
       void main(){
         at=uv;
         gl_Position=vec4(position.xy,0.,1.);
       }`,
      fragmentShader,
    });
  }
  const common = /* glsl */ `
   varying vec2 at;
   uniform sampler2D field, frame;
   uniform vec2 focus;
   float defocus(vec2 depth) {
     float inverseZ=dot(depth,vec2(4.,4./255.));
     return clamp((1.-focus.x*inverseZ)*focus.y,-.57,1.);
   }
   float radius(float circle){
     vec2 size=vec2(textureSize(frame,0));
     return max(0.,abs(circle)*min(14.,max(size.x,size.y)*.0083)-.65);
   }
 `;
  // A prefiltered half-size image reduces repeated edges on bright wires and
  // coping stones behind the focal plane. Store signed blur in its alpha.
  const prepare = pass(
    common +
      /* glsl */ `
   void main(){
     ivec2 p=ivec2(at*vec2(textureSize(frame,0)));
     float circle=defocus(texelFetch(field,p,0).rg);
     vec3 c=texture2D(frame,at).rgb;
     gl_FragColor=vec4(c,.5+.5*circle);
   }`,
  );
  const compare = software
    ? pass(/* glsl */ `
     uniform sampler2D light, prior;
     void main(){
       ivec2 origin=ivec2(gl_FragCoord.xy)*${block};
       ivec2 end=min(origin+${block},textureSize(light,0));
       for(int y=origin.y;y<end.y;y++)for(int x=origin.x;x<end.x;x++){
         ivec2 p=ivec2(x,y);
         if(any(notEqual(texelFetch(light,p,0),texelFetch(prior,p,0)))){
           gl_FragColor=vec4(1.);
           return;
         }
       }
       gl_FragColor=vec4(0.);
     }`)
    : undefined;
  const blur = pass(
    common +
      /* glsl */ `
   uniform sampler2D light;
   #ifdef REUSE_DISC
   uniform bool reuse;
   uniform sampler2D changed;
   #endif
   void main(){
     #ifdef REUSE_DISC
     if(reuse){
       // Four bilinear reads cover 4x4 blocks at the nearest grid crossing.
       // The 15-texel guard includes a 13.35 px disc at half size plus
       // filtering through mip 2, also when the frame size is odd.
       vec2 stepUV=1./vec2(textureSize(changed,0));
       vec2 c=floor(gl_FragCoord.xy/${block}.+.5)*stepUV;
       float hot=textureLod(changed,c-stepUV,0.).r+textureLod(changed,c+stepUV,0.).r
         +textureLod(changed,c+vec2(stepUV.x,-stepUV.y),0.).r
         +textureLod(changed,c+vec2(-stepUV.x,stepUV.y),0.).r;
       if(hot==0.){gl_FragColor=vec4(0.);return;}
     }
     #endif
     vec2 size=vec2(textureSize(frame,0));
     vec4 s0=texelFetch(light,ivec2(gl_FragCoord.xy),0);
     vec3 center=s0.rgb;
     float circle=s0.a*2.-1.;
     float r=radius(circle);
     if(r<.55){
       gl_FragColor=vec4(center,1.);
       return;
     }
     // A golden-angle disc. Reject in-focus neighbours, preserve highlights.
     vec2 span=vec2(r)/size;
     float level=max(0.,log2(r*.18));
     vec2 d=vec2(1.,0.);
     vec4 acc=vec4(center*center,1.);
     for(int i=0;i<20;i++){
       d=mat2(-.7373689,.6754903,-.6754903,-.7373689)*d;
       float q=sqrt((float(i)+.5)/20.);
       vec2 p=at+span*d*q;
       vec4 tap=textureLod(light,p,level);
       vec3 s=tap.rgb;
       float other=tap.a*2.-1.;
       float reach=radius(other);
       float overlap=smoothstep(-1.,.85,reach-r*q);
       float depth=clamp(r/(reach+.5),.8,2.);
       // A point in front of the focus plane also spreads into the far
       // field. Clipping strictly at the silhouette would leave a staircase.
       float w=circle<0. ? 1. : other<0. ? overlap*depth*depth : smoothstep(.0,.82,other/circle);
       float bright=dot(s,vec3(.33,.51,.16));
       w*=1.+3.8*smoothstep(.7,1.,bright);
       acc+=vec4(s*s,1.)*w;
     }
     gl_FragColor=vec4(sqrt(acc.rgb/acc.a),1.);
   }`,
  );
  if (software) {
    // backdrop keeps autoClear off. Zero alpha preserves untouched texels.
    blur.defines.REUSE_DISC = 1;
    blur.transparent = true;
  }
  const restore = pass(
    common +
      /* glsl */ `
    uniform sampler2D backgroundDisc, dry;
    void main(){
      ivec2 p=ivec2(gl_FragCoord.xy);
      float nearW=smoothstep(.55,2.1,radius(defocus(texelFetch(field,p,0).rg)));
      float farW=smoothstep(.55,2.1,radius(defocus(texelFetch(dry,p,0).rg)));
      // finish() already diffuses nearW of the composite. Supply only
      // the remaining scattering of the background under the clear spray.
      float w=clamp((farW-nearW)/max(1.-nearW,.004),0.,1.);
      gl_FragColor=vec4(mix(texelFetch(frame,p,0).rgb,texture2D(backgroundDisc,at).rgb,w),1.);
    }`,
  );
  const combine = pass(
    common +
      /* glsl */ `
   uniform sampler2D diffusePlate;
   void main(){
      ivec2 p=ivec2(gl_FragCoord.xy);
      float circle=defocus(texelFetch(field,p,0).rg);
      float weight=smoothstep(.55,2.1,radius(circle));
      vec3 original=texelFetch(frame,p,0).rgb;
      vec3 soft=texture2D(diffusePlate,at).rgb;
      gl_FragColor=vec4(mix(original,soft,weight),1.);
   }`,
  );
  const quad = new T.Scene();
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), blur);
  mesh.frustumCulled = false;
  quad.add(mesh);
  return {
    set(metres: number, aperture: number) {
      if (focus.value.x !== metres || focus.value.y !== aperture) {
        reuse.value = false;
        renew = true;
      }
      focus.value.set(metres, aperture);
    },
    measure(scene: T.Scene, camera: T.Camera, base: T.Group, flow: T.Group) {
      renew = true;
      const auto = renderer.autoClear;
      const sky = scene.background;
      reuse.value = false;
      const target = renderer.getRenderTarget();
      const original = scene.overrideMaterial;
      const { width, height } = renderer.domElement;
      if (!frame.value || frame.value.image.width !== width || frame.value.image.height !== height) {
        frame.value?.dispose();
        frame.value = new T.FramebufferTexture(width, height);
        frame.value.magFilter = frame.value.minFilter = T.LinearFilter;
        dry.value?.dispose();
        dry.value = new T.FramebufferTexture(width, height);
        dry.value.format = T.RGFormat;
        distance.setSize(width, height);
        behind.setSize(Math.ceil(width / 2), Math.ceil(height / 2));
        scatter.setSize(Math.ceil(width / 2), Math.ceil(height / 2));
        plate.setSize(scatter.width, scatter.height);
        previous?.setSize(scatter.width, scatter.height);
        changes?.setSize(Math.ceil(scatter.width / block), Math.ceil(scatter.height / block));
      }
      try {
        renderer.setRenderTarget(distance);
        scene.overrideMaterial = mask;
        flow.visible = false;
        renderer.render(scene, camera);
        renderer.state.activeTexture(renderer.getContext().TEXTURE0);
        renderer.copyFramebufferToTexture(dry.value!);
        scene.background = null;
        renderer.autoClear = false;
        base.visible = false;
        flow.visible = true;
        renderer.render(scene, camera);
      } finally {
        base.visible = flow.visible = true;
        renderer.autoClear = auto;
        scene.background = sky;
        scene.overrideMaterial = original;
        renderer.setRenderTarget(target);
      }
    },
    restore(camera: T.Camera, sharp: T.FramebufferTexture) {
      const target = renderer.getRenderTarget();
      const composite = frame.value;
      frame.value = sharp;
      try {
        if (renew) {
          // The background does not change with the clock. Both layers
          // reuse the same mip pyramid and aperture kernel.
          field.value = dry.value!;
          mesh.material = prepare;
          renderer.setRenderTarget(plate);
          renderer.render(quad, camera);
          light.value = plate.texture;
          mesh.material = blur;
          renderer.setRenderTarget(behind);
          renderer.render(quad, camera);
          renderer.setRenderTarget(target);
          renew = false;
        }
        mesh.material = restore;
        renderer.render(quad, camera);
      } finally {
        renderer.setRenderTarget(target);
        field.value = distance.texture;
        frame.value = composite;
      }
    },
    finish(camera: T.Camera) {
      const target = renderer.getRenderTarget();
      try {
        renderer.state.activeTexture(renderer.getContext().TEXTURE0);
        renderer.copyFramebufferToTexture(frame.value!);
        light.value = plate.texture;
        mesh.material = prepare;
        renderer.setRenderTarget(plate);
        renderer.render(quad, camera);
        if (reuse.value && compare && changes && previous) {
          prior.value = previous.texture;
          mesh.material = compare;
          renderer.setRenderTarget(changes);
          renderer.render(quad, camera);
        }
        mesh.material = blur;
        renderer.setRenderTarget(scatter);
        renderer.render(quad, camera);
        renderer.setRenderTarget(target);
        mesh.material = combine;
        renderer.render(quad, camera);
        if (previous) {
          [plate, previous] = [previous, plate];
          reuse.value = true;
        }
      } finally {
        renderer.setRenderTarget(target);
      }
    },
    dispose() {
      frame.value?.dispose();
      dry.value?.dispose();
      behind.dispose();
      restore.dispose();
      distance.dispose();
      scatter.dispose();
      plate.dispose();
      previous?.dispose();
      changes?.dispose();
      compare?.dispose();
      prepare.dispose();
      mask.dispose();
      combine.dispose();
      blur.dispose();
      mesh.geometry.dispose();
    },
  };
}
