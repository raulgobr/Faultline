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
// Grains of dirt. Two layers on a tilted grid, so that no square cells show.
float gritty(vec3 p){
  vec3 q=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6)*p;
  return .55*grain3(q).x+.45*grain3(q.zxy*2.3+7.).x;
}
// Road film: thick behind the wheels and on the sills, thin above. The body
// shell sits .155 m over the road and its axles are 2.85 m apart.
void roadDirt(inout Surface s,float shell,float car,float px){
  float h=mix(w.y,local.y+size.y*.5+.155,shell);
  float cloud=grain3(local*vec3(3.1,4.3,2.7)+car*9.).x,near=resolved(.009,px);
  float grit=near>0.?mix(.5,gritty(local*83.),near):.5;
  float sill=1.-smoothstep(.16,.5,h+(cloud-.5)*.16);
  float hub=min(length(vec2(local.z+1.4,h-.335)),length(vec2(local.z-1.45,h-.335)));
  float arch=shell*step(.3,abs(face.x))*(1.-smoothstep(.39,.56,hub+(cloud-.5)*.1));
  float worn=mix(.35,1.1,car*car)*(1.-.75*climate.z);
  float amount=clamp((sill*.62+arch*.5)*(.6+.8*grit)+.035+.05*cloud,0.,.85)*worn;
  coat(s,vec3(.17,.145,.115),.66,amount*.8);
  s.rough=mix(s.rough,.5,smoothstep(.04,.4,amount)*.8);
}
// Folds are drawn by the normal. Lacquer cracks along the sharpest of them:
// primer shows first, bright steel in the middle of a crack.
void crushedPaint(inout Surface s,float dent,float px){
  float hit=smoothstep(.006,.26,dent);
  vec4 crease=grain3(local*vec3(5.,8.,4.)+3.),wrinkle=grain3(local*vec3(15.,23.,13.));
  relief(s,(crease.yzw*.4+wrinkle.yzw*.15)*hit);
  float crack=1.-abs(crease.x-.5)/.03,chip=1.-abs(wrinkle.x-.52)/.035;
  float scratch=smoothstep(.7,.82,grain3(vec3(local.x*5.,local.y*210.,local.z*3.)).x)*resolved(.01,px);
  float open=hit*max(max(crack,chip*.75)*(.55+.9*wrinkle.x*crease.x*2.),scratch*(.35+.8*crease.x));
  coat(s,vec3(.27,.265,.25),.62,smoothstep(.3,.42,open));
  if(open>.62){s.metal=1.;s.albedo=vec3(.5,.49,.47);s.rough=.34;}
  s.ao*=1.-.45*hit*smoothstep(.45,.15,crease.x);
}
// Bumper inserts, wheel arches and seals are moulded plastic, and the cover
// of a tail lamp is a glossy red lens over a reflector.
void trimPlastic(inout Surface s,float px){
  s.albedo=vec3(.0125)*(.85+.3*grain3(local*vec3(13.,9.,13.)).x);
  s.rough=.56;
  s.f0=.04;
  relief(s,grain3(local*520.).yzw*.05*resolved(.0024,px));
}
void redLens(inout Surface s,float px){
  float cell=.0085,near=resolved(cell,px);
  vec2 q=(fract(local.xy/cell)-.5)*2.;
  s.albedo=vec3(.2,.0035,.004)*mix(.8,.45+.75*exp(-dot(q,q)*1.5),near);
  s.rough=.06;
  s.f0=.05;
}
void paintSurface(inout Surface s){
  float px=pixelSize(),dent=crumpled()+dented(s),nv=clamp(dot(s.normal,V),0.,1.);
  float low=min(base.r,min(base.g,base.b)),top=max(base.r,max(base.g,base.b));
  float car=fract(dot(tint.rgb,vec3(31.7,17.3,53.9))+floor(max(tint.a-1.,0.))*.618),shell=step(3.5,size.z);
  bool trim=top<.0125,lens=base.r>.12&&base.g<.012;
  if(trim)trimPlastic(s,px);
  else if(lens)redLens(s,px);
  else{
    // White, red and yellow are solid colours. Silver, grey and blue carry
    // metal flakes that lie flat: bright seen head-on, dark towards the rim.
    float flakes=(1.-smoothstep(.61,.68,low))*(1.-smoothstep(1.4,2.6,base.r/max(base.b,.001)));
    float sheen=pow(clamp(dot(s.normal,normalize(V+sun)),0.,1.),10.)*climate.w;
    s.albedo=min(base,vec3(.8))*mix(1.,.5+.75*nv*nv+.9*sheen,flakes);
    s.rough=mix(.065,.09,flakes);
    s.f0=.05;
    float close=flakes*resolved(.0018,px);
    if(close>0.)s.albedo*=1.+close*(hash13(floor(local*560.))-.5)*.8;
    // Pressed sheet is never quite flat and the lacquer has a faint skin.
    vec4 sheet=grain3(local*vec3(2.7,3.3,2.1)+car*7.),peel=grain3(local*170.);
    relief(s,sheet.yzw*.006+peel.yzw*.0022*resolved(.006,px));
    if(climate.z>.5&&s.normal.y>.2){
      // Beads of rain on waxed paint.
      vec3 cell=floor(local*95.);
      vec3 at=fract(local*95.)-.5-(vec3(hash13(cell),hash13(cell+7.),hash13(cell+13.))-.5)*.5;
      float bead=resolved(.02,px)*step(.55,hash13(cell+3.))*(1.-smoothstep(.16,.24,length(at)));
      relief(s,at*2.4*bead);
    }
  }
  if(dent>.006&&!lens)crushedPaint(s,dent,px);
  roadDirt(s,shell,lens?0.:car,px);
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
    s.albedo+=vec3(.013,.0113,.009)*grain3(local*vec3(13.,5.,13.)).x*side*(1.-.7*climate.z);
  }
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
    vec3 inside=mix(cabinInside(),rider.rgb*.34,rider.a*(1.-smoothstep(14.,24.,dist)));
    float wire=lineAA(abs(fract(local.y*24.)-.5)/24.,.0011,px)*smoothstep(.3,.6,face.z)*resolved(.042,px);
    inside=mix(inside,vec3(.16,.09,.05),wire*.7);
    s.albedo=inside*mix(vec3(1.),vec3(.5,.68,.7),smoothstep(.12,.26,local.y));
    // Curved glass is not optically flat.
    relief(s,grain3(local*vec3(2.1,2.9,2.4)).yzw*.006);
    if(seed>2.)shattered(s,fract(seed)*1.4,px);
    roadDirt(s,0.,.3,px);
    s.rough=max(.03,s.rough-.1);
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
  // Panes of shelters and fences are clear. Some pixels act as a dim mirror,
  // more at a flat angle, and the temporal filter blends them with the view
  // behind. Many dim pixels flicker less than few bright ones.
  float thin=min(size.x,min(size.y,size.z)),wide=max(size.x,max(size.y,size.z));
  // A squashed lump is a shard of a window. Its wide faces form one flat pane.
  vec3 across=vec3(equal(size,vec3(thin)));
  float side=dot(face,across);
  if(thin<wide*.2&&abs(side)>.3&&abs(side)<.999)s.normal=turned(across*sign(side));
  if(quality>.5&&device<.5&&thin<.13&&wide>1.5&&dist<90.){
    float share=.27+.68*pow(1.-clamp(abs(dot(N,V)),0.,1.),4.);
    if(ign(gl_FragCoord.xy,frameIndex)>share)discard;
    // What moves shares no history with what stands still behind the pane.
    s.kind=0;
    s.metal=1.;
    s.albedo=mix(vec3(1.),base/max(max(base.r,max(base.g,base.b)),.05),.4)*mix(.36,.8,smoothstep(.4,.95,share));
    return;
  }
  s.albedo=base*.22;
  s.f0=.055;
  relief(s,grain3(local*vec3(3.,3.6,3.2)).yzw*.012);
}

