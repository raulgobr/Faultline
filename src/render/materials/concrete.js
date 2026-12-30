// Concrete as it was cast: form-smooth, and streaked by years of rain.
export const concreteGLSL=`
void castSurface(inout Surface s,Piece p){
  vec3 tone=mineralTone(base);
  Photo a=photoWide(p,CONCRETE);
  float upright=1.-abs(p.n.y),tall=smoothstep(.4,2.5,size.y)*upright;
  // Slender members come from a mould and stay smoother than walls.
  float plain=mix(.45,.8,smoothstep(.5,2.,min(max(size.x,size.z),size.y)));
  vec4 run=textureGrad(turbulence,p.m*vec2(.27,.017)+p.rnd.xy,p.dx*vec2(.27,.017),p.dy*vec2(.27,.017))-.5;
  vec4 blot=cloud(p,p.m+p.rnd.yz*9.,.057);
  s.albedo=tone*mix(vec3(1.),a.tone,plain)*(1.+.24*run.r*tall+.2*blot.g);
  s.rough=clamp(a.rough+.1*blot.b,.45,1.);
  pieceTilt(s,p,a.tilt*plain*.8);
  // Street dirt splashes up the first metre of a wall.
  if(!p.leaning)s.albedo*=1.-.3*upright*(1.-smoothstep(.12,.95,w.y+.7*blot.b));
  pieceWear(s,p,.012,.6,tone*1.2);
  pieceWeather(s,p,clamp(blot.r*2.4,-1.,1.),0.);
}
`
