// Shop fronts and what stands behind their glass, see src/game/shop-bays.js.
// The models carry most of their finishes themselves. What is left has a code
// in its texture coordinate: a colour of the palette below, the photograph of
// the shop on the walls of the room, clear panes, prints and lamps.
//   seed  building*64 + picture*4 + 2 mirrored + 1 stands in the room
import {STOREYS} from '../../game/room-light.js'

// Linear colours and roughness, in the order of INK in shops-tools.mjs.
const inks=[[.62,.56,.42,.8],[.022,.035,.1,.6],[.17,.016,.022,.45],[.02,.075,.04,.6],[.46,.25,.03,.7],[.03,.16,.17,.5],[.4,.13,.055,.75],[.016,.016,.018,.4],
  [.74,.73,.7,.45],[.2,.4,.6,.6],[.68,.29,.31,.6],[.11,.03,.1,.55],[.13,.13,.045,.75],[.33,.17,.07,.5],[.075,.036,.018,.5],[.36,.16,.045,.75],
  [.6,.35,.12,.7],[.78,.26,.02,.45],[.5,.03,.018,.25],[.8,.6,.06,.4],[.25,.4,.05,.35],[.045,.012,.05,.18],[.01,.05,.022,.07],[.24,.085,.012,.07],
  [.3,.34,.33,.06],[.075,.004,.01,.09],[.38,.25,.13,.85],[.2,.2,.21,.95],[.7,.08,.13,.6],[.38,.24,.55,.6],[.075,.17,.035,.55],[.6,.4,.12,.3]]
const row=v=>'vec4('+v.map(x=>Number.isInteger(x)?x+'.':x).join(',')+')'

