// Concrete after it broke: fresh faces, cut reinforcement, and what is left
// of the paint, plaster and tiles that once covered it.
export const brokenGLSL=`
vec3 freshCement(Piece p){
  vec3 c=mix(vec3(.31,.298,.27),mineralTone(base),.6)*(.68+.55*p.rnd.y);
  // Some pours were sandier than others.
  return mix(c,c*vec3(1.1,.97,.78),smoothstep(.55,.95,p.rnd.x));
}
// Pale cement, exposed stones, hollows, a trace of rust. deep: metres
// between the highest and lowest point. Returns the depth reached, 0 to 1.
float breakSurface(inout Surface s,inout Piece p,vec3 tone,float deep){
  float z=breakRelief(p,deep)/deep;
  Photo a=photoAt(p,CONCRETE_ROUGH,p.m,p.rnd.z*6.283,1.),b=photoAt(p,CONCRETE_ROUGH,p.m+5.,p.rnd.x*6.283,.41);
  vec4 stain=cloud(p,p.m+p.rnd.zx*9.,.12),spot=cloud(p,p.m,.47);
  s.albedo=tone*mix(a.tone,b.tone,.4)*(1.+.34*stain.b+.24*spot.g)*mix(1.1,.74,z);
  s.albedo=mix(s.albedo,s.albedo*vec3(.82,.62,.46),.5*smoothstep(.2,.36,stain.r+.35*spot.a));
  s.ao=mix(1.,.42,smoothstep(.35,.95,z))*mix(1.,.8,smoothstep(.02,.004,p.px)*smoothstep(1.,.55,luma(a.tone)));
  s.rough=.94;
  pieceTilt(s,p,a.tilt*1.05+b.tilt*.45+breakSlope(p,deep)*1.15);
  return z;
}
// Rows of cut bars with rust running below them. level: height in the slab.
void barEnds(inout Surface s,Piece p,float level,float thick){
  float x=p.m.x/.17,i=floor(x);
  for(int k=0;k<2;k++){
    float y=thick*(k==0?.2:.8)+.02*(hash12(vec2(i,k)+p.rnd.xy*9.)-.5);
    if(hash12(vec2(i*1.7,float(k)+p.rnd.z*7.))>.72)continue;
    vec2 d=vec2((fract(x)-.5)*.17,level-y);
    float r=length(d),end=1.-smoothstep(.009-p.px*.5,.0095+p.px*.5,r);
    end*=min(1.,.0003/max(p.px*p.px,1e-6));
    float run=(1.-smoothstep(.006,.02,abs(d.x)))*smoothstep(-.12,0.,d.y)*step(d.y,0.);
    s.albedo=mix(s.albedo,s.albedo*vec3(.72,.42,.25),.65*run*min(1.,.02/p.px));
    s.albedo=mix(s.albedo,vec3(.15,.07,.04),end);
    s.ao=mix(s.ao,.45,(1.-smoothstep(.009,.016,r))*(1.-end)*step(p.px,.008));
  }
}
// One face of a broken piece may still carry what the room or the street
// once saw.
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
// Office carpets, by a random number.
vec3 carpetTone(float k){
  return k<.25?vec3(.075,.095,.125):k<.5?vec3(.15,.138,.122):k<.7?vec3(.066,.066,.07):k<.85?vec3(.095,.118,.098):vec3(.15,.075,.058);
}
void finishSurface(inout Surface s,Piece p){
  float kind=fract(p.rnd.z*5.3+p.rnd.x);
  Photo a=photoOf(p,CONCRETE);
  vec4 blot=cloud(p,p.m+p.rnd.xy*9.,.11);
  vec3 c=mineralTone(base)*(.62+.35*p.rnd.y);
  float rough=a.rough;
  // Plates have a floor side and a ceiling side. Everything else was a wall.
  float flat_=p.form==SLAB_FACE?uv.y*2.-1.:p.form==BOX?p.o.y:0.;
  if(flat_>.5){
    if(kind<.24){
      // Floor tiles, with grout lines and a few of them gone.
      vec2 cell=p.m/.3,at=abs(fract(cell)-.5);
      float grout=max(bandAA(at.x,.485,.6,p.px/.3),bandAA(at.y,.485,.6,p.px/.3));
      c=mix(vec3(.36,.34,.3)*(.85+.3*hash12(floor(cell))),vec3(.17,.16,.145),grout);
      rough=.35;
    }else if(kind<.42){c=carpetTone(p.rnd.y);rough=1.;}
  }else if(kind<(flat_<-.5?.4:.2)){c=vec3(.52,.505,.46);rough=.8;}
  else if(flat_>-.5&&kind<.3)c=vec3(.17,.23,.22);
  s.albedo=c*mix(vec3(1.),a.tone,.8)*(1.+.42*blot.g);
  s.rough=mix(rough,.9,smoothstep(-.1,.3,blot.b));
  pieceTilt(s,p,a.tilt*.7+blot.rg*.12);
}
void brokenSurface(inout Surface s,Piece p){
  vec3 tone=freshCement(p);
  float thin=pieceThin(),deep=clamp(.2*thin,.012,.11),z=0.;
  if(finishedFace(p)<.5){
    if(p.form!=SLAB_RIM)pieceBite(p,min(.2,.3*thin));
    z=breakSurface(s,p,tone,deep);
    bool rim=p.form==SLAB_RIM||p.form==BOX&&thin==size.y;
    if(rim&&thin>.14&&thin<.7)barEnds(s,p,local.y+size.y*.5,size.y);
  }else{
    // The old surface has flaked off in places and along its edge.
    float flake=cloud(p,p.m+p.rnd.zx*9.,.27).g+.5*cloud(p,p.m,1.3).b;
    float gone=smoothstep(.0,.05+p.px,flake+.5*(1.-smoothstep(0.,.16,p.rim))-.15);
    pieceBite(p,min(.16,.35*thin+.02));
    Surface old=s;
    finishSurface(old,p);
    z=breakSurface(s,p,tone,.02);
    s.albedo=mix(old.albedo,s.albedo,gone);
    s.normal=normalize(mix(old.normal,s.normal,gone));
    s.rough=mix(old.rough,s.rough,gone);
    s.ao=mix(1.,s.ao,gone);
    z*=gone;
  }
  pieceWear(s,p,clamp(.09*thin,.008,.05),1.,tone*1.12);
  // Crushed cement lies on whatever faces up, and fills hollows first.
  vec4 blot=cloud(p,p.m+p.rnd.yz*9.,.085);
  float lies=smoothstep(.45,.95,s.normal.y)*clamp(.12+.55*z+blot.g+.4*(p.rnd.z-.5),0.,.7)*(1.-.6*climate.z);
  s.albedo=mix(s.albedo,vec3(.35,.325,.285),lies);
  s.rough=mix(s.rough,.97,lies);
  pieceWeather(s,p,clamp(blot.b*2.4,-1.,1.),0.);
}
// Remains of an inner wall: plaster that has come off the core in sheets.
void plasteredSurface(inout Surface s,Piece p){
  vec4 blot=cloud(p,p.m+p.rnd.xy*9.,.13),crumb=cloud(p,p.m,.9);
  float off=blot.g+.35*crumb.g+.5*(1.-smoothstep(0.,.5,p.rim))-.06;
  float gone=smoothstep(0.,.03+p.px,off);
  Surface wall=s;
  Photo a=photoWide(p,PLASTER);
  wall.albedo=mix(vec3(.55,.535,.49),vec3(.44,.47,.44),step(.5,p.rnd.x))*a.tone*(1.+.25*blot.b);
  wall.rough=a.rough;
  pieceTilt(wall,p,a.tilt);
  breakSurface(s,p,freshCement(p),.03);
  s.albedo=mix(wall.albedo,s.albedo,gone);
  s.normal=normalize(mix(wall.normal,s.normal,gone));
  s.rough=mix(wall.rough,s.rough,gone);
  // The broken edge of the plaster shades the wall behind it.
  float lip=smoothstep(0.,.02,off)*(1.-smoothstep(.02,.09,off));
  s.ao=mix(1.,s.ao,gone)*(1.-.5*lip);
  pieceWeather(s,p,clamp(blot.r*2.4,-1.,1.),.5);
}
`
