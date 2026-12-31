import {frameBlock,mathGLSL,surfaceGLSL} from '../glsl.js'
import {noiseGLSL} from './common.js'
import {shoreGLSL,waterBodyGLSL} from './water.js'
import {APPEARS,BACK,CREST,FAR,FAST,HOLD,NEAR,PAST,RISE,SPEED,STEEP,TOE,arrivalAlong} from '../../game/flood-wave.js'

// The flooded city, see game/flood-wave.js. One sheet of water that is bent in
// the vertex stage: every point knows when the front got there, and all the
// rest follows from the time since then. It takes the place of the harbour as
// long as the flood lasts, so there is no seam where the sea meets the street.
export const PATCH=16
const f=v=>v.toFixed(4)

const shape=`
uniform sampler2D floodMap;   // seconds behind the plain wave, its height, land
uniform vec4 floodArea;       // west and north edge, metres to texture
uniform vec4 floodCourse;     // the way it runs, its beginning, the clock
uniform vec4 floodState;      // sea level before the front, swell, wetness left, level after it
uniform vec4 floodDrift;      // metres that foam has drifted, twice, and the share of the second

float arrivalAlong(float s){
  return s<${f(-NEAR)}?${f(APPEARS)}+(s+${f(FAR)})/${f(FAST)}:
    s<${f(PAST)}?${f(arrivalAlong(-NEAR))}+(s+${f(NEAR)})/${f(SPEED)}:${f(arrivalAlong(PAST))}+(s-${f(PAST)})/${f(FAST)};
}
float crestLeft(float tau){
  float x=max(0.,tau-${f(HOLD)})/${f(BACK)};
  return exp(-x*sqrt(x+.25));
}
float soft(vec2 p){
  vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);
  return mix(mix(hash12(i),hash12(i+vec2(1.,0.)),q.x),mix(hash12(i+vec2(0.,1.)),hash12(i+vec2(1.,1.)),q.x),q.y);
}
`
export const floodVertex=frameBlock+mathGLSL+shoreGLSL+shape+`
layout(location=0) in vec2 grid;   // 0 to ${PATCH} on both sides
layout(location=1) in vec4 patchAt; // corner, distance between two points, metres at which it is as coarse as the next
out vec3 w;
out vec2 bend;      // slope of the large shape
out vec4 state;     // seconds since the front, height, land, foam on the lip

// Seconds since the front, height factor, land, and the level that follows.
vec4 water(vec2 p,out float level){
  vec4 map=texture(floodMap,(p-floodArea.xy)*floodArea.zw);
  float s=dot(p,floodCourse.xy)-floodCourse.z,t=floodCourse.w;
  // No front is a straight line.
  float torn=(soft(p*.085+3.)-.5)*.62+(soft(p*.31-t*.4)-.5)*.24;
  float tau=t-arrivalAlong(s)-map.r+torn*min(1.,t*.1);
  level=floodState.x;
  if(tau>0.){
    float deep=.85+.98*min(map.g,1.15)+.3*sin(.21*t-.012*s)+.17*sin(.47*t-.027*s+1.3),left=crestLeft(tau);
    float top=deep+(${f(CREST)}*map.g-deep)*left;
    // Behind the front the water is still boiling, later it only rocks.
    float rough=.10+.55*left*smoothstep(.3,1.6,tau),lip=left*smoothstep(.3,.6,tau);
    top+=rough*(sin(dot(p,vec2(.52,.31))-t*2.1)+sin(dot(p,vec2(-.37,.66))-t*2.4+1.7)*.8+(soft(p*.42-t*.9)-.5)*1.5);
    top+=lip*((soft(p*.40+t*.9)-.5)*1.5+(soft(p*1.1-t*1.6)-.5)*.45);
    float base=level*(1.-map.b*smoothstep(0.,.05,tau))+${f(TOE)}*(.5+1.1*soft(p*.8-t*1.5))*map.b*smoothstep(0.,.16,tau);
    level=base+(top*floodState.y-base)*smoothstep(${f(STEEP)}*map.b,${f(RISE)},tau);
  }
  level=level*floodState.z+floodState.w;
  return vec4(tau,map.gb,0.);
}
void main(){
  float step_=patchAt.z;
  vec2 p=patchAt.xy+grid*step_;
  // Between two rings the finer one turns into the coarser one.
  float far=length(vec3(p.x,0.,p.y)-eye),blend=clamp((far-patchAt.w*.82)/(patchAt.w*.18),0.,1.);
  p-=mod(grid,2.)*step_*blend;
  float level,east,south,e=max(.6,step_*.75);
  state=water(p,level);
  vec4 a=water(p+vec2(e,0.),east),b=water(p+vec2(0.,e),south);
  bend=clamp(vec2(east-level,south-level)/e,-1.6,1.6);
  w=vec3(p.x,level,p.y);
  float tau=state.x;
  if(tau>0.&&tau<3.){
    // The crest runs ahead of its foot and curls over, more here, less there.
    // The torn edge must not turn it round, so the course has the last word.
    vec2 way=normalize(floodCourse.xy*.09+clamp(vec2(tau-a.x,tau-b.x)/e,-.08,.08));
    float over=smoothstep(.36,.68,tau)*(1.-smoothstep(.74,2.1,tau)),share=.55+.75*soft(p*.13+7.);
    float lift=clamp(state.y*floodState.y,0.,1.2)*floodState.z;
    w.xz+=way*(3.7*over*share*lift);
    w.y-=.9*lift*smoothstep(.46,.64,tau)*(1.-smoothstep(.64,.90,tau))*share;
    state.w=over*lift;
  }else state.w=0.;
  // Where the sea draws back it leaves the bottom at the foot of the quays.
  if(tau<=0.||floodState.z<.02){
    float wall=wallDistance(shoreMap,p),bed=-3.92-2.9*smoothstep(0.,23.,wall)-.3*soft(p*.3);
    if(w.y<bed){w.y=bed;state.w=-1.;bend=vec2(0.);}
  }
  gl_Position=viewProj*vec4(w,1.);
}
`
export const floodFragment=frameBlock+mathGLSL+surfaceGLSL+shape+`
uniform sampler2D turbulence;
uniform sampler2D streetMap;  // distance to the nearest building
in vec3 w;
in vec2 bend;
in vec4 state;
vec3 V;
`+noiseGLSL+waterBodyGLSL+`
// What the sea leaves behind: wet silt with ripples and small pools.
void seaBed(inout Surface s){
  vec2 p=w.xz;
  float grain=noise2(p*1.7)*.5+noise2(p*6.3)*.3+noise2(p*19.)*.2,pool=smoothstep(.56,.66,noise2(p*.33)*.7+grain*.3);
  float rib=sin(dot(p,vec2(4.1,2.3))+3.*noise2(p*.6));
  s.albedo=mix(vec3(.052,.043,.030),vec3(.090,.074,.052),grain);
  s.normal=normalize(vec3(.10*rib*(1.-pool)+(grain-.5)*.25,1.,.06*rib*(1.-pool)));
  s.rough=mix(.42,.09,pool);
  s.f0=.03;
}
// Broken water: lumps of foam that tumble over each other, brown in between.
// Returns how high a place lies in it, from 0 to 1.
float lumps(vec2 q,float wide){
  vec4 a=texture(turbulence,q*.021),b=texture(turbulence,q*.057+a.xy*.05),c=texture(turbulence,q*.17+.37);
  float h=(1.-abs(2.*a.r-1.))*.42+(1.-abs(2.*b.g-1.))*.34*(1.-smoothstep(.5,2.,wide))+c.b*.30*(1.-smoothstep(.12,.7,wide));
  return clamp(h*1.25-.12,0.,1.);
}
void breaking(inout Surface s,float much,float foam,float age,vec2 way){
  vec2 p=w.xz,side=vec2(-way.y,way.x);
  // In the frame of the front, which carries it all along. Water climbs its
  // face and falls over the lip.
  float wide=length(dFdx(w))+length(dFdy(w)),t=floodCourse.w;
  // On the face it runs down in streaks, behind the lip it lies in heaps that
  // stay where they fell.
  float face=1.-smoothstep(.52,.88,age);
  vec2 q=vec2(dot(p,side)*1.7,w.y*.42+age*3.4-t*1.7),r=vec2(dot(p,side),dot(p,way))+t*vec2(.21,.34);
  const float e=.12;
  float h=0.,hx=0.,hy=0.;
  if(face>.01){
    h=face*lumps(q,wide);hx=face*lumps(q+vec2(e,0.),wide);hy=face*lumps(q+vec2(0.,e),wide);
  }
  if(face<.99){
    h+=(1.-face)*lumps(r,wide);hx+=(1.-face)*lumps(r+vec2(e,0.),wide);hy+=(1.-face)*lumps(r+vec2(0.,e),wide);
  }
  vec2 lean=vec2(h-hx,h-hy)/e*(.46/(1.+wide*1.8));
  vec3 up=normalize(cross(vec3(side.x,0.,side.y),s.normal));
  vec3 bumped=normalize(s.normal+vec3(side.x,0.,side.y)*lean.x+up*lean.y);
  float white=smoothstep(1.02-foam*.95,1.30-foam*.72,h+(.12+.22*(1.-face))*(noise2(p*.45+t)-.5));
  vec3 color=mix(mix(vec3(.036,.025,.015),vec3(.100,.069,.041),h),vec3(.34,.31,.255),white);
  color*=.50+.50*smoothstep(.05,.6,h);
  float on=smoothstep(.0,.32,much-.30*(1.-h));
  s.albedo=mix(s.albedo,color,on);
  s.normal=normalize(mix(s.normal,bumped,on));
  s.rough=mix(s.rough,mix(.15,.80,white),on);
  s.f0=mix(s.f0,.02,on);
  s.ao*=mix(1.,.55+.45*h,on);
  if(on>.5)s.kind=0;
}
void main(){
  vec3 toEye=eye-w;
  float dist=length(toEye);
  V=toEye/max(dist,1e-4);
  Surface s=Surface(vec3(.02),.1,0.,.02,vec3(0.,1.,0.),vec3(0.),1.,0);
  if(state.w<-.5)seaBed(s);
  else{
    float age=state.x,over=step(0.,age);
    vec2 p=w.xz,way=normalize(floodCourse.xy+1e-5);
    // What is left of the foam lies in rafts that drift with the current.
    float raft=mix(noise2((p-way*floodDrift.x)*.16),noise2((p-way*floodDrift.y)*.16+31.),floodDrift.z);
    float fresh=exp(-max(0.,age-1.)*.16);
    float churn=over*floodState.z*max(smoothstep(.60,.80,raft)*(.30+.22*fresh),fresh*(.34+.5*smoothstep(.30,.70,raft)));
    // Clean at sea, brown as soon as it has run over land.
    float mud=over*mix(.30,.97,state.z)*smoothstep(-3.7,-1.5,w.y);
    float wall=w.y>-.4?wallDistance(streetMap,p):wallDistance(shoreMap,p);
    waterBody(s,wall,bend,mud,churn,way*mix(floodDrift.x,floodDrift.y,step(.5,floodDrift.z)));
    float steep=smoothstep(.35,1.2,length(bend));
    s.f0*=1.-.7*steep;
    if(age>-.01&&age<9.){
      float much=over*max(max(state.w,1.-smoothstep(.62,1.0,age)),exp(-max(0.,age-.9)/2.1))*mix(.45,1.,state.z)*floodState.z;
      // White where it tumbles: at the foot, on the lip and right behind it.
      float foot=(1.-smoothstep(.14,.30,age))*.74,back=exp(-max(0.,age-.8)*.8)*smoothstep(.55,.75,age)*.42;
      if(much>.02)breaking(s,much,max(max(foot,back),max(state.w*state.w*.80,.22)*mix(.7,1.,state.z)),age,way);
    }
    if(!gl_FrontFacing)s.normal=-s.normal;
  }
  // Curvature inside a pixel becomes roughness, as for every surface.
  vec3 dx=dFdx(s.normal),dy=dFdy(s.normal);
  float a=s.rough*s.rough;
  s.rough=sqrt(sqrt(min(1.,a*a+min(.5*(dot(dx,dx)+dot(dy,dy)),.18))));
  writeSurface(s);
}
`
