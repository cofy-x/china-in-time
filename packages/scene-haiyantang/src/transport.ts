import * as T from 'three';
import type { Lighting } from './lighting.ts';
import type { Phase } from './route.ts';

// Intensity of the two independent irradiance passes, and surface moisture.
// Museum lighting is independent of the time represented by the model.
export function lightMix(phase: Phase, lighting: Lighting) {
  const whole = phase === 'qing';
  return new T.Vector3(
    whole && lighting === 'rain' ? 1 : 0,
    whole && lighting === 'moon' ? 1 : 0,
    lighting === 'rain' ? 1 : 0,
  );
}

// Evaluate the same wide sky and three apertures at each vertex on the
// moving software mesh. Their light is a study, not a record of fixtures.
export const moonReturn = /* glsl */ `
  vec3 moonReturn(vec3 p,vec3 n,vec3 baked,vec3 tint){
    float side=max(.0,dot(n,vec3(-.728,.612,.308)))*baked.r;
    vec3 reflected=vec3(.154,.233,.365)*tint*side*side*(1.-.9*abs(n.y));
    float exposure=1.;
    bool flags=n.y>.86 && abs(p.y-5.2)<.032 && p.z<-.72;
    bool jamb=baked.g>0. && abs(p.x)<7.3 && p.z< -12. && p.y>5.24 && p.y<11.5;
    if(flags || jamb){
      vec3 eye=normalize(cameraPosition-p);
      vec3 ray=reflect(-eye,flags?vec3(0.,1.,0.):n);
      // The door and two sashes lie close to a common plane. Trace the
      // reflected ray there and widen the footprint with distance.
      float t=(p.z+20.28)/max(.05,-ray.z);
      vec3 hit=p+t*ray;
      float x=abs(hit.x);
      float u=min(abs(x-4.34),x*(flags?1.6:.87));
      float v=hit.y-(flags?7.76:7.94);
      float spread=flags?1.:1./(1.+t*t*.073);
      float light=exp(-(u*u*.61+v*v*.29)*spread)*smoothstep(.1,.6,-ray.z);
      if(flags){
        float a=max(0.,1.-ray.y);
        reflected+=vec3(.34,.124,.034)*light*(.42+.58*a*a*a)/(1.+t*t*.011);
      }else{
        // G is Cycles' visibility-weighted window irradiance. Keep the
        // view-dependent return shallow where the jamb hides the glass.
        vec3 reach=abs(p-vec3(0.,8.37,-16.14))*vec3(.137,.32,.241);
        float edge=1.-smoothstep(.74,1.,max(reach.x,max(reach.y,reach.z)));
        float rim=1.-clamp(dot(n,eye),.0,1.);
        light*=spread*edge*smoothstep(.0,.16,baked.g)*baked.r*(.31+.69*rim*rim);
        reflected+=vec3(1.64,.685,.218)*light;
        exposure+=.776*edge*(1.-smoothstep(.09,.35,baked.g));
      }
    }
    vec3 windows=vec3(6.7,2.32,.66)*exposure*baked.g*baked.g;
    return tint*windows+reflected;
  }
`;

