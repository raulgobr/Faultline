import {frameBlock,mathGLSL,brdfGLSL,KIND} from './glsl.js'
import {ScreenSpace,cameraGLSL,diceGLSL,facingGLSL} from './screen-space.js'

// Reflections of what is on screen, at half size, in three passes:
//   trace    one ray per pixel into last frame's image
//   share    neighbours lend each other their rays
//   settle   average with the frames before
// Result: rgb = light arriving along the reflected ray, a = how much of it
// was found on screen. a = -1 marks surfaces that are not traced at all, and
// a = -.5 rays lost behind something: neighbours and older frames fill those.

// Above this roughness the sky and city probes are good enough.
const ROUGHEST=.55
const NONE='vec4(0.,0.,0.,-1.)'

// Reads a surface at half size. Needs frameBlock and cameraGLSL.
const mirrorGLSL=`
uniform sampler2D gNormalMap,halfDepth;
uniform ivec2 halfSize;
struct Mirror{vec3 p,n;float rough;bool on;};
Mirror mirrorAt(ivec2 px){
  Mirror m;
  float z=texelFetch(halfDepth,px,0).r;
  vec4 s=texelFetch(gNormalMap,fullPixel(px),0);
  int kind=int(s.w);
  m.rough=clamp(fract(s.w)/.98,.03,1.);
  // Ripples smaller than a pixel smear what the water mirrors.
  if(kind==${KIND.WATER})m.rough=max(m.rough,.2);
  m.on=z<NOTHING&&m.rough<${ROUGHEST}&&kind!=${KIND.LEAF}&&kind!=${KIND.SKIN};
  m.p=cameraPoint(fullUV(px),z);
  m.n=mat3(view)*normalize(s.xyz);
  return m;
}
`

