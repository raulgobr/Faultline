import {frameBlock,mathGLSL,surfaceGLSL} from './glsl.js'
import {environmentGLSL,dustShadeGLSL} from './modules.js'
import {shadowGLSL} from './shadows.js'
import {heatGLSL} from './particles-heat.js'
import {laws,STRIDE} from '../game/effects-shards.js'

// Draws the fragments of src/game/effects-shards.js. The processor writes
// each one once, at launch. This file works out where it is now.
const number=v=>Number.isInteger(v)?v+'.':String(v)
const flight=`
layout(location=0) in vec4 launch;  // position, time
layout(location=1) in vec4 motion;  // velocity, life
layout(location=2) in vec4 shape;   // size, seconds to landing, kind + random, width
layout(location=3) in vec4 pigment; // colour, extra gravity
uniform float now;
// gravity, drag, bounce, sideways speed kept in a bounce
const vec4 laws[${laws.length}]=vec4[${laws.length}](${laws.map(l=>`vec4(${l.map(number).join()})`).join()});
struct Flight{vec3 p,v;float age,rolled,rest;};
Flight fly(){
  int kind=int(shape.z);
  vec4 law=laws[kind];
  float g=law.x*(1.+pigment.w),k=law.y,t=max(0.,now-launch.w),land=shape.y,s=min(t,land),e=exp(-k*s),fall=-g/k;
  Flight f;
  f.age=t;f.rest=0.;f.rolled=s;
  f.p=launch.xyz+motion.xyz*(1.-e)/k;
  f.p.y+=fall*s-fall*(1.-e)/k;
  f.v=motion.xyz*e;
  f.v.y+=fall*(1.-e);
  float left=t-land;
  if(left<=0.)return f;
  for(int i=0;i<3;i++){
    f.v*=vec3(law.w,-law.z,law.w);
    float hop=2.*f.v.y/g;
    if(left<hop){
      f.p.xz+=f.v.xz*left;
      f.p.y+=(f.v.y-.5*g*left)*left;
      f.v.y-=g*left;
      f.rolled+=left;
      return f;
    }
    f.p.xz+=f.v.xz*hop;
    f.rolled+=hop;
    left-=hop;
    f.v.y=-f.v.y;
  }
  float slide=exp(-6.*left);
  f.p.xz+=f.v.xz*(1.-slide)/6.;
  f.rolled+=(1.-slide)/9.;
  f.v=vec3(f.v.x*slide,0.,f.v.z*slide);
  f.rest=1.-slide;
  return f;
}
float hash(float n){return fract(sin(n*91.3458)*47453.5453);}
mat3 turned(vec3 a,float r){
  float c=cos(r),s=sin(r);
  vec3 t=(1.-c)*a;
  return mat3(t.x*a+vec3(c,s*a.z,-s*a.y),t.y*a+vec3(-s*a.z,c,s*a.x),t.z*a+vec3(s*a.y,-s*a.x,c));
}
const vec4 nowhere=vec4(2.,2.,2.,1.);
`
// ------------------------------------------------------------- masonry
const stoneVertex=frameBlock+flight+`
out vec3 w,local;flat out vec4 tint;flat out float metal,moving;
// A box with its corners knocked about, different for every piece.
const int faces[36]=int[36](0,2,1,1,2,3, 4,5,6,5,7,6, 0,1,4,1,5,4, 2,6,3,3,6,7, 0,4,2,2,4,6, 1,3,5,3,7,5);
void main(){
  Flight f=fly();
  float left=motion.w-f.age,far=length(f.p-eye),seed=fract(shape.z)*61.7,pixel=far*tanY*2.*screen.w;
  float size=shape.x*clamp(left*3.,0.,1.);
  gl_Position=nowhere;
  // Crumbs below a pixel would only add noise to the picture.
  if(left<=0.||now<launch.w||size<pixel*.8)return;
  int c=faces[gl_VertexID];
  vec3 corner=vec3(c&1,c>>1&1,c>>2&1)-.5;
  corner*=.62+.62*vec3(hash(seed+float(c)),hash(seed+float(c)*3.7+5.),hash(seed+float(c)*7.9+11.));
  vec3 grain=vec3(1.,.42+.6*hash(seed+2.),.55+.5*hash(seed+3.));
  vec3 axis=normalize(vec3(hash(seed),hash(seed+7.),hash(seed+13.))-.5+1e-3);
  mat3 m=turned(axis,seed*3.+f.rolled*(4.+11.*hash(seed+17.)));
  local=corner*size;
  w=f.p+m*(corner*grain*size)+vec3(0.,size*.22,0.);
  tint=vec4(pigment.rgb,seed);
  metal=int(shape.z)==1?1.:0.;
  moving=f.rest<.98?1.:0.;
  gl_Position=viewProj*vec4(w,1.);
}`
const stoneFragment=frameBlock+mathGLSL+surfaceGLSL+`
in vec3 w,local;flat in vec4 tint;flat in float metal,moving;
void main(){
  vec3 N=normalize(cross(dFdx(w),dFdy(w)));
  if(dot(N,eye-w)<0.)N=-N;
  float grain=.72+.5*hash12(floor(local.xy*90.)+floor(local.z*90.)*7.+tint.w);
  writeSurface(Surface(toLinear(tint.rgb)*grain,metal>.5?.42:.9,metal,.04,N,vec3(0.),1.,moving>.5?4:0));
}`
// ------------------------------------------------------------- glass
const glassVertex=frameBlock+dustShadeGLSL+flight+`
out vec3 w;flat out vec3 n;flat out vec4 tint;
void main(){
  Flight f=fly();
  float left=motion.w-f.age,far=length(f.p-eye),seed=fract(shape.z)*83.1,pixel=far*tanY*2.*screen.w;
  float size=shape.x*clamp(left*3.,0.,1.);
  gl_Position=nowhere;
  if(left<=0.||now<launch.w||size<pixel*.16)return;
  float cover=min(1.,size/(pixel*.8));
  size=max(size,pixel*.8);
  // One four-cornered splinter.
  int c=int[6](0,1,2,2,1,3)[gl_VertexID];
  vec2 p=vec2(c&1,c>>1)-.5;
  p*=.5+.9*vec2(hash(seed+float(c)),hash(seed+float(c)*5.3+9.));
  vec3 axis=normalize(vec3(hash(seed),hash(seed+7.),hash(seed+13.))-.5+1e-3);
  mat3 m=turned(axis,seed*3.+f.rolled*(5.+15.*hash(seed+17.)));
  // Fallen pieces lie nearly flat, each with its own slight tilt.
  vec3 lie=normalize(vec3(hash(seed+19.)-.5,2.2,hash(seed+23.)-.5));
  n=normalize(mix(m[2],lie,f.rest));
  vec3 s=normalize(cross(n,m[0]+vec3(1e-3))),u=cross(n,s);
  w=f.p+(s*p.x+u*p.y)*size+vec3(0.,.02+.01*hash(seed+29.),0.);
  tint=vec4(pigment.rgb,cover*throughDust(eye,f.p));
  gl_Position=viewProj*vec4(w,1.);
}`
const glassFragment=frameBlock+mathGLSL+shadowGLSL+environmentGLSL+`
in vec3 w;flat in vec3 n;flat in vec4 tint;out vec4 color;
uniform sampler2D gDepthMap;
void main(){
  if(gl_FragCoord.z>texelFetch(gDepthMap,ivec2(gl_FragCoord.xy),0).r)discard;
  vec3 V=normalize(eye-w),N=dot(n,V)<0.?-n:n,R=reflect(-V,N);
  float edge=pow(1.-clamp(dot(N,V),0.,1.),4.),mirror=.09+.9*edge,sunny=sunlightFast(w);
  // The sun's image fills a facet for a moment as it tumbles by.
  float glint=pow(max(dot(R,sun),0.),420.)*58.+pow(max(dot(R,sun),0.),40.)*.9;
  vec3 c=envSpecular(R,.06)*mirror+sunColor*sunny*glint;
  float a=clamp(.2+edge*.55,0.,.8);
  vec3 body=toLinear(tint.rgb)*(skyIrradiance(N)*.7+sunColor*sunny*.16);
  color=vec4(c+body*a,a)*tint.a;
}`
// ------------------------------------------------------------- sparks
const sparkVertex=frameBlock+dustShadeGLSL+flight+`
out vec2 at;out float depthNow;flat out vec4 glow;flat out float body;
${heatGLSL}
void main(){
  Flight f=fly();
  float kind=floor(shape.z),seed=fract(shape.z)*37.3,t=f.age/motion.w;
  gl_Position=nowhere;
  if(t>=1.||now<launch.w)return;
  vec3 p=f.p,v=f.v;
  if(kind==5.){
    // Embers wander in the draught of the fire.
    float a=f.age*(1.6+seed*.05)+seed;
    vec3 swirl=vec3(sin(a*1.7)+.5*sin(a*3.1),.4*sin(a*2.3),cos(a*1.3)+.5*cos(a*3.7))*(.35+.3*f.age);
    p+=swirl*min(f.age,1.);
    p.xz+=vec2(1.7,0.)*f.age+vec2(5.2,-1.5)*(hour.y*f.age);
  }
  // The streak is the way flown while a shutter is open.
  vec3 tail=p-v*min(f.age,kind==6.?.022:.03);
  vec3 to=p-eye,way=p-tail;
  float far=dot(to,cross(upDir,rightDir));
  if(far<.1)return;
  float pixel=far*tanY*2.*screen.w,width=shape.x*shape.w,wide=max(width*1.6,pixel*1.15);
  vec3 side=cross(normalize(to),way);
  float len=length(side);
  side=len>1e-4?side/len:rightDir;
  vec3 along_=length(way)>1e-4?normalize(way):upDir;
  int c=int[6](0,1,2,2,1,3)[gl_VertexID];
  at=vec2(c&1,c>>1)*2.-1.;
  vec3 w=(at.y>0.?p+along_*wide:tail-along_*wide)+side*at.x*wide;
  float share=min(1.,width/wide*1.6);
  body=0.;
  if(kind==6.){
    glow=vec4(vec3(.8,.9,1.),.5*share*(1.-t*t));
    body=1.;
  }else if(kind==4.)glow=vec4(toLinearFast(pigment.rgb)*70.*share*(1.-t),1.);
  else{
    float kelvin=kind==5.?mix(1650.,1000.,t):mix(2350.+300.*hash(seed),1150.,pow(t,.8));
    float flick=kind==5.?.55+.45*sin(now*(11.+seed)+seed*9.):.8+.4*hash(seed+floor(now*40.));
    glow=vec4(heatLight(kelvin)*(kind==5.?6.:5.)*flick*share*smoothstep(1.,.8,t),1.);
  }
  float seen=throughDust(eye,p);
  glow*=body>.5?vec4(1.,1.,1.,seen):vec4(vec3(seen),1.);
  gl_Position=viewProj*vec4(w,1.);
}`.replace('void main(){','vec3 toLinearFast(vec3 c){return c*c*(.7+.3*c);}\nvoid main(){')
const sparkFragment=frameBlock+environmentGLSL+shadowGLSL+`
in vec2 at;flat in vec4 glow;flat in float body;out vec4 color;
uniform sampler2D gDepthMap,clouds;
uniform float hasClouds;
void main(){
  if(gl_FragCoord.z>texelFetch(gDepthMap,ivec2(gl_FragCoord.xy),0).r)discard;
  float soft=exp(-2.6*at.x*at.x)*smoothstep(-1.,.4,at.y)*(1.-smoothstep(.85,1.,abs(at.y))*.5);
  if(body>.5){
    float a=glow.a*soft;
    color=vec4(glow.rgb*(skyIrradiance(vec3(0.,1.,0.))*.8+sunColor*.4)*a,a);
    return;
  }
  // Thick smoke hides most of the sparks behind it.
  float veil=hasClouds>.5?textureLod(clouds,gl_FragCoord.xy*screen.zw,0.).a:0.;
  color=vec4(glow.rgb*soft*(1.-.72*veil),0.);
}`