export const shopsGLSL=`
const vec4 SHOP_INK[32]=vec4[32](${inks.map(row).join(',')});
float shopLot(){return floor(seed/64.);}
// How far the storey has opened: then the real room takes over.
float shopOpen(){
  for(int i=0;i<${STOREYS};i++)if(openStorey[i].x==shopLot()&&openStorey[i].y==0.)return openStorey[i].z;
  return 0.;
}
float shopPower(){return mix(.008,1.,mains(w.xz))*mix(1.,.6,nightTime());}

// The photograph as the far view shows it, facadeStreet(): what the eye sees
// through this spot in a deep room behind the glass.
vec3 shopPhoto(){
  Site a;
  vec3 x=turned(vec3(1.,0.,0.)),z=turned(vec3(0.,0.,1.));
  a.ray=vec3(-dot(V,x),-V.y,max(dot(V,z),.02));
  vec2 p=local.xy+a.ray.xy/a.ray.z*(.32+local.z);
  float cell=floor(mod(seed,64.)/4.),level,deep;
  vec2 st=pictureAt(a,p+vec2(1.52,0.),vec2(4.2,3.3),4.4,4.6,level,deep);
  if(mod(seed,4.)>1.5)st.x=1.-st.x;
  vec4 own=SHOP_BARS[int(cell)];
  st=vec2(withoutBar(withoutBar(st.x,own.xy),own.zw),withoutBar(mix(.065,.97,st.y),vec2(.826,.874)));
  return atlas(stores,cell,st,level);
}
// Prints: opening hours, cards of a till, a seal, and bills in the street.
void shopPrint(inout Surface s,float number,vec2 q){
  float px=max(fwidth(q.x),fwidth(q.y)),lines;
  vec3 paper=vec3(.68,.66,.6),dye=vec3(.03);
  if(number<.5){
    lines=band(fract(q.y*9.)-.5,.18,px*9.)*step(.1,q.y)*step(q.y,.66)*(step(.1,q.x)*step(q.x,.42)+step(.56,q.x)*step(q.x,.9));
    lines=max(lines,band(q.y-.82,.07,px)*band(q.x-.5,.36,px));
    dye=mix(vec3(.03),vec3(.42,.03,.02),step(.7,q.y));
  }else if(number<1.5){
    float n=floor(q.x*3.);
    paper=n<.5?vec3(.02,.06,.3):n<1.5?vec3(.7):vec3(.02,.25,.3);
    dye=n<.5?vec3(.7):n<1.5?vec3(.6,.1,.03):vec3(.75,.6,.1);
    lines=over(.26-length(vec2(fract(q.x*3.)-.5,(q.y-.5)*.7)),px*3.);
  }else if(number<2.5){
    float r=length(q-.5);
    if(r>.48)discard;
    paper=vec3(.05,.22,.09);dye=vec3(.72,.7,.6);
    lines=band(r-.4,.025,px)+band(abs(q.y-.5)-.09,.03,px)*step(r,.3);
  }else if(number>8.5){
    // Chalk on slate: a heading, dishes with their prices, a swash below.
    float row=floor(q.y*9.),word=hash12(vec2(floor(q.x*(row>6.5?5.:13.)),row+number*3.));
    paper=vec3(.018,.02,.019)*(.8+.6*texture(turbulence,q*.7).r);
    dye=row>6.5?vec3(.75,.55,.2):vec3(.6);
    lines=band(fract(q.y*9.)-.5,row>6.5?.3:.16,px*9.)*step(.22,word)*step(.08,q.x)*step(q.x,.92)*step(1.,row)*(1.-step(.62,q.x)*step(q.x,.72)*step(row,6.5));
    lines*=.55+.45*texture(turbulence,q*vec2(3.1,9.)).g;
  }else{
    // Bills: a field of colour, a disc or a slant, a title and small print.
    vec3 dice=vec3(hash12(vec2(number,3.1)),hash12(vec2(number,7.7)),hash12(vec2(number,11.3)));
    paper=.12+.6*fract(dice*vec3(3.,5.,7.));dye=mix(vec3(.02),vec3(.75,.7,.58),step(luma(paper),.3));
    float form=dice.x<.5?over(.3-length((q-vec2(.5,.62))*vec2(1.,1.4)),px):band(fract((q.x+q.y)*3.)-.5,.2,px*3.)*step(.42,q.y);
    paper=mix(paper,fract(dice.zxy*4.3)*.6,form);
    lines=band(q.y-.27,.05,px)*band(q.x-.5,.4,px)*step(.3,hash12(vec2(floor(q.x*9.),number)))+band(fract(q.y*26.)-.5,.2,px*26.)*step(q.y,.17)*step(.05,q.y)*band(q.x-.5,.38,px)*.7;
    paper*=.72+.4*texture(turbulence,q*.31+number*.17).r;
  }
  s.albedo=mix(paper,dye,clamp(lines,0.,1.));
  s.rough=.55;
}
void shopSurface(inout Surface s){
  float code=floor(uv.x+.002);
  if(code<1.){
    vec4 look=SHOP_INK[int(uv.x*32.)];
    s.albedo=min(look.rgb*uv.y*2.,vec3(.85));
    s.rough=look.a;
    s.f0=.045;
    return;
  }
  if(code==2.){
    s.albedo=vec3(.012);
    s.rough=.9;
    s.emit=shopPhoto()*1.05*shopPower()+streetShade()*.02;
    return;
  }
  if(code==4.){
    // Clear glass: some pixels stay and carry the mirror image.
    float nv=clamp(dot(N,V),.02,1.),fres=.052+.948*pow(1.-nv,5.),stay=paneMirror(fres);
    if(ign(gl_FragCoord.xy,quality>.5?frameIndex:0.)>=stay)discard;
    vec2 bow=(hash22(floor(w.xz*.7)+.7)-.5)*.006;
    s.albedo=vec3(.012);
    s.f0=min(1.,fres/stay);
    s.rough=.03;
    s.normal=normalize(N+turned(vec3(bow,0.)));
    return;
  }
  if(code==6.){shopPrint(s,floor(uv.y),vec2(uv.x-6.,fract(uv.y)));return;}
  if(code==12.){
    // Awning cloth: the colour of the part and cream by turns, from below with
    // the light that comes through, and what rain and soot leave on it.
    float tone=mod(floor(uv.y+.5),2.),grime=texture(turbulence,local.xz*vec2(1.3,.35)+seed*.13).r,weave=texture(turbulence,local.xy*31.+local.zz*29.).g;
    s.albedo=mix(base,vec3(.62,.58,.48),tone)*(.72+.3*grime)*(.9+.2*weave);
    s.albedo*=1.-.25*smoothstep(3.2,2.93,local.y);
    if(uv.y>1.5)s.emit=s.albedo*max(sun.y,0.)*.16;
    s.rough=.9;
    return;
  }
  // Lamps: bulbs and shades, neon in three colours, a screen, the face of a
  // letter, and a sign in the colour of the part.
  float dusk=max(climate.x,climate.y*.55);
  vec3 tone=uv.y<.5?vec3(1.,.74,.42):uv.y<1.5?vec3(1.,.09,.07):uv.y<2.5?vec3(.08,.62,1.):uv.y<3.5?vec3(.2,1.,.35):uv.y<4.5?vec3(.16,.3,.5):uv.y<5.5?vec3(1.,.86,.62):base;
  s.albedo=tone*.3;
  s.emit=tone*(uv.y>5.5?mix(.8,1.5,dusk):uv.y>4.5?mix(.35,1.6,dusk):uv.y>3.5?.55+.45*sin(local.x*9.+local.y*7.+time*.6):mix(2.4,5.,dusk))*shopPower();
  s.rough=.3;
}
// Runs on every finish of the models: the lamps of the shop, and no weather or
// sky in its room.
void shopLight(inout Surface s){
  if(seed<0.)return;   // a sign that hangs outside, with a frame of its own
  bool inside=mod(seed,2.)>.5;
  if(inside&&ign(gl_FragCoord.xy,frameIndex)<shopOpen())discard;
  float depth=smoothstep(-.08,-.3,local.z);
  if(depth<=0.)return;
  vec3 n=inPart(s.normal),sum=vec3(.2);
  for(int i=0;i<3;i++){
    vec3 to=vec3(-.8+1.35*float(i),2.75,-1.)-local;
    float d=dot(to,to);
    sum+=(.25+.75*max(dot(n,to)/sqrt(d),0.))*vec3(1.05,.78,.47)/(.5+.55*d);
  }
  s.emit+=s.albedo*mix(1.,.55,s.metal)*sum*.95*depth*shopPower()*(.35+.65*s.ao);
  s.ao*=mix(1.,.3,depth);
  if(depth>.5&&s.kind==0)s.kind=6;
}
`
