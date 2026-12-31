// Modelled bays near the player, see tools/models/curtain.mjs. Mullions,
// frames and gaskets are real there, so the shader no longer works out where
// they are. The signs of the texture coordinate say what a corner belongs to:
//   (-,+) a pane with its room   (+,-) the wall, and window frames from u=2 on
//   (-,-) the panel between two windows   (+,+) the flat picture
// Without the signs it is the place in the bay, as on the flat panel, and that
// is what all other facade functions get to see as uv.
export const bayPlaceGLSL=`
vec2 bayPlace,bayMarks;
bool modelledPlace(){
  bayMarks=uv;
  bool made=uv.x<0.||uv.y<0.;
  bayPlace=!made?uv:vec2(uv.x>=2.?uv.x-2.:abs(uv.x),abs(uv.y));
  return made;
}
`
// The facade functions say uv and mean the place in the bay.
export const inBay=glsl=>glsl.replace(/\buv\b/g,'bayPlace')
export const curtainGLSL=`
// The three axes of the wall. A modelled surface may face any way.
Site curtainSite(out vec3 outward){
  Site a=facadeSite();
  outward=turned(vec3(0.,0.,1.));
  a.along=turned(vec3(1.,0.,0.));
  a.up=turned(vec3(0.,1.,0.));
  a.ray=vec3(-dot(V,a.along),-dot(V,a.up),max(dot(V,outward),.02));
  a.light=vec3(dot(sun,a.along),dot(sun,a.up),dot(sun,outward));
  a.damage=0.;
  return a;
}
// Metal, stone and concrete of the building on a profile: the colours of
// gridWall, pierWall and capWall in facade-walls.js without the joints, bevels
// and bolts that they draw. The sides of a profile have axes of their own, so
// photographs do not stretch over them.
void curtainWall(inout Surface s,Site a,Layout l,vec2 at,vec3 outward,bool frame){
  vec3 side=abs(face);
  float deep=dot(w,outward),y=at.y*4.;
  if(side.x>max(side.y,side.z)){a.along=outward;a.metres.x=deep;}
  else if(side.y>side.z){a.up=outward;a.metres.y=deep;}
  float tone=hash12(floor(vec2(at.x*l.count+.5,at.y*2.+.5))+a.lot)-.5;
  if(frame){
    // Window frames. In a storey for machines they are louvres.
    s.albedo=(plantStorey(a)?(a.family==CURTAIN?vec3(.27,.28,.285):base*.3+.05):frameColour(a))*(1.+.35*soil.run);
    s.rough=.42;
    s.f0=.06;
  }else if(a.family==GRID){
    s.albedo=mix(vec3(.43,.405,.36),vec3(.33,.335,.33),a.luck.w);
    pbr(s,CONCRETE,a.metres/CONCRETE_TILE+a.luck.xy,a.along,a.up,.8);
    s.albedo*=1.+.24*tone+.7*soil.run+.5*soil.cloud;
    s.rough=clamp(s.rough,.6,.95);
    grime(s,a,y,3.78-y,1.);
  }else if(a.family==PIERS){
    bool metal=a.luck.y>.55;
    s.albedo=metal?vec3(.33,.342,.335):mix(vec3(.45,.44,.41),vec3(.37,.375,.365),a.luck.w);
    pbr(s,metal?METAL_PANEL:LIMESTONE,a.metres/(metal?PANEL_TILE:STONE_TILE)+a.luck.xy,a.along,a.up,.8);
    s.albedo*=1.+.22*tone+.6*soil.run+.36*soil.cloud;
    s.rough=metal?clamp(s.rough*.7,.3,.5):clamp(s.rough,.5,.9);
    if(metal)s.f0=.16;
    grime(s,a,y,4.,.5);
  }else{
    bool bright=a.family==CURTAIN&&a.luck.w>.5;
    s.albedo=(bright?vec3(.4,.41,.42):base*.22+.022)*(1.+.25*soil.run);
    s.rough=bright?.36:.42;
    s.f0=bright?.2:.07;
  }
  // What rain leaves on ledges, and what it never washes under them.
  if(side.y>.6)s.albedo*=face.y>0.?.82+.25*noise2(vec2(dot(w,a.along),deep)*9.):.72;
}
// The panel over a floor. In a shadow box, see glassSpandrel(), a folded plate
// stands a hand's breadth behind the glass, in the shade of its frame.
void curtainPanel(inout Surface s,Site a,Layout l,vec2 at,vec2 own){
  float high=4.-l.head+l.sill,wide=a.width/l.count;
  vec2 slope=a.ray.xy/a.ray.z,spot=vec2(fract(at.x*l.count)*wide,at.y*4.),hm=a.h*vec2(a.width,4.);
  float up=spot.y>l.head?spot.y-l.head:spot.y+4.-l.head;
  spandrel(s,a,l,vec2(spot.x-.5*wide,spot.y),vec2(wide-2.*l.pier,l.head-l.sill),hm,own.x);
  if(a.family!=CURTAIN){
    // Ribs are drawn, but the raised field of a pressed sheet is real here.
    if(fract(a.luck.z*7.3)>=.4)s.normal=N;
    return;
  }
  // Each sheet stands a little differently, so its reflection does not run on.
  vec2 lean=(hash22(own+7.3)-.5)*2.4*l.tilt;
  s.normal=normalize(s.normal+a.along*lean.x+a.up*lean.y);
  if(a.luck.z>=.4)return;
  vec2 q=vec2(spot.x,up)+slope*.11;
  float h=max(hm.x,hm.y),inside=min(min(q.x-l.pier,wide-l.pier-q.x),min(q.y,high-q.y));
  float fold=band(abs(q.x-.5*wide)-.18*wide,.004,h)+band(q.y-.5*high,.005,h)*.7;
  s.albedo*=(.4+smoothstep(-.02,.2,inside))*(1.-.55*min(fold,1.));
}
// One sheet of glass between its gaskets. It stands a little out of true and
// is not quite flat, as toughened glass is, so what it mirrors breaks up.
void curtainGlass(inout Surface s,Site a,Layout l,vec2 at){
  float wide=a.width/l.count,cell=at.x*l.count;
  vec2 spot=vec2(at.x*a.width,at.y*4.),mid=vec2(.5*wide,.5*(l.head+l.sill)),size=vec2(wide-2.*l.pier,l.head-l.sill);
  vec2 rear=vec2(fract(cell)*wide,spot.y)-mid,slope=a.ray.xy/a.ray.z,hm=a.h*vec2(a.width,4.);
  vec2 own=vec2(a.bay*4.+floor(cell)+dot(a.along.xz,vec2(.31,.57)),a.level);
  if(plantStorey(a)){louvres(s,a,l,spot.y,hm);return;}
  float pane=floor((rear.x/size.x+.5)*l.panes),resolve=1.-smoothstep(.3,.9,2.*max(a.h.x*l.count,a.h.y));
  float nv=clamp(dot(N,V),.02,1.),wildness=hash12(own+6.1),swapped=step(.955,hash12(own+vec2(pane*.37,41.3)));
  Room r=roomOf(a,l);
  vec3 inside=vec3(0.),usual=r.lamp*.03*r.lit+streetShade()*l.pass*.012;
  if(resolve>0.){
    inside=roomView(a,l,r,spot);
    if(tint.a>1.5){
      vec4 person=occupantHere();
      inside=mix(inside,person.rgb*(streetShade()*l.pass*.4+r.lamp*r.lit*.07),person.a);
    }
  }
  inside=mix(usual,inside,resolve);
  Cover c=windowCover(a,l,r,spot+slope*.09,rear/(.5*size),own,hm);
  c.amount=mix(a.brick?.3:.26,c.amount,resolve);
  c.albedo=mix(vec3(.5,.49,.46),c.albedo,resolve);
  // A pane that was replaced comes from another batch and is a little darker.
  vec3 pass=l.pass*mix(vec3(1.),vec3(.62,.66,.7),swapped);
  float f0=l.f0*(1.-.35*swapped);
  vec2 lean=(hash22(own+vec2(pane*.37,3.))-.5)*2.,bow=rear/size*mix(1.2,2.6,wildness)*(a.luck.y<.6?1.:-1.);
  // Rollers leave shallow waves across the sheet.
  float wave=sin((spot.y+.21*sin(spot.x*1.7+own.x))*mix(9.,14.,wildness)+own.x*3.1);
  vec2 bend=(lean*1.5+bow)*l.tilt+vec2(.0004,.0021)*wave*(1.-smoothstep(.02,.09,hm.y));
  s.normal=normalize(N+a.along*bend.x+a.up*bend.y);
  // Rain dries along the lower edge and in the corners.
  vec2 edge=.5*size-abs(rear);
  float low=rear.y+.5*size.y,film=texture(turbulence,vec2(a.metres.x*.55,a.metres.y*.05)+own*.13).g;
  float dirt=(exp(-low*7.)*.6+exp(-min(edge.x,edge.y)*26.)*.5+.16)*smoothstep(.3,.8,film);
  s.rough=mix(sqrt(sqrt(sq(.0016)+1.4*sq(l.tilt)*smoothstep(.12,.45,2.*max(a.h.x*l.count,a.h.y)))),.2,.35*dirt);
  s.f0=f0;
  float fres=f0+(1.-f0)*pow(1.-nv,5.);
  s.albedo=.012+c.albedo*c.amount*pass*pass*.92+vec3(.05,.048,.044)*dirt;
  float lit=0.;
  if(a.light.z>.02){
    // The mullions and the head of the window shade what hangs behind them.
    vec2 beam=rear+a.light.xy/max(a.light.z,.05)*(max(l.recess,.06)+.03);
    lit=over(.5*size.x-abs(beam.x),hm.x)*over(.5*size.y-abs(beam.y),hm.y);
    if((1.-lit)*c.amount>.5)s.kind=6;
  }
  float real=openOutside(a);
  if(real>0.){
    float stay=paneMirror(fres),through=real*(1.-c.amount)*(1.-stay);
    if(ign(gl_FragCoord.xy,quality>.5?frameIndex:0.)<through)discard;
    s.f0=mix(f0,min(1.,fres/mix(stay,1.,c.amount)),real);
    inside*=1.-real;
  }
  s.emit=(1.-fres)*pass*(inside*(1.-c.amount)+c.albedo*c.amount*r.lamp*r.lit*.03);
}
void curtainSurface(inout Surface s){
  vec3 outward;
  Site a=curtainSite(outward);
  readSoil(a);
  Layout l=facadeLayout(a);
  vec2 own=vec2(a.bay*4.+floor(uv.x*l.count)+dot(a.along.xz,vec2(.31,.57)),a.level);
  if(bayMarks.y>0.)curtainGlass(s,a,l,uv);
  else if(bayMarks.x<0.)curtainPanel(s,a,l,uv,own);
  else curtainWall(s,a,l,uv,outward,bayMarks.x>=2.);
  burnFacade(s,a);
  settleDust(s,s.emit,a);
}
void towerSurface(inout Surface s){
  if(modelledPlace())curtainSurface(s);
  else facadeSurface(s);
}
`
