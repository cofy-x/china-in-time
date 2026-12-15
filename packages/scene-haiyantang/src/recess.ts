import * as T from 'three';

// Sample the short arc of the hemisphere that surrounds each visible point.
// This render sees the opaque architectural model only. The separate render
// list borrows the original objects and leaves the hierarchy intact.
export function recess(renderer: T.WebGLRenderer, low: boolean) {
  const view = new T.Scene();
  const surface = new T.WebGLRenderTarget(1, 1, {
    format: T.RGFormat,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    magFilter: T.NearestFilter,
    minFilter: T.NearestFilter,
  });
  const opaque = new T.ShaderMaterial({
    toneMapped: false,
    vertexShader: `
      varying vec3 direction;
      void main(){
        direction=normalMatrix*normal;
        gl_Position=projectionMatrix*(modelViewMatrix*vec4(position,1.));
      }
    `,
    fragmentShader: `
      varying vec3 direction;
      void main(){
        vec3 p=normalize(direction);
        p/=dot(abs(p),vec3(1.));
        vec2 v=p.z>=0.?p.xy:(1.-abs(p.yx))*sign(p.xy+vec2(1.e-6));
        gl_FragColor=vec4(.5+.5*v,0.,1.);
      }
    `,
  });
  view.overrideMaterial = opaque;
  const gather = new T.WebGLRenderTarget(1, 1, {
    depthBuffer: false,
    magFilter: T.NearestFilter,
    minFilter: T.NearestFilter,
  });
  const focal = { value: new T.Vector4() };
  const key = { value: new T.Vector3() };
  const frustum = { value: new T.Vector2() };
  const shade = new T.ShaderMaterial({
    toneMapped: false,
    depthWrite: false,
    depthTest: false,
    uniforms: {
      field: { value: surface.texture },
      depth: { value: surface.depthTexture },
      focal,
      frustum,
      key,
    },
    vertexShader: `void main(){gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
      uniform highp sampler2D depth;
      uniform sampler2D field;
      uniform vec4 focal;
      uniform vec2 frustum;
      uniform vec3 key;
      float axial(ivec2 p){
        return frustum.x/(1.+frustum.y-texelFetch(depth,p,0).r);
      }
      void main(){
        ivec2 p=ivec2(gl_FragCoord.xy);
        float z=axial(p);
        if(z>80.||z<.15){
          gl_FragColor=vec4(0.);
          return;
        }
        float pitch=focal.x*z;
        vec2 v=texelFetch(field,p,0).rg*2.-1.;
        vec3 n=vec3(v,1.-abs(v.x)-abs(v.y));
        n.xy-=clamp(-n.z,.0,1.)*sign(n.xy);
        n=normalize(n);
        vec3 axis=vec3(gl_FragCoord.xy*focal.xy+focal.zw,-1.);
        // Camera-space depth in metres. The footprint is limited separately
        // in pixels so it cannot swallow the whole frame at high magnification.
        float radius=clamp(.57/pitch,5.,98.);
        float spin=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        vec2 arm=vec2(cos(6.283*spin),sin(6.283*spin));
        vec2 sum=vec2(0.);
        float bias=max(.00031,pitch*.058);
        ivec2 end=textureSize(field,0)-1;
        for(int i=0;i<22;i++){
          arm=mat2(-.7373689,.6754903,-.6754903,-.7373689)*arm;
          float t=(float(i)+spin)/22.;
          ivec2 stepP=ivec2(round(arm*(1.+t*t*radius)));
          ivec2 q=clamp(p+stepP,ivec2(0),end);
          float d=axial(q);
          vec3 offset=axis*(d-z)+vec3(vec2(q-p)*(d*focal.xy),0.);
          float r2=dot(offset,offset);
          float w=max(.0,(dot(n,offset)-bias)*inversesqrt(r2+1.e-7)-.06);
          sum.x+=w*max(0.,1.-r2*1.6);
          sum.y+=w*max(0.,1.-r2*17.);
        }
        // Resolve the first few centimetres of the direct sun on small reliefs.
        vec2 line=key.xy+key.z*axis.xy;
        float along=length(line);
        float mask=0.;
        if(along>.04 && dot(n,key)>.045 && pitch<.052) {
          float reach=min(.135,40.*pitch/along);
          float bias=max(.00056,.25*pitch);
          for(int i=0;i<10;i++){
            float fraction=(float(i)+.5+.76*(spin-.5))/10.;
            float t=reach*fraction*(.36+.64*fraction);
            float w=z-t*key.z;
            ivec2 cell=ivec2(round(line*t/(w*focal.xy)));
            ivec2 q=p+cell;
            if(any(lessThan(q,ivec2(0)))||any(greaterThan(q,end)))break;
            float d=axial(q);
            float gap=w-d;
            vec3 offset=axis*(d-z)+vec3(vec2(cell)*(d*focal.xy),0.);
            float h=dot(n,offset);
            float contact=smoothstep(bias,3.*bias,gap)*(1.-smoothstep(.047,.139,gap));
            contact*=smoothstep(bias,1.63*bias,h);
            mask=max(mask,contact*(1.-smoothstep(.55,1.,fraction)));
          }
          mask*=smoothstep(.04,.2,dot(n,key))*(1.-smoothstep(.022,.049,pitch));
        }
        // Keep the guide with the two visibility terms. The binary logarithm
        // makes the relative depth tolerance similar near the crest and paving.
        float d=255.*clamp((log2(z)+5.)/12.,.0,1.);
        float shade=clamp(sum.x*.155,.0,1.);
        float dirt=clamp(sum.y*.046,.0,.27);
        gl_FragColor=vec4(shade,dirt+(1.-dirt)*mask*.67,floor(d)/255.,fract(d));
      }
    `,
  });
  const post = new T.Scene();
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), shade);
  quad.frustumCulled = false;
  post.add(quad);
  const pixel = { value: new T.Vector3() };
  let calls = 0,
    triangles = 0;
  function render(camera: T.PerspectiveCamera, model: T.Group, sun: T.DirectionalLight) {
    const old = renderer.getRenderTarget();
    const before = { ...renderer.info.render };
    const { width: w, height: h } = renderer.domElement;
    const fit = Math.min(low ? 0.75 : 0.92, Math.sqrt((low ? 435000 : 1070000) / (w * h)));
    const width = Math.max(1, Math.round(w * fit)),
      height = Math.max(1, Math.round(h * fit));
    surface.setSize(width, height);
    gather.setSize(width, height);
    // Principal point can be shifted for the water and hour studies.
    const e = camera.projectionMatrix.elements;
    focal.value.set(2 / (width * e[0]!), 2 / (height * e[5]!), (e[8]! - 1) / e[0]!, (e[9]! - 1) / e[5]!);
    key.value.copy(sun.position).transformDirection(camera.matrixWorldInverse);
    const nf = camera.near / (camera.far - camera.near);
    frustum.value.set(camera.far * nf, nf);
    try {
      // model remains parented to its own period and drawn with that transform.
      view.children.push(model);
      renderer.setRenderTarget(surface);
      renderer.render(view, camera);
      renderer.setRenderTarget(gather);
      renderer.render(post, camera);
      pixel.value.set(width / w, height / h, focal.value.x);
      calls = renderer.info.render.calls - before.calls;
      triangles = renderer.info.render.triangles - before.triangles;
    } finally {
      view.children.length = 0;
      renderer.setRenderTarget(old);
    }
  }
  return {
    render,
    clear() {
      pixel.value.set(0, 0, 0);
      calls = triangles = 0;
    },
    stats: () => ({ calls, triangles }),
    uniforms: { uContact: { value: gather.texture }, uPitch: pixel },
    dispose() {
      surface.dispose();
      gather.dispose();
      opaque.dispose();
      shade.dispose();
      quad.geometry.dispose();
    },
  };
}

export const contactCode = /* glsl */ `
  uniform highp sampler2D uContact;
  uniform vec3 uPitch;
  // Joint bilateral upsampling at the depth of the actual stone.
  // Exclude background taps where MSAA covers a subpixel ornament.
  vec2 contact(float depth){
    if(uPitch.z<=0.||!uCourt)return vec2(0.);
    vec2 uv=gl_FragCoord.xy*uPitch.xy-.5;
    ivec2 p=ivec2(floor(uv));
    vec2 f=fract(uv);
    float a=(log2(depth)+5.)/12.;
    float delta=max(uPitch.z*.12,.000022);
    vec2 sum=vec2(0.);
    float count=.047;
    ivec2 end=textureSize(uContact,0)-1;
    for(int i=0;i<4;i++){
      ivec2 v=ivec2(i%2,i/2);
      vec4 d=texelFetch(uContact,clamp(p+v,ivec2(0),end),0);
      float match=abs(a-dot(d.ba,vec2(1.,1./255.)));
      vec2 weight=1.-abs(f-vec2(v));
      float w=(1.-smoothstep(delta*.5,delta*2.4,match))*weight.x*weight.y;
      sum+=w*d.rg;
      count+=w;
    }
    return sum/count;
  }
`;
