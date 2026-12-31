// Holes that pellets tore into a wall. The part is a thin box on the face of
// the wall. The surface below it is followed along the view ray, and all that
// lies outside the ragged outline is left to the wall behind.
// seed: the building, plus 128 for stone and 256 for the mark of one pellet,
// or 512 for a hole in sheet metal. Its fraction is a random number.
export const woundsGLSL=`
struct Wound{
  vec2 reach,salt; // half its size in metres, and random numbers of its own
  float course;    // where the courses of the brickwork begin
  bool brick,single;
};
// The photograph of the wall has twelve courses to the metre.
const float COURSES=12.,DEEPEST=.09;
// x: depth in metres below the face. y: above 0 inside the outline.
// z: a random number for each half brick.
vec3 woundAt(Wound a,vec2 at){
  float often=1./min(a.reach.x,a.reach.y);
  vec2 g=at*often+a.salt*17.;
  float coarse=noise2(g*2.7)-.5,fine=noise2(g*8.9)-.5,own=.5;
  vec2 q=at;
  if(a.brick&&!a.single){
    // Bricks leave whole or in halves, so the outline follows their courses.
    float row=floor((at.y+a.course)*COURSES);
    own=hash12(vec2(floor(at.x*7.6+hash12(vec2(row,3.1))+a.salt.x*9.)+40.,row+a.salt.y*31.));
    q.y=mix(at.y,(row+.5)/COURSES-a.course,.8);
  }
  float e=.66-length(q/a.reach)+.34*coarse+.15*fine+.24*(own-.5);
  if(a.single)return vec3(.012*smoothstep(0.,.12,e)+.03*smoothstep(.3,.5,e),e,own);
  float deep=.02*smoothstep(0.,.06,e)+.052*smoothstep(.17,.3,e+.5*(own-.5))+smoothstep(0.,.2,e)*(.022*coarse+.008*fine);
  // Each pellet goes deeper than the bite they make together.
  for(int i=0;i<9;i++){
    float k=float(i)+a.salt.y*7.,turn=k*2.4;
    vec2 to=at-a.reach*.84*sqrt((float(i)+.4)/9.)*vec2(cos(turn),sin(turn));
    float d=length(to)/(.012+.008*fract(k*.618));
    deep=max(deep,.075*(1.-smoothstep(.75,1.5,d)));
    e=max(e,.12*(1.6-d));
  }
  return vec3(max(deep,0.),e,own);
}
// A black hole whose edge is torn inwards, and bare metal where paint came off.
void sheetHole(inout Surface s){
  vec2 at=local.xy/(.5*size.x);
  float r=length(at),salt=fract(seed)*91.7;
  vec2 way=at/max(r,1e-3);
  float ragged=noise2(way*2.3+salt)-.5,hole=.34+.16*ragged;
  if(r>.82+.7*(noise2(way*3.7-salt)-.5)-.2)discard;
  float lip=smoothstep(hole+.24,hole,r);
  vec3 along=pieceTurn(vec3(1.,0.,0.)),up=pieceTurn(vec3(0.,1.,0.));
  s.albedo=mix(vec3(.3,.29,.28),vec3(.56,.55,.53),lip);
  s.metal=1.;
  s.rough=mix(.5,.3,lip);
  s.normal=normalize(s.normal-(along*way.x+up*way.y)*(.25+.75*lip)*(face.z<0.?-1.:1.));
  if(r<hole){s.albedo=vec3(.008);s.metal=0.;s.rough=.95;s.f0=.01;s.normal=N;}
}
void woundSurface(inout Surface s){
  float side=face.z<0.?-1.:1.;
  if(abs(face.z)<.9)discard;
  if(seed>=512.){sheetHole(s);return;}
  float lot=mod(floor(seed),128.),px=dist*2.*tanY*screen.w;
  vec3 along=pieceTurn(vec3(1.,0.,0.)),up=pieceTurn(vec3(0.,1.,0.));
  Wound a=Wound(size.xy*.5,hash22(vec2(fract(seed)*91.7,lot)),
    (mover>.5?0.:w.y-local.y)+2.*hash12(vec2(lot,19.1)),mod(seed,256.)<128.,seed>=256.);
  vec2 at=local.xy;
  vec3 here=woundAt(a,at);
  if(here.y<=0.)discard;
  // The ray meets the hollow a little beside the point where it crossed the
  // face. The last two steps enclose the spot.
  vec3 ray=-pieceInto(V);
  vec2 slide=ray.xy/max(-ray.z*side,.3)*DEEPEST;
  if(quality>.5&&length(slide)>px*1.5){
    float t=0.,above=here.x;
    for(int i=0;i<7;i++){
      t+=1./7.;
      here=woundAt(a,at+slide*t);
      float now=here.x-t*DEEPEST;
      if(now<=0.){t-=now/(now-above+1e-5)/7.;break;}
      above=now;
    }
    at+=slide*t;
    here=woundAt(a,at);
  }
  float deep=here.x,e=here.y,own=here.z;
  float h=max(px,.0022);
  vec2 slope=vec2(woundAt(a,at+vec2(h,0.)).x,woundAt(a,at+vec2(0.,h)).x)-deep;
  slope=clamp(slope/h,-1.6,1.6);
  vec3 fresh=mix(base*1.08,vec3(luma(base))*vec3(1.12,1.,.86),.3);
  s.albedo=fresh*(a.brick?.72+.62*own:.9+.2*own);
  if(a.brick&&!a.single){
    float y=fract((at.y+a.course)*COURSES),seam=min(y,1.-y)/COURSES;
    s.albedo=mix(s.albedo,vec3(.4,.35,.27),.8*(1.-smoothstep(.005,.008+px,seam))*(1.-smoothstep(.03,.07,deep)));
  }
  pbr(s,CONCRETE_ROUGH,(at+a.salt*5.)*1.7,along,up,1.);
  s.normal=normalize(s.normal+along*slope.x+up*slope.y);
  // The lip keeps the sun out of the hollow behind it.
  vec3 light=pieceInto(sun);
  if(light.z*side>.02){
    vec2 to=light.xy/max(light.z*side,.2)*deep;
    float lit=min(woundAt(a,at+to*.4).x-deep*.6,woundAt(a,at+to*.8).x-deep*.2);
    s.albedo*=mix(.42,1.,smoothstep(-.014,-.002,lit));
  }
  float hollow=smoothstep(.035,.085,deep);
  s.albedo*=mix(1.,.2,hollow);
  s.ao=mix(1.,.3,smoothstep(.008,.08,deep));
  s.rough=.94;
}
`
