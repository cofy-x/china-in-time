import * as T from 'three';
import { cupOffset } from './frontispiece.ts';
import type { Ink } from './etching.ts';
import type { Lighting } from './lighting.ts';

export type Lift = { from: Ink; progress: number; opening: boolean };

// The instantaneous companion to the high-resolution print. The paper and
// ruled lines stay on the picture plane. Their widths, direction and ends
// respond to the light and relief in the current image, including the water.
// All colours below are display values. Never feed this into a mirror, a
// source-framing comparison, or the engraving kernel for a finished print.
const engraving = /* glsl */ `
  uniform sampler2D frame;
  uniform bool night, quick;
  uniform int current, previous;
  uniform float progress, centre;
  uniform float pitch;

  float luma(vec3 c){return dot(c,vec3(.243,.637,.120));}
  float level(ivec2 p,ivec2 high) {
    return luma(texelFetch(frame,clamp(p,ivec2(0),high),0).rgb);
  }
  float fibre(vec2 st){
    vec3 v=fract(st.xyx*vec3(.1031,.1217,.0973));
    v+=dot(v,v.yzx+19.19);
    return fract((v.x+v.y)*v.z)-.5;
  }
  float cut(float t,float width){
    float d=abs(fract(t)-.5);
    return smoothstep(-.55,.55,(width*.5-d)*pitch)*min(1.,width*pitch*1.38);
  }
  // Fixed fibres, never screen noise that changes from frame to frame.
  float grain(vec2 p){
    vec2 a=floor(p),s=smoothstep(0.,1.,fract(p));
    return mix(mix(fibre(a),fibre(a+vec2(1,0)),s.x),
               mix(fibre(a+vec2(0,1)),fibre(a+vec2(1,1)),s.x),s.y);
  }
  // The opening starts at the cup. A live change of ink instead starts
  // at the centre of the current field. Never move any point of the scene.
  float wet(vec2 extent,float tooth){
    vec2 p=gl_FragCoord.xy/extent;
    float shape=clamp(1.+.41*(extent.x/extent.y-1.),.64,1.65);
    vec2 d=(p-vec2(.5,centre))*vec2(shape,1.);
    float edge=length(d)/length(vec2(.5*shape,1.-centre));
    float irregular=.124*grain(d*7.)+.054*grain(d*19.)+.022*grain(d*64.)+.014*tooth;
    float s=1.36*mix(progress,smoothstep(.0,1.,progress),.64)-.11-edge-irregular;
    return .32*smoothstep(.0,.037,s)+.68*smoothstep(.0,.149,s);
  }
  vec3 impression(int mode,vec3 c, float v,float marks,float depth,float key,float lit,
                  float paper,float tooth,float average){
    if(mode==0)return c;
    bool tinted=mode==2;
    float ink=clamp((tinted?.78:1.)*marks+.847*key-.43*lit,0.,1.)*(.964-.072*tooth);
    vec3 ground=vec3(.977,.949,.883)+.051*tooth+.034*paper;
    vec3 pigment=vec3(.201,.169,.131);
    if(tinted){
      vec3 dye=c-v;
      float strength=(night?.986:.945)-.14*depth;
      vec3 stain=night?vec3(-.137,-.055,.01)*depth:vec3(0.);
      ground+=.42*(v-average)+strength*((night?1.42:1.19)*dye-(1.-v)*(night?.45:.31)+stain);
      if(night)pigment=vec3(.092,.132,.18);
    }
    return mix(ground,pigment,ink);
  }
  void main(){
    ivec2 p=ivec2(gl_FragCoord.xy);
    ivec2 top=textureSize(frame,0)-1;
    vec3 c=texelFetch(frame,p,0).rgb;
    float v=luma(c);
    int r=max(1,int(pitch*.42));
    ivec2 u=ivec2(r,0),w=u.yx;
    float xl=level(p-u,top),xr=level(p+u,top);
    float yl=level(p-w,top),yr=level(p+w,top);
    float mid=(xl+xr+yl+yr)*.25;
    float average=mid;
    if(!quick){
      ivec2 a=ivec2(2,-2)*r,b=ivec2(2,2)*r;
      average=.55*mid+.1125*(level(p-a,top)+level(p+a,top)+level(p-b,top)+level(p+b,top));
    }
    float sx=abs(xl-xr),sy=abs(yl-yr);
    float tooth=fibre(vec2(p));
    float paper=fibre(floor(vec2(p)*vec2(.43,.89)));
    float tone=clamp((v-.08)*1.16,0.,1.);
    if(night)tone=pow(clamp((v-.035)*1.48,.0,1.),.69);
    float depth=clamp(.82-.765*tone+(average-v)*.48+.029*tooth,.0,1.);
    float edge=mid-v;
    float key=smoothstep(.023,.267,.31*(sx+sy)+.98*edge+(average-v)*.36);
    float lit=smoothstep(.027,.224,-edge-.1*(sx+sy));
    float sky=smoothstep(.018,.117,c.b-c.r)*(1.-smoothstep(.023,.12,sx+sy));
    float vertical=smoothstep(.032,.156,sx-sy)*(1.-sky);
    vec2 grid=vec2(gl_FragCoord.x,float(top.y)-gl_FragCoord.y)/pitch;
    float swell=sin(grid.y*.073)*.69;
    float flow=(average-.5)*.32+.043*tooth;
    float row=grid.y+flow+.117*sin(.089*grid.x+swell)+.038*sin(.174*grid.x+.073*grid.y)
             +.24*sin(.048*grid.x+.17*cos(grid.y*.082))+.19*sin(.079*grid.y+.009*grid.x);
    float col=grid.x-flow*.62+swell*.12;
    float first=mix(cut(row,depth*.72),cut(col,depth*.72),vertical)*(1.-.17*sky);
    float crosscut=cut((col*.832-row*.575)*.91+.18,depth*depth*.71)*(1.-sky*.72);
    float third=cut((col*.65+row*.743)*.73,depth*depth*depth*.61)*(1.-sky*.88);
    float hatch=1.-(1.-first*.86)*(1.-crosscut*.84)*(1.-third*.80);
    float marks=hatch*.68+(.163+.082*paper)*depth;
    vec3 colour=impression(current,c,v,marks,depth,key,lit,paper,tooth,average);
    if(previous!=current){
      vec3 prior=impression(previous,c,v,marks,depth,key,lit,paper,tooth,average);
      colour=mix(prior,colour,wet(vec2(top+1),tooth));
    }
    gl_FragColor=vec4(colour,1.);
  }
`;

