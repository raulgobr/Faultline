// Dug-up ground and lawns. A crater cuts through asphalt, its concrete base,
// gravel, brown fill and grey clay; pipes and broken slabs stick out.
const crater=`
Grain still(int layer,vec2 p,float metres,vec4 d){
  vec3 at=vec3(p/metres,float(layer));
  d/=metres;
  vec4 t=textureGrad(pbrDetail,at,d.xy,d.zw);
  return Grain(textureGrad(pbrColor,at,d.xy,d.zw).rgb/max(pbrMean[layer].rgb,vec3(.01)),(t.rg*2.-1.)*vec2(1.,-1.),t.b);
}
// The face of the slab that is still standing beside the hole. Layers get
// their thickness from the view, so the edge is solid from every side.
bool brokenFace(inout Surface s,vec2 p,float px){
  if(w.y<-.75||dist>90.)return false;
  vec2 centre=nearestSlab(p),away;
  float d=slabJoint(p,centre,true,away);
  if(d>.8)return false;
  s.ao*=.35+.65*smoothstep(0.,.3,d);
  vec2 flat_=V.xz;
  float towards=dot(flat_,away);
  if(towards<=.02)return false;
  // Follow the view ray back to the plane of the broken edge.
  float back=d/towards,height=w.y+back*V.y;
  if(height>.012)return false;
  float depth=-height;
  if(depth>.42)return false;
  float along=dot(p+flat_*back,vec2(-away.y,away.x));
  vec4 rough=texture(turbulence,vec2(along,depth)*1.7),speck=texture(turbulence,vec2(along,depth)*4.3);
  bool walk=pavedAt(p);
  float top=walk?.11:.055,mid=walk?.11:.15;
  float line=depth+(rough.g-.5)*.025;
  vec3 c=line<top?(walk?vec3(.31,.30,.28):vec3(.05,.049,.048)):line<mid?vec3(.036,.035,.034):walk?vec3(.2,.17,.13):vec3(.27,.26,.24);
  c*=.62+.76*speck.a;
  c=mix(c,vec3(.3,.29,.27),smoothstep(.6,.74,speck.b)*(line<mid?.5:.2));
  c=mix(c,vec3(.23,.19,.145),smoothstep(.55,.75,rough.r)*.5);
  s.albedo=c;
  s.rough=.93;
  s.f0=.04;
  vec2 dent=(rough.ba-.5)*.9;
  s.normal=normalize(vec3(away.x,.12+dent.y,away.y)+vec3(-away.y,0.,away.x)*dent.x);
  s.ao=mix(.55,.95,smoothstep(.4,0.,depth));
  return true;
}
// Mains run along the streets at two depths. Where the hole cuts one open
// its rounded back shows in the soil.
void mains(inout Surface s,vec2 p){
  if(w.y>-.7||w.y<-3.2)return;
  vec2 q=mod(p+28.,56.)-28.;
  bool avenue=abs(q.x)<abs(q.y);
  float across=avenue?q.x:q.y,along=avenue?p.y:p.x;
  if(abs(across)>7.)return;
  for(int i=0;i<3;i++){
    vec3 pipe=i==0?vec3(-2.6,-1.25,.19):i==1?vec3(3.4,-1.75,.31):vec3(5.7,-1.05,.09);
    vec2 to=vec2(across-pipe.x,w.y-pipe.y);
    float r=length(to);
    if(r>pipe.z*1.12)continue;
    vec4 rust=texture(turbulence,vec2(along*.33,to.x*1.9));
    if(rust.g>.66)continue;
    vec2 out_=normalize(to+vec2(0.,pipe.z*.55));
    vec3 side=avenue?EAST:SOUTH,run=avenue?SOUTH:EAST;
    float ring=abs(fract(along/1.9)-.5)*1.9;
    vec3 iron=i==2?vec3(.12,.115,.045):i==0?vec3(.13,.062,.034):vec3(.075,.066,.06);
    s.albedo=iron*(.55+.9*rust.r)*(ring<.07?.7:1.);
    s.normal=normalize(side*out_.x+vec3(0.,out_.y,0.)+run*(ring<.07?.25:0.));
    s.rough=.62+.25*rust.b;
    s.f0=.09;
    s.ao=.8;
  }
}
void craterSurface(inout Surface s){
  vec2 p=w.xz;
  // Thrown-up soil thins out over the street in a ragged fringe.
  if(w.y>-.004&&uv.x<.012+.07*texture(turbulence,p*.31).a)discard;
  vec4 dt=spread(p),dx=spread(w.zy),dz=spread(w.xy);
  float px=length(fwidth(w));
  vec3 m=normalize(n);
  float up=m.y;
  bool x=abs(m.x)>abs(m.z);
  vec2 wall=x?w.zy:w.xy;
  vec4 dw=x?dx:dz;
  float level=smoothstep(.45,.75,up);
  vec4 broad=texture(turbulence,p*.027+w.y*.03),mid=texture(turbulence,p*.13+w.y*.17),fine=texture(turbulence,p*.71+w.y*.63);

  // Layers on the walls, tumbled together where the ground is gentle.
  float depth=-w.y+(broad.r-.5)*.5+(mid.g-.5)*.35;
  float stones=.5+.5*(mid.b-.5);
  vec3 fill=mix(vec3(.142,.104,.066),vec3(.108,.082,.056),smoothstep(.4,.62,broad.g));
  vec3 clay=mix(vec3(.15,.135,.112),vec3(.118,.108,.095),broad.b);
  vec3 gravel=vec3(.22,.205,.18),slabs=vec3(.27,.26,.24),tar=vec3(.05,.048,.046);
  vec3 tone=mix(gravel,fill,smoothstep(.55,.95,depth));
  tone=mix(tone,clay,smoothstep(3.4,5.2,depth));
  float course=smoothstep(.13,.16,depth)*(1.-smoothstep(.36,.44,depth));
  tone=mix(tone,slabs,course);
  tone=mix(tone,tar,1.-smoothstep(.11,.15,depth));
  // Sediment bands
  tone*=1.+.2*(texture(turbulence,vec2(depth*.42,broad.a*.13)).r-.5)*smoothstep(.8,1.4,depth)*(1.-level);

  Grain soil=still(SOIL,level>.5?p:wall,1.3,level>.5?dt:dw);
  Grain rubble=still(RUBBLE,level>.5?p*mat2(.8,.6,-.6,.8):wall+.37,2.,level>.5?dt:dw);
  float heap=smoothstep(.44,.6,mid.r*.62+fine.r*.2+broad.g*.18+(level-.5)*.12-.05*smoothstep(1.,5.,depth));
  heap*=smoothstep(-.6,.1,up-.3);
  vec3 dirt=tone*soil.tone,scree=mix(vec3(.225,.21,.185),tone,.35)*rubble.tone;
  s.albedo=mix(dirt,scree,heap);
  s.rough=mix(.96,rubble.rough,heap);
  vec2 slope=mix(soil.slope*1.25,rubble.slope*1.3,heap);
  float cavity=luma(mix(soil.tone,rubble.tone,heap));
  s.ao=clamp(.42+.62*cavity,.35,1.);
  vec3 T=level>.5?EAST:x?SOUTH:EAST,B=level>.5?SOUTH:vec3(0.,1.,0.);
  // Clods and stones too small for the mesh.
  vec2 lump=vec2(mid.a-.5,mid.b-.5)*.85+vec2(fine.b-.5,fine.a-.5)*.7;
  s.normal=normalize(m+(T*slope.x+B*slope.y)+(T*lump.x+B*lump.y)*(1.-smoothstep(.05,.3,px)));

  // Lumps of asphalt and concrete lie loose in the soil.
  if(px<.12){
    vec2 k=(level>.5?p:wall)/.47,cell=floor(k);
    for(int i=0;i<2;i++){
      vec4 h=hash42(cell+float(i)*57.);
      if(h.w>.42-.03*depth)continue;
      vec2 q=(k-cell-.28-.44*h.xy)*.47;
      float a=h.z*6.28;
      q=mat2(cos(a),sin(a),-sin(a),cos(a))*q;
      float reach=.05+.1*h.x*h.x;
      float body=max(max(abs(q.x)-reach,abs(q.y)-reach*(.45+.5*h.y)),abs(q.x+q.y*.7)-reach*1.05);
      float cover=inside(body,px);
      if(cover<=0.)continue;
      bool black=h.y<.42;
      vec3 lumpTone=(black?vec3(.045,.044,.043):vec3(.27,.26,.24))*(.6+.8*fine.b);
      s.albedo=mix(s.albedo,lumpTone,cover);
      vec2 lean=(h.xy-.5)*1.1+q/reach*.35;
      s.normal=normalize(mix(s.normal,normalize(m+T*lean.x+B*lean.y),cover));
      s.ao=mix(s.ao,.95,cover);
      cell+=17.;
      k+=17.21;
    }
  }
  mains(s,p);
  if(!brokenFace(s,p,px)){
    // Powder of crushed concrete settles on everything level.
    float powder=level*smoothstep(.42,.7,broad.b*.5+mid.g*.5)*.5;
    s.albedo=mix(s.albedo,vec3(.3,.283,.253)*(.8+.4*fine.r),powder);
    if(climate.z>0.){
      float pond=climate.z*2.2-1.6+2.*(mid.b-.5)+1.3*(broad.r-.5)-12.*(1.-smoothstep(.9,.985,up));
      flood(s,pond,smoothstep(.05,.8,climate.z),.42,.5);
    }
  }
}
`

