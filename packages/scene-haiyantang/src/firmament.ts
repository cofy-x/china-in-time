// The upper hemisphere of the procedural volume is integrated offline.
// Interpolate its two incident directions, then colour the optical terms in
// linear light. The mirror and the eye both sample world directions.
export const heavens = /* glsl */ `
uniform sampler2D cloudMap, perlin;
uniform vec3 lightDir;
uniform float winter;
#ifdef CAPTURE
varying vec2 skyUv;
#else
varying vec3 vDir;
#endif
const float pi=3.14159265;

#ifdef MOON
float pinholes(vec3 p) {
  p*=181.;
  vec3 id=floor(p);
  vec3 s=fract(id*vec3(.1031,.1030,.0973));
  s+=dot(s,s.zyx+33.33);
  vec2 h=fract((s.xx+s.yz)*s.zy);
  vec3 local=fract(p)-.5;
  float r=mix(.12,.29,h.y);
  return step(.974,h.x)*(1.-smoothstep(.0,r,length(local)))*(.09+.55*h.y*h.y);
}

vec3 disc(vec3 ray) {
  vec3 east=normalize(cross(lightDir,vec3(0.,1.,0.)));
  vec3 pole=cross(east,lightDir);
  vec2 p=vec2(dot(ray,east),dot(ray,pole))*74.;
  float q=length(p);
  float edge=max(.014,fwidth(q));
  float visible=(1.-smoothstep(1.-edge,1.+edge,q))*step(.85,dot(ray,lightDir));
  vec2 v=p/(1.+sqrt(max(.0,1.-dot(p,p))))*.55;
  float seas=texture2D(perlin,v*.47+.38).r;
  float detail=texture2D(perlin,v*2.2+.53).r;
  float value=.49+.45*smoothstep(.32,.79,seas+.14*detail)+.20*detail;
  return vec3(1.95,2.12,2.3)*visible*value;
}
#endif
void main() {
  #ifdef CAPTURE
  float az=(skyUv.x-.5)*2.*pi;
  float el=(1.-skyUv.y)*.5*pi;
  vec3 d=vec3(cos(el)*sin(az),sin(el),-cos(el)*cos(az));
  #else
  vec3 d=normalize(vDir);
  #endif
  float h=max(.0001,d.y);
  float sun=max(0.,dot(lightDir,d));
  vec2 uv=vec2(atan(d.x,-d.z)/(2.*pi)+.5,1.-asin(min(1.,h))*(2./pi));
  // Derive the footprint before the angular seam. No line down the west sky.
  float level=log2(max(.0001,length(fwidth(d))*float(textureSize(cloudMap,0).x)*.083));
  vec3 cloud=textureLod(cloudMap,uv,max(level,0.)).rgb;
  float cover=clamp(cloud.r,0.,1.);
  float diffuse=clamp(cloud.g/max(.1,cover),.0,1.);
  vec2 high=d.xz/(.18+h);
  float streak=texture2D(perlin,high*vec2(.082,.33)).r
       *.7+texture2D(perlin,high*vec2(.16,.67)).r*.30;
  float veil=smoothstep(.49,.89,streak)*smoothstep(.02,.22,h);
  vec3 sky,body;
  #ifdef MOON
    float silver=clamp(cloud.b/max(.1,cover),.0,1.);
    sky=mix(vec3(.09,.164,.27),vec3(.0026,.008,.033),smoothstep(.015,.92,pow(h,.39)));
    sky+=vec3(.02,.034,.062)*veil+vec3(.073,.027,.021)*exp(-h*13.);
    sky+=pinholes(d)*smoothstep(.07,.44,h);
    sky+=vec3(.07,.142,.273)*pow(sun,14.);
    sky+=vec3(.146,.236,.347)*pow(sun,277.);
    sky+=disc(d);
    body=mix(vec3(.008,.017,.045),vec3(.089,.161,.285),silver*silver);
    body+=vec3(.125,.17,.24)*silver*pow(sun,22.);
    body+=vec3(.068,.043,.041)*exp(-h*9.);
    cover*=.87;
  #else
    #ifdef RAIN
      sky=mix(vec3(1.13,.792,.561),vec3(.016,.098,.216),smoothstep(.05,.95,pow(h,.17)));
      sky+=vec3(.117,.15,.20)*veil;
      body=mix(vec3(.076,.114,.182), vec3(1.64,.925,.421),pow(diffuse,3.35));
      body+=vec3(.282,.147,.068)*exp(-h*6.6);
      body+=vec3(1.14,.72,.32)*pow(sun,14.)*(.31+diffuse);
    #else
      sky=mix(vec3(.94,1.04,1.17), vec3(.022,.21,.554),smoothstep(.04,.89,pow(h,.25)));
      sky+=vec3(.39,.45,.51)*veil;
      body=mix(vec3(.213,.361,.57),vec3(2.08,1.94,1.72),pow(diffuse,2.48));
      cover*=mix(.73,.42,winter);
    #endif
    sky+=vec3(.67,.52,.35)*pow(sun,5.5);
    sky+=vec3(3.21,2.29,1.41)*pow(sun,155.);
    sky+=vec3(28.,21.,16.)*smoothstep(.99991,.99997,sun);
  #endif
  vec3 skyLight=mix(sky,body,cover);
  #ifdef MOON
    skyLight+=vec3(.65,.78,1.)*pow(sun,2300.)*(1.-cover*.85);
  #endif
  #ifdef CAPTURE
  gl_FragColor=vec4(sqrt(skyLight/(1.+skyLight)),1.);
  #else
  gl_FragColor=vec4(skyLight,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #endif
}`;
