import {frameBlock,mathGLSL} from './glsl.js'

// Reversible tone weighting. Averaging in this space keeps edges between a
// bright sky and a dark wall smooth, and one hot pixel cannot win a vote.
export const squashGLSL=`
uniform sampler2D exposureMap;
float peakOf(vec3 c){return max(c.r,max(c.g,c.b));}
vec3 squash(vec3 c,float gain){c=clamp(c,0.,6e4)*gain;return c/(1.+peakOf(c));}
vec3 unsquash(vec3 c,float gain){c=max(c,0.);return c/(max(1.-peakOf(c),2e-4)*gain);}
`
// Temporal antialiasing. Two textures travel from frame to frame:
//   0  rgb  filtered radiance, before exposure
//      a    how much the brightness of this pixel has been flickering
//   1  r    distance of the closest surface, negative when it was moving,
//           0 for the hand-held device
//      g    number of frames collected so far
const fragment=frameBlock+mathGLSL+squashGLSL+`
uniform sampler2D hdrMap,gDepthMap,gNormalMap,pastColor,pastPlace;
uniform vec3 lastEye;
uniform float fresh;
layout(location=0) out vec4 filtered;
layout(location=1) out vec2 place;

const float DEVICE_DEPTH=.0325;
vec3 toOpponent(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),.5*(c.r-c.b),dot(c,vec3(-.25,.5,-.25)));}
vec3 fromOpponent(vec3 c){float t=c.x-c.z;return vec3(t+c.y,c.x+c.z,t-c.y);}

// Catmull-Rom through five bilinear taps. Plain bilinear would soften the
// picture a little more on every frame of a slow pan.
vec4 recall(vec2 at,float gain){
  vec2 px=at*screen.xy,c=floor(px-.5)+.5,f=px-c;
  vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f);
  vec2 w=w1+w2,mid=(c+w2/w)*screen.zw,a=(c-1.)*screen.zw,b=(c+2.)*screen.zw;
  vec4 centre=textureLod(pastColor,mid,0.);
  float k=w.x*w.y,n=w.x*w0.y,s=w.x*w3.y,l=w0.x*w.y,r=w3.x*w.y;
  vec3 sum=squash(centre.rgb,gain)*k
    +squash(textureLod(pastColor,vec2(mid.x,a.y),0.).rgb,gain)*n
    +squash(textureLod(pastColor,vec2(mid.x,b.y),0.).rgb,gain)*s
    +squash(textureLod(pastColor,vec2(a.x,mid.y),0.).rgb,gain)*l
    +squash(textureLod(pastColor,vec2(b.x,mid.y),0.).rgb,gain)*r;
  return vec4(max(sum/(k+n+s+l+r),0.),centre.a);
}
void main(){
  ivec2 px=ivec2(gl_FragCoord.xy),last=ivec2(screen.xy)-1,front=px;
  float gain=texelFetch(exposureMap,ivec2(0),0).r,near=2.,weight=0.;
  // This frame shows every point shifted by the jitter. Weigh neighbours
  // by how far their sample really is from the centre of the pixel.
  vec2 shift=jitter.xy*.5*screen.xy;
  vec3 sum=vec3(0.),m1=vec3(0.),m2=vec3(0.);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    ivec2 q=clamp(px+ivec2(x,y),ivec2(0),last);
    vec3 c=toOpponent(squash(texelFetch(hdrMap,q,0).rgb,gain));
    float d=texelFetch(gDepthMap,q,0).r;
    if(d<near){near=d;front=q;}
    vec2 o=vec2(x,y)-shift;
    float w=exp(-2.29*dot(o,o));
    sum+=c*w;weight+=w;
    m1+=c;m2+=c*c;
  }
  vec3 mean=m1/9.,spread=sqrt(max(m2/9.-mean*mean,0.)),now=sum/weight;

  // Follow the closest surface around the pixel, so that the soft edge of
  // an object moves with the object.
  int kind=int(texelFetch(gNormalMap,front,0).w);
  bool device=near<DEVICE_DEPTH,moving=!device&&(kind==4||kind==2);
  vec4 h=invViewProj*vec4(vec3((vec2(front)+.5)*screen.zw,near)*2.-1.,1.);
  vec3 world=h.xyz/h.w;
  if(near>=1.)world=eye+(world-eye)*64.;
  vec4 here=cleanViewProj*vec4(world,1.),before=prevViewProj*vec4(world,1.);
  vec2 at=here.xy/here.w,motion=device?vec2(0.):(before.xy/before.w-at)*.5;
  vec2 back=(vec2(px)+.5)*screen.zw+motion;
  float expected=min(before.w,6e4),distanceNow=device?0.:min(here.w,6e4);

  float count=0.;
  vec3 old=now;
  float flicker=0.;
  if(fresh<.5&&before.w>0.&&all(greaterThan(back,vec2(0.)))&&all(lessThan(back,vec2(1.)))){
    // Which surface does the history belong to? Of the four texels around
    // the spot, take the one that fits best.
    ivec2 corner=ivec2(floor(back*screen.xy-.5));
    float fit=1e9,seen=0.;
    bool wasMoving=false,wasDevice=false;
    for(int i=0;i<4;i++){
      vec2 s=texelFetch(pastPlace,clamp(corner+ivec2(i&1,i>>1),ivec2(0),last),0).rg;
      float d=abs(s.r),gap=abs(d-expected);
      wasMoving=wasMoving||s.r<0.;
      wasDevice=wasDevice||d==0.;
      if(gap<fit){fit=gap;seen=d;count=s.g;}
    }
    if(device)count=wasDevice?count:0.;
    else if(wasDevice||wasMoving&&!moving)count=0.;
    else if(!moving){
      // Where is that surface now? Within a pixel it still shapes this one,
      // even if this frame's samples missed it, as they do on thin wires.
      vec4 q=cleanViewProj*vec4(lastEye+(world-lastEye)*(seen/expected),1.);
      float apart=length((q.xy/q.w-at)*.5*screen.xy);
      count*=1.-smoothstep(.9,2.2,apart);
    }
  }
  if(count>.5){
    vec4 past=recall(back,gain);
    old=toOpponent(past.rgb);
    flicker=past.a;
  }
  // Keep the history inside the colours seen around the pixel now. Pixels
  // that have been flickering because a detail is thinner than a pixel get
  // more room, so the detail settles instead of blinking.
  vec3 room=spread*(moving?.9:1.2)+vec3(1.,.5,.5)*(moving?0.:flicker)+1e-4;
  vec3 off=(old-mean)/room;
  float outside=max(abs(off.x),max(abs(off.y),abs(off.z)));
  if(outside>1.){old=mean+(old-mean)/outside;flicker/=outside;}
  float speed=length(motion*screen.xy);
  float least=moving?mix(.12,.42,smoothstep(1.,2.5,outside)):mix(.055,.085,clamp(speed*.25,0.,1.));
  float blend=max(1./(count+1.),least);
  // The first frames after something moved away have too few samples of
  // their own. Borrow from the neighbours until enough are collected.
  now=mix(now,mean,.55*clamp(1.-count*.4,0.,1.)*(fresh>.5?0.:1.));
  float jump=now.x-old.x;
  vec3 c=unsquash(fromOpponent(mix(old,now,blend)),gain);
  filtered=vec4(min(c,vec3(6e4)),sqrt(max((1.-blend)*(flicker*flicker+blend*jump*jump),0.)));
  place=vec2(moving?-distanceNow:distanceNow,min(count+1.,32.));
}
`