// Head lamps, tail lamps, indicators and strobes: small bright cores in a
// dark housing, so they keep their structure at any exposure. Power is on
// the scale where a sunlit wall gives 4.
bool vehicleLamp(inout Surface s){
  bool red=base.r>.5&&base.g<.13&&base.b<.06,blue=base.b>.9&&base.r<.05;
  bool amber=base.r>.9&&base.g>.13&&base.g<.45&&base.b<.1,white=base.g>.7&&base.b>.45;
  if(!(red||blue||amber||white))return false;
  float px=pixelSize(),dusk=max(climate.x,climate.y*.7);
  bool strobe=blue||base.r>.98&&base.g<.03,cool=base.b>base.r;
  float power=strobe?18.:red?mix(2.4,11.,smoothstep(.62,.95,base.r)):amber?5.:cool?mix(7.,13.,dusk):mix(8.,36.,dusk);
  vec3 a=abs(face);
  float cell=clamp(size.y*.8,.013,.03),shape;
  if(a.y>.9&&abs(size.x-size.z)<.002&&size.y<size.x*.7){
    // A projector seen along its axis: hot centre, dark barrel, bright rim.
    float r=length(uv-.5)*2.;
    shape=.07+1.9*exp(-r*r*9.)+.5*smoothstep(.09,.0,abs(r-.8));
  }else{
    float along=size.x>=size.z?local.x:local.z,front=smoothstep(.45,.97,max(a.x,a.z));
    vec2 q=vec2(fract(along/cell)-.5,clamp(local.y/cell,-.6,.6));
    float led=.16+2.3*exp(-dot(q,q)*13.);
    shape=mix(1.,led,resolved(cell,px)*step(size.y,.09))*mix(.12,1.,front);
  }
  vec3 glow=red?vec3(1.,.022,.008):blue?vec3(.02,.13,1.):amber?vec3(1.,.24,.012):cool?vec3(.84,.93,1.):vec3(1.,.93,.79);
  s.emit=glow*power*shape*mix(1.,.6,nightTime());
  s.albedo=glow*.12;
  s.rough=.07;
  s.f0=.05;
  return true;
}
`
