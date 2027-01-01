import {BIRD,COAT,KINDS,SITS} from '../../game/birds-kinds.js'

// Birds. One instance is a whole bird: the vertex stage beats its wings, lets it
// walk and peck, and what each corner belongs to (the whole part of uv.x, see PART
// in tools/models/birds-wings.mjs) gives its colour. The finishes are those of all
// animals, see finishes-nature.js: FEATHER and HORN wear `base`, which a bird does
// not take from its tint. That holds how it moves, see birds-kinds.js.
const num=x=>Number.isInteger(x)?x+'.':String(x)
const table=(name,row)=>`const vec4 ${name}[${KINDS.length}]=vec4[${KINDS.length}](${KINDS.map(k=>`vec4(${row(k).map(num)})`).join(',')});`
const code=Object.fromEntries(KINDS.map((k,i)=>[k.name,i]))
export const isBird=`id==${BIRD}.`

export const wingBeat=`
${table('birdJoint',k=>k.joint)}
${table('birdBeat',k=>k.beat)}
${table('birdHold',k=>k.hold)}
${table('birdStand',k=>k.stand)}
${table('birdLegs',k=>k.legs)}
${table('birdPeck',k=>[...k.peck,0,0])}
void swing(inout vec2 p,inout vec2 q,vec2 at,float a){
  float c=cos(a),s=sin(a);
  mat2 r=mat2(c,s,-s,c);
  p=at+r*(p-at);
  q=r*q;
}
// The skin keeps its pattern: local and face stay as the bird was made.
void moveBird(){
  int k=int(mod(seed,${SITS}.));
  float part=floor(uv.x),along=fract(uv.x);
  vec3 m=position,o=normal;
  bool head=part==1.||part==2.;
  if(mod(floor(seed/${SITS}.),2.)>.5){
    vec4 stand=birdStand[k];
    float walk=tint.r,step=tint.g,down=tint.b;
    if(part==3.){
      // The foot stays level while the leg swings about the hip.
      float a=sin(walk+(m.x>0.?0.:${Math.PI}))*step,high=clamp(m.y/stand.x,0.,1.);
      m.z+=a*birdLegs[k].z*.5*(1.-high);
      m.y+=max(0.,cos(walk+(m.x>0.?0.:${Math.PI})))*step*birdLegs[k].z*.28*(1.-high);
    }else{
      float w=head?1.:part==0.?smoothstep(.50,.76,along):0.;
      if(w>0.){
        // A pigeon holds its head still in the world while the body walks on under it.
        swing(m.xz,o.xz,vec2(0.,stand.w-.02),(tint.a-.5)*2.6*w);
        m.z-=sin(walk*2.)*step*birdLegs[k].z*.22*w;
        swing(m.yz,o.yz,stand.zw,-down*birdPeck[k].y*w);
      }
      swing(m.yz,o.yz,stand.xy,-down*birdPeck[k].x);
      m.y+=abs(sin(walk))*step*.004;
    }
  }else{
    float beat=tint.g,up=cos(tint.r),fall=sin(tint.r),drawn=tint.b,brake=tint.a;
    vec4 joint=birdJoint[k],full=birdBeat[k],hold=birdHold[k];
    if(part>3.5&&part!=8.&&part<11.5){
      float side=m.x<0.?-1.:1.,span=hold.z;
      m.x*=side;o.x*=side;
      float far=clamp((m.x-joint.x)/(span-joint.x),0.,1.),hand=smoothstep(joint.z-.10*span,joint.z+.22*span,m.x);
      // On the way up the hand folds, so the wing hardly pushes the air down.
      float back=drawn*1.25+beat*full.z*max(0.,-fall);
      swing(m.yz,o.yz,vec2(joint.y,joint.w),-beat*full.w*fall*far);
      swing(m.xz,o.xz,joint.zw,back*hand);
      swing(m.xz,o.xz,vec2(joint.x,joint.w*.5),-back*.38*far+brake*.12*far);
      swing(m.xy,o.xy,joint.zy,(hold.y+beat*full.y*fall)*hand);
      swing(m.xy,o.xy,joint.xy,(hold.x+beat*full.x*(up+.12))*smoothstep(0.,joint.x*1.4,m.x));
      m.x*=side;o.x*=side;
    }else if(part==8.)m.x*=mix(.42,1.25,max(brake,.3*drawn));
    else if(part==3.){
      // The feet lie under the tail until they are needed.
      m.yz=mix(birdLegs[k].xy,m.yz,mix(.55,1.,brake));
      swing(m.yz,o.yz,birdLegs[k].xy,brake*2.05);
    }
    m.y-=beat*hold.w*up;
  }
  local=position*dimensions.xyz;
  w=center.xyz+turn(m*dimensions.xyz);
  n=turn(o);
}
`

