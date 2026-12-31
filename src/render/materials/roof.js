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
  vec2 wave=cloud(p,p.m+time*vec2(.14,.08),.9).rg*.05*rain+cloud(p,p.m-time*.1,3.1).ba*.09*smoothstep(.6,1.,rain);
  s.albedo=mix(s.albedo,s.albedo*.42,stand);
  s.rough=mix(s.rough,.05,stand);
  s.f0=mix(s.f0,.02,stand);
  s.normal=normalize(mix(s.normal,p.n+p.u*wave.x+p.v*wave.y,stand));
  s.ao=mix(s.ao,1.,stand);
}
// Distance in metres from the long joint of a sheet, negative on its left.
float besideJoint(float x,float width){return (fract(x/width+.5)-.5)*width;}
// Folded metal bridges the gap where two halves of a house move apart.
void movementJoint(inout Surface s,Piece p){
  float d=besideJoint(p.m.x+4.1,15.6),aside=abs(d),px=p.px;
  float strip=1.-smoothstep(.13-px,.13+px,aside);
  if(strip<=0.)return;
  float along=fract(p.m.y/2.4)*2.4,cover=bandAA(along,-1.,.09,px);
  float bolt=1.-smoothstep(.011-px,.011+px,length(vec2(aside-.105,(fract(p.m.y/.3)-.5)*.3)));
  s.albedo=mix(s.albedo,vec3(.4,.42,.43)*(1.-.12*cover)*(1.-.35*bolt),strip);
  s.rough=mix(s.rough,.42,strip);
  pieceTilt(s,p,vec2(sign(d)*strip*(.22*smoothstep(.0,.05,aside)+.5*bandAA(aside,.115,.13,px)),0.));
  s.ao*=1.-.35*bandAA(aside,.128,.17,px);
}
void roofSurface(inout Surface s,Piece p){
  if(p.form==BOX&&p.o.y<-.9){ceilingSurface(s,p);return;}
  float l=luma(base),px=p.px;
  if(p.form==BOX&&p.o.y<.9&&size.y<.4){slabEdgeSurface(s,p,l>.42?vec3(.6):vec3(.1));return;}
  vec2 m=p.m;
  vec4 slow=cloud(p,m,.017),blot=cloud(p,m+5.,.083);
  if(l>.42){
    vec2 sheet=sheetAt(m,2.95,19.);
    float weld=bandAA(sheet.x,-1.,.045,px),lip=bandAA(sheet.x,.04,.05,px);
    s.albedo=vec3(.43,.43,.41)*(.9+.2*sheet.y)*(1.+.26*blot.g+.34*slow.r);
    s.albedo*=1.-.13*weld-.3*lip;
    s.rough=.55+.3*blot.b;
    // The upper sheet ends in a small step. Plates hold the lower one down.
    float beside=besideJoint(m.x,2.95),plate=length(vec2(beside-.11,(fract(m.y/.45)-.5)*.45));
    float step_=bandAA(beside,.036,.052,px),dimple=bandAA(plate,.032,.044,px);
    s.albedo*=1.-.1*dimple;
    pieceTilt(s,p,blot.rg*.1+vec2(.55*step_,0.)+.3*dimple*sign(vec2(beside-.11,.5-fract(m.y/.45))));
  }else if(l<.1){
    vec2 roll=sheetAt(m,.98,9.7);
    Photo a=photoAt(p,ASPHALT,m,0.,1.4);
    float lap=bandAA(roll.x,-1.,.07,px),lip=bandAA(roll.x,.062,.074,px);
    s.albedo=vec3(.075,.074,.073)*a.tone*(.8+.4*roll.y)*(1.+.5*blot.g);
    s.albedo*=1.-.25*lap-.45*lip;
    s.rough=.82;
    // Bitumen was pressed out along the lap and set as a shiny, uneven bead.
    float beside=besideJoint(m.x,.98)-.068-.022*cloud(p,m,.9).r,bead=bandAA(beside,-.006,.008+.02*max(cloud(p,m+3.,1.7).g,0.),px);
    s.albedo=mix(s.albedo,vec3(.016,.016,.017),bead);
    s.rough=mix(s.rough,.3,bead);
    pieceTilt(s,p,a.tilt*.7+blot.rg*.16+vec2(.6*bandAA(beside,-.012,.012,px),0.));
  }else{
    Photo a=photoWide(p,ROOFING);
    // Wind and feet have thinned the stones in places down to the felt.
    float bare=smoothstep(.16,.3,slow.g+.45*blot.r+.2*(1.-luma(a.tone)));
    s.albedo=mix(mineralTone(base)*.86*a.tone,vec3(.062,.06,.058),bare*.8)*(1.+.3*blot.g+.3*slow.b);
    s.rough=.93;
    s.ao=mix(1.,.72,smoothstep(.9,.45,luma(a.tone))*(1.-smoothstep(.01,.04,px)));
    pieceTilt(s,p,a.tilt*(1.-.6*bare)*1.1+blot.rg*.1);
  }
  if(size.x+size.z>9.)movementJoint(s,p);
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
