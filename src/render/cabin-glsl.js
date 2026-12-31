import {FINISH as F} from '../game/finishes.js'
import {BODY,ROOM,WHEEL,RIDER} from '../game/cabin-parts.js'

// The picture of everything behind glass: people in the rooms of the towers,
// and the inside of cars with whoever drives them (game/cabin-parts.js).
//   color  RGB555, a room number and how solid it is: the facades read this
//   fine   the same colour in full, for the windows of cars. Alpha is glow
// Colours are shares of the light that falls on the pane from outside. The
// pane then has them as its own colour, so shadows and lamps of the street
// reach the seats without another shadow lookup.

// Linear colour and how much it mirrors, by finish. Darker than in the open:
// nothing in here gets light from all sides.
const looks={
  RUBBER:[.02,.02,.021,0],PLASTIC:[.034,.035,.038,.25],GLOSS_BLACK:[.012,.012,.014,.9],GAP:[.004,.004,.004,0],TYRE:[.02,.02,.02,0],
  CHROME:[.55,.56,.58,1],ALUMINIUM:[.42,.43,.45,.6],STEEL:[.33,.33,.34,.5],DARK_STEEL:[.09,.09,.095,.4],GALVANISED:[.36,.38,.4,.4],
  CLEAR:[.32,.38,.4,.8],RED_LENS:[.35,.01,.01,.6],AMBER_LENS:[.6,.2,.02,.6],SCREEN:[.03,.05,.07,.8],WINDOW:[.16,.19,.22,1],
  LEATHER:[.047,.043,.041,.4],CLOTH:[.09,.09,.095,0],CARPET:[.03,.03,.033,0],CANVAS:[.16,.15,.1,0],
  WHITE:[.74,.74,.72,.1],BLACK:[.017,.017,.018,.2],RED:[.5,.02,.016,.2],YELLOW:[.7,.42,.03,.1],ORANGE:[.65,.2,.03,.1],BLUE:[.03,.11,.34,.1],
  GREEN:[.035,.17,.07,.1],GREY:[.3,.305,.31,.05],CREAM:[.52,.49,.42,.0],SAND:[.42,.33,.2,0],WOOD:[.23,.12,.055,.5]
}
const count=1+Math.max(...Object.values(F)),row=Array.from({length:count},()=>[.2,.2,.2,0])
for(const [name,look] of Object.entries(looks))row[F[name]]=look
const number=x=>Number.isInteger(x)?x+'.':String(x)

