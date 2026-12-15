import { diffuseBands } from './sky.ts';
import { illumination, moonReturn } from './transport.ts';
import { swiftAir } from './mist.ts';
import { wetLight, paving } from './paving.ts';
import * as T from 'three';
import {
  bankDust,
  finishGroup,
  surfaceUniforms,
  ridges,
  weather,
  type CourtSurface,
} from './surface.ts';

// Only used while moving. Low quality keeps the mineral relief, polished
// materials and a four-point shadow filter. Software rasterisers use
// one mineral sample on masonry and a single shadow tap away from paving.
export function travel(
  model: T.Object3D,
  sun: T.DirectionalLight,
  scene: CourtSurface,
  software: boolean,
) {
  const { lighting, field, mirror } = scene;
  const moon = lighting === 'moon',
    rain = lighting === 'rain';
  // Match the two vertical poles of the sky integral to the resting materials.
  // If the device cannot filter a floating target, lightScene has already
  // strengthened the direct hemisphere. Skip the panorama in that case.
  const court = sun.parent;
  const ambient = court?.children.find((o) => o instanceof T.HemisphereLight);
  const bands =
    court instanceof T.Scene && court.environment instanceof T.DataTexture
      ? diffuseBands(court.environment).multiplyScalar(court.environmentIntensity)
      : new T.Matrix3().multiplyScalar(0);
  function pole(y: number) {
    const light = new T.Vector3(1, y, 1).applyMatrix3(bands);
    if (ambient) {
      const { r, g, b } = y > 0 ? ambient.color : ambient.groundColor;
      light.addScaledVector(new T.Vector3(r, g, b), ambient.intensity / Math.PI);
    }
    return light;
  }
  const top = pole(1),
    bottom = pole(-1);
  const shades = new Map<T.MeshStandardMaterial, T.ShaderMaterial>();
  const shadow = { value: null as T.Texture | null };
  const position = { value: sun.shadow.matrix };
  const direction = { value: sun.position.clone().normalize() };
  const direct = {
    value: sun.color
      .clone()
      .multiplyScalar((sun.intensity * (rain ? 0.89 : moon ? 0.94 : 0.91)) / Math.PI),
  };
  model.traverse((node) => {
    if (!(node instanceof T.Mesh)) return;
    const mat: T.MeshStandardMaterial = node.material;
    if (!software && (mat.roughness < 0.47 || mat.metalness > 0.15)) return;
    if (!shades.has(mat)) {
      const group = finishGroup(mat.name);
      const dust = bankDust(mat.name, scene.phase, software);
      const wet = group === 5 && rain && mirror;
      const grain = group === 1 || group >= 5 || mat.name.startsWith('stone');
      shades.set(
        mat,
        new T.ShaderMaterial({
          defines: !software
            ? { RELIEF: 1 }
            : {
                ...(grain ? { GRAIN: 1 } : {}),
                ...(group === 5 ? { PAVING: 1 } : group === 8 ? { TURF: 1 } : {}),
              },
          vertexColors: true,
          uniforms: {
            ...surfaceUniforms(mat.name, scene),
            depthMap: shadow,
            bias: { value: new T.Vector2(sun.shadow.normalBias, sun.shadow.bias) },
            hemiTop: { value: top },
            hemiBase: { value: bottom },
            aerial: {
              value: moon ? new T.Color(0x38567a) : rain ? new T.Color(0xbec7cb) : new T.Color(0xe2dfd5),
            },
            sunCamera: position,
            sunVector: direction,
            sunTint: direct,
            base: { value: mat.color },
            metal: { value: mat.metalness },
            finish: { value: mat.roughness },
          },
          vertexShader: /* glsl */ `
          ${rain ? swiftAir : ''}
          #ifndef RELIEF
          ${moon && scene.phase === 'qing' ? moonReturn : ''}
          uniform vec3 uTransport;
          uniform bool uAssembled, uSpill;
          uniform int uGroup;
          #endif
          uniform mat4 sunCamera;
          uniform vec2 bias;
          uniform vec3 sunVector, sunTint, base,hemiTop,hemiBase,aerial;
          uniform float metal,finish;
          varying vec3 shade,light,sunCoord;
          varying vec2 surface;
          varying vec3 vStoneNormal, vStonePosition, transport;
          void main(){
            vec4 world=modelMatrix*vec4(position,1.);
            vec3 n=normalize(mat3(modelMatrix)*normal);
            #if defined(GRAIN) && !defined(TURF)
              // Use the dominant plane of the full projection and its mean
              // offset. Preserve the mineral scale on treads and risers.
              vec3 plane=abs(n);
              surface=plane.y>max(plane.x,plane.z)?world.xz:plane.x>plane.z?world.zy:world.xy;
              surface=surface*(uGroup==7?.48:.39)+.016;
            #else
              surface=vec2(world.x+.72*world.z,world.y+.87*world.z)*.81;
            #endif
            vStonePosition=world.xyz;
            vStoneNormal=n; transport = color.rgb;
            vec3 eye=normalize(cameraPosition-world.xyz);
            sunCoord=(sunCamera*vec4(world.xyz+bias.x*n,1.)).xyz;
            sunCoord.z+=bias.y;
            float k=clamp(dot(n,sunVector),0.,1.);
            float spec=pow(max(0.,dot(normalize(eye+sunVector),n)),mix(80.,8.,finish));
            vec3 hemisphere=mix(hemiBase,hemiTop,n.y*.5+.5);
            shade=base*hemisphere*mix(.34,1.,smoothstep(.02,.94,color.r));
            light=sunTint*(base*k*(1.-metal*.84)+mix(vec3(.08),base,metal)*spec*(1.-finish)*1.2);
            #ifndef RELIEF
              ${
                rain
                  ? `float damp=max(0.,n.y)*finish*(1.-metal);
              vec3 tint=vec3(.993,.985,.96)-vec3(.255,.216,.17)*damp;
              if(uGroup==7){
                // The rock has a dark mineral base even in a dry period.
                // Reserve the additional wetting for the two shell falls.
                tint*=vec3(.61,.675,.72);
                if(uSpill){
                  float reach=1.-smoothstep(.08,.69,abs(abs(world.x)-.725));
                  float hit=reach*(1.-smoothstep(.15,1.13,abs(world.z-2.39)));
                  tint*=mix(vec3(1.),vec3(.55,.62,.68),hit);
                }
              }
              if(uGroup!=5){light*=tint;shade*=tint;}
              if(uGroup==1){
                // After rain, exposed marble darkens more than its sides.
                float exposed=max(n.y,0.);
                light*=1.-.16*exposed;
                shade*=1.-.106*exposed;
              }`
                  : ''
              }
            #endif
            float haze=min(.22,.000012*dot(cameraPosition-world.xyz,cameraPosition-world.xyz));
            shade=mix(shade,aerial,haze);
            ${rain ? 'shade+=airyPath(world.xyz,sunVector)*vec3(.012,.0072,.0033);' : ''}
            light*=1.-haze;
            #ifndef RELIEF
              if(uAssembled) {
                float bounce=color.b*color.b;
                // Travel clears the B channel on the troughs. On visible
                // marble sides, approximate the missing bounce by the full
                // mesh average. Preserve every nonzero baked sample.
                if(uGroup==1 && bounce==0.)
                  bounce=.13*(1.-max(n.y,0.))*smoothstep(.15,.58,color.r);
                ${
                  moon && scene.phase === 'qing'
                    ? 'shade+=moonReturn(world.xyz,n,color.rgb,base);'
                    : 'shade+=base*(vec3(.67,.415,.255)*uTransport.x*bounce);'
                }
              }
            #endif
            gl_Position=projectionMatrix*viewMatrix*world;
          }
        `,
          fragmentShader: /* glsl */ `
          ${illumination}
          ${wet ? wetLight : ''}
          uniform int uGroup;
          uniform vec3 base;
          uniform highp sampler2DShadow depthMap;
          uniform sampler2D uField,uMineral;
          uniform vec3 uFinish, sunVector;
          uniform float finish;
          varying vec3 shade,light,sunCoord;
          varying vec2 surface;
          varying vec3 vStoneNormal, vStonePosition, transport;
          ${dust}
          ${dust && group !== 5 ? '#define BANK_EDGE' : ''}
          #ifdef BANK_EDGE
            uniform vec3 sunTint,hemiBase,hemiTop;
            uniform mat4 sunCamera;
            uniform vec2 bias;
          #endif
          void main(){
            vec3 coord=sunCoord, indirect=shade, beam=light;
            vec2 uv=surface;
            #ifdef BANK_EDGE
              // Decimation merges corners with different normals. Use the
              // actual lower face for lighting, projection and shadow bias.
              vec3 pEdge=vStonePosition;
              vec3 plane=normalize(cross(dFdx(pEdge),dFdy(pEdge)));
              float blend=1.-smoothstep(.30,.58,pEdge.y);
              vec3 edgeNormal=vStoneNormal;
              if(blend>0.){
                plane=mix(plane,vec3(0.,1.,0.),smoothstep(.82,.97,plane.y));
                edgeNormal=mix(edgeNormal,plane,blend);
                // The full shadow caster retains the top bevel lost in motion.
                float up=max(0.,plane.y);
                coord+=mat3(sunCamera)*((plane-vStoneNormal)*bias.x+plane*(.037*up))*blend;
                vec3 ambient=mix(hemiBase,hemiTop,.5+.5*plane.y)*mix(.34,1.,smoothstep(.02,.94,transport.r));
                vec3 tint=base;
                #ifndef RELIEF
                  vec3 axis=abs(plane);
                  uv=(axis.y>max(axis.x,axis.z)?pEdge.xz:axis.x>axis.z?pEdge.zy:pEdge.xy)*.39+.016;
                  tint*=1.-vec3(.184,.15,.115)*up*uTransport.z;
                  tint*=1.-.154*(1.-up)*(1.-uTransport.z);
                #endif
                indirect=mix(indirect,tint*ambient,blend*.9);
                beam=mix(beam,tint*sunTint*max(0.,dot(plane,sunVector)),blend*.9);
              }
            #endif
            bool inside=all(greaterThanEqual(coord,vec3(0.)))&&all(lessThanEqual(coord,vec3(1.)));
            #ifdef RELIEF
            vec2 offset=vec2(.86,.28)/vec2(textureSize(depthMap,0));
            vec3 a=vec3(offset,0.), b=vec3(-offset.y,offset.x,0.);
            float visibility=inside?.25*(
              texture(depthMap,coord+a)+texture(depthMap,coord-a)+
              texture(depthMap,coord+b)+texture(depthMap,coord-b)):1.;
            vec4 diffuseColor=vec4(1.);
            ${weather}
            ${ridges}
            // First-order correction to the broad light from the vertex.
            float cosine=max(0.,dot(n,sunVector));
            float change=dot(bump-n*dot(bump,n),sunVector);
            float gain=1.+clamp(change/max(.18,cosine),-.4,.4);
            vec3 result=diffuseColor.rgb*(indirect*floorLight(vStonePosition,n,1.)+beam*visibility*gain);
            #else
            #ifdef PAVING
            vec2 texel=vec2(1.)/vec2(textureSize(depthMap,0));
            float visibility=inside?(texture(depthMap,coord+vec3(texel*vec2(-.85,.52),0.))+
              texture(depthMap,coord+vec3(texel*vec2(.9,.36),0.))+
              texture(depthMap,coord+vec3(texel*vec2(-.05,-.88),0.)))/3.:1.;
            #else
            float visibility=inside?texture(depthMap,coord):1.;
            #endif
            #ifdef PAVING
            vec3 result=indirect*floorLight(vStonePosition,vStoneNormal,1.)+beam*visibility;
            #else
            vec3 result=indirect+beam*visibility;
            #endif
            #ifdef GRAIN
            #ifdef TURF
              float grain=textureLod(uField,surface,2.25).r-.55;
              // The turf west of the path fills a portrait frame when
              // turning around. Match the metre scale of the resting view.
              float soil=texture2D(uMineral,vStonePosition.xz*.24+vec2(.016)).r;
              float clumps=textureLod(uField,vStonePosition.xz*.81,2.).r-.5;
              result*=clamp(.87+.54*clumps+3.2*(soil-.304)+.29*grain,.19,1.58);
            #else
              // Filter the nearest stone. Past about four metres, fetch
              // one texel, reducing contrast and resolution in depth.
              float relief=clamp(14.*gl_FragCoord.w,.55,2.95);
              float lum;
              if(gl_FragCoord.w>0.24) {
                lum=textureLod(uMineral,uv,${dust ? '1.' : '2.'}).r;
              }else{
                int mip=gl_FragCoord.w>0.1?2:3;
                ivec2 size=textureSize(uMineral,mip);
                lum=texelFetch(uMineral,min(ivec2(fract(uv)*vec2(size)),size-1),mip).r;
              }
              float grain=(lum-.304)*relief;
              float age=uGroup==7?0.:uFinish.y;
              // Mean loss of light from damp streaks on aged surfaces.
              result*=1.+.56*grain*finish-(uGroup==5?.22:.095)*age*uTransport.z;
              #ifdef BANK_EDGE
                result*=(1.+1.38*(lum-.304)*blend)*pigment(deposit(vStonePosition,edgeNormal.y,lum));
              #elif defined(BANK_DUST)
                result*=pigment(deposit(vStonePosition,vStoneNormal.y,lum));
                // Match the mean absorption on the damp flags.
                float level=1.-smoothstep(.025,.085,abs(vStonePosition.y));
                vec3 flags=mix(vec3(1.),vec3(.753,.815,.87),uTransport.z);
                result*=mix(vec3(1.),flags*(.932+1.17*(lum-.304)),level);
              #endif
            #endif
            #endif
            #endif
            #ifdef RELIEF
              vec3 norm=normalize(vStoneNormal);
              result+=scattered(vStonePosition,norm,transport,base)+glazing(vStonePosition,norm,.5,.5);
            #else
              ${mat.name === 'glass' ? 'result+=glazing(vStonePosition,normalize(vStoneNormal),.5,.5);' : ''}
            #endif
            ${group === 2 && moon ? 'result+=metalLight(vStonePosition,normalize(vStoneNormal),0.,transport.r);' : ''}
            ${
              wet
                ? `
              if(abs(vStonePosition.y)<.017 && vStoneNormal.y>.89){
                #ifdef RELIEF
                result=puddle(p,n,ponding,pores.r,grain,result);
                #else
                vec4 streak=textureLod(uField,vStonePosition.xz*vec2(.117,.171),2.);
                float wetness=smoothstep(.46,.58,streak.r+.17*grain);
                vec4 clip=uMirrorView*vec4(vStonePosition.x,-.2,vStonePosition.z,1.);
                vec2 at=.5+.5*clip.xy/max(.001,clip.w)+vec2(.048,.11)*(streak.gb-.5);
                vec2 edge=.5-abs(at-.5);
                float weight=uReflection*smoothstep(.0,.08,min(edge.x,edge.y))*step(.2,clip.w);
                float h=normalize(cameraPosition-vStonePosition).y;
                float f=clamp(1.-h,0.,1.);
                vec3 reflected=textureLod(uPuddle,at,1.5).rgb;
                vec3 sky=mix(vec3(.065,.079,.054),vec3(.34,.414,.53),smoothstep(.08,.5,h));
                float gloss=min(.8,.084+f*f*f*f*f)*mix(.08,1.,wetness);
                result=mix(result*(.82-.21*wetness),mix(sky,reflected,weight),gloss);
                #endif
              }
            `
                : ''
            }
            gl_FragColor=vec4(result,1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
        }),
      );
      if (wet) {
        const moving = shades.get(mat)!;
        Object.assign(moving.uniforms, paving(wet, field, moving));
      }
    }
    node.material = shades.get(mat);
    // Opaque foreground first. Keep the lower soil boxes behind the flags.
    if (finishGroup(mat.name) === 8) node.renderOrder = mat.name === 'earth' ? 4 : 3;
    else if (finishGroup(mat.name) === 5) node.renderOrder = 2;
    node.onBeforeRender = () => {
      shadow.value = sun.shadow.map?.depthTexture ?? null;
    };
  });
  for (const mat of shades.keys()) mat.dispose();
}
