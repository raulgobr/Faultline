import {frameBlock,lightBlock,mathGLSL} from './glsl.js'
import {environmentGLSL,cityLightGLSL,hazeGLSL} from './modules.js'
import {beamGLSL} from './light-beams.js'
import {lampFieldGLSL} from './lamp-field.js'
import {coverGLSL} from './rain-cover.js'

// Rain in the air and where it lands. Nothing is simulated: the number of a
// drop and the metres that the rain has fallen so far give its place, so ten
// thousand drops are one call. They go into an image of their own that is laid
// over the finished picture. The temporal filter would wash them out.

// Boxes around the camera that the drops come through again and again:
// metres, how many at full strength, millimetres wide, seconds of exposure.
export const RINGS=[[5,900,1.3,.018],[15,7200,2.6,.024],[42,15000,5.6,.032]]
export const DROPS=RINGS.reduce((sum,r)=>sum+r[1],0)
// Lattices of places on the ground: metres apart, places to each side.
export const LATTICES=[[.36,56],[1.05,64]]
export const SPLASHES=LATTICES.reduce((sum,[,n])=>sum+n*n,0)

const f=v=>Number.isInteger(v)?v+'.':String(v)
// Everything that a vertex needs to know how bright a drop at some place is.
export const rainLightGLSL=frameBlock+lightBlock+mathGLSL+environmentGLSL+cityLightGLSL+lampFieldGLSL+beamGLSL+coverGLSL+`
uniform vec4 rainfall;        // rain, gust, storm, light of a flash in the air
// What a drop shows: the light of everything around it, and above all of what
// stands behind it as seen from here. That is why rain shines around a lamp.
float throughDrop(float ahead){return .16+1.5*sq(sq(max(ahead,0.)));}
vec3 dropLight(vec3 p){
  vec3 c=cityIrradiance(p,vec3(0.,1.,0.))*.62+cityIrradiance(p,normalize(p-eye+vec3(0.,.4,0.)))*.5,way=normalize(p-eye);
  for(int i=0;i<lightCount.x;i++){
    vec3 d=lightPlace[i].xyz-p;
    float d2=dot(d,d),r=lightPlace[i].w;
    if(d2>r*r)continue;
    vec3 L=d*inversesqrt(max(d2,1e-4));
    // Head lamps and searchlights show the drops in their cone and no others.
    float seen=i<lightCount.z?1.:lightCone(i,L);
    if(seen>0.)c+=lightPower[i].rgb*(seen*sq(1.-sq(d2/(r*r)))/(d2+.6)*throughDrop(dot(way,L)));
  }
  if(hour.x>0.)for(int i=0;i<LAMPS_PER_CELL;i++){
    vec3 lamp,power;
    if(!lampNear(p,i,lamp,power))break;
    c+=power*(hour.x*throughDrop(dot(way,lamp)));
  }
  // A flash lights the drops as much as the street behind them.
  return c*(1.+1.9*rainfall.w)+vec3(.80,.88,1.08)*(.07*rainfall.w);
}
`
const across=`
  vec2 corner=vec2(gl_VertexID&1,gl_VertexID>>1);
`
export const readDepthGLSL=`
uniform sampler2D gDepthMap;
float roomBehind(){
  float d=texelFetch(gDepthMap,ivec2(gl_FragCoord.xy),0).r;
  return d>=1.?9e4:proj[3][2]/(proj[2][2]+d*2.-1.);
}
`

