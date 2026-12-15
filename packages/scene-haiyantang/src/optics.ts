import * as T from 'three';
import type { Lighting } from './lighting.ts';

// A small optical halo from the actual bright areas of the *visible* image.
// Work from display-encoded colour after ACES. No new depth attachment, HDR
// framebuffer, fixed window coordinates, or silhouettes through objects.
export function optics(renderer: T.WebGLRenderer) {
  const source = { value: null as T.Texture | null };
  const night = { value: false };
  const target = new T.WebGLRenderTarget(1, 1, {
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  });
  const plane = new T.PlaneGeometry(2, 2);
  const vertexShader = /* glsl */ `
    varying vec2 screen;
    void main(){
      screen=uv;
      gl_Position=vec4(position.xy,0.,1.);
    }
  `;
  function pass(fragmentShader: string) {
    return new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
      uniforms: { frame: source, glow: { value: target.texture }, night },
      toneMapped: false,
    });
  }
  const collect = pass(/* glsl */ `
    uniform sampler2D frame;
    uniform bool night;
    void main(){
      ivec2 corner=ivec2(gl_FragCoord.xy)*4;
      ivec2 edge=textureSize(frame,0)-1;
      vec3 sum=vec3(0.);
      for(int i=0;i<16;i++){
        vec3 c=texelFetch(frame,min(edge,corner+ivec2(i%4,i/4)),0).rgb;
        float value=dot(c,vec3(.43,.45,.12));
        if(night){
          float warmth=clamp((c.r-c.b)*1.51,.0,1.);
          vec3 tint=mix(vec3(.44,.63,1.),vec3(1.,.397,.105),warmth);
          sum+=tint*smoothstep(.46,.87,value)*(.52+.48*warmth);
        }else{
          sum+=c*c*smoothstep(.775,.98,value);
        }
      }
      gl_FragColor=vec4(sum*.0625,1.);
    }`);
  const scatter = pass(/* glsl */ `
    varying vec2 screen;
    uniform sampler2D frame, glow;
    uniform bool night;
    vec3 blur(vec2 at,float level){
      vec2 v=.75*exp2(level)/vec2(textureSize(glow,0));
      vec2 k=vec2(v.x,-v.y);
      return .25*(textureLod(glow,at+v,level).rgb
                 +textureLod(glow,at-v,level).rgb
                 +textureLod(glow,at+k,level).rgb
                 +textureLod(glow,at-k,level).rgb);
    }
    void main(){
      vec2 size=vec2(textureSize(glow,0))*4.;
      vec2 uv=screen*vec2(textureSize(frame,0))/size;
      vec3 c=texelFetch(frame,ivec2(gl_FragCoord.xy),0).rgb;
      float footprint=log2(max(1.,min(size.x,size.y)/550.));
      float z0=clamp(footprint,.0,1.5);
      vec3 bloom=blur(uv,z0)*.24+blur(uv,z0+1.43)*.35+blur(uv,z0+3.35)*.41;
      vec2 edge=screen-.5;
      float radius=dot(edge,edge);
      c*=1.-radius*radius*.37;
      if(night){
        c+=bloom*vec3(1.23,1.13,.87)*(1.-.72*c);
      } else {
        c+=bloom*vec3(.216,.162,.117)*(1.-c);
      }
      gl_FragColor=vec4(c,1.);
    }`);
  const scene = new T.Scene();
  const mesh = new T.Mesh(plane, collect);
  mesh.frustumCulled = false;
  scene.add(mesh);
  function finish(image: T.FramebufferTexture, camera: T.Camera, light: Lighting) {
    source.value = image;
    night.value = light === 'moon';
    const { width, height } = image.image;
    target.setSize(Math.ceil(width / 4), Math.ceil(height / 4));
    const previous = renderer.getRenderTarget();
    const auto = renderer.autoClear;
    try {
      renderer.autoClear = false;
      renderer.state.activeTexture(renderer.getContext().TEXTURE0);
      renderer.copyFramebufferToTexture(image);
      mesh.material = collect;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      mesh.material = scatter;
      renderer.setRenderTarget(previous);
      renderer.render(scene, camera);
    } finally {
      renderer.autoClear = auto;
      renderer.setRenderTarget(previous);
    }
  }
  return {
    finish,
    dispose() {
      target.dispose();
      collect.dispose();
      scatter.dispose();
      plane.dispose();
    },
  };
}
