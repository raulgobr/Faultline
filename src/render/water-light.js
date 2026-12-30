// Light on water, for the lighting pass. Water is a crowd of small mirrors:
// what you see depends on how many of them point the right way. Their slopes
// are Gaussian (Cox and Munk 1954). The GGX highlight of solid materials has
// a long tail instead, which veils the whole harbour in a dull glow of the
// sun, brighter wherever a gust borders on calm water.
//
// `a` is the root of the slope variance inside one pixel. The water material
// stores it the way every material stores its roughness: a = rough * rough.
export const waterLightGLSL=`
// Where the average visible facet sends the eye's ray. Facets that lean
// towards the eye look larger, those that lean away hide behind the crest.
vec3 waterRay(vec3 V,vec3 N,float a){
  float rise=max(dot(V,N),.02),run=sqrt(max(1.-rise*rise,1e-5)),sigma=a*.7071;
  float x=rise/(run*sigma),seen=1./(1.+exp(-1.7*x)),edge=.3989*exp(-.5*x*x);
  float lean=sigma*sigma*run*seen/(rise*seen+sigma*run*edge);
  vec3 ray=reflect(-V,normalize(N+(V-N*dot(V,N))*(lean/run)));
  // Below the horizon it would only find the next wave. Lift it until most
  // of the lobe is sky.
  ray.y=sqrt(ray.y*ray.y+1.3*a*a);
  return normalize(ray);
}
// Mean reflectance of a wind-blown surface (Bruneton, Neyret, Holzschuch 2010).
float waterMirror(float nv,float a){
  float s=a*.7071;
  return .02+.98*pow(1.-nv,5.*exp(-2.69*s))/(1.+22.7*s*sqrt(s));
}
// Share of facets hidden behind others (Smith, for Gaussian slopes).
float waterHidden(float c,float a){
  float v=c/(sqrt(max(1.-c*c,1e-5))*a);
  return v<1.6?(1.-1.259*v+.396*v*v)/(3.535*v+2.181*v*v):0.;
}
// Close by, a pixel holds a glint or it holds none. Far away it holds
// thousands. 'often' is the expected number of glints on one square metre.
// The mean of the result is 1, so the sun path keeps its brightness.
float glints(vec2 p,float size,float often){
  float level=log2(max(size,.02)),low=floor(level),sum=0.;
  for(int i=0;i<2;i++){
    float cell=exp2(low+float(i));
    vec2 q=p/cell,id=floor(q),f=(q-id)*2.-1.;
    float share=1.-exp(-often*cell*cell);
    vec2 dice=hash22(id+float(i)*37.);
    float phase=abs(2.*fract(dice.x+time*(.35+.5*dice.y))-1.);
    float spark=2.*max(0.,1.-phase/max(share,1e-4))/max(share,.03);
    float spot=mix(2.25*(1.-f.x*f.x)*(1.-f.y*f.y),1.,share*share);
    sum+=spark*spot*(i==0?1.-fract(level):fract(level));
  }
  return mix(sum,1.,smoothstep(20.,60.,often*size*size));
}
float waterSun(vec3 p,vec3 V,vec3 N,float a){
  vec3 H=normalize(V+sun);
  float zh=max(dot(H,N),.02),zv=max(dot(V,N),.02),a2=a*a+6e-5;
  float off=(1.-zh*zh)/(zh*zh*a2);
  if(off>12.)return 0.;
  float chance=exp(-off),mirror=.02+.98*pow(1.-max(dot(V,H),0.),5.);
  float mean=mirror*chance/(4.*a2*zv*zh*zh*zh*zh);
  mean/=1.+waterHidden(zv,a)+waterHidden(max(dot(sun,N),.02),a);
  // A pixel covers more water the lower the eye looks.
  float wide=length(eye-p)*2.*tanY*screen.w;
  return min(mean*glints(p.xz,wide*inversesqrt(max(V.y,.02)),150.*chance),60.);
}
`