const trace=frameBlock+mathGLSL+brdfGLSL+cameraGLSL+diceGLSL+mirrorGLSL+`
uniform sampler2D gDepthMap,history,lastDepth;
layout(location=0) out vec4 seen;  // radiance, confidence
layout(location=1) out vec4 path;  // ray to the hit in camera space, density
${facingGLSL}
// Half vector drawn from the visible part of the GGX lobe (Heitz 2018). The
// thin tail is left out: it costs far more noise than it adds light.
vec3 halfVector(vec3 v,float a,vec2 r){
  vec3 h=normalize(vec3(a*v.xy,v.z));
  float l=dot(h.xy,h.xy),radius=sqrt(r.x*.8),turn=2.*PI*r.y,s=.5+.5*h.z;
  vec3 t=l>1e-6?vec3(-h.y,h.x,0.)*inversesqrt(l):vec3(1.,0.,0.),b=cross(h,t);
  float x=radius*cos(turn),y=mix(sqrt(max(0.,1.-x*x)),radius*sin(turn),s);
  vec3 m=x*t+y*b+sqrt(max(0.,1.-x*x-y*y))*h;
  return normalize(vec3(a*m.xy,max(1e-4,m.z)));
}
ivec2 halfPixel(vec2 at){return clamp(ivec2(at*screen.xy*.5),ivec2(0),halfSize-1);}
float sceneAt(vec2 at){return texelFetch(halfDepth,halfPixel(at),0).r;}
// Follows the ray across the screen. xy: where it hit, z: distance of the hit,
// w: trust, 0 when it left the picture, -1 when it was lost behind something.
vec4 march(vec3 p,vec3 facing,vec3 l,float noise){
  float z=-p.z,reach=l.z>0.?min(2500.,(z-.25)/l.z):2500.;
  if(reach<.05)return vec4(0.);
  vec3 start=p+facing*(.01+z*.0015);
  vec4 a=proj*vec4(start,1.),b=proj*vec4(start+l*reach,1.);
  // Position on screen and inverse distance are both linear along the way.
  vec3 from=vec3(a.xy/a.w*.5+.5,1./a.w),way=vec3(b.xy/b.w*.5+.5,1./b.w)-from;
  vec2 border=(step(vec2(0.),way.xy)-from.xy)/(way.xy+vec2(equal(way.xy,vec2(0.)))*1e-6);
  float stop=min(1.,min(border.x,border.y)),pixels=length(way.xy*vec2(halfSize))*stop;
  if(pixels<2.)return vec4(0.);
  int count=int(clamp(pixels*.5,6.,quality>1.5?48.:24.));
  vec2 onePixel=normalize(way.xy*vec2(halfSize))/vec2(halfSize);
  float before=0.,cover=0.; // cover: distance of what hides the ray, 0 in plain view
  for(int i=0;i<count;i++){
    // Short steps near the surface, where contact matters most.
    float x=(float(i)+noise)/float(count),now=stop*min(1.,mix(x*x,x,.35)+1.5/pixels);
    vec3 q=from+way*now;
    float s=sceneAt(q.xy);
    if(1./q.z<=s)cover=0.;
    else if(cover==0.){
      // Went behind something. Narrow down where that happened.
      float lo=before,hi=now;
      for(int k=0;k<6;k++){
        float mid=.5*(lo+hi);
        vec3 m=from+way*mid;
        if(1./m.z>sceneAt(m.xy))hi=mid;else lo=mid;
      }
      q=from+way*hi;
      cover=sceneAt(q.xy);
      ivec2 px=fullPixel(halfPixel(q.xy));
      // Crowns are deep, everything else is a thin shell. Walls and streets
      // seen at an angle change by metres from one pixel to the next. With a
      // larger gap the ray went past the back of a thing in front.
      float slope=min(abs(sceneAt(q.xy+onePixel)-cover),.12*cover);
      float depth=.12+.012*cover+1.6*slope+(int(texelFetch(gNormalMap,px,0).w)==${KIND.LEAF}?2.:0.);
      vec3 hit=cameraPoint((vec2(px)+.5)*screen.zw,cover);
      // Hits on the reflecting plane itself are rounding errors.
      if(1./q.z-cover<depth&&dot(hit-p,facing)>.03+.002*z)return vec4(q.xy,cover,1.);
    }else if(s>cover*1.12+1.5){
      // The thing in front ended and the ray is already inside what stands
      // behind it. That surface is the best guess for the hidden hit.
      return s<NOTHING?vec4(q.xy,s,.8):vec4(0.);
    }else cover=s;
    before=now;
  }
  return vec4(0.,0.,0.,cover>0.?-1.:0.);
}
void main(){
  ivec2 px=ivec2(gl_FragCoord.xy);
  Mirror m=mirrorAt(px);
  seen=${NONE};path=vec4(0.);
  if(!m.on||cameraCut>.5)return;
  vec4 r=dice(px);
  vec3 v=normalize(-m.p),facing=facingAt(fullPixel(px),m.p,m.n);
  float a=m.rough*m.rough;
  mat3 around=basisAround(m.n);
  vec3 h=m.rough<.07?m.n:around*halfVector(v*around,a,r.xy),l=reflect(-v,h);
  // Relief can send a ray into the wall it starts from. Let it graze.
  float under=dot(l,facing);
  if(under<.02)l=normalize(l+facing*(.02-under));
  float nh=max(dot(m.n,h),0.),nv=max(dot(m.n,v),.02);
  float density=ggxD(nh,max(a,.004))/nv;
  vec4 hit=march(m.p,facing,l,r.z);
  seen=vec4(0.,0.,0.,min(hit.w,0.)*.5);
  path=vec4(l*900.,density);
  if(hit.w<=0.)return;
  vec3 to=cameraPoint(hit.xy,hit.z);
  path.xyz=to-m.p;
  seen.a=-.5;
  // Only surfaces that face the ray can be seen in the mirror.
  vec4 there=texelFetch(gNormalMap,ivec2(hit.xy*screen.xy),0);
  if(int(there.w)!=${KIND.LEAF}&&dot(mat3(view)*there.xyz,l)>.08)return;
  // Where that point was in the last image, and whether it was in view.
  vec4 was=prevViewProj*vec4(toWorld(to),1.);
  vec2 old=was.xy/was.w*.5+.5;
  if(was.w<.1||any(lessThan(old,vec2(0.)))||any(greaterThan(old,vec2(1.))))return;
  float then=textureLod(lastDepth,old,0.).r;
  if(abs(then-was.w)>.4+.04*was.w)return;
  vec2 edge=min(min(hit.xy,1.-hit.xy),min(old,1.-old));
  float trust=hit.w*smoothstep(0.,.06,edge.x)*smoothstep(0.,.12,edge.y);
  trust*=1.-smoothstep(${(ROUGHEST-.15).toFixed(2)},${ROUGHEST},m.rough);
  seen=vec4(min(textureLod(history,old,0.).rgb,vec3(40.)),trust);
}
`

