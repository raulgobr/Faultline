import {BEND,HIDE,JOINTS,KIND,POSED} from '../../game/sealife-models.js'

// Dolphins, a whale, seals, fish and water birds: src/game/sealife-models.js. The
// vertex stage bends their one mesh along the spine, and the colour of the part
// comes from a row of tones for each animal. What they are made of is WET_HIDE,
// FEATHER and HORN of finishes-nature.js. What they do to the water is here too.
export const SMALL_WAKES=16
const v3=(x,y,z)=>`vec3(${[x,y,z].map(v=>v.toFixed(3)).join(',')})`

// `pigment.a` carries the pose and `uv.x` says what moves the corner, see poseCode()
// and tools/models/sealife-kit.mjs. `local` stays as it was, so that a pattern
// stays on the skin.
export const livingGLSL=`
void living(){
  int kind=int(center.w);
  float code=pigment.a-${POSED}.;
  vec3 pose=vec3(floor(code/32768.),mod(floor(code/256.),128.),mod(code,256.))/vec3(127.,63.,127.)-1.;
  vec3 p=local,m=normal;
  if(kind<5){
    // Up and down like a whale, or from side to side like a seal and a fish.
    bool aside=kind>1;
    float l=dimensions.x,t=p.x/l,u=max(0.,.16-t),beat=pose.x*2.1;
    float bend=pose.z*${BEND.toFixed(3)};
    float a=-bend*t+(aside?0.:beat*u),rise=-l*(bend*t*t+(aside?0.:beat*u*u))*.5;
    float b=pose.y*1.5*t-(aside?beat*u:0.),shift=l*(pose.y*1.5*t*t+(aside?beat*u*u:0.))*.5;
    vec2 c=vec2(cos(a),sin(a)),d=vec2(cos(b),sin(b));
    p=vec3(p.x-c.y*p.y,rise+c.x*p.y,p.z);
    m=vec3(c.x*m.x-c.y*m.y,c.y*m.x+c.x*m.y,m.z);
    p=vec3(p.x-d.y*p.z,p.y,shift+d.x*p.z);
    m=vec3(d.x*m.x-d.y*m.z,m.y,d.y*m.x+d.x*m.z);
  }else if(st.x>1.9){
    // The neck bows from its foot, each piece of it a little further.
    float k=st.x-2.;
    vec2 foot=kind==8?vec2(${JOINTS.swan[3].toFixed(3)},${JOINTS.swan[4].toFixed(3)}):kind==9?vec2(${JOINTS.heron[3].toFixed(3)},${JOINTS.heron[4].toFixed(3)}):vec2(${JOINTS.duck[3].toFixed(3)},${JOINTS.duck[4].toFixed(3)});
    float a=-pose.x*1.9*k,b=pose.y*1.3*k*k;
    vec2 c=vec2(cos(a),sin(a)),d=vec2(cos(b),sin(b)),q=p.xy-foot;
    p.xy=foot+vec2(c.x*q.x-c.y*q.y,c.y*q.x+c.x*q.y);
    m.xy=vec2(c.x*m.x-c.y*m.y,c.y*m.x+c.x*m.y);
    q=vec2(p.x-foot.x,p.z);
    p.xz=vec2(foot.x,0.)+vec2(d.x*q.x-d.y*q.y,d.y*q.x+d.x*q.y);
    m.xz=vec2(d.x*m.x-d.y*m.z,d.y*m.x+d.x*m.z);
  }else if(st.x>.5){
    // A wing is stiff at the shoulder, and its hand follows further.
    vec3 joint=kind==8?${v3(...JOINTS.swan)}:kind==9?${v3(...JOINTS.heron)}:${v3(...JOINTS.duck)};
    float side=sign(p.z),out_=max(0.,abs(p.z)-joint.x),far=out_/joint.z;
    float mean=pose.z*(.72+.36*far),a=pose.z*(.72+.72*far),h=p.y-joint.y;
    p.y=joint.y+out_*sin(mean)+h*cos(a);
    p.z=side*(min(abs(p.z),joint.x)+out_*cos(mean)-h*sin(a));
    m.yz=vec2(cos(a)*m.y+sin(a)*side*m.z,cos(a)*m.z-sin(a)*side*m.y);
  }
  w=center.xyz+turn(p);
  n=turn(m);
}
`

