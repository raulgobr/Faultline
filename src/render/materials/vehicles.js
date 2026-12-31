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
// Wrecks are told by their alpha channel, see CHARRED in src/game/finishes.js.
// Fire takes paint and gloss: soot, ash, and rust where the sheet has glowed.
bool isCharred(){return mover>.5&&tint.a>1.5&&tint.a<2.5;}
void charred(inout Surface s){
  float cloud=speck(local*3.7).x*.6+speck(local*17.).x*.4,fine=speck(local*83.).x;
  vec3 glowed=mix(vec3(.15,.058,.027),vec3(.24,.115,.055),fine),ash=vec3(.21,.2,.185);
  s.albedo=mix(vec3(.024,.0225,.021)*(.6+.8*fine),glowed,smoothstep(.47,.62,cloud));
  s.albedo=mix(s.albedo,ash,smoothstep(.56,.7,1.-cloud+.25*max(N.y,0.))*(.3+.5*fine));
  s.rough=.9;
  s.metal=0.;
  s.f0=.035;
  s.emit=vec3(0.);
  s.ao*=mix(.6,1.,smoothstep(.2,.7,cavity));
}
// Fire bursts every pane. Not every body has walls inside, so the hole is
// drawn as the dark of a burnt-out cabin.
void burstPane(inout Surface s){s.albedo=vec3(.005,.0045,.004);s.rough=1.;s.f0=.01;s.metal=0.;s.emit=vec3(0.);}
// Olive, sand and the greys of the helicopter are paints of the army, whatever
// material a part of a unit names. No car in the city wears them.
bool isArmy(){
  if(mover<.5||device>.5)return false;
  float top=max(base.r,max(base.g,base.b)),low=min(base.r,min(base.g,base.b));
  if(base.b<base.g*.78&&base.r>base.b*1.1&&base.r<base.b*2.8&&top>.04&&top<.66&&top-low>top*.28)return true;
  return min(distance(base,vec3(.080,.107,.107)),min(distance(base,vec3(.122,.150,.133)),distance(base,vec3(.032,.047,.051))))<.006;
}
void armyBody(inout Surface s,float px);
// Dust and spray. The body shell sits .155 m over the road, its axles are 2.85 m
// apart and the front looks along -z. How long ago it was washed is up to the car.
void roadDirt(inout Surface s,float shell,float car,float px){
  float h=mix(w.y,local.y+size.y*.5+.155,shell),dry=1.-.75*climate.z,level=max(N.y,0.),side=abs(face.x);
  float soil=mix(.35,1.05,car*car);
  vec4 cloud=speck(local*2.7+car*9.);
  // Every wheel throws a fan of wet grit backwards. The sill catches the rest.
  float behind=local.z>1.25?local.z-1.45:local.z+1.4;
  vec2 q=vec2(behind,h-.1);
  float far=length(q),way=atan(q.y,q.x);
  float fan=shell*side*smoothstep(-.12,.22,behind)*smoothstep(.31,.4,length(vec2(behind,h-.335)))*exp(-2.4*max(far-.38,0.))*smoothstep(1.35,.55,way);
  float sill=1.-smoothstep(.1,.56,h+(cloud.x-.5)*.24);
  float much=clamp((sill*sill*.62+fan*.6)*soil,0.,.8),grit=.5,speckle=0.;
  float near=resolved(.013,px);
  if(near>0.&&much>.004){
    // Up close the mist falls apart into specks that ran a little before they dried.
    float streak=grain3(vec3(way*17.,far*7.,behind>1.?3.:car*7.)).x,fine=speck(local*vec3(290.,220.,290.)).x;
    grit=mix(.5,.2*speck(local*97.).x+.55*fine+.25*streak,near*resolved(.006,px));
    speckle=smoothstep(.7,.8,.8*fine+.3*much)*near*resolved(.006,px)*min(much*3.,1.);
  }
  // From further away one sees a mottled mist with an upper edge that is never level.
  float blots=much>.004?.5+(speck(local*vec3(9.,13.,9.)+car*5.).x-.5)*.6*resolved(.09,px)+(speck(local*vec3(37.,47.,37.)).x-.5)*.4*resolved(.028,px):.5;
  float cover=much*clamp(1.+(grit-.5)*2.4+(blots-.5)*1.3,0.,1.7);
  // A film of dust: thick on whatever lies flat, thinner in lanes where rain ran down.
  float lane=(grain3(vec3(local.z*19.+cloud.x*3.,h*1.3,local.x*5.+car*5.)).x-.5)*side*shell*resolved(.06,px);
  float film=(.03+.05*cloud.x+.12*level*(.3+cloud.x))*soil*(1.+.3*lane);
  if(level>.4&&px<.006){
    // Dried drops leave a pale rim.
    vec3 cell=floor(local*39.),dice=vec3(hash13(cell),hash13(cell+7.),hash13(cell+13.));
    float drop=abs(length(fract(local*39.)-.5-(dice-.5)*.5)-.13-.17*dice.x);
    film+=smoothstep(.05,.0,drop)*step(.4,dice.y)*.12*soil*resolved(.018,px);
  }
  film*=dry;
  cover=min(max(cover,speckle*.75),.92)*mix(1.,.8,climate.z);
  s.albedo=mix(s.albedo,vec3(.25,.232,.205),film);
  s.albedo=mix(s.albedo,vec3(.135,.126,.112)*mix(1.,.5,climate.z),cover);
  // A thin film takes light from the reflection. Only a thick one blurs it.
  s.f0*=1.-.55*cover-.8*film;
  s.rough=mix(s.rough,mix(.84,.45,climate.z),smoothstep(.12,.6,cover+film*.5));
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
// Chips that the road has shot into the nose: primer with a dark core.
void stoneChips(inout Surface s,float px){
  float front=smoothstep(-.36,-.49,local.z/size.z)*resolved(.007,px);
  if(front<=0.)return;
  vec3 cell=floor(local*61.),dice=vec3(hash13(cell+3.),hash13(cell+11.),hash13(cell+19.));
  float r=length(fract(local*61.)-.5-(dice-.5)*.6)/(.05+.1*dice.y*dice.y);
  float hit=step(dice.z,.4*front)*smoothstep(1.25,.8,r);
  coat(s,mix(vec3(.05,.045,.04),vec3(.36,.35,.33),smoothstep(.35,.75,r)),.7,hit);
}
// Base coat under a thick clear coat. White, red and yellow are solid colours.
// Silver, grey, blue and green carry metal flakes that lie flat: bright seen
// head-on, dark towards the rim, and a wide sheen around the mirrored sun.
void lacquer(inout Surface s,float car,float px){
  float low=min(base.r,min(base.g,base.b)),top=max(base.r,max(base.g,base.b));
  float flakes=(1.-smoothstep(.61,.68,low))*(1.-smoothstep(1.4,2.6,base.r/max(base.b,.001)));
  // Pressed sheet is never quite flat, and the lacquer has a faint skin.
  vec4 sheet=grain3(local*vec3(2.7,3.3,2.1)+car*7.),wave=speck(local*9.);
  relief(s,sheet.yzw*.0075+wave.yzw*.0024+speck(local*170.).yzw*.0024*resolved(.006,px));
  float nv=clamp(dot(s.normal,V),0.,1.),nh=clamp(dot(s.normal,normalize(V+sun)),0.,1.);
  // Light that crosses the colour twice comes back darker and richer.
  vec3 deep=min(base,vec3(.82))*mix(vec3(1.),min(base,vec3(.82))/max(min(top,.82),.02),.4);
  float shine=climate.w*(1.-.8*nightTime());
  float flop=mix(.34,1.22,pow(nv,1.3)),sheen=(.7*pow(nh,14.)+2.2*pow(nh,90.))*shine;
  // A solid colour scatters so much light that its mirror drowns. It is drawn a
  // little darker and glossier, or a white car looks like plaster.
  s.albedo=mix(deep*mix(.5,.7,nv),deep*flop+(deep+.03)*sheen,flakes);
  s.rough=mix(.03,.045,flakes);
  s.f0=mix(.085,.056,flakes);
  float close=resolved(.0026,px),wide=resolved(.0075,px)*(1.-close);
  if(flakes*(close+wide)>0.){
    // Two sizes of flake: the larger one takes over when the small are lost.
    vec3 cell=floor(ASKEW*local*mix(330.,900.,step(.5,close)));
    float a=hash13(cell),b=hash13(cell+17.),c=hash13(cell+31.),share=flakes*mix(wide*.45,close,step(.5,close));
    s.albedo*=1.+share*(a-.5)*.95;
    vec3 tip=normalize(s.normal+(vec3(a,b,c)-.5)*.34);
    s.albedo+=share*shine*(deep*1.5+.16)*smoothstep(.988,.9995,dot(tip,normalize(V+sun)))*step(.45,c);
  }
  // Hairlines from years of washing show around the lights.
  float hair=resolved(.004,px);
  if(hair>0.){
    float a=grain3(vec3(dot(local,vec3(.8,.5,.33))*830.,dot(local,vec3(-.5,.8,.2))*9.,dot(local,vec3(.1,-.3,.9))*9.)).x;
    float line=smoothstep(.79,.9,a)*hair*(.3+.7*sheet.x);
    s.rough+=.1*line;
    s.albedo+=.012*line;
  }
  stoneChips(s,px);
  if(climate.z>.5&&s.normal.y>.2){
    // Beads of rain on waxed paint.
    vec3 cell=floor(local*95.);
    vec3 at=fract(local*95.)-.5-(vec3(hash13(cell),hash13(cell+7.),hash13(cell+13.))-.5)*.5;
    float bead=resolved(.02,px)*step(.55,hash13(cell+3.))*(1.-smoothstep(.16,.24,length(at)));
    relief(s,at*2.4*bead);
  }
}
void paintSurface(inout Surface s){
  float px=pixelSize(),dent=crumpled()+dented(s);
  float car=fract(dot(tint.rgb,vec3(31.7,17.3,53.9))+floor(max(tint.a-1.,0.))*.618),shell=step(3.5,size.z);
  bool trim=max(base.r,max(base.g,base.b))<.0125,lens=base.r>.12&&base.g<.012;
  if(isCharred()){charred(s);return;}
  if(isArmy()){armyBody(s,px);return;}
  if(trim)trimPlastic(s,px);
  else if(lens)redLens(s,px);
  else lacquer(s,car,px);
  if(dent>.006&&!lens)crushedPaint(s,dent,px);
  // Wax and grime stay behind in the shut lines and around handles.
  float corner=smoothstep(.62,.2,cavity);
  coat(s,vec3(.02,.018,.016),.7,corner*.7);
  roadDirt(s,shell,lens?0.:car,px);
}

// Relief of a sidewall: a guard for the rim, fine ribs, a band of blocks at the
// shoulder and a maker's name, twice around. The axle is the local y axis.
void tyreSide(inout Surface s,float side,float r,float px){
  float edge=size.x*.5-r,angle=atan(local.x,local.z);
  vec3 out3=vec3(local.x,0.,local.z)/max(r,.001);
  float ribs=sin(edge*1150.)*resolved(.0055,px)*(smoothstep(.02,.026,edge)-smoothstep(.034,.04,edge)+smoothstep(.066,.07,edge));
  float guard=smoothstep(.012,.0,abs(edge-.016))*sign(.016-edge)+smoothstep(.007,.0,abs(edge-.045))*sign(edge-.045);
  relief(s,out3*(ribs*.3+guard*.55*resolved(.02,px))*side);
  float teeth=step(.5,fract(angle*size.x*.5/.021))*smoothstep(.002,.004,edge)*smoothstep(.016,.013,edge)*resolved(.021,px)*side;
  s.albedo*=1.-.45*teeth;
  s.ao*=1.-.4*teeth;
  float u=fract(angle*.31830989*sign(face.y)+.25)*3.1415927*r/.115-.5,v=(r-size.x*.5+.066)/.024;
  if(u>0.&&u<1.&&v>0.&&v<1.&&size.x<1.2&&base.g<.02){
    float slots=float(textureSize(labels,0).y)/32.;
    float name=texture(labels,vec2(u,(v+2.)/slots)).r*resolved(.03,px);
    s.albedo+=vec3(.026,.025,.024)*name*side;
    s.rough-=.16*name;
  }
}
// Rubber of a tyre whose treads are modelled: grey where it meets the road, dust
// between the blocks, and a brown bloom on the sides.
void tyreRubber(inout Surface s,float open,float px){
  float r=length(local.xz),side=smoothstep(.55,.85,abs(face.y)),dry=1.-.7*climate.z;
  float cloud=grain3(local*vec3(13.,5.,13.)).x,outer=size.x*.5-r;
  if(side>0.)tyreSide(s,side,r,px);
  float worn=(1.-side)*smoothstep(.012,.004,outer);
  s.albedo+=vec3(.026,.0245,.022)*worn*(.6+.8*cloud);
  s.rough=mix(s.rough,.6,worn);
  s.albedo+=vec3(.017,.0145,.011)*(cloud*side+1.6*smoothstep(.7,.35,open)*(1.-side))*dry;
  float sipe=abs(fract((atan(local.x,local.z)*size.x*.5+abs(local.y)*.3)/.0072)-.5)*.0072;
  s.albedo*=1.-.6*lineAA(sipe,.0005,px)*resolved(.0072,px)*(1.-side);
}
void tyreSurface(inout Surface s){
  if(isCharred()){charred(s);return;}
  float px=pixelSize(),r=length(local.xz),side=smoothstep(.45,.8,abs(face.y));
  float arc=atan(local.x,local.z)*max(size.x*.5,.05);
  s.albedo=vec3(.021,.0205,.02);
  s.rough=.8;
  if(side<1.){
    // Four grooves around the tyre. Between them stand blocks with a bevel, cut
    // by slanted slots, and each block has two fine sipes.
    float across=local.y/max(size.y,.01),lane=fract(across*4.+.5)-.5,groove=abs(lane)/4.*size.y;
    float slant=arc+abs(local.y)*.35+step(0.,local.y)*.014,pitch=max(size.x*3.1415927/64.,.02);
    float place=fract(slant/pitch)-.5,block=abs(place)*pitch,near=resolved(pitch,px);
    float slot=pitch*.5-block,shoulder=step(abs(across),.42);
    float cut=max(lineAA(groove,.0045,px),lineAA(slot,.0032,px)*shoulder);
    float sipe=lineAA(abs(abs(place)-.17)*pitch,.0006,px)*resolved(.006,px);
    vec3 around=vec3(local.z,0.,-local.x)/max(r,.001);
    relief(s,(around*sign(place)*smoothstep(.0065,.0032,slot)+vec3(0.,-sign(lane),0.)*smoothstep(.0085,.0045,groove))*.55*near*(1.-side)*(1.-cut));
    float shown=mix(.3,cut,near)*(1.-side);
    s.albedo+=vec3(.036,.0325,.028)*(1.-shown)*(1.-side)*(1.-.7*climate.z)*(.7+.6*grain3(local*vec3(23.,31.,23.)).x);
    s.albedo*=1.-.82*shown-.4*sipe*(1.-side);
    s.ao*=1.-.75*shown;
  }
  if(side>0.){
    tyreSide(s,side,r,px);
    s.rough=mix(s.rough,.64-.15*climate.z,side);
    s.albedo+=vec3(.014,.012,.0095)*grain3(local*vec3(13.,5.,13.)).x*side*(1.-.7*climate.z);
  }
}

// Seats and drivers near the camera are drawn first, at their real depth.
vec4 cabinView(out float glow){
  ivec2 at=ivec2(gl_FragCoord.xy);
  uvec4 d=uvec4(texelFetch(officeView,at,0)*255.+.5);
  uint room=d.a+((d.r&7u)<<8u)+((d.g&7u)<<11u);
  vec4 fine=texelFetch(cabinFine,at,0);
  glow=fine.a;
  return vec4(fine.rgb*fine.rgb,room==uint(max(tint.a,0.)+.5)?1.:0.);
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
// Two blades sweep the screen in arcs around their pivots, .24 m left and .4 m
// right of the middle on a car. Returns how far outside of the arcs a place is.
float beyondWipers(){
  vec2 q=vec2(local.x,(local.y+size.y*.5)/max(length(face.xz),.3))/max(size.x/1.45,.6);
  return min(abs(length(q-vec2(-.24,.0))-.345)-.285,abs(length(q-vec2(.4,.0))-.345)-.285);
}
// Dust on a pane. The blades push it into a bright rim along the end of their
// stroke, and rain leaves its drops on the parts they never reach.
void paneDirt(inout Surface s,float car,float px){
  float soil=mix(.35,1.15,car*car)*(1.-.7*climate.z),front=smoothstep(.12,.3,-face.z);
  vec4 cloud=speck(local*4.1+car*5.);
  float past=beyondWipers(),swept=front*smoothstep(.012,-.006,past),rim=front*smoothstep(.014,.0,abs(past))*resolved(.028,px);
  float low=smoothstep(.3,.0,(local.y+size.y*.5)/size.y);
  float film=(.035+.07*cloud.x+.1*low+.1*max(N.y,0.)*(1.-front))*soil;
  film=film*mix(1.+1.3*front,.16,swept)+.2*rim*soil*(.4+cloud.x);
  float fine=resolved(.012,px);
  if(fine>0.){
    vec3 cell=floor(ASKEW*local*71.),dice=vec3(hash13(cell),hash13(cell+7.),hash13(cell+13.));
    float drop=length(fract(ASKEW*local*71.)-.5-(dice-.5)*.5)-.1-.16*dice.x;
    film+=(.1*smoothstep(.06,.0,abs(drop))+.03*step(drop,0.))*step(.62,dice.y)*fine*soil*(1.-swept);
  }
  s.albedo=mix(s.albedo,vec3(.3,.285,.26),film);
  s.rough=mix(s.rough,.5,film*.4);
}
void glassSurface(inout Surface s){
  if(isCharred()){burstPane(s);return;}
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
    float glow,clear=1.-smoothstep(10.,16.,dist);
    vec4 rider=cabinView(glow);
    // Nothing of its cabin behind the pane: the view goes out through the
    // window on the far side. Only vehicles with a cabin have such a number.
    if(rider.a<.5&&seed<2.5&&tint.a>14999.&&ign(gl_FragCoord.xy,frameIndex)<clear*(.93-.75*pow(1.-clamp(dot(N,V),0.,1.),4.)))discard;
    rider.a*=1.-smoothstep(14.,24.,dist);
    vec3 inside=mix(cabinInside(),rider.rgb,rider.a);
    s.emit+=rider.rgb*glow*rider.a*1.5;
    float wire=lineAA(abs(fract(local.y*24.)-.5)/24.,.0011,px)*smoothstep(.3,.6,face.z)*resolved(.042,px);
    inside=mix(inside,vec3(.16,.09,.05),wire*.7);
    // Iron makes glass green, most where one looks through it at a flat angle.
    // A darker strip along the top of the screen keeps the sun out.
    float slant=1.-clamp(abs(dot(N,V)),0.,1.),top=local.y/size.y+.5,ahead=smoothstep(.12,.3,-face.z);
    s.albedo=inside*mix(vec3(.86,.93,.89),vec3(.5,.68,.6),slant*slant)*mix(vec3(1.),vec3(.3,.46,.44),ahead*smoothstep(.72,.95,top));
    s.albedo+=vec3(.0015,.004,.0028);
    s.f0=.052;
    s.rough=.03;
    // Curved glass is not optically flat.
    relief(s,grain3(local*vec3(2.1,2.9,2.4)).yzw*.006+speck(local*9.).yzw*.0008);
    if(seed>2.)shattered(s,fract(seed)*1.4,px);
    paneDirt(s,fract(floor(tint.a+.5)*.618034),px);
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
  }else if(uv.y>39.){
    // A close-up says in its texture coordinates how bright each corner is.
    // A main beam rests by day, so its glass stays dark (face-kit.mjs).
    shape=uv.x*(uv.y>40.5?mix(.13,1.,dusk):1.);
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