// --- drops in the air ---------------------------------------------------------------
export const dropVertex=rainLightGLSL+`
uniform vec3 fallen;          // metres that the rain has come so far
uniform vec3 rainWay,eyeWay;  // metres per second: the rain, the camera
flat out vec4 tint;
out vec2 at;
const vec4 rings[${RINGS.length}]=vec4[${RINGS.length}](${RINGS.map(r=>`vec4(${r.map(f).join()})`).join()});
void main(){
  gl_Position=vec4(2.,2.,2.,1.);
  at=vec2(0.);tint=vec4(0.);
  int id=gl_InstanceID,k=0;
  while(k<${RINGS.length-1}&&id>=int(rings[k].y)){id-=int(rings[k].y);k++;}
  vec4 ring=rings[k];
  vec2 a=hash22(vec2(float(id)*.731+float(k)*57.3,3.7)),b=hash22(vec2(11.9,float(id)*.517+float(k)*31.1));
  if(b.y>rainfall.x)return;
  // Large drops are faster than small ones. All of them pass the camera.
  float pace=mix(.84,1.16,fract(b.y*91.7));
  vec3 ahead=cross(upDir,rightDir),box=vec3(ring.x,ring.x*.8,ring.x),middle=eye+ahead*ring.x*.3;
  vec3 p=middle+mod(vec3(a,b.x)*box+fallen*pace-middle+.5*box,box)-.5*box;
  vec3 streak=(rainWay*pace-eyeWay)*ring.w;
  streak*=min(1.,ring.x*.16/max(length(streak),1e-3));
  vec3 head=p-eye,tail=head-streak;
  float near=dot(head,ahead),far=dot(tail,ahead);
  if(min(near,far)<.25)return;
  // Neither a ring nor its rim may show. Once a drop has faded out it
  // needs no roof lookup, projection or lighting.
  float d=length(head),edge=smoothstep(.62,.46,d/ring.x)*(k==0?smoothstep(.3,1.1,d):smoothstep(.16,.34,d/ring.x));
  if(edge<=0.||underCover(p)>.06)return;
  vec2 lens=vec2(tanX,tanY);
  vec2 q0=vec2(dot(head,rightDir),dot(head,upDir))/(near*lens),q1=vec2(dot(tail,rightDir),dot(tail,upDir))/(far*lens);
  // Thinner than a pixel a drop gets fainter instead of falling apart.
  float pixel=2.*tanY*screen.w*near,wide=ring.z*.001,drawn=max(wide,pixel*1.15);
  vec2 size=screen.xy*.5,way=(q1-q0)*size;
  float len=length(way);
  way=len>1e-4?way/len:vec2(0.,1.);
  // One drop seen from its end is a dot, not a line.
  float body=max(len,drawn/pixel);
${across}
  vec2 q=mix(q0*size,q0*size+way*body,corner.y)+vec2(-way.y,way.x)*(corner.x-.5)*2.*drawn/pixel;
  at=vec2(corner.x*2.-1.,corner.y);
  float strong=wide/drawn*edge*mix(.5,.85,fract(b.y*37.1))*(1.-.45*visor);
  tint=vec4(dropLight(p)*strong,strong*.62);
  float w=mix(near,far,corner.y);
  gl_Position=vec4(q/size*w,0.,w);
}`
export const dropFragment=frameBlock+readDepthGLSL+`
flat in vec4 tint;
in vec2 at;
out vec4 color;
void main(){
  float solid=(1.-at.x*at.x)*smoothstep(0.,.2,at.y)*smoothstep(1.,.45,at.y);
  color=tint*(solid*clamp((roomBehind()-1./gl_FragCoord.w)*9.,0.,1.));
}`

// --- splashes -------------------------------------------------------------------------
export const splashVertex=rainLightGLSL+`
uniform sampler2D gDepthMap;
uniform vec2 foot;            // street under the camera as the rain falls
uniform float now;
flat out vec4 tint;
flat out vec4 burst;          // age 0..1, seed, how flat the ground lies to the eye, pixel
out vec2 at;
const float LIFE=.17;
void main(){
  gl_Position=vec4(2.,2.,2.,1.);
  at=vec2(0.);tint=burst=vec4(0.);
  int id=gl_InstanceID;
  bool close=id<${LATTICES[0][1]**2};
  if(!close)id-=${LATTICES[0][1]**2};
  float cell=close?${f(LATTICES[0][0])}:${f(LATTICES[1][0])};
  int n=close?${LATTICES[0][1]}:${LATTICES[1][1]};
  vec2 g=floor(foot/cell)+vec2(id%n,id/n)-float(n/2);
  // Every place has its own clock. Each beat may bring a drop, somewhere else.
  float clock=now/LIFE+hash12(mod(g,512.))*7.,beat=mod(floor(clock),4096.),age=fract(clock);
  vec2 h=hash22(mod(g,512.)+beat*vec2(.37,.91));
  if(hash12(h*517.3+beat*.13)>rainfall.x*1.02)return;
  vec4 hit=landing((g+h)*cell);
  if(hit.a==0.)return;
  vec3 p=hit.xyz-eye,ahead=cross(upDir,rightDir);
  float deep=dot(p,ahead),d=length(p),reach=cell*float(n)*.5;
  if(deep<.3)return;
  float strong=smoothstep(reach,reach*.7,d)*(close?1.:smoothstep(${f(LATTICES[0][0]*LATTICES[0][1]*.32)},${f(LATTICES[0][0]*LATTICES[0][1]*.5)},d));
  if(strong<=0.)return;
  // The view from above is a moment old. Where a car has left meanwhile, nothing
  // but air is at the height of its roof: there the picture is much deeper.
  vec2 seen=vec2(dot(p,rightDir)/tanX,dot(p,upDir)/tanY)/deep*.5+.5;
  float behind=texelFetch(gDepthMap,ivec2(clamp(seen,0.,.9999)*screen.xy),0).r;
  behind=behind>=1.?9e4:proj[3][2]/(proj[2][2]+behind*2.-1.);
  if(all(lessThan(abs(seen-.5),vec2(.5)))&&abs(behind-deep)>.25+deep*.05)return;
  float pixel=2.*tanY*screen.w*deep,size=mix(.028,.075,h.x*h.x)*(close?1.:1.4),drawn=max(size,pixel*1.4);
${across}
  at=corner*2.-1.;
  vec3 q=p+(rightDir*at.x+upDir*at.y)*drawn+vec3(0.,.004,0.);
  burst=vec4(age,h.y,clamp(-p.y/d,.12,1.),pixel/drawn);
  strong*=min(1.,size/drawn)*(1.-.5*visor)*(close?1.:.75);
  tint=vec4(dropLight(hit.xyz+vec3(0.,.1,0.))*strong*.55,strong*.36);
  gl_Position=vec4(vec2(dot(q,rightDir)/tanX,dot(q,upDir)/tanY),0.,max(dot(q,ahead),.05));
}`
export const splashFragment=frameBlock+mathGLSL+readDepthGLSL+`
flat in vec4 tint;
flat in vec4 burst;
in vec2 at;
out vec4 color;
void main(){
  // A faint ring runs outwards on the ground. Beads leave it on flat curves of
  // their own, no two splashes alike, and a breath of mist stands in the middle.
  float t=burst.x,flatly=burst.z,up=sqrt(1.-flatly*flatly),r=.15+.75*sqrt(t);
  float solid=.34*(1.-t)*smoothstep(.14+burst.w,.0,abs(length(vec2(at.x,at.y/flatly))-r));
  solid+=.3*(1.-t)*(1.-t)*smoothstep(.42,.0,length(at-vec2(0.,.12*up)));
  for(int i=0;i<5;i++){
    vec2 a=hash22(vec2(burst.y*91.+float(i)*7.3,burst.y*17.+float(i)*3.1)),b=hash22(a*37.+3.);
    float turn=6.2831853*(float(i)+a.x)/5.,out_=(.35+.6*a.y)*t,height=(1.1+1.6*b.x)*t-(1.9+.9*b.x)*t*t;
    vec2 bead=vec2(cos(turn)*out_,sin(turn)*out_*flatly+max(height,0.)*up);
    float wide=mix(.05,.13,b.y*b.y)*(1.-.4*t),drawn=max(wide,burst.w*.75);
    solid+=wide/drawn*smoothstep(drawn,drawn*.25,length(at-bead))*step(0.,height)*.95;
  }
  solid=min(solid,1.);
  if(solid<=.004)discard;
  color=tint*(solid*clamp((roomBehind()-1./gl_FragCoord.w)*14.+1.2,0.,1.));
}`

