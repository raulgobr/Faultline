import {KIND} from '../glsl.js'

// Leaves (material 9) and bark (27). Works with single sprays of the old
// canopy picture and with whole crowns whose sprites come from a twig atlas.

// Vertex stage. The crown leans with the gusts, boughs swing against each
// other and leaves flutter. Every term is a smooth function of position, so
// vertices that share a place stay together.
export const leafSway=`
void swayLeaf(){
  local.z*=dimensions.x;   // depth is stored relative to the width
  w=center.xyz+turn(local);
  if(seed>2.)uv.x=1.-uv.x;
  float high=clamp(position.y+.5,0.,1.),reach=min(1.,2.*length(position.xz));
  float gust=.6+.4*sin(time*.53-dot(w.xz,vec2(.031,.022)))*sin(time*.19+1.3);
  float bough=sin(time*1.71+dot(w,vec3(.83,.51,.67)))+.45*sin(time*2.93-dot(w,vec3(1.31,.7,-.95)));
  float leaf=sin(time*7.3+dot(w,vec3(6.7,8.1,5.9)));
  vec2 push=vec2(.90,.43)*(.05*high*high*gust+(.012+.045*reach)*bough*gust)+vec2(-.43,.90)*.02*reach*bough;
  w.xz+=push*(.5+.5*high);
  w.y+=(.02*bough*reach+.011*leaf)*gust;
}
`

export const foliageGLSL=`
// Mip level that a picture of the given size is read at.
float mipOf(vec2 st,vec2 texels){
  vec2 a=dFdx(st)*texels,b=dFdy(st)*texels;
  return max(0.,.5*log2(max(max(dot(a,a),dot(b,b)),1e-8)));
}
void leafSurface(inout Surface s){
  vec4 leaf=texture(leaves,uv);
  vec2 texels=vec2(textureSize(leaves,0));
  bool atlas=texels.y>texels.x*1.2;
  float level=mipOf(uv,texels);
  // Mip maps thin a cutout out: a pixel that is half leaf fails the test.
  // Up close the edge is one pixel wide. Far away the filtered alpha is the
  // true share of leaf in the pixel, and the noise turns it into coverage.
  float edge=clamp((leaf.a*(1.+.10*level)-.46)/max(fwidth(leaf.a),.04)+.5,0.,1.);
  float share=clamp(leaf.a*1.22,0.,1.);
  float keep=mix(edge,share,smoothstep(1.6,3.6,level));
  if(keep<=ign(gl_FragCoord.xy,frameIndex)*.96+.02)discard;

  vec3 photo=toLinear(leaf.rgb);
  float light=luma(photo);
  // Where the picture is dark, leaves hang in the shade of other leaves.
  float pit=smoothstep(.015,.15,light);
  // Place inside the crown: 0 at the outline, 1 at the stem.
  vec3 place=local/(vec3(size.x,size.y,size.z*size.x)*.5);
  float inside=clamp(1.-length(place*vec3(1.,.92,1.)),0.,1.);
  float shade=atlas?mix(1.,.30,smoothstep(.02,.62,inside)):mix(.55,1.,smoothstep(.08,.42,length(uv-.5)));
  float below=atlas?mix(.72,1.,smoothstep(-1.,.15,place.y)):.75+.25*smoothstep(-.7,.5,N.y);
  s.ao=shade*below*mix(.5,1.,pit);

  // Trees differ, and so do the boughs of one tree: some are paler and
  // yellower where new leaves grow.
  float bough=noise2(local.xz*.95+local.y*.71+seed*13.7),tree=noise2((w.xz-local.xz)*.37+seed);
  float pale=smoothstep(.45,.95,bough*.7+tree*.45);
  vec3 c=photo*base*(2.5+.75*tree)*(.80+.42*bough);
  c*=mix(vec3(1.),vec3(1.22,1.08,.80),pale);
  c=mix(vec3(luma(c)),c,.90)+vec3(.004,.005,.005);
  s.albedo=min(c,vec3(.16,.19,.12));

  // Single leaves tilt away from the bough and break up the sheen.
  vec4 tilt=texture(turbulence,uv*(atlas?vec2(3.1,4.7):vec2(1.7)))-.5;
  mat3 b=basisAround(normalize(n));
  s.normal=normalize(b*vec3(tilt.ba*mix(1.5,.5,smoothstep(1.,4.,level)),1.));
  s.rough=mix(.50,.31,climate.z)+.12*(1.-pit);
  s.f0=.036;
  s.kind=${KIND.LEAF};
}

// Directions of growing uv on the surface, from the screen derivatives.
void grain(vec2 st,out vec3 along,out vec3 up){
  vec3 px=dFdx(w),py=dFdy(w);
  vec2 ux=dFdx(st),uy=dFdy(st);
  float turn=ux.x*uy.y-uy.x*ux.y<0.?-1.:1.;
  along=normalize((px*uy.y-py*ux.y)*turn+1e-9);
  up=normalize((py*ux.x-px*uy.x)*turn+1e-9);
}
// Clipped ground cover and turned soil in the raised planters.
void bedSurface(inout Surface s){
  if(base.g>base.r){
    vec4 a=texture(turbulence,plane*.31),b=texture(turbulence,plane.yx*1.13+.3);
    float tuft=a.b*.4+b.g*.35+b.a*.25,deep=smoothstep(.30,.62,tuft);
    s.albedo=mix(vec3(.018,.026,.010),vec3(.050,.084,.026),deep)*(.8+.5*a.g);
    s.albedo*=mix(vec3(1.),vec3(1.35,1.1,.8),smoothstep(.55,.75,a.r)*.7);
    mat3 t=basisAround(N);
    s.normal=normalize(t*vec3((b.ga-.5)*1.5+(a.ba-.5)*.7,1.));
    s.ao=.45+.55*deep;
    s.rough=.68;
    s.kind=${KIND.LEAF};
    return;
  }
  mat3 t=basisAround(N);
  pbr(s,SOIL,plane*.7,t[0],t[1],1.);
  s.albedo*=mix(1.,.62,climate.z);
}
void barkSurface(inout Surface s){
  if(size.y<.6&&size.x>.6){bedSurface(s);return;}
  // Rods map their height to 0..1, grown trunks carry 0.31 per metre.
  bool rod=size.x<.62;
  float climb=rod?uv.y*size.y:uv.y/.31;
  vec2 st=vec2(uv.x*2.,climb*1.45+seed);
  vec3 along,up;
  grain(st,along,up);
  if(abs(face.y)>.95&&rod){along=vec3(1.,0.,0.);up=vec3(0.,0.,1.);}
  s.rough=.9;
  pbr(s,BARK,st,along,up,1.);
  float wide=noise2(vec2(uv.x*5.,climb*1.1+seed*7.)),fine=noise2(vec2(uv.x*17.,climb*6.3));
  // Street trees collect soot low down, moss on the damp north side and
  // splashed soil at the foot.
  float foot=1.-smoothstep(.1,1.1,w.y-.22+.5*(wide-.5));
  float damp=smoothstep(.52,.80,wide*.55+fine*.20-.22*N.z+.20*N.y+.16*foot)*(1.-smoothstep(1.5,5.5,w.y));
  s.albedo*=.85+.3*wide;
  s.albedo=mix(s.albedo,s.albedo*vec3(.55,.48,.40),foot*.8);
  s.albedo=mix(s.albedo,vec3(.042,.062,.018)*(.7+.7*fine),damp*.75);
  s.albedo*=mix(1.,.66,climate.z);
  s.rough=clamp(mix(s.rough,.95,damp)-.22*climate.z,.35,1.);
  s.f0=.035;
}
`
