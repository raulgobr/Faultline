// Concrete as it was cast, and concrete after it broke.
export const concreteGLSL=`
// Form-smooth surfaces, streaked by years of rain.
void castSurface(inout Surface s,Piece p){
  vec3 tone=mineralTone(base);
  Photo a=photoWide(CONCRETE,p.m);
  float upright=1.-abs(p.n.y);
  vec4 run=texture(turbulence,p.m*vec2(.33,.021)+p.rnd.xy)-.5,blot=texture(turbulence,p.m*.057+p.rnd.yz)-.5;
  s.albedo=tone*a.tone*(1.+.5*run.r*upright+.3*blot.g);
  s.rough=clamp(a.rough+.1*blot.b,.45,1.);
  pieceTilt(s,p,a.tilt*.85);
  // Street dirt splashes up the first metre of a wall.
  if(!p.loose||!p.leaning)s.albedo*=1.-.34*upright*(1.-smoothstep(.12,.95,w.y+.7*blot.b));
  pieceEdges(s,p,.012,.8,tone*1.25);
  pieceWeather(s,p,clamp(blot.r*2.4,-1.,1.),0.);
}

// A fresh break: pale cement, exposed stones, hollows, a trace of rust.
// Returns how high the surface stands, for the borders of what covers it.
float breakSurface(inout Surface s,Piece p,vec3 tone){
  vec2 m=p.m;
  Photo a=photoTurned(CONCRETE_ROUGH,m,p.rnd.z*6.283),b=photoTurned(CONCRETE_ROUGH,m*.43+5.,p.rnd.x*6.283);
  vec4 big=texture(turbulence,m*.16)-.5,mid=texture(turbulence,m.yx*.62+.37)-.5;
  float high=big.g+.55*mid.r;
  s.albedo=tone*mix(a.tone,b.tone,.35)*(1.+.42*big.b+.3*mid.g)*mix(.74,1.1,smoothstep(-.32,.3,high));
  s.ao=mix(.5,1.,smoothstep(-.4,.12,high))*mix(1.,.82,smoothstep(.02,.004,p.px)*smoothstep(1.,.55,luma(a.tone)));
  s.rough=.94;
  pieceTilt(s,p,a.tilt*1.15+b.tilt*.5+big.rb*1.5+mid.gb*.75);
  return high;
}
vec3 freshCement(Piece p){return mix(vec3(.4,.385,.35),mineralTone(base),.55)*(.86+.3*p.rnd.y);}

// Cut reinforcement: rows of round bar ends with rust running below them.
void barEnds(inout Surface s,Piece p,float level,float thick){
  float x=p.m.x/.17,i=floor(x);
  for(int k=0;k<2;k++){
    float y=thick*(k==0?.2:.8)+.02*(hash12(vec2(i,k)+p.rnd.xy*9.)-.5);
    if(hash12(vec2(i*1.7,float(k)+p.rnd.z*7.))>.72)continue;
    vec2 d=vec2((fract(x)-.5)*.17,level-y);
    float r=length(d),end=1.-smoothstep(.009-p.px*.5,.009+p.px*.5+.001,r);
    end*=min(1.,.0003/max(p.px*p.px,1e-6));
    float run=(1.-smoothstep(.006,.02,abs(d.x)))*smoothstep(-.12,0.,d.y)*step(d.y,0.);
    s.albedo=mix(s.albedo,s.albedo*vec3(.72,.42,.25),.65*run*min(1.,.02/p.px));
    s.albedo=mix(s.albedo,vec3(.15,.07,.04),end);
    s.ao=mix(s.ao,.45,(1.-smoothstep(.009,.016,r))*(1.-end)*step(p.px,.008));
  }
}

// One face of a broken piece may still carry what the room or the street
// once saw: paint, plaster, tiles or weathered cement.
float finishedFace(Piece p){
  if(p.form==SLAB_FACE)return 1.;
  if(p.form==SLAB_RIM)return 0.;
  if(p.form==BOX){
    float thin=min(size.x,min(size.y,size.z));
    return dot(abs(p.o),vec3(lessThan(size,vec3(thin+1e-4))));
  }
  // Lumps keep one original face, and only half of them do.
  vec3 axis=normalize(vec3(p.rnd.x-.5,p.rnd.y*.8+.2,p.rnd.z-.5));
  return step(.8,dot(p.o,axis))*step(.5,fract(p.rnd.x*7.7));
}
void finishSurface(inout Surface s,Piece p){
  float kind=fract(p.rnd.z*5.3+p.rnd.x);
  Photo a=photoAt(CONCRETE,p.m);
  vec4 blot=texture(turbulence,p.m*.11+p.rnd.xy)-.5;
  vec3 c=mineralTone(base)*.78;
  float rough=a.rough;
  if(kind<.2){c=vec3(.6,.585,.54);rough=.8;}
  else if(kind<.32){
    // Floor tiles, with grout lines and a few of them gone.
    vec2 cell=p.m/.3,at=abs(fract(cell)-.5);
    float grout=max(bandAA(at.x,.485,.6,p.px/.3),bandAA(at.y,.485,.6,p.px/.3));
    c=mix(vec3(.42,.4,.35)*(.85+.3*hash12(floor(cell))),vec3(.2,.19,.17),grout);
    rough=.35;
  }else if(kind<.4)c=vec3(.2,.27,.26);
  s.albedo=c*mix(vec3(1.),a.tone,.8)*(1.+.42*blot.g);
  s.rough=mix(rough,.9,smoothstep(-.1,.3,blot.b));
  pieceTilt(s,p,a.tilt*.7+blot.rg*.12);
}
void brokenSurface(inout Surface s,Piece p){
  vec3 tone=freshCement(p);
  float finish=finishedFace(p),high=0.;
  if(finish<.5){
    high=breakSurface(s,p,tone);
    float thick=min(size.x,min(size.y,size.z));
    bool rim=p.form==SLAB_RIM||p.form==BOX&&thick==size.y;
    if(rim&&thick>.14&&thick<.7)barEnds(s,p,local.y+size.y*.5,size.y);
  }else{
    // The old surface has flaked off in places and along its edge.
    float flake=texture(turbulence,p.m*.27+p.rnd.zx).g-.5+.5*(texture(turbulence,p.m*1.3).b-.5);
    float rim=p.form==SLAB_FACE?smoothstep(.36,.49,length(local.xz/size.xz)):1.-smoothstep(0.,.13,min(p.edge.x,p.edge.y));
    float gone=smoothstep(.02,.07+p.px,flake+.34*rim-.13);
    Surface old=s;
    finishSurface(old,p);
    breakSurface(s,p,tone);
    s.albedo=mix(old.albedo,s.albedo,gone);
    s.normal=normalize(mix(old.normal,s.normal,gone));
    s.rough=mix(old.rough,s.rough,gone);
    s.ao=mix(1.,s.ao,gone);
    high=.3-gone*.5;
  }
  vec4 blot=texture(turbulence,p.m*.085+p.rnd.yz)-.5;
  s.albedo=mix(s.albedo,s.albedo*vec3(.83,.52,.34),.6*smoothstep(.2,.36,blot.r+.3*blot.a));
  if(p.form==BOX)pieceEdges(s,p,.03,1.,tone*1.1);
  // Crushed cement lies on whatever faces up.
  float lies=smoothstep(.45,.95,s.normal.y)*clamp(.42-1.1*high+blot.g,0.,.75)*(1.-.6*climate.z);
  s.albedo=mix(s.albedo,vec3(.42,.39,.34),lies);
  s.rough=mix(s.rough,.97,lies);
  pieceWeather(s,p,clamp(blot.b*2.4,-1.,1.),0.);
}

// Remains of an inner wall: plaster that has come off the core in sheets.
void plasteredSurface(inout Surface s,Piece p){
  vec4 blot=texture(turbulence,p.m*.13+p.rnd.xy)-.5,crumb=texture(turbulence,p.m*.9)-.5;
  float rim=1.-smoothstep(0.,.5,min(p.edge.x,p.edge.y));
  float off=blot.g+.35*crumb.g+.5*rim-.06;
  float gone=smoothstep(0.,.03+p.px,off);
  Surface wall=s;
  Photo a=photoWide(PLASTER,p.m);
  wall.albedo=mix(vec3(.6,.585,.545),vec3(.5,.53,.5),step(.5,p.rnd.x))*a.tone*(1.+.25*blot.b);
  wall.rough=a.rough;
  pieceTilt(wall,p,a.tilt);
  breakSurface(s,p,freshCement(p));
  s.albedo=mix(wall.albedo,s.albedo,gone);
  s.normal=normalize(mix(wall.normal,s.normal,gone));
  s.rough=mix(wall.rough,s.rough,gone);
  // The broken edge of the plaster shades the wall behind it.
  float lip=smoothstep(0.,.02,off)*(1.-smoothstep(.02,.09,off));
  s.ao=mix(1.,s.ao,gone)*(1.-.5*lip);
  pieceWeather(s,p,clamp(blot.r*2.4,-1.,1.),.5);
}
`