// Vertex arrays for rings of launch values, sixteen floats for each instance.
export class RingStore{
  constructor(ctx){
    this.ctx=ctx
    this.stores=new Map()
  }
  // The vertex array of a ring, with everything new since the last frame.
  bind(ring){
    const gl=this.ctx.gl
    let s=this.stores.get(ring)
    if(!s){
      s={vao:gl.createVertexArray(),buffer:gl.createBuffer()}
      this.stores.set(ring,s)
      gl.bindVertexArray(s.vao)
      gl.bindBuffer(gl.ARRAY_BUFFER,s.buffer)
      gl.bufferData(gl.ARRAY_BUFFER,ring.array,gl.DYNAMIC_DRAW)
      for(let i=0;i<4;i++){
        gl.enableVertexAttribArray(i)
        gl.vertexAttribPointer(i,4,gl.FLOAT,false,STRIDE*4,i*16)
        gl.vertexAttribDivisor(i,1)
      }
      ring.sent()
      return
    }
    gl.bindVertexArray(s.vao)
    if(ring.to>ring.from){
      gl.bindBuffer(gl.ARRAY_BUFFER,s.buffer)
      gl.bufferSubData(gl.ARRAY_BUFFER,ring.from*STRIDE*4,ring.array,ring.from*STRIDE,(ring.to-ring.from)*STRIDE)
      ring.sent()
    }
  }
  release(){
    const gl=this.ctx.gl
    for(const s of this.stores.values()){gl.deleteBuffer(s.buffer);gl.deleteVertexArray(s.vao)}
    this.stores.clear()
  }
}

