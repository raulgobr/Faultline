import {frameBlock,mathGLSL} from './glsl.js'
import {shadowGLSL} from './shadows.js'
import {environmentGLSL,cityLightGLSL,hazeGLSL,dustShadeGLSL} from './modules.js'
import {visorGLSL} from './visor.js'
import {HEIGHT,RIM,SNAKE} from '../game/tornado-wind.js'

// A tornado as a volume: the funnel itself, the skirt of dust at its foot and
// the low, turning cloud that it hangs from. It is marched into the half-size
// cloud image before the smoke sprites, with the scene in front of it. The
// shape is the one in src/game/tornado-wind.js, so cars fly where the dust is.
const f=v=>Number(v).toFixed(4)
const DISC=235                     // radius of the turning cloud
const CEILING=HEIGHT+62            // its upper side, metres above the foot

const varyings=way=>`flat ${way} vec3 skyFoot,skyTop,skyUnder;flat ${way} float veil;`
const vertex=frameBlock+mathGLSL+environmentGLSL+cityLightGLSL+dustShadeGLSL+`
uniform vec4 foot;
${varyings('out')}
void main(){
  vec3 low=foot.xyz+vec3(0.,14.,0.),high=foot.xyz+vec3(0.,150.,0.);
  skyFoot=cityIrradiance(low,vec3(0.,1.,0.));
  skyTop=cityIrradiance(high,vec3(0.,1.,0.));
  skyUnder=cityIrradiance(high,vec3(0.,-1.,0.));
  veil=throughDust(eye,foot.xyz+vec3(0.,20.,0.));
  gl_Position=vec4(vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.),0.,1.);
}`