// --- far rain -------------------------------------------------------------------------
// Beyond the drops the rain is a veil. The gusts drive sheets of it along.
export const veilFragment=frameBlock+mathGLSL+environmentGLSL+hazeGLSL+readDepthGLSL+`
in vec2 uv;
out vec4 color;
uniform vec4 rainfall;
uniform vec3 fallen;
float lump(vec3 p){
  vec3 i=floor(p),t=fract(p);
  t*=t*(3.-2.*t);
  vec2 a=i.xy+i.z*vec2(37.,17.),b=a+vec2(37.,17.);
  return mix(mix(mix(hash12(a),hash12(a+vec2(1.,0.)),t.x),mix(hash12(a+vec2(0.,1.)),hash12(a+vec2(1.,1.)),t.x),t.y),
    mix(mix(hash12(b),hash12(b+vec2(1.,0.)),t.x),mix(hash12(b+vec2(0.,1.)),hash12(b+vec2(1.,1.)),t.x),t.y),t.z);
}
void main(){
  vec2 st=uv*2.-1.;
  vec3 ray=cross(upDir,rightDir)+rightDir*st.x*tanX+upDir*st.y*tanY;
  float stretch=length(ray),behind=roomBehind()*stretch,sum=0.;
  ray/=stretch;
  for(int i=0;i<4;i++){
    float r=30.*exp2(float(i)*.8);
    // The sheets are ordered from near to far. Once the nearest edge is
    // behind a wall, all remaining weights are zero.
    if(behind<=r*.75)break;
    vec3 p=eye+ray*r;
    if(p.y<=-3.)continue;
    vec3 q=mod(p-fallen*vec3(.8,.9,.8),vec3(2048.));
    // Curtains hang down along the fall and are a few metres wide.
    float sheet=lump(vec3(q.x*.11,q.y*.021,q.z*.11))*.65+lump(vec3(q.x*.31,q.y*.05,q.z*.31)+7.)*.35;
    sum+=smoothstep(r*.75,r*1.25,behind)*(.35+1.5*smoothstep(.42,.75,sheet));
  }
  if(sum<=0.){color=vec4(0.);return;}
  float a=1.-exp(-sum*rainfall.x*mix(.03,.058,rainfall.y)*(1.-.6*visor));
  color=vec4(hazeSky(ray)*1.12,1.)*a;
}`