export class ShardPass{
  constructor(ctx,parts){
    this.ctx=ctx
    this.parts=parts
    this.stone=ctx.program(stoneVertex,stoneFragment,'shards')
    this.glass=ctx.program(glassVertex,glassFragment,'glass shards')
    this.spark=ctx.program(sparkVertex,sparkFragment,'sparks')
    this.store=new RingStore(ctx)
  }
  draw(ring,program,vertices,now){
    if(!ring.count||now>ring.until)return
    const gl=this.ctx.gl
    program.set('now',now)
    this.store.bind(ring)
    gl.drawArraysInstanced(gl.TRIANGLES,0,vertices,ring.count)
  }
  // A new city brings new rings. Free the buffers of the old ones.
  follow(shards){
    if(this.shards===shards)return
    this.release()
    this.shards=shards
  }
  geometry(shards,now){
    this.follow(shards)
    const gl=this.ctx.gl
    if(!shards.solid.count||now>shards.solid.until)return
    gl.disable(gl.CULL_FACE)
    this.draw(shards.solid,this.stone.use(),36,now)
    gl.enable(gl.CULL_FACE)
  }
  render(g,shards,now,clouds){
    this.follow(shards)
    for(const [ring,program] of [[shards.glass,this.glass],[shards.spark,this.spark]]){
      if(!ring.count||now>ring.until)continue
      program.use()
      for(const part of this.parts)part?.bind?.(program)
      program.tex('gDepthMap',g.depth).tex('clouds',clouds??this.ctx.black).set('hasClouds',clouds?1:0)
      this.draw(ring,program,6,now)
    }
  }
  release(){
    this.store.release()
    this.shards=null
  }
}