const fragment=frameBlock+mathGLSL+shadowGLSL+environmentGLSL+cityLightGLSL+hazeGLSL+visorGLSL+`
${varyings('in')}
uniform sampler3D noise;
uniform sampler2D farMap;   // view distance of the scene at this resolution
uniform vec2 texel;
uniform vec4 foot;          // place on the ground, radius there
uniform vec4 form;          // lean in x and z, seconds, strength
uniform float wet;          // over water it is spray instead of dust
out vec4 color;

float firstStep(ivec2 p){
  int a=((p.x^p.y)&1)*2+(p.y&1),b=((p.x>>1^p.y>>1)&1)*2+(p.y>>1&1);
  return fract((float(a)*4.+float(b)+.5)/16.+frameIndex*.61803399);
}
vec2 axis(float y){
  float u=clamp(y/${f(HEIGHT)},0.,1.1),bend=u*(.35+.65*u);
  return form.xy*bend+${f(SNAKE)}*u*vec2(sin(y*.024-form.z*.55),cos(y*.019-form.z*.43));
}
float girth(float y){
  return foot.w*(.74+.26*exp(-max(y,0.)/9.))+${f(RIM)}*pow(clamp(y/${f(HEIGHT)},0.,1.),2.1);
}
// Everything turns the same way round, counterclockwise from above.
vec3 turned(vec3 q,float a){
  float c=cos(a),s=sin(a);
  return vec3(c*q.x-s*q.z,q.y,s*q.x+c*q.z);
}
float grown;                // how far down the funnel has come
float skirtTop,skirtWide;
struct Air{float dense;float solid;vec4 n;};  // per metre, share of the wall, noise

// Metres to the nearest dust at least, for longer steps through clear air.
float clearance(float ring,float y,float R){
  float funnel=ring-R*1.3-3.;
  float skirt=max(ring-skirtWide*1.15,y-skirtTop*1.5);
  float disc=max(ring-${f(DISC)},${f(HEIGHT-52)}-y);
  return min(funnel,min(skirt,disc));
}
Air air(vec3 q,float ring,float R,float lod){
  Air a=Air(0.,0.,vec4(.5));
  float y=q.y,t=form.z;
  // The funnel: a wall with streaks that wind upwards.
  if(ring<R*1.35+3.){
    vec3 s=turned(q,t*1.75+y*.02);
    a.n=textureLod(noise,vec3(s.x,s.y*.3-t*2.6,s.z)*.0165,lod);
    vec4 fine=textureLod(noise,vec3(s.x,s.y*.42-t*3.4,s.z)*.052+a.n.a*.17,lod+.6);
    float skin=R*(1.+.42*(a.n.r-.6)+.15*(fine.g-.5)+.08*(fine.b-.5)),edge=mix(2.2,7.,clamp(y/200.,0.,1.));
    float body=smoothstep(skin+edge*.3,skin-edge,ring)*smoothstep(grown-26.,grown+16.,y);
    a.n.g=fine.g;
    a.solid=body;
    a.dense=body*mix(.2,.13,clamp(y/120.,0.,1.))*(.55+.9*a.n.r);
  }
  // The skirt: broken stuff and dust, thrown outwards and falling back.
  if(ring<skirtWide*1.2&&y<skirtTop*1.6){
    vec3 s=turned(q,t*.92+ring*.05);
    vec4 n=textureLod(noise,vec3(s.x,s.y*.8-t*1.3,s.z)*.021+.31,lod),m=textureLod(noise,s*.067+n.a*.21,lod+.5);
    float lump=n.r*.62+m.g*.28+m.b*.1,up=y/skirtTop;
    float wide=skirtWide*(1.-.42*sqrt(clamp(up,0.,1.)));
    float d=smoothstep(wide,wide*.45,ring)*smoothstep(1.35,.1,up+(.5-lump)*1.5);
    d*=smoothstep(.2,.72,lump+.24*(1.-up));
    if(d*.11>a.dense*.5)a.n=mix(a.n,vec4(lump,m.gba),.6);
    a.dense+=d*.105*form.w;
    a.solid=max(a.solid,d*.7);
  }
  // The cloud it hangs from sinks in the middle.
  if(y>${f(HEIGHT-56)}&&ring<${f(DISC)}){
    vec3 s=turned(q,t*.26-ring*.021);
    vec4 n=textureLod(noise,vec3(s.x,s.y*1.3,s.z)*.0068+.63,lod),m=textureLod(noise,s*.021+n.a*.2,lod);
    float lump=n.r*.66+m.r*.34,under=${f(HEIGHT-8)}-40.*exp(-ring*ring/3400.)+(1.-lump)*36.+ring*.06;
    float d=smoothstep(under-3.,under+16.,y)*smoothstep(${f(CEILING)},${f(CEILING-34)},y+(1.-lump)*38.+ring*.09);
    d*=smoothstep(${f(DISC)},${f(DISC*.2)},ring+(1.-lump)*110.);
    if(d>.02)a.n=mix(a.n,vec4(lump,m.gba),smoothstep(0.,.35,d));
    a.dense+=d*.04*smoothstep(0.,.3,form.w);
    a.solid=max(a.solid,d);
  }
  return a;
}
// Metres of dust between a point and the sun, through the round body.
float inwards(vec2 q,float R){
  float across=max(dot(sun.xz,sun.xz),.02),along=dot(q,sun.xz);
  return (sqrt(max(along*along+across*(R*R-dot(q,q)),0.))-along)/across;
}
bool within(vec3 dir,out float from,out float to){
  // Upright cylinder round the whole thing, and a floor and a ceiling.
  vec2 middle=foot.xz+form.xy*.45;
  float reach=${f(DISC+16)}+length(form.xy)*.6;
  vec2 o=eye.xz-middle;
  float a=max(dot(dir.xz,dir.xz),1e-6),b=dot(o,dir.xz),root=b*b-a*(dot(o,o)-reach*reach);
  if(root<=0.)return false;
  root=sqrt(root);
  float slope=abs(dir.y)<1e-5?1e-5:dir.y,low=(foot.y-1.-eye.y)/slope,high=(foot.y+${f(CEILING)}-eye.y)/slope;
  from=max(max((-b-root)/a,min(low,high)),.2);
  to=min((-b+root)/a,max(low,high));
  return to>from;
}
void main(){
  vec2 at=gl_FragCoord.xy*texel*2.-1.-jitter.xy;
  vec3 dir=cross(upDir,rightDir)+rightDir*at.x*tanX+upDir*at.y*tanY;
  float scene=texelFetch(farMap,ivec2(gl_FragCoord.xy),0).r,from,to;
  color=vec4(0.);
  if(!within(dir,from,to))discard;
  to=min(to,scene);
  if(to<=from)discard;
  float span=length(dir),power=form.w;
  grown=${f(HEIGHT)}*(1.-smoothstep(.05,.72,power))-20.;
  skirtTop=(13.+foot.w*.85)*(.4+.6*power);
  skirtWide=foot.w*2.35+4.;
  int most=quality>1.5?58:quality>.5?40:24;
  float coarse=quality>1.5?1.:quality>.5?1.35:2.1,noiseStep=firstStep(ivec2(gl_FragCoord.xy));
  float forward=max(dot(dir/span,sun),0.),phase=.7+.55*pow(forward,6.)+.14*forward*forward;
  float cold=airLeft(gl_FragCoord.xy*texel);
  // Dust from the street below, cloud above, and white water in the harbour.
  vec3 earth=mix(vec3(.235,.185,.138),vec3(.52,.56,.58),wet),mist=vec3(.33,.335,.345);
  vec3 sum=vec3(0.);
  float clear=1.,t=from+noiseStep*2.5*coarse/span,far=0.,weight=0.,lit=1.,litAt=-1e3;
  for(int i=0;i<most&&t<to&&clear>.02;i++){
    vec3 p=eye+dir*t,q=p-foot.xyz;
    q.xz-=axis(q.y);
    float y=q.y,ring=length(q.xz),R=girth(y),gap=clearance(ring,y,R);
    if(gap>2.5){t+=max(gap*.72,2.)/span;continue;}
    float away=t*span,metres=coarse*clamp(1.5+away*.0085,1.5,7.)*(y>${f(HEIGHT-56)}?1.9:1.);
    float lod=clamp(log2(away*texel.y*tanY*2.*1.9),0.,4.);
    Air a=air(q,ring,R,lod);
    if(a.dense>.0006){
      // Dust thins out in front of a wall, so that no edge shows on it.
      float near=clamp((scene-t)*span*.4,0.,1.),gone=1.-exp(-a.dense*metres*near*cold*1.6);
      if(abs(away-litAt)>9.){lit=sunlightFast(p);litAt=away;}
      float R1=y<skirtTop?mix(skirtWide*.8,R,smoothstep(.2,1.,y/skirtTop)):R;
      float deep=y>${f(HEIGHT-24)}?(${f(CEILING)}-y)*.8/max(sun.y,.25):inwards(q.xz,R1*1.05);
      float direct=exp(-deep*.075)*.78+.12*exp(-deep*.02);
      float crease=mix(.34,1.1,smoothstep(.18,.86,a.n.r))*mix(.8,1.08,a.n.g);
      float high=clamp(y/150.,0.,1.),round_=clamp(ring/max(R1,1.),0.,1.);
      vec3 sky=mix(mix(skyFoot,skyTop,high),skyUnder*.8,y>${f(HEIGHT-24)}?.75:.22)*(.36+.64*round_*round_)*crease;
      vec3 tone=mix(earth,mist,smoothstep(6.,130.,y))*mix(.72,1.12,a.n.b);
      vec3 c=tone*(sunColor*lit*phase*direct*crease+sky*.86);
      sum+=clear*gone*c;
      far+=t*clear*gone;weight+=clear*gone;
      clear*=1.-gone;
      t+=metres/span;
    }else t+=max(metres*.9,gap*.5)/span;
  }
  float alpha=1.-clear;
  if(alpha<.003||weight<=0.)discard;
  vec3 middle=eye+dir*(far/weight);
  alpha*=mix(1.,veil,.85);
  color=vec4(throughAir(sum/(1.-clear),eye,middle)*alpha,alpha);
}`