export const illumination = /* glsl */ `
  #ifdef COURT_LIGHT
    const vec3 uTransport = COURT_LIGHT;
    const bool uNight = COURT_NIGHT, uPane = COURT_GLASS;
  #else
    uniform vec3 uTransport;
    uniform bool uNight, uPane;
  #endif
  #ifdef COURT_VIEW
    const bool uCourt = true;
  #else
    uniform bool uCourt;
  #endif
  uniform bool uAssembled, uSpill, uFoliage;
  uniform sampler2D uCloud;
  uniform sampler2D uFloor;
  uniform bool uFence;
  // A short-range AO receiver is sampled on the walking surface. Its
  // orientation, height and layer mask must all match the visible object.
  float floorLight(vec3 p,vec3 n,float original){
    if(!uCourt || !uAssembled || !uFence || n.y<.65 || p.y>5.24 || p.y<-.072)return original;
    vec2 uv=vec2(p.x,-p.z)*.025+.5;
    vec2 edge=abs(uv-.5);
    if(max(edge.x,edge.y)>.5)return original;
    vec2 tap=textureLod(uFloor,uv,0.).rg;
    float height=abs(p.y-tap.g*(255./40.));
    float cover=(1.-smoothstep(.023,.081,height))*smoothstep(.65,.9,n.y);
    float weight=.053+.947*pow(min(tap.r*255./252.,1.),1.47);
    return min(original,mix(1.,weight,cover));
  }
  ${moonReturn}
  // Cycles diffuse direct + indirect from the actual engraved openings.
  // G and B store sqrt(radiance). The unlit studio only uses the AO in R.
  vec3 scattered(vec3 p, vec3 n, vec3 baked, vec3 tint) {
    if (!uCourt || !uAssembled) return vec3(0.);
    vec3 sun = vec3(.67,.415,.255)*uTransport.x*baked.b*baked.b;
    return uTransport.y>.5?moonReturn(p,n,baked,tint):tint*sun;
  }

  vec3 metalLight(vec3 p,vec3 n,float oxide,float ao){
    if(!uCourt)return vec3(0.);
    vec3 eye=normalize(cameraPosition-p), ray=reflect(-eye,n);
    float rim=pow(1.-clamp(dot(n,eye),0.,1.),3.);
    float sky=max(.0,ray.y);
    if(!uNight)return vec3(.18,.105,.061)*(.27+rim)*sky*(1.-.67*oxide);
    // Broad specular lobes from the cool sky, pale paving and warm facade.
    // Occlusion reduces the lift in eyes and mouths. Keep relief readable
    // in both the full-detail pass and the moving image.
    float soft=dot(ray,normalize(vec3(-.43,.54,.78)))*.5+.5;
    vec3 silver=vec3(.051,.082,.14)*sky*(.19+.66*rim);
    vec3 glow=vec3(.052,.027,.012)*(.16+soft*soft+.53*rim);
    if(uAssembled && uTransport.y>.5){
      vec3 incident=normalize(vec3(-p.x,7.7-p.y,-20.-p.z));
      float lobe=max(.0,dot(ray,incident));
      glow+=vec3(.475,.168,.061)*pow(lobe,14.);
      // Tumbled bronze catches a broad wash of cloud and a narrower strip of horizon.
      vec2 at=vec2(atan(ray.x,-ray.z)*.159155+.5,1.-asin(clamp(ray.y,.0,1.))*.63662);
      vec3 field=textureLod(uCloud,at,3.).rgb;
      float face=clamp(field.b/max(.1,field.r),.0,1.);
      float haze=field.r*(.23+.77*face*face);
      float line=smoothstep(-.287,.354,ray.y)*(1.-smoothstep(.245,.89,ray.y));
      float dark=1.-smoothstep(.02,.49,ray.y);
      vec3 copper=mix(vec3(.239,.119,.064),vec3(.135,.156,.213),rim);
      silver+=copper*line*(.226+.59*haze+.42*rim)*(1.-.5*oxide);
      silver+=vec3(.041,.063,.12)*sky*(.26+.65*haze);
      glow+=vec3(.008,.013,.017)*(dark*soft);
    }
    return (silver+glow)*(.29+.71*ao)*(1.-.46*oxide);
  }

  // A depth gradient and unequal strengths break up identical glowing panes.
  // This is a lighting study. No solid rooms or furnishings are implied.
  #ifdef WEST_GLASS
    uniform sampler2D uGlassMap;
    uniform float uGlassWeight;
  #endif
  vec3 glazing(vec3 p, vec3 n, float grain, float cloud) {
    if(!uCourt || !uPane) return vec3(0.);
    float x=abs(p.x);
    bool small=p.y>11.;
    bool wing=x>15.;
    bool main=x<2.;
    float centre=main?0.:small?4.63:x<6.?4.34:x<11.?9.07:x<15.?12.875:x<19.4?17.648:20.885;
    float level=small?12.34:p.y<5.?1.7:main?7.91:x<6.?7.84:wing?7.:7.52;
    vec2 uv=vec2(x-centre,p.y-level);
    float bin=sin(centre*12.73*sign(p.x)+level*3.3);
    float grade=clamp(.48+uv.y*.37,0.,1.);
    float glare=mix(.18,1.,grade)*(.88+.3*grain);
    vec2 pane=floor((p.xy+vec2(.17,.24))*vec2(3.,3.2));
    // Front sashes have six lights across by ten high. The door
    // lattices are 12 by 22, with a 60 mm edge inside each leaf.
    if(x<5.48 && !small && p.y>5.) {
      vec2 cell=main? vec2((x-.6955)*12./1.038+6.,(p.y-6.677)*22./2.243)
                   : vec2((x-4.34)*6./1.66+3.,(p.y-6.53)*10./3.05);
      pane=floor(cell)*vec2(sign(p.x),1.);
    }
    float twist=sin(dot(pane,vec2(13.11,7.97)));
    if(uTransport.y < .5){
      vec3 ray=reflect(normalize(p-cameraPosition),n);
      ray.xy+=vec2((cloud-.5)*.038,(grain-.5)*.054)+vec2(.006,.014)*twist;
      ray=normalize(ray);
      vec2 at=vec2(atan(ray.x,-ray.z)*.159155+.5,1.-asin(clamp(ray.y,.0,1.))*.63662);
      vec3 field=textureLod(uCloud,at,2.7).rgb;
      float sun=clamp(field.g/max(.08,field.r),.0,1.);
      vec3 cloudFace=mix(vec3(.105,.124,.17),mix(vec3(.71,.79,.92),vec3(.89,.62,.39),uTransport.z),sun*sun);
      vec3 zenith=mix(vec3(.146,.18,.22),vec3(.087,.157,.316),smoothstep(.0,.7,ray.y));
      vec3 outside=mix(zenith,cloudFace,field.r*.87);
      float canopy=uFoliage?.105+sin(ray.x*35.)*.032+sin(ray.x*59.)*.013:0.;
      outside=mix(vec3(.026,.041,.032),outside,smoothstep(canopy-.06,canopy+.055,ray.y));
      #ifdef WEST_GLASS
      if(uGlassWeight>0.&&x<5.48&&!small&&p.y>5.){
        vec2 plate=vec2(-p.x,p.y-8.06)/vec2(11.46,3.82)+.5;
        vec2 bend=(vec2(cloud,grain)-.5)*vec2(.021,.051)+vec2(.002,.004)*twist*(main?.51:1.);
        vec3 court=textureLod(uGlassMap,plate+bend,.26+.52*cloud).rgb;
        float rim=1.-clamp(dot(n,normalize(cameraPosition-p)),0.,1.);
        vec3 sheen=court*vec3(.48,.526,.543)*(1.+1.8*rim*rim);
        outside=mix(outside,.007+sheen,uGlassWeight);
      }
      #endif
      return outside*(.61+.39*glare)*(.55+cloud*.5)*(.92+bin*.1+.048*twist);
    }
    uv.x+=.29*bin;
    uv.y+=.52;
    float halo=exp(-dot(uv,uv)*1.4);
    float glow=(.55+.39*bin)*(1.2-.67*grade)+1.13*halo;
    if(main)glow=1.22+halo*1.12-grade*.83;
    if(!main)glow*=.74+.08*bin;
    if(small || p.y<5.)glow*=.44;
    float az=sin(13.7*uv.x-3.47*uv.y);
    float sooty=.86+.12*grain+.16*cloud;
    vec3 amber=mix(vec3(1.37,.425,.094),vec3(1.98,.812,.222),halo);
    float turn=clamp(dot(normalize(cameraPosition-p),n),.0,1.);
    float side=.83+.17*cos((main?1.21:1.69)*uv.x);
    return amber*glow*sooty*side*(.947+.063*az+.097*twist)*(.46+.54*turn);
  }
`;
