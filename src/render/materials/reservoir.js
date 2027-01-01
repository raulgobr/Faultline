import {frameBlock,mathGLSL,surfaceGLSL} from '../glsl.js'
import {noiseGLSL} from './common.js'
import {waterBodyGLSL} from './water.js'
import {wavePartGLSL,waveShapeGLSL} from './reservoir-wave.js'
import {AXIS,RADIUS,SIDE,STEP} from '../../game/reservoir-plan.js'

// The lake behind Stillwater Dam, the brook below it and the wave when the wall is
// gone. One sheet over the whole valley that is bent in the vertex stage by the
// levels of game/reservoir-field.js and by the wave of game/reservoir-front.js. Where
// the ground is higher than the sheet the ground hides it, so the shore follows every
// stone. Once the valley has been flooded the sheet stays on the ground as mud where
// the water has gone.
const f=v=>v.toFixed(4)
const shared=`
uniform sampler2D levelNow,levelBefore; // level, foam and the way of the water, one texel per cell
uniform sampler2D floodedMap;           // deepest water that a place has seen
uniform vec4 lakeArea;                  // west and north edge, metres to texture
uniform vec4 lakeState;                 // share of the newer map, seconds, 1 once it has been flooded, level of the brook
uniform float sills[${2*SIDE+1}];         // the wall holds back what is lower than this
// The column of blocks that stands before a place seen from the middle of the arch.
int column(vec2 arch){return int(clamp(floor(atan(arch.x,-arch.y)/${STEP.toFixed(6)}+.5)+${SIDE}.,0.,${2*SIDE}.));}
`+waveShapeGLSL
export const reservoirVertex=frameBlock+mathGLSL+shared+`
layout(location=0) in vec2 grid;    // from 0 to 16 on both sides of a patch
layout(location=1) in vec4 patchAt; // corner, metres between two points, distance at which it is as coarse as the next
uniform highp sampler2D landMap;    // height and slope of the ground every 5 m, and how high soil lies on it
out vec3 w;
out vec2 bend;
out vec4 state;                     // foam, way of the water, depth
out vec4 wave;                      // seconds since the front, its height over the ground, how far it curls, 1 if it lies on top
out vec2 bank;
vec4 map(vec2 st){return mix(texture(levelBefore,st),texture(levelNow,st),lakeState.x);}
// Smooth over four cells, or the water would show the grid.
vec4 water(vec2 st){
  vec2 cell=lakeArea.zw*2.2;
  return map(st)*.4+(map(st+vec2(cell.x,0.))+map(st-vec2(cell.x,0.))+map(st+vec2(0.,cell.y))+map(st-vec2(0.,cell.y)))*.15;
}
// The same triangles as those of the ground.
vec4 land(vec2 p){
  ivec2 most=textureSize(landMap,0)-2;
  vec2 q=max((p-lakeArea.xy)/5.,vec2(0.));
  ivec2 i=min(ivec2(q),most);
  vec2 c=clamp(q-vec2(i),0.,1.);
  vec4 a=texelFetch(landMap,i,0),d=texelFetch(landMap,i+1,0);
  if(c.x>c.y){vec4 b=texelFetch(landMap,i+ivec2(1,0),0);return a+(b-a)*c.x+(d-b)*c.y;}
  vec4 b=texelFetch(landMap,i+ivec2(0,1),0);
  return a+(b-a)*c.y+(d-b)*c.x;
}
float rough(vec2 p,float air,float speed){
  float t=lakeState.y,much=air*min(1.,speed*.12);
  return much*((soft(p*.21-t*.7)-.5)*2.6+(soft(p*.53+t*1.1)-.5)*1.5);
}
// The level of everything at a place.
float surface(vec2 p,float ground,out vec4 here,out vec4 over,out vec4 front){
  vec2 st=(p-lakeArea.xy)*lakeArea.zw;
  float tau;
  here=water(st);
  // At the foot of the wall the map runs up to the lake behind it, as long as that stands.
  vec2 arch=p-vec2(${f(AXIS.x)},${f(AXIS.z)});
  float r=length(arch);
  if(lakeState.z<.5&&r<${f(RADIUS-1.2)}&&r>${f(RADIUS-30)}&&arch.y<0.&&sills[column(arch)]>20.)here.x=min(here.x,lakeState.w);
  float calm=here.x+rough(p,here.y,length(here.zw)),crest=waveLevel(p,st,ground,tau,front);
  over=vec4(tau,clamp((front.y-max(ground,-3.6))/10.,0.,1.3),0.,step(calm,crest));
  return max(calm,crest);
}
void main(){
  float step_=patchAt.z;
  vec2 p=patchAt.xy+grid*step_;
  // Between two rings the finer one turns into the coarser one.
  float far=length(vec3(p.x,0.,p.y)-eye*vec3(1.,.5,1.)),blend=clamp((far-patchAt.w*.82)/(patchAt.w*.18),0.,1.);
  p-=mod(grid,2.)*step_*blend;
  vec4 ground=land(p);
  float e=max(.6,step_*.75);
  vec4 here,there,over,a,b,front,other;
  float h=surface(p,ground.x,here,over,front);
  float east=surface(p+vec2(e,0.),ground.x,there,a,other),south=surface(p+vec2(0.,e),ground.x,there,b,other);
  bend=clamp(vec2(east-h,south-h)/e,-1.7,1.7);
  float tau=over.x;
  vec2 flow=here.zw;
  if(over.w>.5)flow=front.zw*mix(2.2,15.,crestLeft(max(0.,tau)))*(1.-.8*waveState.y);
  state=vec4(here.y,flow,h-ground.x);
  bank=ground.yz;
  w=vec3(p.x,h,p.y);
  if(over.w>.5&&tau<3.&&h>ground.x){
    // The crest runs ahead of its foot and curls over, more here, less there.
    vec2 way=normalize(front.zw+1e-4);
    float curl=smoothstep(.36,.68,tau)*(1.-smoothstep(.74,2.1,tau)),share=.50+.85*soft(p*.13+7.),lift=min(over.y,1.1);
    w.xz+=way*(4.2*curl*share*lift);
    w.y-=1.0*lift*smoothstep(.46,.64,tau)*(1.-smoothstep(.64,.90,tau))*share;
    over.z=curl*lift;
  }
  // As mud it lies on the ground, but only where there has been water. Elsewhere it stays
  // below: pixels that are thrown away in front of water leave square holes in it.
  if(lakeState.z>.5&&tau>.25&&texture(floodedMap,(p-lakeArea.xy)*lakeArea.zw).r>.06&&(h<ground.x+ground.w||here.y<-.7&&over.w<.5)){
    w.y=ground.x+ground.w+.05+length(vec3(p.x,ground.x,p.y)-eye)*.0007;
    state.w=min(state.w,-.01);
  }
  // The sea has its own water. This lies below it until the wave is higher.
  if(ground.x<-3.6&&h<-3.4)w.y=-4.4;
  wave=over;
  gl_Position=viewProj*vec4(w,1.);
}
`
export const reservoirFragment=frameBlock+mathGLSL+surfaceGLSL+shared+`
uniform sampler2D turbulence;
in vec3 w;
in vec2 bend;
in vec4 state;
in vec4 wave;
in vec2 bank;
vec3 V;
`+noiseGLSL+waterBodyGLSL+`
// A thing of a given half length and half width that lies in this square of the ground
// if its number says so: how much of it covers the place.
float lying(vec2 p,float size,vec2 half_,float share,out float id){
  vec2 cell=floor(p/size);
  id=hash12(cell+31.);
  if(id>share)return 0.;
  vec2 r=hash22(cell),q=p-(cell+.5+(r-.5)*.5)*size;
  float a=6.283*hash12(cell+7.),c=cos(a),n=sin(a);
  q=vec2(q.x*c+q.y*n,q.y*c-q.x*n);
  q.y+=.16*q.x*q.x/half_.x*(r.x-.5);
  vec2 d=abs(q)-half_*(.55+.45*r.y),soft_=vec2(.012)+length(fwidth(p))*.5;
  return smoothstep(soft_.x,-soft_.x,d.x)*smoothstep(soft_.y,-soft_.y,d.y)*min(1.,half_.y*2./soft_.y);
}
// What the lake leaves behind: dark silt, still wet, drawn out into streaks the way the
// water went, with puddles in the hollows, twigs and stones in it. Its edge is ragged
// and spattered.
bool silt(inout Surface s){
  vec2 p=w.xz,st=(p-lakeArea.xy)*lakeArea.zw;
  // On a cliff the pattern goes with the height too, and nearly all of it runs down.
  vec2 g=p+w.y*vec2(.83,.57);
  float steep=length(bank),seen=texture(floodedMap,st).r,torn=noise2(g*.55)*.5+noise2(g*1.9)*.3+noise2(g*7.)*.2;
  if(wave.x<.25||seen<.10+.9*torn+.5*(hash12(floor(g*5.))-.5)+9.*smoothstep(.55,1.5,steep))return false;
  float wide=length(fwidth(p)),grain=noise2(p*2.3)*.5+noise2(p*8.3)*.3+noise2(p*23.)*.2;
  // Streaks laid from two sides, mixed by where the water went.
  vec2 way=texture(frontMap,st).zw;
  float across=smoothstep(.3,.7,way.x*way.x/max(dot(way,way),1e-4));
  float drawn=mix(noise2(p*vec2(1.5,.15))*.6+noise2(p*vec2(4.3,.34)+9.)*.4,noise2(p*vec2(.15,1.5))*.6+noise2(p*vec2(.34,4.3)+9.)*.4,across);
  float low=noise2(p*.085+3.)*.55+noise2(p*.27)*.33+grain*.12,flat_=smoothstep(.15,.03,steep);
  float pool=smoothstep(.535,.575,low)*flat_,brim=smoothstep(.43,.535,low)*flat_*(1.-pool);
  vec2 down=bank/max(steep,1e-3);
  float runnel=sin(dot(p,vec2(-down.y,down.x))*2.6+4.*noise2(p*.4))*smoothstep(.05,.3,steep);
  vec3 mud=mix(vec3(.040,.030,.020),vec3(.104,.081,.056),clamp(grain*.55+drawn*.55-.06+.2*runnel,0.,1.));
  s.albedo=mix(mud*mix(1.,.62,brim),vec3(.030,.024,.016),pool);
  float still=1.-pool,near=1.-smoothstep(.05,.4,wide);
  s.normal=normalize(vec3(-bank.x+((grain-.5)*.42+(drawn-.5)*.30)*still+runnel*.10,1.,-bank.y+((torn-.5)*.42+(drawn-.5)*.30)*still));
  s.rough=mix(mix(.34+.30*grain,.20,brim),.045,pool);
  s.f0=.03;
  if(near>.01){
    float id,twig=lying(p,1.3,vec2(.42,.016),.62,id)*near,bough=lying(p+17.,4.1,vec2(1.25,.045),.5,id)*near,stone=lying(p+5.,.62,vec2(.07,.055),.45,id)*near;
    s.albedo=mix(s.albedo,mix(vec3(.055,.038,.024),vec3(.15,.115,.08),id*2.),max(twig,bough));
    s.albedo=mix(s.albedo,vec3(.105,.10,.092)*(.6+id),stone*(1.-pool*.5));
    s.rough=mix(s.rough,.62,max(max(twig,bough),stone));
  }
  return true;
}
float lumps(vec2 q,float wide){
  vec4 a=texture(turbulence,q*.021),b=texture(turbulence,q*.057+a.xy*.05),c=texture(turbulence,q*.17+.37);
  float h=(1.-abs(2.*a.r-1.))*.42+(1.-abs(2.*b.g-1.))*.34*(1.-smoothstep(.5,2.,wide))+c.b*.30*(1.-smoothstep(.12,.7,wide));
  return clamp(h*1.25-.12,0.,1.);
}
// Streaks laid from two sides, mixed by where the water goes.
float streaks(vec2 p,float across){
  return mix(noise2(p*vec2(1.3,.13))*.6+noise2(p*vec2(3.9,.36)+9.)*.4,noise2(p*vec2(.13,1.3))*.6+noise2(p*vec2(.36,3.9)+9.)*.4,across);
}
// White water: lumps that tumble along with it. The pattern moves with the flow, never
// farther than it can go in one turn, and two layers take turns.
void tumble(inout Surface s,float much,float wide,vec2 way,float speed){
  vec2 p=w.xz+vec2(w.y*.35,w.y*.6);
  float turn=lakeState.y/1.5,k=fract(turn),l=fract(turn+.5),run=speed*1.05;
  vec2 a=p-way*run*(k-.5)+hash22(vec2(floor(turn),3.))*40.,b=p-way*run*(l-.5)+hash22(vec2(floor(turn+.5),9.))*40.;
  float m=abs(2.*k-1.);
  const float e=.16;
  float h=mix(lumps(a,wide),lumps(b,wide),m),hx=mix(lumps(a+vec2(e,0.),wide),lumps(b+vec2(e,0.),wide),m),hy=mix(lumps(a+vec2(0.,e),wide),lumps(b+vec2(0.,e),wide),m);
  vec2 lift=vec2(h-hx,h-hy)/e*(.46/(1.+wide*1.6));
  // Foam is drawn out along the way of the water, or it would lie there like snow.
  float patches=noise2(p*.17-way*lakeState.y*.8)*.6+noise2(p*.43+lakeState.y*.5)*.4,across=smoothstep(.3,.7,way.x*way.x);
  patches=mix(patches,mix(streaks(a,across),streaks(b,across),m),.62);
  float white=smoothstep(1.15-much*.57,1.40-much*.50,h+.74*(patches-.44));
  vec3 color=mix(mix(vec3(.040,.034,.024),vec3(.118,.099,.070),h),vec3(.46,.45,.41),white)*(.50+.50*smoothstep(.05,.6,h));
  float on=smoothstep(.08,.40,much-.24*(1.-h));
  s.albedo=mix(s.albedo,color,on);
  s.normal=normalize(mix(s.normal,normalize(s.normal+vec3(lift.x,0.,lift.y)),on));
  s.rough=mix(s.rough,mix(.16,.82,white),on);
  s.ao*=mix(1.,.6+.4*h,on);
  if(on>.5)s.kind=0;
}
`+wavePartGLSL+`
void main(){
  vec3 toEye=eye-w;
  float dist=length(toEye);
  V=toEye/max(dist,1e-4);
  Surface s=Surface(vec3(.02),.1,0.,.02,vec3(0.,1.,0.),vec3(0.),1.,0);
  // Inside the wall and in the air behind it there is no water as long as it stands.
  vec2 arch=w.xz-vec2(${f(AXIS.x)},${f(AXIS.z)});
  float r=length(arch);
  if(r<${f(RADIUS-1.2)}&&r>${f(RADIUS-13)}&&arch.y<0.){
    if(w.y<sills[column(arch)]&&state.w>.05)discard;
  }
  float deep=state.x<-.7&&wave.w<.5?-1.:state.w,wide=length(dFdx(w))+length(dFdy(w));
  if(deep<0.){if(lakeState.z<.5||!silt(s))discard;}
  else{
    float speed=length(state.yz),foam=clamp(state.x,0.,1.);
    vec2 way=speed>.05?state.yz/speed:vec2(0.,1.);
    float turn=lakeState.y/9.,k=fract(turn),front=smoothstep(.3,.7,wave.w),muddy=lakeState.z*max(front*.96,mix(.55,.95,smoothstep(1.,7.,speed)));
    vec2 drift=way*min(speed,6.)*9.*(k<.5?k:k-1.);
    // Metres to the shore, from the depth: beaches of a lake are not steep.
    float shore=deep*mix(3.4,1.2,smoothstep(.3,1.,length(bank)));
    waterBody(s,shore+.35,bend,muddy,foam*.55,drift);
    // Snow water, clear and green-blue, not the silt of a harbour.
    if(s.kind==5)s.albedo=mix(s.albedo,vec3(.0062,.0300,.0315)*(.8+.5*noise2(w.xz*.02)),(1.-muddy)*.8);
    // Shallow water lets the ground through.
    s.albedo+=vec3(.040,.038,.026)*exp(-deep*1.5)*(1.-muddy);
    float steep=smoothstep(.25,1.1,length(bend)),much=clamp(foam*1.1+steep*.55*smoothstep(1.,5.,speed),0.,1.);
    if(much>.03)tumble(s,much,wide,way,min(speed,16.));
    s.f0*=1.-.6*steep;
    float age=wave.x;
    if(front>.02&&age>-.01&&age<14.){
      // White where it tumbles: at the foot, on the lip and right behind it.
      float churned=max(max(wave.z,1.-smoothstep(.62,1.,age)),exp(-max(0.,age-.9)/3.2))*front;
      float foot=(1.-smoothstep(.14,.32,age))*.80,back=exp(-max(0.,age-.8)*.45)*smoothstep(.55,.75,age)*.56;
      if(churned>.02)breaking(s,churned,max(max(foot,back),max(wave.z*.98,.24)),age,way);
    }
  }
  if(!gl_FrontFacing)s.normal=-s.normal;
  vec3 dx=dFdx(s.normal),dy=dFdy(s.normal);
  float a=s.rough*s.rough;
  s.rough=sqrt(sqrt(min(1.,a*a+min(.5*(dot(dx,dx)+dot(dy,dy)),.18))));
  writeSurface(s);
}
`
