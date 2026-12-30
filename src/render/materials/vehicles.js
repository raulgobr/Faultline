// Car paint, tyres, glass and vehicle lamps. Needs finish.js.
export const vehiclesGLSL=`
// How far the nearest corner of the body shell was pushed in, in metres.
// traffic.js packs two signed six-bit offsets per end into the seed.
float crumpled(){
  if(seed<=0.)return 0.;
  uint pair=uint(seed);
  if(local.z>0.)pair>>=12u;
  float left=float(pair&63u)-32.,right=float((pair>>6u)&63u)-32.;
  float x=clamp(local.x/size.x*2.35,-1.,1.)*.5+.5,u=clamp((abs(local.z)/size.z-.145)/.355,0.,1.);
  return abs(mix(left,right,x))*.03125*u*u*(3.-2.*u);
}
// Road film on the sills, spray behind the wheels, rain streaks.
void roadDirt(inout Surface s,float shell,float car){
  float h=mix(w.y,local.y+size.y*.5+.28,shell);
  float cloud=grain3(local*vec3(5.,7.,4.3)+car*9.).x,fine=grain3(local*vec3(31.,19.,27.)).x;
  float streak=grain3(vec3(local.x*21.,local.y*1.7,local.z*21.)).x;
  float sill=1.-smoothstep(.24,.72,h+(cloud-.5)*.26);
  vec2 front=vec2(local.z+1.4,h-.385),back=vec2(local.z-1.45,h-.385);
  float arch=shell*step(.4,abs(face.x))*(1.-smoothstep(.40,.66,min(length(front),length(back))));
  float film=.05+.09*smoothstep(.45,.8,streak)*(1.-abs(face.y));
  float amount=(sill*(.34+.5*fine)+arch*(.25+.55*cloud)*fine*1.5+film)*mix(.45,1.15,car)*(1.-.7*climate.z);
  amount=clamp(amount,0.,.8);
  coat(s,vec3(.165,.137,.108),.66,amount*.85);
  s.rough=mix(s.rough,.6,smoothstep(.02,.3,amount)*.8);
}
void paintSurface(inout Surface s){
  float px=pixelSize(),nv=clamp(dot(s.normal,V),0.,1.);
  float low=min(base.r,min(base.g,base.b)),car=fract(dot(tint.rgb,vec3(31.7,17.3,53.9))+floor(max(tint.a-1.,0.))*.618);
  float shell=step(3.5,size.z);
  // White, red and yellow are solid colours. Silver, grey and blue carry
  // metal flakes that lie flat: bright seen head-on, dark towards the rim.
  float flakes=(1.-smoothstep(.61,.68,low))*(1.-smoothstep(1.4,2.6,base.r/max(base.b,.001)));
  vec3 H=normalize(V+sun);
  float sheen=pow(clamp(dot(s.normal,H),0.,1.),10.)*climate.w;
  s.albedo=min(base,vec3(.8))*mix(1.,.5+.75*nv*nv+.9*sheen,flakes);
  s.rough=mix(.075,.1,flakes);
  s.f0=.05;
  float close=flakes*resolved(.0018,px);
  if(close>0.)s.albedo*=1.+close*(hash13(floor(local*560.))-.5)*.8;
  // Pressed sheet is never quite flat and the lacquer has a faint skin.
  vec4 sheet=grain3(local*vec3(2.7,3.3,2.1)+car*7.),peel=grain3(local*64.);
  relief(s,sheet.yzw*.011+peel.yzw*.005*resolved(.016,px));
  float dent=crumpled();
  if(dent>.004){
    float hit=smoothstep(.004,.3,dent);
    vec4 crease=grain3(local*vec3(6.,7.,5.)+3.),wrinkle=grain3(local*vec3(19.,23.,17.));
    relief(s,(crease.yzw*.34+wrinkle.yzw*.13)*hit);
    // Lacquer cracks along the folds: primer first, then bare steel.
    float fold=1.-abs(crease.x*2.-1.),scrape=grain3(vec3(local.x*7.,local.y*95.,local.z*4.)).x;
    float torn=hit*(.5*fold*fold+.45*wrinkle.x+.35*scrape);
    coat(s,vec3(.3,.29,.27),.6,smoothstep(.52,.6,torn));
    if(torn>.68){s.metal=1.;s.albedo=vec3(.5,.49,.47)*(.7+.6*wrinkle.x);s.rough=.36;}
    s.ao*=1.-.4*hit*smoothstep(.6,.2,crease.x);
  }
  if(climate.z>.5&&s.normal.y>.2){
    // Beads of rain on waxed paint.
    vec3 cell=floor(local*95.);
    vec3 at=fract(local*95.)-.5-(vec3(hash13(cell),hash13(cell+7.),hash13(cell+13.))-.5)*.5;
    float bead=resolved(.02,px)*step(.55,hash13(cell+3.))*(1.-smoothstep(.16,.24,length(at)));
    relief(s,at*2.4*bead);
    s.rough=mix(s.rough,.04,bead);
  }
  roadDirt(s,shell,car);
  dustOver(s,grain3(local*vec3(9.,11.,8.)).x);
}

// The axle is the local y axis. Tread blocks turn with it.
void tyreSurface(inout Surface s){
  float px=pixelSize(),r=length(local.xz),side=smoothstep(.45,.8,abs(face.y));
  vec3 out3=vec3(local.x,0.,local.z)/max(r,.001),around=vec3(out3.z,0.,-out3.x);
  float angle=atan(local.x,local.z),arc=angle*max(size.x*.5,.05);
  s.albedo=vec3(.024,.0235,.023);
  s.rough=.82;
  if(side<1.){
    // Four grooves around the tyre, slanted sipes between them.
    float across=local.y/max(size.y,.01),groove=abs(fract(across*4.+.5)-.5)/4.*size.y;
    float slant=arc+abs(local.y)*.35+step(0.,local.y)*.014,pitch=max(size.x*3.1415927/64.,.02);
    float block=abs(fract(slant/pitch)-.5)*pitch;
    float cut=max(lineAA(groove,.004,px),lineAA(pitch*.5-block,.0026,px)*step(abs(across),.36));
    cut=mix(.3,cut,resolved(pitch,px))*(1.-side);
    s.albedo*=1.-.75*cut;
    s.ao*=1.-.7*cut;
    // Road dust stays on the blocks, not in the grooves.
    s.albedo+=vec3(.03,.027,.023)*(1.-cut)*(1.-side)*(1.-.7*climate.z);
  }
  if(side>0.){
    float edge=size.x*.5-r;
    float ring=sin(edge*520.)*resolved(.012,px)*smoothstep(.018,.0,abs(edge-.026));
    relief(s,out3*ring*.35*side);
    // A maker's name stands out of the sidewall, twice around.
    float u=fract(angle*.31830989*sign(face.y)+.25)*3.1415927*r/.115-.5,v=(r-size.x*.5+.066)/.024;
    if(u>0.&&u<1.&&v>0.&&v<1.&&size.x<1.2&&base.g<.02){
      float slots=float(textureSize(labels,0).y)/32.;
      float name=texture(labels,vec2(u,(v+2.)/slots)).r*resolved(.03,px);
      s.albedo+=vec3(.022,.021,.02)*name*side;
      s.rough-=.12*name;
    }
    s.rough=mix(s.rough,.68-.15*climate.z,side);
    s.albedo+=vec3(.02,.017,.013)*grain3(local*vec3(13.,5.,13.)).x*side*(1.-.7*climate.z);
  }
  dustOver(s,.6);
}

// Seats and drivers near the camera are drawn first, at their real depth.
vec4 cabinView(){
  uvec4 d=uvec4(texelFetch(officeView,ivec2(gl_FragCoord.xy),0)*255.+.5);
  uint room=d.a+((d.r&7u)<<8u)+((d.g&7u)<<11u);
  float seen=room==uint(max(tint.a,0.)+.5)?float(d.b&7u)/7.:0.;
  return vec4(toLinear(vec3(d.rgb>>3u)/31.),seen);
}
// Follows the view into the car: seats, dashboard, roof lining, and light
// that comes back through the windows on the other side.
vec3 cabinInside(){
  vec3 ray=inPart(-V),p=local,cloth=mix(vec3(.022,.022,.025),vec3(.085,.066,.047),step(.72,fract(tint.a*.381)));
  vec3 room=vec3(size.x*.43,size.y*.44,size.z*.47);
  vec3 wall=(sign(ray)*room-p)/(ray+sign(ray)*1e-4);
  float t=max(min(wall.x,min(wall.y,wall.z)),0.);
  vec3 end=p+ray*t;
  vec3 c=t==wall.y||end.y<-room.y*.55?(ray.y>0.?vec3(.07,.068,.064):vec3(.008)):vec3(.13,.15,.17);
  // Two rows of seats with head rests, then the dashboard.
  for(int i=0;i<3;i++){
    float z=i==0?-.04:i==1?.86:-1.12,d=(z-p.z)/(ray.z+(ray.z<0.?-1e-4:1e-4));
    if(d<0.||d>t)continue;
    vec2 q=(p+ray*d).xy;
    float seat=i==2?q.y+.2:max(abs(abs(q.x)-.42)-.25,q.y-.05);
    float rest=i==2?1.:max(abs(abs(q.x)-.42)-.13,abs(q.y-.12)-.075);
    if(min(seat,rest)<0.){c=i==2?vec3(.012):cloth*(.55+.9*smoothstep(-.35,.15,q.y));t=d;}
  }
  return c*.6;
}
// Cracks run out from the blow and rings join them.
void shattered(inout Surface s,float amount,float px){
  vec2 hub=vec2(fract(tint.a*.37)*.8-.4,.05)*size.xy*vec2(.5,1.),q=local.xy-hub;
  float r=length(q)+1e-3,a=atan(q.y,q.x),wobble=grain3(vec3(q*9.,1.)).x;
  float spoke=abs(fract(a*2.55+wobble*.55)-.5)*r*.39,ring=abs(fract(pow(r,.6)*7.+wobble*.7)-.5)*.1*sqrt(r);
  float reach=1.-smoothstep(amount*.6,amount*1.5,r);
  float line=max(lineAA(spoke,.0011,px),lineAA(ring,.0009,px)*step(.4,wobble))*reach;
  float crushed=1.-smoothstep(.02,.09,r);
  coat(s,vec3(.42,.45,.45),.5,clamp(line*.85+crushed*.7,0.,.9));
  relief(s,vec3(hash13(floor(vec3(a*2.55,r*9.,2.)))-.5,hash13(floor(vec3(a*2.55,r*9.,5.)))-.5,0.)*.09*reach);
}
void glassSurface(inout Surface s){
  float px=pixelSize();
  s.f0=.045;
  s.rough=.035;
  if(seed==3.){
    // A door: the pane itself is open, only its dark frame is drawn.
    if(abs(face.z)>.9&&abs(uv.x-.5)<.479&&abs(uv.y-.52)<.463)discard;
    s.albedo=vec3(.045,.05,.055);s.rough=.38;
    return;
  }
  if(seed>=2.&&seed<3.){
    // Sun strip along the top edge, heater wires across the rear window.
    vec4 rider=cabinView();
    vec3 inside=mix(cabinInside(),rider.rgb*.5,rider.a*(1.-smoothstep(14.,24.,dist)));
    float wire=lineAA(abs(fract(local.y*24.)-.5)/24.,.0011,px)*smoothstep(.3,.6,face.z)*resolved(.042,px);
    inside=mix(inside,vec3(.16,.09,.05),wire*.7);
    s.albedo=inside*mix(vec3(1.),vec3(.5,.68,.7),smoothstep(.12,.26,local.y));
    // Curved glass is not optically flat.
    relief(s,grain3(local*vec3(2.1,2.9,2.4)).yzw*.006);
    if(seed>2.)shattered(s,fract(seed)*1.4,px);
    roadDirt(s,0.,.25);
    s.rough=max(.03,s.rough-.12);
    dustOver(s,grain3(local*12.).x);
    return;
  }
  if(size.x>3.&&size.y<.35&&face.y>.9){
    // Fountains and garden ponds.
    vec4 a=grain3(vec3(w.xz*3.1,time*.7)),b=grain3(vec3(w.zx*7.3,time*1.1));
    s.normal=normalize(vec3(-a.y-b.z,14.,-a.z-b.y));
    s.albedo=mix(vec3(.012,.05,.055),base*.45,.35);
    s.f0=.02;
    return;
  }
  // Panes of shelters and fences let the view through. The temporal filter
  // turns the pattern into even transparency.
  float thin=min(size.x,min(size.y,size.z)),wide=max(size.x,max(size.y,size.z));
  if(quality>.5&&device<.5&&thin<.13&&wide>1.5&&dist<90.&&mover<.5){
    if(ign(gl_FragCoord.xy,frameIndex)>.4)discard;
    s.albedo=base*.3;
    return;
  }
  s.albedo=base*.22;
  s.f0=.055;
  relief(s,grain3(local*vec3(3.,3.6,3.2)).yzw*.012);
  dustOver(s,grain3(w*5.).x);
}

// Head lamps, tail lamps, indicators and strobes: a clear cover over rows
// of diodes or a projector. Brightness is on the scale of a sunlit wall, 4.
bool vehicleLamp(inout Surface s){
  bool red=base.r>.5&&base.g<.13&&base.b<.06,blue=base.b>.9&&base.r<.05;
  bool amber=base.r>.9&&base.g>.13&&base.g<.45&&base.b<.1,white=base.g>.7&&base.b>.45;
  if(!(red||blue||amber||white))return false;
  float px=pixelSize(),dark=max(climate.x,climate.y*.7);
  bool strobe=blue||base.r>.98&&base.g<.03;
  bool ring=max(abs(face.x),max(abs(face.y),abs(face.z)))==abs(face.y)&&size.y<size.x*.7&&abs(size.x-size.z)<.002;
  float power=strobe?16.:blue?14.:red?mix(1.9,8.,smoothstep(.62,.95,base.r)):amber?3.:mix(9.,32.,dark);
  // Position along the lamp and across it, in metres.
  bool sideways=size.x>=size.z;
  float along=sideways?local.x:local.z,height=local.y;
  float cellSize=clamp(size.y*.9,.016,.034);
  vec2 q=vec2((fract(along/cellSize)-.5)*cellSize,height);
  float led=exp(-dot(q,q)/(cellSize*cellSize*.07)),shape=mix(1.,.45+1.9*led,resolved(cellSize,px));
  if(ring){
    float r=length(uv-.5)*2.;
    shape=.25+2.4*exp(-r*r*7.)+.5*smoothstep(.06,.0,abs(r-.74));
  }
  float rim=smoothstep(0.,.07,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
  if(!ring)shape*=mix(1.,.35+.65*rim,resolved(size.y*.2,px));
  vec3 glow=red?vec3(1.,.028,.012):blue?vec3(.03,.16,1.):amber?vec3(1.,.27,.02):mix(vec3(1.,.93,.8),vec3(.86,.94,1.),step(base.r,base.b));
  s.emit=glow*power*shape;
  s.albedo=glow*.1;
  s.rough=.09;
  s.f0=.05;
  return true;
}
`
