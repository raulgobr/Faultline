// Holes that pellets tore into a wall. The part is a thin box on the face of
// the wall. The surface below it is followed along the view ray, and all that
// lies outside the ragged outline is left to the wall behind.
// seed: the building, plus 128 for stone and 256 for the mark of one pellet.
// 512 is a hole in sheet metal, 1024 a crater in something thicker than it is
// deep, 2048 a pane in front of a panel, 4096 a sheet that hangs behind the
// face. Its fraction is a random number. The low bits of red and green say how
// far the middle of the blow is from the middle of the box. See wall-bite.js.
export const woundsGLSL=`
struct Wound{
  vec2 reach,salt; // half its size in metres, and random numbers of its own
  float course;    // where the courses of the brickwork begin
  bool brick,single,solid;
};
// The photograph of the wall has twelve courses to the metre.
const float COURSES=12.;
float deepest(Wound a){return a.solid?.055:.09;}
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
  float e=.66-length(q/a.reach)+.34*coarse+.15*fine+.24*(own-.5),thin=a.solid?.45:1.;
  if(a.single)return vec3(.012*smoothstep(0.,.12,e)+.03*thin*smoothstep(.3,.5,e),e,own);
  float deep=.02*smoothstep(0.,.06,e)+.052*thin*smoothstep(.17,.3,e+.5*(own-.5))+smoothstep(0.,.2,e)*(.022*coarse+.008*fine);
  // Each pellet goes deeper than the bite they make together.
  for(int i=0;i<9;i++){
    float k=float(i)+a.salt.y*7.,turn=k*2.4;
    vec2 to=at-a.reach*.84*sqrt((float(i)+.4)/9.)*vec2(cos(turn),sin(turn));
    float d=length(to)/(.012+.008*fract(k*.618));
    deep=max(deep,(a.solid?.052:.075)*(1.-smoothstep(.75,1.5,d)));
    e=max(e,.12*(1.6-d));
  }
  return vec3(max(deep,0.),e,own);
}
vec2 blowMiddle(){return (mod(floor(tint.rg*255.+.5),16.)-7.)/7.*size.xy*.5;}
// A black hole whose edge is torn inwards, and bare metal where paint came off.
void sheetHole(inout Surface s,float side){
  vec2 at=local.xy-blowMiddle();
  float salt=fract(seed)*91.7;
  if(seed>=4096.){
    // Where the line of sight meets the panel behind the face.
    vec3 ray=-pieceInto(V);
    at=(at+ray.xy/max(-ray.z*side,.2)*(mod(seed,256.)<128.?.17:.3))/(.032+.016*fract(salt));
    s.ao=.7;
  }else at/=.5*max(size.x,size.y);
  float r=length(at);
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
// Straight splinters stay around a hole in coated glass, and cracks run on from
// their points. Behind it hangs a painted sheet, a hand's breadth deep.
void paneHole(inout Surface s,float px){
  bool single=mod(seed,512.)>=256.;
  vec2 middle=blowMiddle(),reach=max(size.xy*.5+abs(middle),vec2(single?.05:.27)),salt=hash22(vec2(fract(seed)*91.7,3.7));
  vec2 g=(local.xy-middle)/reach;
  float least=min(reach.x,reach.y),many=single?6.:11.,r=length(g);
  float turn=(atan(g.y,g.x)/6.2831853+.5)*many+salt.x,i=floor(turn),f=turn-i;
  float here=hash12(vec2(mod(i,many)+2.,salt.y*31.)),next=hash12(vec2(mod(i+1.,many)+2.,salt.y*31.));
  // The edge between two points is the chord from one to the other.
  vec2 angle=((vec2(i,i+1.)-salt.x)/many-.5)*6.2831853;
  vec2 from=(.34+.42*here)*vec2(cos(angle.x),sin(angle.x)),chord=(.34+.42*next)*vec2(cos(angle.y),sin(angle.y))-from,way=g/max(r,1e-3);
  float edge=(from.x*chord.y-from.y*chord.x)/(way.x*chord.y-way.y*chord.x),rim=(edge-r)*least;
  s.metal=0.;
  if(rim<0.){
    float crack=min(here>.5?f:9.,next>.5?1.-f:9.)*6.2831853/many*r*least;
    if(crack>max(.0011,px*.5)||r>.55+.42*max(here,next))discard;
    s.albedo=vec3(.36,.4,.385);s.rough=.3;
    return;
  }
  if(rim<.007){s.albedo=vec3(.42,.5,.47);s.rough=.16;s.f0=.05;return;}
  vec3 ray=-pieceInto(V);
  vec2 at=local.xy-middle+ray.xy/max(abs(ray.z),.3)*.07;
  s.albedo=vec3(.05,.052,.055)*(.75+.5*noise2(at*31.));
  s.rough=.6;
  s.f0=.04;
  for(int k=0;k<9;k++){
    float spin=(float(k)+salt.y*7.)*2.4,d=length(at-reach*.55*sqrt((float(k)+.4)/9.)*vec2(cos(spin),sin(spin)))/.013;
    if(d<1.7){s.albedo=d<1.?vec3(.004):vec3(.34,.33,.32);if(d>=1.)s.metal=1.;}
  }
  s.ao=mix(.35,.85,smoothstep(0.,.09,rim));
}
void woundSurface(inout Surface s){
  float side=face.z<0.?-1.:1.;
  if(abs(face.z)<.9)discard;
  float lot=mod(floor(seed),128.),px=dist*2.*tanY*screen.w;
  if(mod(seed,4096.)>=2048.){paneHole(s,px);return;}
  if(mod(seed,1024.)>=512.){sheetHole(s,side);return;}
  vec3 along=pieceTurn(vec3(1.,0.,0.)),up=pieceTurn(vec3(0.,1.,0.));
  bool single=mod(seed,512.)>=256.;
  vec2 middle=blowMiddle(),at=local.xy-middle;
  // The edge of the wall cuts a hole off. It does not make it smaller.
  Wound a=Wound(max(size.xy*.5+abs(middle),vec2(single?.05:.27)),hash22(vec2(fract(seed)*91.7,lot)),
    (mover>.5?0.:w.y-at.y)+2.*hash12(vec2(lot,19.1)),mod(seed,256.)<128.&&seed<512.,single,seed>=1024.);
  vec3 here=woundAt(a,at);
  if(here.y<=0.)discard;
  // The ray meets the hollow a little beside the point where it crossed the
  // face. The last two steps enclose the spot.
  vec3 ray=-pieceInto(V);
  float most=deepest(a);
  vec2 slide=ray.xy/max(-ray.z*side,.3)*most;
  if(quality>.5&&length(slide)>px*1.5){
    float t=0.,above=here.x;
    for(int i=0;i<7;i++){
      t+=1./7.;
      here=woundAt(a,at+slide*t);
      float now=here.x-t*most;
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
  s.rough=.94;
  if(a.solid){
    // Gravel in the break, and the bars behind the skin of a concrete column.
    s.albedo*=.8+.5*smoothstep(.35,.65,noise2(at*63.+a.salt*9.));
    vec2 net=abs(fract((at+a.salt)/vec2(.17,.23))-.5)*vec2(.17,.23);
    float steel=max(1.-smoothstep(.0075-px,.0075+px,net.x),1.-smoothstep(.0045-px,.0045+px,net.y))*step(mod(seed,256.),128.)*float(!a.single);
    s.albedo=mix(s.albedo,vec3(.13,.062,.034),steel*smoothstep(.02,.028,deep));
  }else s.albedo*=mix(1.,.2,smoothstep(.035,.085,deep));
  s.ao=mix(1.,.3,smoothstep(.008,.08,deep));
}
`
