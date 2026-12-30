// What a building shows when it is cut open: floor finishes, slab edges in
// layers, suspended ceilings with their lights, plastered columns.
export const interiorGLSL=`
const float STOREY=4.,SLAB=.27;
float storeySeed(Piece p){return p.loose?p.rnd.z:hash12(vec2(floor((w.y+.6)/STOREY),floor(size.x*3.)+2.));}
vec3 carpetTone(float k){
  return k<.25?vec3(.075,.095,.125):k<.5?vec3(.15,.138,.122):k<.7?vec3(.066,.066,.07):k<.85?vec3(.095,.118,.098):vec3(.17,.08,.06);
}
// Offices are parameter 4. Other storeys have a ground cement floor.
void floorSurface(inout Surface s,Piece p){
  bool office=mod(seed,1024.)==4.;
  float kind=storeySeed(p);
  vec4 blot=texture(turbulence,p.m*.071)-.5;
  Photo a=photoWide(CONCRETE,p.m);
  if(office){
    // Carpet tiles are laid with the pile turning a quarter each time.
    vec2 cell=p.m/.5,at=abs(fract(cell)-.5);
    float turnOf=mod(floor(cell.x)+floor(cell.y),2.),joint=max(bandAA(at.x,.494,.6,p.px*2.),bandAA(at.y,.494,.6,p.px*2.));
    vec2 weave=turnOf>.5?p.m:p.m.yx;
    float loops=(noise2(weave*vec2(230.,90.))-.5)*(1.-smoothstep(.0015,.005,p.px));
    s.albedo=carpetTone(kind)*(1.+.13*(turnOf-.5)+.12*(hash12(floor(cell))-.5)+.9*loops+.25*blot.g)*(1.-.35*joint);
    s.rough=1.;
    pieceTilt(s,p,vec2(loops)*.6);
  }else{
    s.albedo=vec3(.3,.29,.265)*a.tone*(1.+.36*blot.g);
    s.rough=clamp(.5+.8*blot.b,.32,.9);
    pieceTilt(s,p,a.tilt*.4);
  }
  // Grit and crumbs come with the powder of a collapse or a blast.
  Photo grit=photoAt(RUBBLE,p.m);
  float litter=smoothstep(.12,.6,pieceMarks(p.n).y+.5*blot.r)*smoothstep(.75,1.25,luma(grit.tone));
  s.albedo=mix(s.albedo,vec3(.36,.335,.295)*grit.tone,litter);
  pieceTilt(s,p,grit.tilt*litter);
  pieceWeather(s,p,clamp(blot.r*2.4,-1.,1.),1.);
}
// Above a missing panel: the bare deck, a duct and pipes, seen through the
// opening at their own depth.
vec3 ceilingVoid(Piece p,vec3 ray){
  vec2 high=p.m+ray.xz/max(ray.y,.12)*.42,low=p.m+ray.xz/max(ray.y,.12)*.16;
  float duct=bandAA(abs(fract(low.x/3.66+.31)-.5)*3.66,-.1,.27,p.px),fold=abs(fract(low.y/1.2)-.5);
  float pipe=bandAA(abs(fract(low.y/2.44+.2)-.5)*2.44,-.1,.028,p.px),wire=bandAA(abs(fract(low.x/1.22+.1)-.5)*1.22,-.1,.012,p.px);
  vec3 c=vec3(.15,.143,.13)*photoAt(CONCRETE,high).tone;
  c=mix(c,vec3(.33,.34,.35)*(1.-.4*smoothstep(.47,.5,fold)),duct);
  return mix(mix(c,vec3(.3,.05,.03),pipe),vec3(.05,.07,.12),wire);
}
void ceilingSurface(inout Surface s,Piece p){
  vec2 cell=p.m/vec2(.61,1.22),i=floor(cell),at=(abs(fract(cell)-.5))*vec2(.61,1.22);
  float px=p.px,rail=max(bandAA(at.x,.293,.4,px),bandAA(at.y,.598,.7,px)),h=hash12(i+7.1);
  vec4 blot=texture(turbulence,p.m*.063)-.5;
  bool office=mod(seed,1024.)==4.;
  if(!office){
    // Plaster straight on the slab.
    Photo a=photoWide(PLASTER,p.m);
    s.albedo=vec3(.6,.59,.56)*a.tone*(1.+.3*blot.g);
    s.rough=a.rough;
    pieceTilt(s,p,a.tilt*.6);
    pieceWeather(s,p,blot.r,1.);
    return;
  }
  bool lamp=mod(i.x,4.)==1.&&mod(i.y,2.)==0.;
  float gone=step(h,(p.loose?.42:.07)+smoothstep(.12,.3,blot.g)*.5)*(1.-rail);
  float holes=(noise2(p.m*190.)-.5)*(1.-smoothstep(.0012,.004,px));
  s.albedo=vec3(.66,.65,.61)*(.95+.1*h+.22*holes)*(1.+.2*blot.b);
  // Old leaks leave brown rings on single panels.
  s.albedo*=mix(vec3(1.),vec3(.78,.62,.42),step(.93,h)*smoothstep(.0,.2,blot.r));
  s.rough=.95;
  if(lamp){
    bool power=!p.loose&&hash12(floor(w.xz/vec2(9.,11.))+floor(w.y/STOREY)*5.)>.3;
    float tube=.78+.22*cos(at.x*2.*PI/.15),frame_=bandAA(at.x,.262,.3,px)+bandAA(at.y,.567,.6,px);
    s.albedo=vec3(.7);
    s.rough=.4;
    if(power)s.emit=vec3(1.,.93,.82)*1.5*tube*(1.-min(frame_,1.))*(1.-gone)*(1.-rail);
  }
  s.albedo=mix(s.albedo,vec3(.62,.62,.6),rail);
  if(gone>0.){
    s.albedo=mix(s.albedo,ceilingVoid(p,pieceInto(-V)),gone);
    s.ao=mix(1.,.3,gone);
  }
  pieceTilt(s,p,vec2(0.,holes*.4));
  pieceWeather(s,p,blot.r,1.);
}
// The cut edge of a storey, from the ceiling panel up to the carpet.
void slabEdgeSurface(inout Surface s,Piece p,vec3 cover){
  float y=local.y+size.y*.5,py=max(fwidth(y),1e-4);
  breakSurface(s,p,freshCement(p));
  barEnds(s,p,y-.065,.14);
  float screed=bandAA(y,.208,.257,py),top=bandAA(y,.257,.4,py),gap=bandAA(y,.017,.06,py),panel=bandAA(y,-1.,.017,py);
  float hanger=bandAA(abs(fract(p.m.x/.61)-.5)*.61,-.1,.006,p.px);
  s.albedo=mix(s.albedo,vec3(.4,.385,.35)*(.9+.2*p.rnd.x),screed);
  s.albedo=mix(s.albedo,cover,top);
  s.albedo=mix(s.albedo,mix(vec3(.06),vec3(.4),hanger),gap);
  s.albedo=mix(s.albedo,vec3(.6,.59,.55),panel);
  s.ao=mix(mix(s.ao,.35,gap),1.,max(panel,top));
  s.normal=normalize(mix(s.normal,p.n,max(max(screed,top),max(gap,panel))*.8));
  pieceWeather(s,p,0.,.6);
}
void storeySurface(inout Surface s,Piece p){
  if(p.o.y>.9)floorSurface(s,p);
  else if(p.o.y<-.9)ceilingSurface(s,p);
  else slabEdgeSurface(s,p,mod(seed,1024.)==4.?carpetTone(storeySeed(p)):vec3(.3,.29,.265));
}
// Painted columns between floor and ceiling, scuffed near the floor.
void columnSurface(inout Surface s,Piece p){
  Photo a=photoWide(PLASTER,p.m);
  vec4 blot=texture(turbulence,p.m*.11+p.rnd.xy)-.5;
  float y=local.y+size.y*.5,skirt=bandAA(y,-1.,.11,max(fwidth(y),1e-4));
  s.albedo=vec3(.56,.545,.5)*a.tone*(1.+.2*blot.g)*(1.-.22*(1.-smoothstep(.1,1.1,y+blot.b)));
  s.rough=a.rough;
  pieceTilt(s,p,a.tilt*.8);
  s.albedo=mix(s.albedo,vec3(.05,.048,.045),skirt);
  s.rough=mix(s.rough,.4,skirt);
  pieceEdges(s,p,.012,.7,vec3(.36,.35,.32));
  pieceWeather(s,p,clamp(blot.r*2.4,-1.,1.),1.);
}
`