const lawn=`
// Blades within reach are found by walking the view ray down through them.
// Farther away the photograph takes over, then only its colours.
float blades(vec2 p,vec2 walk,out float tip,out vec2 lean,out float tint_){
  const int STEPS=11;
  tip=0.;lean=vec2(0.);tint_=.5;
  for(int i=0;i<STEPS;i++){
    float h=1.-(float(i)+.5)/float(STEPS);
    vec2 q=(p+walk*h)/.0115,cell=floor(q);
    vec4 r=hash42(cell);
    vec2 bend=(r.xy-.5)*1.5,at=q-cell-.5-(r.zw-.5)*.35-bend*h*h*.6;
    float tall=.42+.58*r.w;
    if(h<tall&&length(at)<.42*(1.-.75*h/tall)){
      tip=h/tall;lean=bend;tint_=r.z;
      return h;
    }
  }
  return 0.;
}
void turfSurface(inout Surface s){
  vec2 p=w.xz;
  vec4 d=spread(p);
  if(N.y<.5){
    vec4 c=texture(turbulence,vec2(w.x+w.z,w.y)*.7);
    s.albedo=mix(vec3(.07,.05,.032),vec3(.05,.07,.02),smoothstep(-.12,0.,local.y-.5*size.y+(c.r-.5)*.2));
    s.rough=.95;
    return;
  }
  float px=max(length(d.xy),length(d.zw));
  vec4 broad=texture(turbulence,mat2(.031,.012,-.012,.031)*p),mid=texture(turbulence,mat2(.17,-.09,.09,.17)*p),fine=texture(turbulence,p*1.1);
  Grain g=grain(GRASS,p,1.4,1.7,d);
  vec3 lush=vec3(.052,.092,.021),dry=vec3(.115,.112,.042);
  float thirst=smoothstep(.42,.72,broad.r*.55+mid.g*.45);
  vec3 tone=mix(lush,dry,thirst*.75)*(1.+.5*(broad.g-.5)+.4*(mid.r-.5));
  s.albedo=tone*mix(vec3(1.),g.tone,.9);
  s.rough=.86;
  s.ao=clamp(.45+.6*luma(g.tone),.4,1.);
  vec2 slope=g.slope*.9+(mid.ba-.5)*.35;

  // Trodden edges and bare patches
  vec2 e=.5*size.xz-abs(local.xz);
  float bare=smoothstep(.62,.72,broad.b*.5+mid.b*.4+fine.g*.1+.3*(1.-smoothstep(0.,.35,min(e.x,e.y))));
  Grain earth=still(SOIL,p,1.3,d);
  float close=(1.-smoothstep(.0025,.0075,px))*(quality>.5?1.:0.);
  if(close>0.){
    float tip,shade;
    vec2 lean;
    vec2 walk=V.xz/max(V.y,.16)*.062;
    float h=blades(p,walk,tip,lean,shade);
    vec3 blade=tone*mix(vec3(.75,.8,.6),vec3(1.55,1.5,1.2),shade)*mix(.3,1.6,tip);
    blade=mix(blade,vec3(.21,.185,.085),step(.9,shade)*.7);
    if(h<=0.)blade=vec3(.03,.026,.016);
    s.albedo=mix(s.albedo,blade,close);
    s.ao=mix(s.ao,mix(.3,1.,h),close);
    slope=mix(slope,lean*.8,close*step(.001,h));
  }
  s.albedo=mix(s.albedo,vec3(.105,.08,.053)*earth.tone,bare);
  slope=mix(slope,earth.slope,bare);
  vec4 leaf=litter(p,.1*smoothstep(.45,.65,mid.a),px);
  s.albedo=mix(s.albedo,leaf.rgb,leaf.a);
  s.normal=normalize(N+EAST*slope.x+SOUTH*slope.y);
  s.kind=bare<.5?1:0;
  if(climate.z>0.){
    s.albedo*=1.-.3*climate.z;
    s.rough=mix(s.rough,.55,climate.z*.8);
  }
}
`
export const terrainGLSL=crater+lawn
