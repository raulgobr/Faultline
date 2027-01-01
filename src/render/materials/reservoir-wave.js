import {BACK,END,HOLD,LOW,RISE,STEEP,TAIL,TOE} from '../../game/reservoir-front.js'

// The front of the wave below a broken Stillwater Dam, see game/reservoir-front.js.
// Every point knows when it gets there; its height, its curl and its foam follow from
// the seconds since.
const f=v=>v.toFixed(4)
export const waveShapeGLSL=`
uniform sampler2D frontMap;   // seconds of its arrival, height of its crest, its way
uniform vec4 waveState;       // seconds since the wall broke, how far the valley has drained
float soft(vec2 p){
  vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);
  return mix(mix(hash12(i),hash12(i+vec2(1.,0.)),q.x),mix(hash12(i+vec2(0.,1.)),hash12(i+vec2(1.,1.)),q.x),q.y);
}
float crestLeft(float tau){
  float x=max(0.,tau-${f(HOLD)})/${f(BACK)};
  return exp(-x*sqrt(x+.25));
}
// Its level over a place, and in \`tau\` the seconds since the front was there.
float waveLevel(vec2 p,vec2 st,float ground,out float tau,out vec4 front){
  front=texture(frontMap,st);
  float t=waveState.x;
  // Tongues run ahead and bays stay behind: no front is a line drawn with a compass.
  float torn=(soft(p*.050+3.)-.5)*1.35+(soft(p*.16+t*.12)-.5)*.62+(soft(p*.47-t*.5)-.5)*.24;
  tau=t-front.x+torn*clamp(t*.25,0.,1.);
  if(t<0.||front.x>900.||tau<=0.)return -50.;
  float foot=max(ground,-3.6),high=front.y*(.84+.30*soft(p*.043+17.-t*.05)),left=crestLeft(tau);
  float tail=mix(${f(LOW)},front.y,${f(TAIL)}),top=mix(mix(tail,high,left),${f(END)},waveState.y);
  // Behind the front the water still boils, later it only rocks.
  float rough=.07+.62*left*smoothstep(.3,1.6,tau),lip=left*smoothstep(.3,.6,tau);
  top+=rough*(sin(dot(p,vec2(.52,.31))-t*2.1)+sin(dot(p,vec2(-.37,.66))-t*2.4+1.7)*.8+(soft(p*.42-t*.9)-.5)*1.7)*(1.-.8*waveState.y);
  top+=lip*((soft(p*.40+t*.9)-.5)*1.9+(soft(p*1.1-t*1.6)-.5)*.6);
  float toe=foot+mix(-.7,${f(TOE)}*(.35+1.2*soft(p*.8-t*1.5)),smoothstep(.2,1.6,high-foot))*smoothstep(0.,.16,tau);
  return mix(toe,top,smoothstep(${f(STEEP)},${f(RISE)},tau));
}
`
export const wavePartGLSL=`
vec3 streaks(vec2 q,float wide,float e){return vec3(lumps(q,wide),lumps(q+vec2(e,0.),wide),lumps(q+vec2(0.,e),wide));}
// The broken water of the front: streaks that run down its brown face, heaps of white
// that fall over the lip, and foam in the dirt at its foot.
void breaking(inout Surface s,float much,float foam,float age,vec2 way){
  vec2 p=w.xz,side=vec2(-way.y,way.x);
  float wide=length(dFdx(w))+length(dFdy(w)),t=waveState.x,face=1.-smoothstep(.52,.90,age);
  // Along the front the streaks are laid from two sides and mixed by where it looks:
  // in a frame that turns with it they would be combed like hair.
  float fall=w.y*.42+age*3.4-t*1.7,across=smoothstep(.25,.75,side.x*side.x);
  const float e=.12;
  float h=0.,hx=0.,hy=0.;
  if(face>.01){
    vec3 a=across>.01?streaks(vec2(p.x*1.5,fall),wide,e):vec3(0.),b=across<.99?streaks(vec2(p.y*1.5+40.,fall),wide,e):vec3(0.);
    a=mix(b,a,across)*face;
    h=a.x;hx=a.y;hy=a.z;
  }
  // Behind it lie heaps that tumble on the spot.
  if(face<.99){
    vec3 a=streaks(p*.92+t*vec2(.21,.34)+(vec2(noise2(p*.11+t*.13),noise2(p*.11+9.-t*.11))-.5)*9.,wide,e)*(1.-face);
    h+=a.x;hx+=a.y;hy+=a.z;
  }
  vec2 lean=vec2(h-hx,h-hy)/e*(.50/(1.+wide*1.8));
  vec3 up=normalize(cross(vec3(side.x,0.,side.y),s.normal));
  vec3 bumped=normalize(s.normal+vec3(side.x,0.,side.y)*lean.x+up*lean.y);
  float white=smoothstep(1.02-foam*.98,1.28-foam*.76,h+(.12+.22*(1.-face))*(noise2(p*.45+t)-.5));
  vec3 color=mix(mix(vec3(.034,.024,.014),vec3(.118,.083,.050),h),vec3(.60,.575,.52),white);
  color*=.46+.54*smoothstep(.05,.6,h);
  float on=smoothstep(.0,.32,much-.30*(1.-h));
  s.albedo=mix(s.albedo,color,on);
  s.normal=normalize(mix(s.normal,bumped,on));
  s.rough=mix(s.rough,mix(.15,.82,white),on);
  s.f0=mix(s.f0,.02,on);
  s.ao*=mix(1.,.50+.50*h,on);
  if(on>.5)s.kind=0;
}
`