// Eight tones for each animal, linear. See tools/models/sealife-fowl.mjs for birds;
// swimmers use the first three.
const tones=[
  [[.030,.037,.046],[.115,.132,.147],[.47,.455,.44]],
  [[.0135,.0155,.019],[.030,.034,.040],[.33,.33,.32]],
  [[.105,.097,.086],[.185,.173,.152],[.32,.295,.25]],
  [[.036,.042,.018],[.20,.165,.07],[.52,.49,.42]],
  [[.028,.05,.062],[.42,.46,.48],[.70,.70,.68]],
  [[.006,.052,.026],[.62,.61,.57],[.105,.042,.024],[.37,.355,.33],[.014,.014,.015],[.50,.36,.035],[.135,.112,.092],[.016,.05,.27]],
  [[.185,.130,.072],[.20,.142,.08],[.165,.10,.05],[.215,.140,.076],[.23,.165,.10],[.34,.15,.035],[.105,.068,.040],[.016,.05,.27]],
  [[.062,.038,.017],[.58,.40,.085],[.62,.44,.10],[.095,.058,.026],[.095,.058,.026],[.08,.075,.07],[.095,.058,.026],[.1,.06,.03]],
  [[.70,.665,.57],[.73,.715,.66],[.74,.735,.70],[.75,.745,.72],[.75,.745,.72],[.62,.175,.022],[.75,.745,.72],[.010,.010,.010]],
  [[.66,.66,.64],[.5,.51,.51],[.44,.45,.45],[.205,.225,.25],[.022,.024,.028],[.42,.27,.07],[.165,.185,.215],[.024,.026,.031]]
]
const flat=tones.flatMap(list=>Array.from({length:8},(_,i)=>list[Math.min(i,list.length-1)]))
export const hideGLSL=`
const vec3 hides[${flat.length}]=vec3[${flat.length}](${flat.map(c=>v3(...c)).join(',')});
vec3 hideTone(int kind,float t){
  t=clamp(t,0.,6.999);
  int i=int(t);
  return mix(hides[kind*8+i],hides[kind*8+i+1],smoothstep(.15,.85,t-float(i)));
}
float ownHide(){return floor(fract(seed)*16.)*.81;}
float dryHide(){return fract(fract(seed)*16.);}
// Back, flank and belly run into each other in clouds. Thin pale lines are rake
// marks that the others left with their teeth.
vec3 seaBeast(bool whale,float own,float px){
  vec4 cloud=speck(local*(whale?1.3:5.3)+own),blot=speck(local*(whale?6.1:31.)+own*3.);
  float tone=uv.y+(cloud.x-.5)*(whale?.34:.22)+(blot.x-.5)*(whale?.18:.05);
  vec3 c=hideTone(whale?1:0,tone)*(.86+.28*cloud.x);
  float line=grain3(vec3(local.x*2.3+own,(local.y+local.z*.6+local.x*.35)*(whale?21.:118.),own)).x;
  c=mix(c,vec3(.2,.21,.215),smoothstep(.80,.87,line)*smoothstep(.5,.7,cloud.x)*resolved(whale?.09:.016,px)*(whale?.4:.28));
  if(whale){
    // Barnacles sit where the water is slow.
    float crust=smoothstep(.70,.76,speck(local*23.+7.).x)*smoothstep(.56,.72,grain3(local*2.1+own).x)*step(1.5,abs(local.x));
    c=mix(c,vec3(.36,.345,.30),crust*.85*resolved(.05,px));
  }
  return c;
}
// Rings and blots on a silver coat, nearly black while it is wet.
vec3 sealCoat(float own,float px){
  vec4 ring=speck(local*19.+own*2.),blot=speck(local*43.+own);
  float spot=smoothstep(.52,.60,ring.x)*(1.-smoothstep(.3,1.5,uv.y)*.75),core=smoothstep(.68,.74,ring.x);
  vec3 c=mix(hideTone(2,uv.y+(ring.x-.5)*.5),vec3(.022,.0205,.019),spot*(1.-.55*core)*.85);
  return mix(c,vec3(.030,.028,.026),smoothstep(.66,.72,blot.x)*.5)*mix(.42,1.25,dryHide());
}
vec3 fishSide(int kind,float own,float px){
  vec2 q=vec2(local.x/.0062,atan(local.y,abs(local.z)+.012)*9.);
  q.y+=.5*mod(floor(q.x),2.);
  vec2 c=vec2(fract(q.x),fract(q.y)-.5);
  float rim=smoothstep(.62,.95,length(vec2(1.-c.x,c.y*1.25)));
  vec3 tone=hideTone(kind,uv.y)*(1.-.4*rim*resolved(.0062,px));
  if(kind>3)return tone;
  tone=mix(tone,vec3(.012),smoothstep(.70,.74,speck(local*61.+own*5.).x)*(1.-smoothstep(.9,1.5,uv.y))*resolved(.012,px));
  return mix(tone,vec3(.36,.05,.02),smoothstep(.72,.76,speck(local*47.+own+9.).x)*smoothstep(.6,.9,uv.y)*smoothstep(1.5,1.2,uv.y)*.8);
}
vec3 plumage(int kind,float own,float px){
  float tone=uv.y;
  vec3 c=hideTone(kind,tone);
  if(kind==6){
    // The hen: every feather dark in the middle and buff along its edge, streaks on
    // her head.
    vec2 q=vec2(local.x,atan(local.y-.03,abs(local.z)+.004)*.075)/.0225;
    q.y+=.5*mod(floor(q.x),2.);
    vec2 f=vec2(1.-fract(q.x),(fract(q.y)-.5)*1.6);
    float heart=1.-smoothstep(.34,.6,length(f)),near=resolved(.022,px);
    if(uv.x<1.9)c*=mix(1.,mix(1.35,.36,heart*(.7+.6*hash12(floor(q)+own))),near*step(tone,6.4));
    else c*=mix(1.,.5+grain3(vec3(local.x*60.,local.y*260.,local.z*260.)).x,.8*resolved(.004,px));
  }else if(kind==5&&tone>2.4&&tone<3.5)
    // Fine wavy lines on the flanks of the drake.
    c*=mix(.92,.62+.25*(1.+sin(local.x*1500.+sin(local.z*170.+local.y*190.)*2.2)),resolved(.0042,px));
  else if(kind==5&&tone<.5)
    // Bottle green that turns to violet where one looks along it.
    c=mix(vec3(.004,.072,.030),vec3(.014,.022,.085),smoothstep(.35,.85,1.-clamp(dot(N,V),0.,1.)));
  // The mirror of a wing has a white bar on both sides.
  if(kind<7)c=mix(c,vec3(.62),smoothstep(6.45,6.62,tone)*(1.-smoothstep(6.7,6.85,tone))*.85);
  return c;
}
// The colour of the part of an animal of the water, corner by corner. Its row only
// says how light or dark this one is as a whole.
vec3 hideColour(){
  int kind=int(seed);
  float own=ownHide(),px=pixelSize();
  return kind<2?seaBeast(kind==1,own,px):kind==2?sealCoat(own,px):kind<5?fishSide(kind,own,px):plumage(kind,own,px);
}
// FEATHER of a duck or a swan: small ones that lie close and point to the tail, so
// that only a hint of each edge is left. Their rows lie across way, which runs along the bird.
void closeFeathers(inout Surface s,vec3 own,vec3 q,vec3 way,vec3 aside,float cloud,float px){
  float wide=int(seed)==${KIND.SWAN}?.021:.0105;
  vec2 cell=vec2(q.x+q.y,-q.z)/vec2(wide,wide*1.6);
  cell.x+=.5*mod(floor(cell.y),2.);
  vec2 c=fract(cell)-.5;
  float seen=resolved(wide,px),rim=smoothstep(.24,.5,length(vec2(c.x,max(c.y+.12,0.))));
  float barb=(grain3(vec3(q.xy*900.,q.z*300.)).x-.5)*resolved(.003,px);
  s.albedo=own*(.92+.16*cloud)*(1.-.14*rim*seen)*(1.+barb*.5)*(1.+.1*(hash12(floor(cell))-.5)*seen);
  relief(s,(aside*c.x*.1-way*c.y*.14)*seen);
  s.rough-=.1*(1.-rim)*seen;
}
// WET_HIDE of these animals: water runs off a back that has just come up, and the
// coat of a seal dries on land.
void hideSkin(inout Surface s,vec3 own,float cloud,float blot,float px){
  int kind=int(seed);
  float wet=kind==2?1.-dryHide():1.,round_=atan(abs(local.z),-local.y);
  s.albedo=own;
  s.f0=.028;
  s.rough=mix(.86,.2+.1*blot,wet);
  if(kind==1){
    // Pleats from the chin to the navel.
    float groove=abs(fract(round_*8.6)-.5)*2.;
    float throat=smoothstep(1.62,1.34,round_)*smoothstep(-1.6,-.4,local.x)*smoothstep(6.4,5.9,local.x)*step(1.05,uv.y);
    float cut=(1.-smoothstep(0.,.34,groove))*throat*resolved(.26,px);
    s.albedo*=1.-.72*cut;
    s.ao*=1.-.5*cut;
  }else if(kind>2){
    s.f0=kind==4?.3:.12;
    s.rough=.2;
  }
  if(kind==2&&wet<.9){
    vec4 hair=grain3(vec3(local.x*90.,local.yz*620.));
    float near=resolved(.006,px)*(1.-wet);
    s.albedo*=1.+(hair.x-.5)*.5*near;
    relief(s,vec3(hair.y*.2,hair.zw)*.07*near);
  }
  if(wet<.05)return;
  vec4 film=grain3(vec3(local.x*9.+time*1.7,local.yz*46.)),bead=grain3(local*71.);
  relief(s,vec3(film.y*.2,film.zw)*.045*wet*resolved(.03,px)+bead.yzw*.016*wet*resolved(.02,px));
  s.rough=mix(s.rough,.12,wet*(.35+.5*film.x));
}
`
export const isHide=`id==${HIDE}.`

