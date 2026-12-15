// Three scalar fields from contemporary samples. Every period keeps its
// own palette. A marble vein is not a measured joint in the structure.
export const preparedFinish = /* glsl */ `
  float heightDelta=0.;
  if(uGroup==1||uGroup==5||uGroup==6||uGroup==4||uStone){
    // Slightly displace the three projections by a slower, noncommensurate
    // formation. Break the repeat without stretching the surface axes.
    float frequency=uGroup==1?.66:uGroup==6?.392:uGroup==4?1.76:.383;
    mat2 cut=mat2(.876,.482,-.482,.876)*frequency;
    vec2 veinShift=vec2(stain.r-.5,band.r-.5)*.175+vec2(grain.r-.5,pores.r-.5)*vec2(.017,.002);
    vec3 seam=texture2D(uOrnament,cut*uv1+veinShift).rgb*w.x
              +texture2D(uOrnament,cut*uv2+veinShift).rgb*w.y
              +texture2D(uOrnament,cut*uv3+veinShift).rgb*w.z;
    if(uGroup==4){
      float body=clamp((seam.r-.61)*1.24,-.47,.16);
      float crazing=smoothstep(.19,.56,.79-seam.g+.042*grain.r);
      diffuseColor.rgb*=1.+.52*body-.23*crazing+.33*(seam.b-.51);
      diffuseColor.rgb*=mix(vec3(.84,.93,1.06),vec3(1.17,1.04,.94),seam.r);
      polish-=crazing*.072+.17*(seam.g-.57);
      heightDelta=.00031*(seam.g+.38*seam.r-.75);
    }else if(uGroup==6){
      float lime=seam.b-.50;
      float cavities=1.-smoothstep(.11,.39,seam.g);
      diffuseColor.rgb*=vec3(.974,.972,.975)*(1.+.97*lime-.15*cavities);
      polish+=.125*lime;
      heightDelta=.003*(lime-.21*cavities);
    }else{
      float pale=uGroup==1?.76:uStone?.47:.18;
      float pore=1.-smoothstep(.13,.51,seam.g);
      float fleck=seam.r-.65;
      float warm=clamp(2.21*fleck+.43*(seam.b-.5),-.58,.36);
      vec3 body=1.+vec3(1.22,1.03,.81)*fleck*pale;
      body*=1.+.43*(seam.b-.5)+.48*(seam.g-.57)-.105*pore;
      body*=vec3(.966+warm*.114,1.,1.034-warm*.088);
      diffuseColor.rgb*=max(vec3(.28),body);
      polish+=.124*fleck-.166*pore+.08*(seam.g-.57);
      heightDelta=(.00135-.00061*pale)*(.41*fleck+seam.g-.57+.44*(seam.b-.506)-.21*pore);
    }
  }
`;

// Differentiate height on a tangent plane in metres. The finite pixel
// footprint naturally silences small grains on a distant façade.
export const preparedBump = /* glsl */ `
  vec3 stepX=dFdx(p),stepY=dFdy(p);
  vec3 gradX=cross(stepY,n),gradY=cross(n,stepX);
  float det=dot(stepX,gradX);
  vec3 grad=(gradX*dFdx(heightDelta)+gradY*dFdy(heightDelta))*sign(det)/max(abs(det),1.e-9);
  float fade=1.-smoothstep(.005,.046,max(length(stepX),length(stepY)));
  normal=normalize(normal-mat3(viewMatrix)*clamp(grad,-.26,.26)*fade*(1.-moisture*.46));
`;
