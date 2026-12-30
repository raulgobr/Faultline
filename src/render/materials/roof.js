// Flat city roofs. The authored colour tells the covering: a pale one is a
// welded membrane, a dark one is bitumen, everything between is gravel.
export const roofGLSL=`
// Joints of sheets laid side by side: x distance to the joint in metres,
// y random number of the sheet.
vec2 sheetAt(vec2 m,float width,float length_){
  float row=floor(m.x/width),shift=hash12(vec2(row,3.7))*length_;
  vec2 cell=vec2(row,floor((m.y+shift)/length_));
  vec2 at=vec2(fract(m.x/width),fract((m.y+shift)/length_));
  vec2 near=min(at,1.-at)*vec2(width,length_);
  return vec2(min(near.x,near.y),hash12(cell+1.3));
}
// Water stands in the shallow dips of an old roof and dries to a ring.
void pondWater(inout Surface s,Piece p,float dip){
  float rain=climate.z,level=mix(.31,-.02,rain),aa=.012+p.px*.02;
  float ring=smoothstep(.09,.14,dip)*(1.-smoothstep(.16,.2,dip)),stand=rain<.05?0.:smoothstep(level-aa,level+aa,dip);
  s.albedo*=1.-.28*ring-.12*smoothstep(.12,.2,dip);
  if(stand<=0.)return;
  vec2 wave=(texture(turbulence,p.m*.9+time*vec2(.13,.07)).rg-.5)*.05*rain+(texture(turbulence,p.m*3.1-time*.31).ba-.5)*.09*smoothstep(.6,1.,rain);
  s.albedo=mix(s.albedo,s.albedo*.42,stand);
  s.rough=mix(s.rough,.05,stand);
  s.f0=mix(s.f0,.02,stand);
  s.normal=normalize(mix(s.normal,p.n+p.u*wave.x+p.v*wave.y,stand));
  s.ao=mix(s.ao,1.,stand);
}
void roofSurface(inout Surface s,Piece p){
  if(p.form==BOX&&p.o.y<-.9){ceilingSurface(s,p);return;}
  float l=luma(base),px=p.px;
  if(p.form==BOX&&p.o.y<.9&&size.y<.4){slabEdgeSurface(s,p,l>.42?vec3(.6):vec3(.1));return;}
  vec2 m=p.m;
  vec4 slow=texture(turbulence,m*.017)-.5,blot=texture(turbulence,m*.083+.4)-.5;
  if(l>.42){
    vec2 sheet=sheetAt(m,2.95,19.);
    float weld=bandAA(sheet.x,-1.,.045,px),lip=bandAA(sheet.x,.04,.05,px);
    s.albedo=vec3(.56,.56,.54)*(.93+.12*sheet.y)*(1.+.26*blot.g+.34*slow.r);
    s.albedo*=1.-.13*weld-.3*lip;
    s.rough=.55+.3*blot.b;
    pieceTilt(s,p,blot.rg*.1);
  }else if(l<.1){
    vec2 roll=sheetAt(m,.98,9.7);
    Photo a=photoAt(ASPHALT,m*1.4);
    float lap=bandAA(roll.x,-1.,.07,px),lip=bandAA(roll.x,.062,.074,px);
    s.albedo=vec3(.075,.074,.073)*a.tone*(.8+.4*roll.y)*(1.+.5*blot.g);
    s.albedo*=1.-.25*lap-.45*lip;
    s.rough=.82;
    pieceTilt(s,p,a.tilt*.7+blot.rg*.16);
  }else{
    Photo a=photoWide(ROOFING,m);
    // Wind and feet have thinned the stones in places down to the felt.
    float bare=smoothstep(.16,.3,slow.g+.45*blot.r+.2*(1.-luma(a.tone)));
    s.albedo=mix(mineralTone(base)*.86*a.tone,vec3(.062,.06,.058),bare*.8)*(1.+.3*blot.g+.3*slow.b);
    s.rough=.93;
    s.ao=mix(1.,.72,smoothstep(.9,.45,luma(a.tone))*(1.-smoothstep(.01,.04,px)));
    pieceTilt(s,p,a.tilt*(1.-.6*bare)*1.1+blot.rg*.1);
  }
  // Repairs: newer felt or sheet, brushed on in rectangles.
  vec2 lot=m/7.3,cell=floor(lot),k=hash22(cell+5.);
  vec2 half_=.35+vec2(.9,1.3)*fract(k*9.7),away=abs((fract(lot)-.25-.5*k)*7.3)-half_;
  float patch_=step(.62,hash12(cell+.7))*(1.-smoothstep(-px,px+.03,max(away.x,away.y)+.05*blot.a));
  s.albedo=mix(s.albedo,l>.42?vec3(.36,.36,.35):vec3(.085,.083,.08)*(1.+.4*blot.b),patch_*.85);
  s.rough=mix(s.rough,.7,patch_);
  // Soot and moss collect where the wind drops them.
  s.albedo*=mix(vec3(1.),vec3(.74,.76,.66),smoothstep(.02,.3,slow.a+.3*blot.a));
  pieceWeather(s,p,clamp(blot.r*2.4,-1.,1.),0.);
  pondWater(s,p,slow.b+.22*blot.g);
}
`