export class Twister{
  constructor(ctx,noise,parts){
    this.ctx=ctx
    this.noise=noise
    this.parts=parts
    this.program=null
    this.box=new Int32Array(4)
    this.foot=new Float32Array(4)
    this.form=new Float32Array(4)
  }
  // The shader is only made when a first tornado is on its way, and the few
  // seconds in which it forms are enough for the driver to compile it.
  ready(funnel){
    if(!funnel||funnel.power<=.001)return false
    const {ctx}=this
    if(!this.program){
      this.program=ctx.program(vertex,fragment,'tornado')
      ctx.gl.flush()
      return false
    }
    return !this.program.shaders||this.program.built(ctx.parallel)
  }
  // The part of the image that it can cover, or false if it is out of sight.
  bounds(frame,{p,lean},width,height){
    const m=frame.viewProj.elements,{box}=this
    let x0=1,x1=-1,y0=1,y1=-1,behind=0,ahead=0
    for(let i=0;i<24;i++){
      const y=p.y+[-1,HEIGHT*.55,CEILING][Math.floor(i/8)],r=i<8?64:i<16?84:DISC+14,u=i<8?0:i<16?.4:1.1
      const a=(i%8)*Math.PI/4,x=p.x+lean.x*u+Math.cos(a)*r*1.09,z=p.z+lean.z*u+Math.sin(a)*r*1.09
      const w=m[3]*x+m[7]*y+m[11]*z+m[15]
      if(w<.5){behind++;continue}
      ahead++
      const sx=(m[0]*x+m[4]*y+m[8]*z+m[12])/w,sy=(m[1]*x+m[5]*y+m[9]*z+m[13])/w
      x0=Math.min(x0,sx);x1=Math.max(x1,sx);y0=Math.min(y0,sy);y1=Math.max(y1,sy)
    }
    if(!ahead)return false
    if(behind){x0=y0=-1;x1=y1=1}
    x0=Math.max(-1,x0);y0=Math.max(-1,y0);x1=Math.min(1,x1);y1=Math.min(1,y1)
    if(x1<=x0||y1<=y0)return false
    box[0]=Math.floor((x0*.5+.5)*width);box[1]=Math.floor((y0*.5+.5)*height)
    box[2]=Math.ceil((x1*.5+.5)*width)-box[0];box[3]=Math.ceil((y1*.5+.5)*height)-box[1]
    return true
  }
  // Into the cloud image that is bound now, on top of nothing.
  render(frame,funnel,far,width,height){
    const {ctx,foot,form,box}=this,gl=ctx.gl
    if(!this.bounds(frame,funnel,width,height))return false
    foot[0]=funnel.p.x;foot[1]=funnel.p.y;foot[2]=funnel.p.z;foot[3]=funnel.r
    form[0]=funnel.lean.x;form[1]=funnel.lean.z;form[2]=funnel.time;form[3]=funnel.power
    // The noise is painted on first use, with a program of its own.
    const noise=this.noise.texture,p=this.program.use()
    for(const part of this.parts)part?.bind?.(p)
    p.tex('noise',noise,gl.TEXTURE_3D).tex('farMap',far).set('texel',1/width,1/height)
      .set('foot',foot).set('form',form).set('wet',funnel.wet)
    gl.enable(gl.SCISSOR_TEST)
    gl.scissor(box[0],box[1],box[2],box[3])
    ctx.quad()
    gl.disable(gl.SCISSOR_TEST)
    return true
  }
}