// What they leave on the water: the narrow V behind a duck, the wash over the back
// of a dolphin, and a shoal that glints below the surface.
export const smallWakesGLSL=`
uniform vec4 paddles[${SMALL_WAKES}];      // x, z, heading times speed
uniform vec2 paddleHulls[${SMALL_WAKES}];  // half the width in metres, strength
uniform int paddleCount;
uniform vec4 shoal;            // x, z, radius, how many of them show
float paddling(vec2 p,float wide,inout vec2 slope,inout float air,float froth){
  float foam=0.;
  for(int i=0;i<${SMALL_WAKES};i++){
    if(i>=paddleCount)break;
    vec4 b=paddles[i];
    vec2 q=p-b.xy,hull=paddleHulls[i];
    float r=hull.x;
    if(dot(q,q)>sq(r*70.))continue;
    float speed=max(length(b.zw),.05);
    vec2 bow=b.zw/speed,left=vec2(-bow.y,bow.x);
    float d=r*1.6-dot(q,bow),side=dot(q,left),off=abs(side);
    if(d<-r*2.5||off>max(d,0.)*.42+r*4.)continue;
    vec2 outward=left*(side<0.?-1.:1.);
    float arm=off-r*.7-max(d,0.)*.29,spread=r*.55+max(d,0.)*.05,k=6.2832/(r*1.5+.13);
    float shown=hull.y*smoothstep(-r*2.5,r,d)*exp(-max(d,0.)/(r*24.))*exp(-wide*wide*9./(r+.05));
    slope+=(bow*.55+outward*.83)*(.42*shown*exp(-sq(arm/spread))*cos(arm*k));
    float inside=1.-smoothstep(.14,.29,off/max(d,.01));
    slope+=bow*(.11*shown*inside*cos(d*k*.72))*step(.0,d);
    // Something fast and heavy breaks the surface and leaves it white.
    float wash=exp(-sq(off/(r*(1.2+d*.05))))*smoothstep(-r*2.,0.,d)*exp(-max(d,0.)/(r*7.))*smoothstep(1.8,5.,speed)*hull.y;
    foam=max(foam,tornFoam(wash*.95,froth));
    air=max(air,wash*.8);
  }
  return foam;
}
// Hundreds of small fish that circle, dark from above. When one turns, its flank
// throws the light back.
void fishBelow(inout Surface s,vec2 p,float foam){
  vec2 q=p-shoal.xy;
  float r=length(q);
  if(shoal.w<=0.||r>shoal.z)return;
  float ring=r/.34,row=floor(ring),around=atan(q.y,q.x),pace=(.55+.3*hash12(vec2(row,3.)))/max(r,.6);
  float many=max(3.,floor(6.2832*r/.62)),turn_=(around/6.2832+.5)*many+time*pace*many/6.2832;
  float cell=mod(floor(turn_),many),h=hash12(vec2(cell,row)),h2=hash12(vec2(row,cell+7.));
  vec2 c=vec2(fract(turn_)-.5+(h-.5)*.4,(fract(ring)-.5+(h2-.5)*.4)*.55);
  c.y+=.05*sin(c.x*9.+time*(9.+5.*h)+h*40.);
  float body=1.-smoothstep(.45,1.,length(c*vec2(3.1,14.))),there=step(h2,.85)*(1.-smoothstep(shoal.z*.55,shoal.z*.98,r+2.*(h-.5)))*shoal.w*(1.-foam);
  // A shiver runs through the school: one after the other shows its side.
  float flash=pow(max(0.,sin(time*1.9+around*3.+row*.35+h*1.6)),14.);
  s.albedo=mix(s.albedo,vec3(.006,.012,.011),body*there*.8);
  s.albedo+=vec3(.42,.47,.46)*body*there*flash;
  if(body*there*flash>.25)s.rough=min(s.rough,.3);
}
`
// Hands the wakes over, once per picture: `arena.sealife` keeps them.
const none={paddles:new Float32Array(SMALL_WAKES*4),hulls:new Float32Array(SMALL_WAKES*2),count:0,shoal:new Float32Array(4)}
export function setSmallWakes(program,arena){
  const {paddles,hulls,count,shoal}=arena?.sealife?.wakes??none
  program.set('paddleCount',count).set('shoal',shoal)
  if(count)program.set('paddles',paddles).set('paddleHulls',hulls)
}