// Colours are linear. t runs from the root of a feather to its tip, or along the body
// from the tail (0) over the breast (.5) and the neck (.6 to .8) to the beak (1).
export const plumageGLSL=`
${table('birdLegs',k=>k.legs)}
struct Vane{int kind,coat;float part,t,across,number;bool under;};
Vane vane(){
  Vane v;
  v.kind=int(mod(seed,${SITS}.));
  v.coat=int(floor(seed/${COAT}.));
  v.part=floor(uv.x);
  v.t=clamp((uv.x-v.part-.015)/.965,0.,1.);
  v.number=0.;
  v.across=uv.y;
  v.under=!gl_FrontFacing;
  if(v.part==4.)v.under=uv.y<0.;
  else if(v.part>4.5&&v.part!=9.&&v.part<10.5){v.number=floor((uv.y+1.5)/3.);v.across=uv.y-3.*v.number;}
  return v;
}
float band(float x,float from,float to,float soft){return smoothstep(from-soft,from+soft,x)*(1.-smoothstep(to-soft,to+soft,x));}
vec3 pigeonCoat(Vane v){
  vec3 grey=vec3(.158,.178,.212),dark=vec3(.022,.023,.028);
  float t=v.t,a=abs(v.across),patch_=grain3(local*vec3(23.,31.,17.)+float(v.coat)*7.).x;
  if(v.part==1.)return t<.24&&v.across>0.?vec3(.62,.60,.57):vec3(.050,.046,.050);
  if(v.part==2.)return vec3(.62,.15,.030);
  if(v.part==3.)return vec3(.29,.058,.052);
  vec3 c=grey;
  if(v.part==0.){
    c=mix(grey,vec3(.135,.120,.150),smoothstep(.40,.58,t)*smoothstep(.35,.7,a));
    c=mix(c,vec3(.062,.073,.092),smoothstep(.60,.70,t));
    c=mix(c,vec3(.64,.66,.68),band(t,-1.,.15,.03)*(1.-smoothstep(.36,.46,a)));
  }else if(v.under)c=vec3(.42,.44,.47);
  else if(v.part==5.)c=mix(grey*.85,dark*2.2,smoothstep(.0,.6,t));
  else if(v.part==6.)c=mix(grey,dark,band(t,.70,.93,.02));
  else if(v.part==7.)c=mix(grey*1.06,dark,band(t,.58,1.2,.03)*(1.-step(9.5,v.number)));
  else if(v.part==8.)c=mix(grey*.92,dark,band(t,.76,.93,.02));
  else if(v.part==9.){
    float s=t+.05*v.across;
    c=mix(grey*1.10,dark,max(band(s,.47,.55,.012),band(s,.69,.79,.012))*smoothstep(-.95,-.7,v.across)*(1.-smoothstep(.72,.9,v.across)));
  }else if(v.part==10.)c=mix(grey*.6,dark*1.6,smoothstep(.1,.5,t));
  else if(v.part==11.)c=mix(grey,dark*1.8,max(band(t,.0,.52,.02)*band(a,.70,.90,.05),smoothstep(.62,.95,t)));
  if(v.coat==1&&(v.part==4.||v.part==7.||v.part==9.)&&!v.under)c=mix(c,dark*1.5,step(.5,fract(floor(uv.x*37.)*.5+floor(uv.y*5.)*.5+patch_*.3))*.85);
  if(v.coat==2)c*=vec3(.24,.23,.24);
  if(v.coat==3)c=mix(c*vec3(1.1,.78,.62),vec3(.60,.59,.56),smoothstep(.44,.52,patch_));
  return c;
}
vec3 gullCoat(Vane v){
  vec3 white=vec3(.76,.76,.74),grey=vec3(.165,.190,.222),black=vec3(.018,.018,.020);
  float t=v.t,a=abs(v.across);
  bool young=v.coat==1;
  if(v.part==1.){
    vec3 beak=young?vec3(.06,.05,.045):vec3(.74,.44,.035);
    return !young&&v.across<0.&&t>.58&&t<.80?vec3(.55,.035,.02):beak;
  }
  if(v.part==2.)return young?vec3(.05,.03,.02):vec3(.72,.52,.10);
  if(v.part==3.)return young?vec3(.40,.27,.23):vec3(.62,.34,.31);
  vec3 c=white;
  if(v.part==0.)c=mix(white,grey,band(t,.10,.52,.03)*(1.-smoothstep(.26,.36,a)));
  else if(v.part==5.){
    float dip=smoothstep(4.5,9.,v.number),tip=smoothstep(mix(.86,.30,dip)-.02,mix(.86,.30,dip)+.02,t)*step(4.5,v.number);
    c=mix(v.under?white*.9:grey,white,(1.-step(4.5,v.number))*smoothstep(.80,.86,t));
    c=mix(c,black,tip);
    c=mix(c,white,step(6.5,v.number)*band(t,.88,.97,.01));
  }else if(v.part==6.)c=mix(v.under?white*.92:grey,white,smoothstep(.80,.85,t));
  else if(v.part==4.)c=v.under||a<.10?white:grey;
  else if(v.part==7.)c=grey;
  else if(v.part==9.)c=mix(grey,white,band(t,.66,.73,.012)*(1.-smoothstep(.3,.7,v.across)));
  else if(v.part==10.)c=mix(grey,black,smoothstep(.22,.30,t)),c=mix(c,white,band(t,.90,1.2,.01));
  else if(v.part==11.)c=v.under?white*.9:mix(mix(grey,white,smoothstep(.86,.93,a)*(1.-step(.52,t))),black,smoothstep(.78,.84,t));
  if(young){
    float spots=grain3(local*vec3(61.,71.,47.)).x;
    c=mix(vec3(.30,.235,.165),vec3(.095,.068,.045),smoothstep(.35,.62,spots))*mix(1.,1.5,step(.8,t)*step(v.part,.5));
    if(v.part==5.||v.part==10.||v.part==8.&&t>.55)c=vec3(.045,.036,.030);
  }
  return c;
}
vec3 songCoat(Vane v){
  float t=v.t,a=abs(v.across),streak=grain3(vec3(uv.x*4.,uv.y*13.,3.)).x;
  if(v.kind==${code.starling}){
    if(v.part==1.)return vec3(.60,.38,.045);
    if(v.part==2.)return vec3(.03,.02,.018);
    if(v.part==3.)return vec3(.30,.115,.075);
    vec3 c=v.part==0.||v.part==9.||v.part==4.&&!v.under?vec3(.016,.020,.020):vec3(.040,.034,.030);
    return v.part>4.5&&v.part!=9.?mix(c,vec3(.22,.15,.085),smoothstep(.72,.96,a)*.8):c;
  }
  if(v.kind==${code.swallow}){
    if(v.part>.5&&v.part<3.5)return vec3(.018,.014,.014);
    vec3 blue=vec3(.011,.018,.046),pale=vec3(.50,.42,.34);
    if(v.part!=0.)return v.under?(v.part==4.?pale*.8:vec3(.09,.08,.075)):blue;
    return mix(blue,mix(pale,vec3(.25,.055,.022),smoothstep(.72,.78,t)),smoothstep(.50,.58,a));
  }
  if(v.part==1.)return vec3(.055,.050,.050);
  if(v.part==2.)return vec3(.03,.02,.016);
  if(v.part==3.)return vec3(.30,.16,.11);
  vec3 brown=vec3(.205,.098,.045),buff=vec3(.40,.34,.27),black=vec3(.030,.022,.018),c;
  if(v.part==0.){
    c=mix(brown,buff,smoothstep(.40,.56,a));
    c=mix(c,black,smoothstep(.54,.68,streak)*(1.-smoothstep(.34,.44,a))*step(t,.62)*.85);
    float head=smoothstep(.74,.80,t);
    c=mix(c,mix(vec3(.185,.170,.155),mix(brown,vec3(.46,.43,.39),smoothstep(.42,.50,a)),smoothstep(.26,.34,a)),head);
    c=mix(c,black,smoothstep(.70,.78,a)*band(t,.62,.97,.02));
  }else if(v.under)c=vec3(.26,.22,.19);
  else c=mix(mix(brown,black,smoothstep(.35,.65,streak)*.8),buff*.9,smoothstep(.70,.95,a)*step(4.5,v.part)*.7);
  if(v.part==9.)c=mix(c,vec3(.62,.58,.52),band(t,.36,.41,.012));
  if(v.part==7.)c=mix(c,vec3(.62,.58,.52),smoothstep(.80,.9,t));
  return c;
}
vec3 gooseCoat(Vane v){
  vec3 brown=vec3(.140,.108,.079),pale=vec3(.37,.335,.29),dark=vec3(.052,.046,.042),white=vec3(.72,.70,.66);
  float t=v.t,a=abs(v.across);
  if(v.part==1.)return t>.90?vec3(.62,.55,.48):vec3(.74,.235,.045);
  if(v.part==2.)return vec3(.60,.20,.05);
  if(v.part==3.)return vec3(.66,.24,.13);
  if(v.part==0.){
    vec3 c=mix(brown,pale,smoothstep(.45,.85,a)*(1.-smoothstep(.50,.62,t))*.75);
    c=mix(c,white,1.-smoothstep(.10,.17,t+(a<.45?.06:0.)));
    // Furrows run down the neck.
    return c*(1.-.22*band(t,.60,.80,.03)*step(.5,fract(v.across*13.+t*3.)));
  }
  if(v.part==4.)return v.under?vec3(.26,.24,.22):mix(vec3(.42,.43,.43),brown*1.1,smoothstep(.35,.7,a));
  if(v.part==8.)return mix(dark*1.8,white,max(smoothstep(.86,.92,t),step(4.8,abs(v.number-5.5))*.9));
  if(v.part==7.)return mix(brown,pale,smoothstep(.84,.95,t));
  if(v.part==9.)return mix(vec3(.30,.27,.235),brown,smoothstep(.1,.5,t));
  if(v.part==11.)return v.under?vec3(.20,.18,.165):mix(mix(vec3(.40,.41,.41),brown,smoothstep(.3,.6,a)),dark,max(smoothstep(.7,.8,a)*(1.-step(.52,t)),smoothstep(.58,.70,t)));
  return v.under?vec3(.13,.12,.11):dark;
}
vec3 eagleCoat(Vane v){
  vec3 brown=vec3(.052,.031,.019),tawny=vec3(.125,.072,.034),gold=vec3(.28,.145,.046),dark=vec3(.026,.018,.013);
  float t=v.t,a=abs(v.across),spots=grain3(local*vec3(19.,23.,17.)).x;
  if(v.part==1.)return mix(vec3(.68,.42,.04),vec3(.035,.033,.036),smoothstep(.20,.34,t));
  if(v.part==2.)return vec3(.48,.22,.04);
  if(v.part==3.)return vec3(.66,.42,.045);
  if(v.part==0.)return mix(mix(brown,tawny,.5*smoothstep(.45,.7,spots)),gold,smoothstep(.60,.72,t)*(1.-smoothstep(.55,.85,a))*(1.-.5*smoothstep(.9,.97,t)));
  if(v.part==4.||v.part==7.||v.part==9.)return mix(brown,tawny,smoothstep(.35,.7,spots+.15*smoothstep(.2,.6,a)))*(v.under?.8:1.);
  if(v.part==8.)return mix(vec3(.17,.135,.10)*(1.-.4*step(.5,fract(t*7.))),dark,smoothstep(.66,.72,t));
  if(v.part==11.)return mix(mix(brown,tawny,.5*(1.-t)),dark,smoothstep(.6,.9,a));
  return mix(vec3(.135,.108,.085)*(1.-.35*step(.5,fract(t*9.))),dark,smoothstep(.30,.55,t));
}
vec3 plumage(){
  Vane v=vane();
  if(v.kind==${code.swarm})return vec3(.016,.017,.019);
  if(v.kind==${code.pigeon})return pigeonCoat(v);
  if(v.kind==${code.gull})return gullCoat(v);
  if(v.kind==${code.goose})return gooseCoat(v);
  if(v.kind==${code.eagle})return eagleCoat(v);
  if(v.kind==${code.crow})return v.part==1.||v.part==3.?vec3(.020,.019,.020):v.part==2.?vec3(.02,.014,.012):vec3(.0085,.0086,.0105);
  return songCoat(v);
}
// Small feathers lie over each other like tiles, tips to +y. In x how far inside its
// rim a spot lies, in y how deep it lies in the shade of the row above, z a number.
vec3 shingle(vec2 p){
  float row=floor(p.y),f=p.y-row,x=p.x+.5*mod(row,2.),d=fract(x)-.5,rim=1.-2.*d*d,deep=0.;
  if(f>rim){
    deep=1.-smoothstep(0.,.3,f-rim);
    row+=1.;f-=1.;x=p.x+.5*mod(row,2.);d=fract(x)-.5;rim=1.-2.*d*d;
  }
  return vec3(rim-f,deep,hash12(vec2(floor(x),row)+3.7));
}
void birdFeathers(inout Surface s,vec3 own,float cloud,float px){
  Vane v=vane();
  float wide=birdLegs[v.kind].w,facing=clamp(dot(V,N),0.,1.);
  bool single=v.part>4.5&&v.part!=9.&&v.part<10.5;
  s.albedo=own*(.92+.16*cloud);
  if(single){
    // A shaft and two vanes of barbs that slant towards the tip.
    float half_=wide*1.3,near=resolved(.0016,px),shaft=lineAA(abs(v.across)*half_,.00035+.05*wide,px);
    float barb=sin((v.t*24.*wide-abs(v.across)*half_*.8)*4200.);
    s.albedo*=(1.+.16*barb*near)*(.93+.14*hash12(vec2(v.number,v.part)));
    s.albedo=mix(s.albedo,mix(s.albedo*.45,vec3(.32,.29,.25),step(.12,luma(own))),shaft*.55*resolved(.004,px));
    // The neighbour covers the inner vane, and the short feathers cover the roots.
    s.ao*=mix(1.,.62,smoothstep(.35,1.,abs(v.across))*resolved(wide*2.,px))*mix(.68,1.,smoothstep(0.,.35,v.t));
    s.rough=.58;
  }else{
    vec2 at=v.part==0.?vec2(v.across*wide*13.,-v.t*wide*mix(34.,46.,smoothstep(.6,.8,v.t))):v.part==4.?vec2(v.t*wide*20.,abs(v.across)*wide*7.):vec2(v.across*wide*5.5,v.t*wide*24.);
    float fine=v.part==0.?mix(1.,1.9,smoothstep(.56,.80,v.t)):1.,seen=resolved(wide/fine,px);
    vec3 tile=shingle(at/wide*fine*vec2(1.,.85));
    float rim=1.-smoothstep(.04,.22,tile.x);
    s.albedo*=1.+(tile.z-.5)*.22*seen;
    s.ao*=1.-.42*tile.y*seen;
    float pale=v.kind==${code.goose}&&v.part!=0.?.75:v.kind==${code.goose}?.35*(1.-smoothstep(.55,.62,v.t)):v.kind==${code.gull}&&v.coat==1?.55:v.kind==${code.eagle}?.22:0.;
    s.albedo=mix(s.albedo,vec3(.46,.40,.32),rim*pale*mix(.35,1.,seen));
    s.albedo*=1.-.16*rim*seen*step(pale,.1);
    if(v.kind==${code.starling}){
      // Buff tips stand like stars on the dark coat.
      float star=(1.-smoothstep(.10,.30,tile.x))*step(.35,tile.z)*(v.part==0.?mix(1.,.55,smoothstep(.75,.85,v.t)):.7);
      s.albedo=mix(s.albedo,vec3(.42,.32,.19),star*mix(.18,.85,seen));
    }
    float barb=(grain3(vec3(uv.x*900.,uv.y*140.,1.)).x-.5)*resolved(.002,px);
    s.albedo*=1.+barb*.35;
    s.rough=.66;
  }
  // Colours that come from the build of a feather change with the way one looks.
  float shift=smoothstep(.25,.85,facing+.30*(cloud-.5));
  if(v.kind==${code.pigeon}&&v.part==0.){
    float neck=band(v.t,.57,.80,.035);
    s.albedo=mix(s.albedo,mix(vec3(.17,.045,.16),vec3(.030,.150,.085),shift),neck*.80);
    s.rough=mix(s.rough,.36,neck);s.f0=mix(s.f0,.13,neck);
  }else if(v.kind==${code.starling}&&(v.part==0.||v.part==9.||v.part==4.)){
    s.albedo+=mix(vec3(.035,.010,.040),vec3(.006,.036,.024),shift)*(1.-smoothstep(.12,.3,luma(s.albedo)));
    s.rough=.36;s.f0=.10;
  }else if(v.kind==${code.crow}){
    s.albedo+=mix(vec3(.002,.001,.006),vec3(.001,.002,.005),shift);
    s.rough=single?.44:.54;s.f0=.038;
  }
}
`