export function livingPrint(renderer: T.WebGLRenderer) {
  const frame = { value: null as T.FramebufferTexture | null };
  const current = { value: 0 },
    previous = { value: 0 },
    progress = { value: 1 },
    centre = { value: 0.5 };
  const night = { value: false },
    quick = { value: false },
    pitch = { value: 4 };
  const index = { colour: 0, etch: 1, wash: 2 };
  const plate = new T.ShaderMaterial({
    uniforms: { frame, current, previous, progress, centre, night, quick, pitch },
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: engraving,
  });
  const scene = new T.Scene();
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), plate);
  quad.frustumCulled = false;
  scene.add(quad);
  function release() {
    frame.value?.dispose();
    frame.value = null;
  }
  function show(ink: Ink, light: Lighting, camera: T.Camera, moving: boolean, lift?: Lift) {
    if (ink === 'colour' && !lift) return release();
    const canvas = renderer.domElement;
    const { width, height } = canvas;
    if (frame.value?.image.width !== width || frame.value.image.height !== height) {
      release();
      frame.value = new T.FramebufferTexture(width, height);
    }
    current.value = index[ink];
    previous.value = index[lift?.from ?? ink];
    progress.value = lift?.progress ?? 1;
    centre.value = lift?.opening ? 0.5 - cupOffset * camera.projectionMatrix.elements[5] : 0.5;
    night.value = light === 'moon';
    quick.value = moving;
    // At least three pixels between strokes at reduced resolution.
    pitch.value = Math.max(3.1, Math.min(5.6, Math.sqrt(width * height) / 328));
    const automatic = renderer.autoClear;
    try {
      renderer.autoClear = false;
      renderer.state.activeTexture(renderer.getContext().TEXTURE0);
      renderer.copyFramebufferToTexture(frame.value);
      renderer.render(scene, camera);
    } finally {
      renderer.autoClear = automatic;
    }
  }
  return {
    show,
    dispose() {
      release();
      plate.dispose();
      quad.geometry.dispose();
    },
  };
}
