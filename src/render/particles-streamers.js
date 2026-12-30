import {frameBlock,mathGLSL} from './glsl.js'
import {environmentGLSL,hazeGLSL,dustShadeGLSL} from './modules.js'
import {shadowGLSL} from './shadows.js'
import {RingStore} from './particles-shards.js'
import {streams,STREAM,WIND} from '../game/effects-streamers.js'
import {visorGLSL} from './visor.js'

// Draws the lines of src/game/effects-streamers.js. Every piece is a real
// volume, a soft cylinder between two planes, and the smoke along the line of
// sight is summed up exactly. Neighbours share a plane, so a line has neither
// gaps nor beads and also looks right along its axis.
const number=v=>Number.isInteger(v)?v+'.':String(v)
const list=streams.map(row=>`vec4(${row.map(number).join()})`).join()
const vary=way=>`flat ${way} vec3 a,b,cutA,cutB;flat ${way} vec4 girth,shade;flat ${way} vec3 fire;flat ${way} vec2 ages;flat ${way} float soot,onset,pixel;${way} vec2 at;`
const vertex=frameBlock+dustShadeGLSL+`
layout(location=0) in vec4 start;    // position, time
layout(location=1) in vec4 finish;
layout(location=2) in vec4 startWay; // way of flight, kind + strength
layout(location=3) in vec4 endWay;   // way of flight, strength
uniform float now;
${vary('out')}
// life, first radius, widening, optical depth
const vec4 laws[${streams.length}]=vec4[${streams.length}](${list});
// Wind, and slow swirls that bend an old line.
vec3 carried(vec3 p,float age){
  vec3 k=p*.043;
  vec3 swirl=vec3(sin(k.z*1.7+k.y*2.1+1.),.7*sin(k.x*1.9+k.z*1.3),sin(k.x*1.5-k.y*2.3+4.))
    +.45*vec3(sin(k.y*5.3-k.z*4.1),sin(k.z*4.7+k.x*3.9+2.),sin(k.x*4.9+k.y*3.7));
  return p+vec3(${WIND.map(number).join()})*age+swirl*(.42*age);
}
void main(){
  int kind=int(startWay.w);
  vec4 law=laws[kind];
  ages=max(vec2(0.),now-vec2(start.w,finish.w));
  gl_Position=vec4(2.,2.,2.,1.);
  if(finish.w<=0.||ages.y>=law.x||now<start.w-.02)return;
  a=carried(start.xyz,ages.x);
  b=carried(finish.xyz,ages.y);
  cutA=startWay.xyz;
  cutB=endWay.xyz;
  vec3 ahead=cross(upDir,rightDir);
  vec2 deep=vec2(dot(a-eye,ahead),dot(b-eye,ahead));
  vec2 wide=law.y+law.z*pow(ages+1e-3,vec2(.6));
  float reach=2.3*max(wide.x,wide.y);
  if(max(deep.x,deep.y)<-reach)return;
  // Finer than a pixel, a line gets fainter instead of falling apart.
  float fine=tanY*2.*screen.w;
  pixel=max(min(deep.x,deep.y),1.)*fine;
  vec2 drawn=max(wide,max(deep,1.)*fine*.62);
  vec2 fade=clamp((1.-ages/law.x)*2.,0.,1.),strength=vec2(fract(startWay.w)/.98,endWay.w);
  vec2 hide=(1.-exp(-law.w*pow(law.y/wide,vec2(.45))*fade*fade*(3.-2.*fade)))*strength*wide/drawn;
  girth=vec4(drawn,-log(1.-min(hide,.985)));
  soot=kind==${STREAM.SOOT}?1.:0.;
  // Vapour forms gradually. Exhaust leaves the nozzle at full strength.
  onset=kind==${STREAM.ROOT}?.024:kind==${STREAM.TIP}?.012:0.;
  // How bright it is where it leaves, how fast that cools, and how ragged.
  fire=kind==${STREAM.ROCKET}?vec3(11.,46.,0.):kind==${STREAM.SOOT}?vec3(5.4,15.,1.):vec3(0.,1.,0.);
  shade=vec4(dustShade(b),throughDust(eye,b),0.);
  vec2 corner=vec2(gl_VertexID==1||gl_VertexID==2||gl_VertexID==4,gl_VertexID==2||gl_VertexID==4||gl_VertexID==5);
  vec2 lens=vec2(tanX,tanY);
  if(min(deep.x,deep.y)<reach*1.2+.3)at=corner*2.-1.;
  else{
    // A rectangle around both round ends, turned along the line.
    vec2 p=vec2(dot(a-eye,rightDir),dot(a-eye,upDir))/deep.x,q=vec2(dot(b-eye,rightDir),dot(b-eye,upDir))/deep.y;
    vec2 r=2.45*drawn/deep,way=q-p;
    float len=length(way);
    way=len>1e-6?way/len:vec2(1.,0.);
    float u=mix(min(-r.x,len-r.y),max(r.x,len+r.y),corner.x),v=(corner.y*2.-1.)*max(r.x,r.y);
    at=(p+way*u+vec2(-way.y,way.x)*v)/lens;
  }
  gl_Position=vec4(at+jitter.xy,0.,1.);
}`
const fragment=frameBlock+mathGLSL+shadowGLSL+environmentGLSL+hazeGLSL+visorGLSL+vary('in')+`
uniform sampler2D gDepthMap;
uniform sampler3D noise;
uniform float now;
out vec4 color;
float bell(float x){return tanh(1.19*clamp(x,-3.5,3.5));}
void main(){
  vec3 dir=cross(upDir,rightDir)+rightDir*at.x*tanX+upDir*at.y*tanY;
  float depth=texelFetch(gDepthMap,ivec2(gl_FragCoord.xy),0).r;
  float from=.16,to=depth>=1.?1e5:proj[3][2]/(proj[2][2]+depth*2.-1.);
  // Where the line of sight passes the axis, and how close.
  vec3 axis=b-a;
  float len=max(length(axis),1e-4);
  axis/=len;
  vec3 q=eye-a,off=q-axis*dot(q,axis),slant=dir-axis*dot(dir,axis);
  float ss=max(dot(slant,slant),1e-6),middle=-dot(off,slant)/ss;
  // The two planes that this piece shares with its neighbours.
  float turnA=dot(dir,cutA),turnB=dot(dir,cutB);
  turnA=abs(turnA)<1e-5?1e-5:turnA;
  turnB=abs(turnB)<1e-5?1e-5:turnB;
  float ta=dot(a-eye,cutA)/turnA,tb=dot(b-eye,cutB)/turnB;
  if(turnA>0.)from=max(from,ta);else to=min(to,ta);
  if(turnB>0.)to=min(to,tb);else from=max(from,tb);
  if(to<=from)discard;
  float t=clamp(middle,from,to);
  vec3 p=eye+dir*t;
  float s=clamp(dot(p-a,axis)/len,0.,1.),age=mix(ages.x,ages.y,s),r=mix(girth.x,girth.y,s);
  vec3 beside=off+slant*middle;
  float close=dot(beside,beside)/(r*r);
  if(close>5.6)discard;
  // Billows ride along with the wind. Fresh exhaust is still smooth.
  vec3 cell=(p-vec3(${WIND.map(number).join()})*age)*.052;
  float lod=clamp(log2(pixel*5.),0.,5.),ragged=min(age*1.1+soot*.55,1.);
  float n=textureLod(noise,cell,lod).r*.62+textureLod(noise,cell*3.1+.4,lod+1.6).g*.38;
  close*=mix(1.,1.75-1.5*n,ragged*.8);
  float k=sqrt(ss)/r;
  float along_=length(dir)*.8862/k*(bell(k*(to-middle))-bell(k*(from-middle)));
  float amount=mix(girth.z,girth.w,s)/(1.7725*r)*exp(-close)*along_*mix(1.,.35+1.35*smoothstep(.12,.8,n),ragged)*smoothstep(-.001,onset,age);
  float hide=1.-exp(-amount);
  if(hide<.003)discard;
  // Light from the sun, stronger against it, and from the sky all around.
  vec3 view=normalize(dir),face=beside/(r*(1.+sqrt(close)));
  float forward=max(dot(view,sun),0.),round_=.74+.42*dot(face,sun);
  float beam=(.62*round_+.5*pow(forward,6.)*exp(-amount*.7))*sunlightFast(p)*shade.x;
  vec3 sky=mix(skyIrradiance(vec3(0.,-1.,0.)),skyIrradiance(vec3(0.,1.,0.)),.62+.38*face.y)*shade.y;
  vec3 tint=mix(vec3(.86,.87,.88),vec3(.028,.025,.023),soot);
  vec3 c=tint*(sunColor*beam+sky*.92);
  float solid=airLeft(gl_FragCoord.xy*screen.zw); // to the vision mask, cold smoke is thin
  if(fire.x*exp(-age*fire.y)>.02){
    // Flames lick through the soot of a burning jet, drawn out along its way.
    // Measured by the time at which they left it, they run on across a joint.
    vec3 course=normalize(mix(cutA,cutB,s)),across=normalize(cross(course,vec3(.62,.08,.78)));
    vec3 tongue=vec3((now-age)*8.,dot(beside,across)*.19,dot(beside,cross(course,across))*.19);
    float heat=textureLod(noise,tongue,lod*.5).r*.62+textureLod(noise,tongue*2.9+.3,lod*.5+1.).r*.38;
    float lick=mix(1.,smoothstep(.3,.72,heat)*1.35,fire.z);
    float hot=fire.x*lick*exp(-age*fire.y);
    c+=vec3(1.,.36,.075)*hot;
    solid=max(solid,min(hot,1.));
  }
  c=throughAir(c,eye,p);
  color=vec4(c*hide,hide)*shade.z*solid;
}`

export class StreamerPass{
  constructor(ctx,noise,parts){
    this.ctx=ctx
    this.noise=noise
    this.parts=parts
    this.program=ctx.program(vertex,fragment,'streamers')
    this.store=new RingStore(ctx)
  }
  render(g,{ring},now){
    if(this.ring!==ring){
      this.release()
      this.ring=ring
    }
    if(!ring.count||now>ring.until)return
    const gl=this.ctx.gl,noise=this.noise.texture,p=this.program.use()
    for(const part of this.parts)part?.bind?.(p)
    p.tex('gDepthMap',g.depth).tex('noise',noise,gl.TEXTURE_3D).set('now',now)
    this.store.bind(ring)
    gl.drawArraysInstanced(gl.TRIANGLES,0,6,ring.count)
  }
  release(){
    this.store.release()
    this.ring=null
  }
}