const share=frameBlock+mathGLSL+brdfGLSL+cameraGLSL+diceGLSL+mirrorGLSL+`
uniform sampler2D seen,path;
out vec4 color;
const vec2 ring[8]=vec2[8](vec2(-.94,-.4),vec2(.95,-.77),vec2(-.09,-.93),vec2(.34,.29),
  vec2(-.91,.46),vec2(-.38,.28),vec2(.79,.19),vec2(-.24,.96));
void main(){
  ivec2 px=ivec2(gl_FragCoord.xy);
  Mirror m=mirrorAt(px);
  color=${NONE};
  if(!m.on)return;
  vec3 v=normalize(-m.p);
  float a=max(m.rough*m.rough,.004),turn=dice(px).w*2.*PI;
  mat2 spin=mat2(cos(turn),sin(turn),-sin(turn),cos(turn));
  float radius=mix(1.3,5.,smoothstep(.06,.4,m.rough))*(texelFetch(seen,px,0).a<0.?4.:1.);
  int count=quality>1.5?8:4;
  vec4 sum=vec4(0.);
  float total=0.,lost=0.;
  for(int i=-1;i<count;i++){
    ivec2 at=i<0?px:clamp(px+ivec2(round(spin*ring[i]*radius)),ivec2(0),halfSize-1);
    vec4 s=texelFetch(seen,at,0),t=texelFetch(path,at,0);
    if(s.a<-.9)continue;
    // Weight by how much this surface reflects along the borrowed ray.
    vec3 from=cameraPoint(fullUV(at),texelFetch(halfDepth,at,0).r);
    vec3 l=normalize(from+t.xyz-m.p),h=normalize(l+v);
    float w=min(ggxD(clamp(dot(m.n,h),0.,1.),a)*max(dot(m.n,l),0.)/max(t.w,1e-4),4.);
    w*=max(0.,1.-abs(dot(from-m.p,m.n))/(.05-m.p.z*.01));
    if(i<0)w=max(w,.05);
    // A lost ray says little, but one lucky hit must not speak for all.
    if(s.a<0.){total+=w*.2;lost+=w;continue;}
    // Small bright spots count less, or they would flicker.
    float calm=1./(1.+luma(s.rgb)*.25);
    sum+=vec4(s.rgb*s.a,s.a)*w*calm;
    total+=w*calm;
  }
  color=sum.a>1e-4?vec4(sum.rgb/sum.a,min(1.,sum.a/total)):vec4(0.,0.,0.,lost>total*2.5?-.5:0.);
}
`

const settle=frameBlock+mathGLSL+cameraGLSL+mirrorGLSL+`
uniform sampler2D now_,path,before,lastDepth;
out vec4 color;
// Bilinear read of the last result that skips surfaces without one.
vec4 remembered(vec2 at){
  vec2 p=at*vec2(halfSize)-.5,part=fract(p);
  ivec2 base=ivec2(floor(p));
  vec4 sum=vec4(0.);
  float total=0.;
  for(int i=0;i<4;i++){
    ivec2 o=ivec2(i&1,i>>1);
    vec4 s=texelFetch(before,clamp(base+o,ivec2(0),halfSize-1),0);
    vec2 b=mix(1.-part,part,vec2(o));
    float w=s.a<0.?0.:b.x*b.y;
    sum+=vec4(s.rgb*s.a,s.a)*w;
    total+=w;
  }
  return total<.05?vec4(-1.):vec4(sum.rgb/max(sum.a,1e-4),sum.a/total);
}
vec4 weighed(vec4 c){return vec4(c.rgb*max(c.a,0.)/(1.+luma(c.rgb)*.25),max(c.a,0.));}
void main(){
  ivec2 px=ivec2(gl_FragCoord.xy);
  vec4 c=texelFetch(now_,px,0);
  color=c;
  if(c.a<-.9||cameraCut>.5)return;
  bool lost=c.a<0.;
  Mirror m=mirrorAt(px);
  vec4 mean=vec4(0.),square=vec4(0.);
  float count=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec4 s=texelFetch(now_,clamp(px+ivec2(x,y),ivec2(0),halfSize-1),0);
    if(s.a<0.)continue;
    s=weighed(s);
    mean+=s;square+=s*s;count+=1.;
  }
  mean/=max(count,1.);
  vec4 room=sqrt(max(square/max(count,1.)-mean*mean,0.))*1.4+vec4(vec3(.01),.02);
  // A mirror image moves like a thing behind the glass, a dull shine like
  // the surface itself.
  float depth=length(texelFetch(path,px,0).xyz),dist=length(m.p);
  float image=1.-smoothstep(.12,.42,m.rough);
  vec4 world=vec4(toWorld(m.p*(1.+image*min(depth,900.)/dist)),1.);
  vec4 was=prevViewProj*world,here=cleanViewProj*world,ground=prevViewProj*vec4(toWorld(m.p),1.);
  vec2 old=(vec2(px)+.5)/vec2(halfSize)+(was.xy/was.w-here.xy/here.w)*.5;
  if(was.w<.1||any(lessThan(old,vec2(0.)))||any(greaterThan(old,vec2(1.))))return;
  float then=textureLod(lastDepth,old,0.).r;
  if(abs(then-ground.w)>.3+.12*ground.w)return;
  vec4 h=remembered(old);
  if(h.a<0.)return;
  if(lost){color=vec4(h.rgb,h.a*.96);return;}
  vec4 kept=mix(clamp(weighed(h),mean-room,mean+room),weighed(c),.09);
  vec3 light=kept.rgb/max(kept.a,1e-3);
  color=vec4(light/max(1.-luma(light)*.25,.02),kept.a);
}
`