// Edge filter for the low preset, which keeps no history. It finds the two
// ends of a stair step and slides the pixel along the ideal line.
const edgeFragment=frameBlock+mathGLSL+squashGLSL+`
uniform sampler2D hdrMap;
out vec4 filtered;
ivec2 last;
float gain;
vec3 at(ivec2 q){return squash(texelFetch(hdrMap,clamp(q,ivec2(0),last),0).rgb,gain);}
float tone(vec3 c){return sqrt(dot(c,vec3(.299,.587,.114)));}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  last=ivec2(screen.xy)-1;
  gain=texelFetch(exposureMap,ivec2(0),0).r;
  vec3 c=at(p);
  float m=tone(c),n=tone(at(p+ivec2(0,1))),s=tone(at(p-ivec2(0,1))),e=tone(at(p+ivec2(1,0))),w=tone(at(p-ivec2(1,0)));
  float high=max(m,max(max(n,s),max(e,w))),low=min(m,min(min(n,s),min(e,w))),range=high-low;
  if(range<max(.035,high*.09)){filtered=vec4(unsquash(c,gain),1.);return;}
  float ne=tone(at(p+1)),sw=tone(at(p-1)),nw=tone(at(p+ivec2(-1,1))),se=tone(at(p+ivec2(1,-1)));
  float acrossY=abs(ne+se-2.*e)+2.*abs(n+s-2.*m)+abs(nw+sw-2.*w);
  float acrossX=abs(ne+nw-2.*n)+2.*abs(e+w-2.*m)+abs(se+sw-2.*s);
  bool flat_=acrossY>=acrossX;            // the edge runs left to right
  ivec2 step_=flat_?ivec2(0,1):ivec2(1,0),along=step_.yx;
  float up=flat_?n:e,down=flat_?s:w;
  float gradUp=abs(up-m),gradDown=abs(down-m);
  if(gradUp<gradDown){step_=-step_;up=down;gradUp=gradDown;}
  float middle=.5*(m+up),limit=gradUp*.25;
  // Walk both ways until the pair of pixels no longer straddles the edge.
  float endA=0.,endB=0.;
  int a=0,b=0;
  bool openA=true,openB=true;
  for(int i=1;i<=10&&(openA||openB);i++){
    int d=i<5?i:i*2-4;
    if(openA){a=d;ivec2 q=p-along*d;endA=.5*(tone(at(q))+tone(at(q+step_)))-middle;openA=abs(endA)<limit;}
    if(openB){b=d;ivec2 q=p+along*d;endB=.5*(tone(at(q))+tone(at(q+step_)))-middle;openB=abs(endB)<limit;}
  }
  float nearest=float(min(a,b)),span=float(a+b);
  bool right=((a<b?endA:endB)<0.)!=(m-middle<0.);
  float slide=right?.5-nearest/span:0.;
  // Single bright or dark pixels have no edge to follow.
  float average=(2.*(n+s+e+w)+ne+nw+se+sw)/12.,lone=smoothstep(0.,1.,clamp(abs(average-m)/range,0.,1.));
  slide=max(slide,lone*lone*.6);
  filtered=vec4(unsquash(mix(c,at(p+step_),slide),gain),1.);
}
`