// Where the glass is, in metres from the head of the driver. It is nearly the
// same in all cars, and in all vans and trucks.
export const cabinLightGLSL=`
const vec4 LOOKS[${count}]=vec4[${count}](${row.map(r=>'vec4('+r.map(number)+')').join()});
// Height of the belt, the header and the roof, and half the width.
const vec4 LOW_CAR=vec4(-.25,.13,.18,.72),TALL_CAB=vec4(-.46,.37,.5,.98);
// How much sun reaches the point p inside, s being the way to the sun in the
// frame of the car. It has to leave through glass, not through the roof or
// between the doors. Tall cabs have a wall behind the seats.
float sunThrough(vec3 p,vec3 s,vec4 cage,bool tall){
  float side=s.x>0.?cage.w:-cage.w,up=s.y>1e-3?(cage.z-p.y)/s.y:9.;
  float across=abs(s.x)>1e-3?max((side-p.x)/s.x,0.):9.,lean=tall?.75:1.75;
  // Windscreen and rear window lean: z grows with the height.
  float nose=s.z-lean*s.y,tail=s.z+1.1*s.y;
  float ahead=nose<-1e-3?max(((tall?-.62:-.36)+lean*(p.y-cage.y)-p.z)/nose,0.):9.;
  float behind=tail>1e-3?max(((tall?.45:1.02)-1.1*(p.y-cage.y)-p.z)/tail,0.):9.;
  float t=min(min(up,across),min(ahead,behind));
  vec3 q=p+s*t;
  float lit=smoothstep(cage.x-.015,cage.x+.02,q.y)*(1.-smoothstep(cage.y-.02,cage.y+.025,q.y));
  if(t==across)lit*=tall?1.-smoothstep(.12,.18,q.z):smoothstep(.03,.055,abs(q.z-.25))*smoothstep(.02,.05,abs(q.z-1.02));
  else if(t==ahead)lit*=1.-smoothstep(cage.w-.1,cage.w-.04,abs(q.x));
  else if(t==behind)lit*=tall?0.:1.-smoothstep(.62,.68,abs(q.x));
  return t==up?0.:lit;
}
// Sky and street through the windows all around, strongest next to them, and
// what the floor and the lining give back.
float windowLight(vec3 p,vec3 n,vec4 cage,bool tall){
  float below=max(cage.x-p.y,0.),near=1./(1.+below*below*5.);
  float left=max(-n.x*.94+n.y*.2,0.)/(1.+sq(p.x+cage.w)*1.6),right=max(n.x*.94+n.y*.2,0.)/(1.+sq(p.x-cage.w)*1.6);
  float front=max(-n.z*.8+n.y*.6,0.)/(1.+sq(p.z+.7)*.8),back=max(n.z*.9+n.y*.3,0.)/(1.+sq(p.z-1.4)*1.);
  return (.1+.34*(left+right)+.62*front+(tall?.04:.3)*back)*near*(tall?1.-.75*smoothstep(.5,1.,p.z):1.)+.05*max(-n.y,0.);
}
`
export const roomFragment=(frame,math,varyings)=>frame+math+varyings+cabinLightGLSL+`
uniform sampler2D drivers;
layout(location=0) out vec4 color;
layout(location=1) out vec4 fine;
vec3 unturned(vec3 p){return p+2.*cross(-spin.xyz,cross(-spin.xyz,p)+spin.w*p);}
vec3 dyed(vec3 dye,vec3 paint){return toLinear(min(dye*paint*2.,1.));}
// Bodies wear the pictures of the crowd. The coat is the colour of the part,
// the skin the number behind it.
vec4 body(int f){
  vec3 paint=texture(drivers,uv).rgb;
  if(f==0)return vec4(max(dyed(tint.rgb,paint),vec3(.012)),0.);
  if(f==${BODY.SKIN}){
    uint c=uint(abs(seed))-1u;
    vec3 dye=vec3(float(c>>16u&255u),float(c>>8u&255u),float(c&255u))/255.;
    return vec4(vec3(.03,.022,.018)+dyed(dye,paint)*vec3(.62,.6,.6),.12);
  }
  if(f==${BODY.HAIR})return vec4(max(dyed(mix(vec3(.16,.12,.1),vec3(.42,.3,.2),step(.6,fract(tint.a*.317))),paint),vec3(.008)),.15);
  // Jeans, dark cloth or khaki. A uniform is of one colour, see serviceCabin().
  if(f==${BODY.LEGS}){
    float taste=fract(tint.a*.618);
    vec3 cloth=tint.a>15999.?tint.rgb*.85:taste<.45?vec3(.17,.21,.3):taste<.8?vec3(.12,.12,.13):vec3(.38,.33,.25);
    return vec4(dyed(cloth,paint),0.);
  }
  if(f==${BODY.EYES}||f==${BODY.PAINTED})return vec4(toLinear(paint),f==${BODY.EYES}?.8:.05);
  return LOOKS[f];
}
vec3 inCabin(out float glow){
  int f=int(finishId+.5),kind=int(id+.5);
  vec4 look=kind==${RIDER}?body(f):LOOKS[f];
  if(kind==${ROOM}&&(f==0||f==${F.TINT})){
    // Cloth with a rib, or the panels below the dashboard in the same tone.
    float rib=f==0?.5+.5*sin(local.x*520.):.5,near=clamp(1.6-length(eye-w)*.4,0.,1.);
    look=vec4(toLinear(tint.rgb)*(1.-.35*near*rib),0.);
  }
  vec3 toEye=normalize(eye-w),N=normalize(n),shine=normalize(toEye+sun);
  if(dot(N,toEye)<0.)N=-N;
  vec3 p=local,m=unturned(N),s=unturned(sun);
  // Riders of tall cabs have a negative number for their skin.
  bool tall=kind==${RIDER}?seed<0.:size.y>2.6;
  vec4 cage=tall?TALL_CAB:LOW_CAR;
  if(kind==${RIDER})p.x-=tall?.5:.38;
  float open=mix(1.,cavity,.9),sky,sunny;
  if(kind==${WHEEL}){
    // It turns, so it cannot say which way the windows are.
    sky=.3+.3*max(N.y,0.);sunny=.5;
  }else{
    sky=windowLight(p,m,cage,tall);
    sunny=sunThrough(p+m*.012,s,cage,tall);
  }
  float beam=sunny*max(dot(N,sun),0.)*climate.w*step(0.,sun.y);
  vec3 c=look.rgb*(sky*open*1.55*vec3(.97,1.,1.04)+beam*1.75*mix(1.,open,.5)*vec3(1.05,1.,.9));
  // Glossy things show the bright windows and the sun as streaks.
  float edge=pow(1.-max(dot(N,toEye),0.),4.),band=smoothstep(.1,.5,m.y)*(1.-smoothstep(.5,.9,m.y))+.4*smoothstep(.5,.9,abs(m.x));
  c+=look.a*(.05+.5*edge)*open*(.12+.5*band)*sky*1.4;
  c+=look.a*sunny*climate.w*.8*pow(max(dot(N,shine),0.),60.)*open;
  glow=0.;
  if(f==${F.SCREEN}&&kind!=${RIDER}){
    // Rows of light writing over a dark ground.
    vec2 q=kind==${ROOM}?local.xy:local.yx;
    float line=step(.45,hash12(floor(q*vec2(90.,55.))))*step(.3,fract(q.y*55.));
    c+=mix(vec3(.02,.07,.13),vec3(.35,.5,.6),line*.6);
    glow=.55;
  }else if((f==${F.RED_LENS}||f==${F.AMBER_LENS})&&kind==${ROOM})glow=.35;
  // What a fire leaves.
  if(track>.5){c=vec3(.012,.011,.01)+luma(c)*.12;glow=0.;}
  return c;
}
void main(){
  uint room=uint(tint.a+.5);
  vec3 c;
  float solid=clamp(seed,0.,1.),glow=0.;
  fine=vec4(0.);
  if(room>=15000u){
    c=inCabin(glow);
    // Full precision for the panes of cars, as a display colour.
    fine=vec4(sqrt(clamp(c,0.,1.)),glow);
    c=fine.rgb;
  }else{
    vec3 normal=normalize(n),toEye=normalize(eye-w);
    float l=.56+.47*max(dot(normal,normalize(vec3(.32,.85,.37))),0.);
    float rim=pow(1.-abs(dot(normal,toEye)),3.);
    c=tint.rgb*(l*vec3(1.,.945,.902))+.106*rim*vec3(1.,.823,.653);
    c*=.81+.19*smoothstep(0.,.52,mod(w.y-.219,4.));
  }
  uvec3 low=uvec3((room>>8u)&7u,(room>>11u)&7u,uint(solid*7.+.5));
  uvec3 rgb=uvec3(clamp(c,0.,1.)*31.+.5)*8u+low;
  color=vec4(vec3(rgb),float(room&255u))/255.;
}
`