// For the lighting pass. Needs frameBlock and occlusionGLSL, whose image also
// holds the distance of each half-size pixel. That pass is short of texture
// units: WebGL only promises 16.
export const reflectionGLSL=`
uniform sampler2D reflectionMap;
// rgb: light along the reflected ray, a: how far to trust it over the probes.
vec4 reflectionAt(vec2 uv,float depth,vec3 normal){
  if(quality<.5||depth>=1.||depth<.032)return vec4(0.);
  float z=proj[3][2]/(proj[2][2]+depth*2.-1.);
  vec2 at=(uv*screen.xy-.5)*.5,part=fract(at);
  ivec2 base=ivec2(floor(at)),last=textureSize(reflectionMap,0)-1;
  vec4 sum=vec4(0.);
  float total=0.;
  for(int i=0;i<4;i++){
    ivec2 o=ivec2(i&1,i>>1),px=min(base+o,last);
    vec4 s=texelFetch(reflectionMap,px,0);
    if(s.a<0.)continue;
    vec2 b=mix(1.-part,part,vec2(o));
    float off=(texelFetch(occlusionMap,px,0).b-z)/z,w=(b.x*b.y+.01)/(4e-4+off*off);
    sum+=vec4(s.rgb*s.a,s.a)*w;
    total+=w;
  }
  return sum.a>0.?vec4(sum.rgb/sum.a,sum.a/total):vec4(0.);
}
`

export class Reflections{
  constructor(ctx){
    this.ctx=ctx
    this.space=ScreenSpace.of(ctx)
    this.trace=ctx.screen(trace,'reflection rays')
    this.share=ctx.screen(share,'reflection sharing')
    this.settle=ctx.screen(settle,'reflection filter')
    this.seen=ctx.target({colors:['rgba16f','rgba16f'],filter:'nearest',label:'reflection rays'})
    this.resolved=ctx.target({colors:['rgba16f'],filter:'nearest',label:'reflection sharing'})
    this.sides=[0,1].map(()=>ctx.target({colors:['rgba16f'],label:'reflections'}))
    this.current=0
    this.active=false
    this.wait=true
  }
  get texture(){return this.active?this.sides[this.current].texture:this.ctx.black}
  resize(width,height,quality){
    this.space.resize(width,height)
    const on=quality>0,{width:w,height:h}=this.space
    // After a change the image of the frame before is still empty.
    if(this.size?.[0]!==w||this.size[1]!==h||this.quality!==quality)this.wait=true
    this.size=[w,h]
    this.quality=quality
    for(const t of [this.seen,this.resolved,...this.sides])t.resize(on?w:1,on?h:1)
  }
  // `history` is the lit image of the frame before, or null without one.
  render(frame,g,history){
    const {ctx,space,size}=this,gl=ctx.gl
    const ready=frame.quality>0&&!!history
    this.active=ready&&!this.wait
    this.wait=!ready
    if(!this.active){space.consume();return}
    gl.disable(gl.DEPTH_TEST)
    gl.depthMask(false)
    space.prepare(frame,g)
    space.consume()
    const pass=(program,target,name)=>{
      ctx.mark(name)
      target.bind()
      return program.use().set('halfSize',size).tex('gNormalMap',g.normal).tex('halfDepth',space.depth)
        .tex('gDepthMap',g.depth).tex('noiseTile',space.noise).tex('lastDepth',space.lastDepth)
    }
    pass(this.trace,this.seen,'reflection trace').tex('history',history)
    ctx.quad()
    const [seen,path]=this.seen.textures
    pass(this.share,this.resolved,'reflection share').tex('seen',seen).tex('path',path)
    ctx.quad()
    const before=this.sides[this.current].texture
    this.current^=1
    pass(this.settle,this.sides[this.current],'reflection settle')
      .tex('now_',this.resolved.texture).tex('path',path).tex('before',before)
    ctx.quad()
    gl.depthMask(true)
    gl.enable(gl.DEPTH_TEST)
  }
  bind(program){return program.tex('reflectionMap',this.texture)}
}