export class Temporal{
  constructor(ctx){
    this.ctx=ctx
    this.filter=ctx.screen(fragment,'temporal')
    this.edges=ctx.screen(edgeFragment,'edges')
    this.frames=[0,1].map(()=>ctx.target({colors:['rgba16f','rg16f'],label:'history'}))
    this.plain=ctx.target({colors:['r11g11b10f'],label:'edges'})
    this.index=0
    this.fresh=true
  }
  // Last finished frame, linear radiance before exposure.
  get texture(){return this.quality===0?this.plain.texture:this.frames[this.index].texture}
  reset(){this.fresh=true}
  resize(width,height,quality){
    if(this.quality===quality&&this.width===width&&this.height===height)return
    Object.assign(this,{width,height,quality})
    // Only one of the two paths holds memory.
    for(const f of this.frames)quality>0?f.resize(width,height):f.resize(1,1)
    quality>0?this.plain.resize(1,1):this.plain.resize(width,height)
    this.fresh=true
  }
  render(frame,g,hdr,exposure){
    if(this.quality===0){
      this.plain.bind()
      this.edges.use().tex('hdrMap',hdr).tex('exposureMap',exposure)
      this.ctx.quad()
      return this.plain.texture
    }
    const past=this.frames[this.index],next=this.frames[this.index^=1]
    const e=frame.lastEye
    next.bind()
    this.filter.use().tex('hdrMap',hdr).tex('gDepthMap',g.depth).tex('gNormalMap',g.normal)
      .tex('pastColor',past.textures[0]).tex('pastPlace',past.textures[1]).tex('exposureMap',exposure)
      .set('lastEye',e.x,e.y,e.z).set('fresh',this.fresh||frame.cut?1:0)
    this.ctx.quad()
    this.fresh=false
    return next.texture
  }
}
