import {frameBlock,mathGLSL,trackBlock} from './glsl.js'

// Reversible tone weighting. Averaging in this space keeps edges between a
// bright sky and a dark wall smooth, and one hot pixel cannot win a vote.
// The weighting is constant: the history can then be stored, resampled and
// blended in one and the same space. Converting on every read brightened the
// edges a little each time, until thin bright lines had doubled in width.
export const squashGLSL=`
const float WEIGHTING=.42;
float peakOf(vec3 c){return max(c.r,max(c.g,c.b));}
vec3 squash(vec3 c){c=clamp(c,0.,6e4)*WEIGHTING;return c/(1.+peakOf(c));}
vec3 unsquash(vec3 c){c=max(c,0.);return c/(max(1.-peakOf(c),5e-5)*WEIGHTING);}
`
// Weights of a six-tap interpolator at distance f from the third tap. The
// usual Catmull-Rom loses a little contrast and lags a little on every read.
// After ten reads of a slow pan, fine lines had half their contrast left and
// sat a third of a pixel behind. This one was fitted to be exact on slopes
// and curves and flat up to a quarter of a cycle per pixel.
export const kernelGLSL=`
vec2 tapA(vec2 f){return f*(1.-f)*(.08903+f*(.02004+f*(-.0781+f*.02286)));}
vec2 tapB(vec2 f){return f*(1.-f)*(-.62548+f*(.14201+f*(.27826-f*.09787)));}
vec2 tapC(vec2 f){return (1.-f)*(1.+f*(.78842+f*(-.61383+f*(-.35662+f*.17932))));}
`
// Temporal antialiasing. Two textures travel from frame to frame:
//   0  rgb  filtered picture in the tone-weighted space
//      a    how much the brightness of this pixel has been flickering
//   1  r    distance of the closest surface, negative when it was moving,
//           0 for the hand-held device
//      g    number of frames collected so far
// A third holds the same picture as plain radiance for bloom and reflections.
const fragment=frameBlock+mathGLSL+trackBlock+squashGLSL+kernelGLSL+`
uniform sampler2D hdrMap,gDepthMap,gNormalMap,gEmitMap,gTrackMap,pastColor,pastPlace;
uniform vec3 lastEye;
uniform float fresh;
uniform mat4 deviceBack; // clip space of the device, from this picture to the last
layout(location=0) out vec4 filtered;
layout(location=1) out vec2 place;
layout(location=2) out vec3 radiance;

const float DEVICE_SLICE=.032,DEVICE_DEPTH=.0325; // see geometry-pass.js
vec3 toOpponent(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),.5*(c.r-c.b),dot(c,vec3(-.25,.5,-.25)));}
vec3 fromOpponent(vec3 c){float t=c.x-c.z;return vec3(t+c.y,c.x+c.z,t-c.y);}

vec3 past(float x,float y){return textureLod(pastColor,vec2(x,y),0.).rgb;}
// Thirteen bilinear taps. The corners weigh little, but without them the
// weights miss one by 4% on diagonal moves, and that error compounds.
vec4 recall(vec2 at){
  vec2 px=at*screen.xy,c=floor(px-.5)+.5,f=px-c,t=screen.zw;
  vec2 a=tapA(f),b=tapB(f),n=tapC(f),q=tapC(1.-f),d=tapB(1.-f),e=tapA(1.-f),m=n+q,l=a+b,h=d+e;
  vec2 o=c*t,k=(c+q/m)*t,u=o-t,v=o+2.*t;
  vec4 centre=textureLod(pastColor,k,0.);
  vec3 sum=centre.rgb*m.x*m.y
    +m.y*(a.x*past(u.x-t.x,k.y)+b.x*past(u.x,k.y)+d.x*past(v.x,k.y)+e.x*past(v.x+t.x,k.y))
    +m.x*(a.y*past(k.x,u.y-t.y)+b.y*past(k.x,u.y)+d.y*past(k.x,v.y)+e.y*past(k.x,v.y+t.y))
    +l.x*l.y*past(u.x,u.y)+h.x*l.y*past(v.x,u.y)+l.x*h.y*past(u.x,v.y)+h.x*h.y*past(v.x,v.y);
  return vec4(max(sum,0.),centre.a);
}
void main(){
  ivec2 px=ivec2(gl_FragCoord.xy),last=ivec2(screen.xy)-1,front=px;
  float near=2.,weight=0.;
  // This frame shows every point shifted by the jitter. Weigh neighbours
  // by how far their sample really is from the centre of the pixel.
  vec2 shift=jitter.xy*.5*screen.xy;
  vec3 sum=vec3(0.),m1=vec3(0.),m2=vec3(0.);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    ivec2 q=clamp(px+ivec2(x,y),ivec2(0),last);
    vec3 c=toOpponent(squash(texelFetch(hdrMap,q,0).rgb));
    float d=texelFetch(gDepthMap,q,0).r;
    if(d<near){near=d;front=q;}
    vec2 o=vec2(x,y)-shift;
    float w=exp(-4.*dot(o,o));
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
  // Things that move say how they got here. Of some, like walking people,
  // only the way of the camera is known: they are loose.
  int number=moving?int(texelFetch(gTrackMap,front,0).r*255.+.5):0;
  // The smooth bodies of people-shaders.js know it for every pixel.
  vec3 told=kind==2?texelFetch(gEmitMap,front,0).rgb:vec3(0.);
  bool bent=moving&&told.b>.5,loose=moving&&number==0&&!bent;
  if(bent)number=0;
  vec3 then=number>1?placeBefore(world,number):world;
  vec4 here=cleanViewProj*vec4(world,1.),before=prevViewProj*vec4(then,1.);
  vec2 at=here.xy/here.w,motion=(before.xy/before.w-at)*.5;
  if(bent)motion=told.rg*screen.zw*vec2(mod(floor(told.b-.5),2.)>.5?-1.:1.,told.b>2.5?-1.:1.);
  if(device){
    // It sways in front of the camera, whatever the camera does.
    vec2 spot=(vec2(front)+.5)*screen.zw*2.-1.;
    vec4 was=deviceBack*vec4(spot,near*2./DEVICE_SLICE-1.,1.);
    motion=(was.xy/was.w-spot+jitter.xy)*.5;
  }
  vec2 back=(vec2(px)+.5)*screen.zw+motion;
  float expected=min(before.w,6e4),distanceNow=device?0.:min(here.w,6e4);

  float count=0.;
  vec3 old=now;
  float flicker=0.;
  if(fresh<.5&&(device||before.w>0.)&&all(greaterThan(back,vec2(0.)))&&all(lessThan(back,vec2(1.)))){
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
    // Something that moves shares no history with what stood still.
    if(device?!wasDevice:wasDevice||wasMoving!=moving)count=0.;
    else if(moving&&!loose)count*=1.-smoothstep(.2,.7,fit/(1.+.05*expected));
    else if(!device&&!moving){
      // Where is that surface now? Within a pixel it still shapes this one,
      // even if this frame's samples missed it, as they do on thin wires.
      vec4 q=cleanViewProj*vec4(lastEye+(world-lastEye)*(seen/expected),1.);
      float apart=length((q.xy/q.w-at)*.5*screen.xy);
      count*=1.-smoothstep(.9,2.2,apart);
    }
  }
  if(count>.5){
    vec4 kept=recall(back);
    old=toOpponent(kept.rgb);
    flicker=kept.a;
  }
  // Keep the history inside the colours seen around the pixel now. Pixels
  // that have been flickering because a detail is thinner than a pixel get
  // more room, so the detail settles instead of blinking.
  vec3 room=spread*1.25+vec3(1.,.5,.5)*(loose?0.:flicker)+1e-4;
  vec3 off=abs(old-mean)/room;
  float outside=max(off.x,max(off.y,off.z));
  if(outside>1.){old=mean+(old-mean)/outside;flicker/=outside;}
  // The first frames after something moved away have too few samples of
  // their own. Borrow from the neighbours until enough are collected.
  if(fresh<.5&&!loose)now=mix(now,mean,.55*clamp(1.-count*.4,0.,1.));
  float jump=now.x-old.x,speed=length(motion*screen.xy);
  // A change far beyond the usual flicker is news: a spark, a flash, the
  // edge of a shadow. Show it at once instead of fading it in.
  float usual=loose?2.5*flicker+.025:4.*flicker+.08;
  float news=.6*smoothstep(1.,2.2,abs(jump)/usual);
  float least=loose?mix(.12,.42,smoothstep(1.,2.5,outside)):mix(.055,.15,clamp(speed*.25,0.,1.));
  float blend=max(max(1./(count+1.),least),news);
  vec3 c=max(fromOpponent(mix(old,now,blend)),0.);
  // One flash must not open the door for its own trail, so the allowance
  // grows a step at a time. A wire that keeps blinking earns it in frames.
  float swing=sqrt(max((1.-blend)*(flicker*flicker+blend*jump*jump),0.));
  filtered=vec4(c,min(swing,flicker*1.4+.012));
  radiance=min(unsquash(c),vec3(6e4));
  place=vec2(moving?-distanceNow:distanceNow,min(count+1.,32.));
}
`

// Edge filter for the low preset, which keeps no history. It finds the two
// ends of a stair step and slides the pixel along the ideal line.
const edgeFragment=frameBlock+mathGLSL+squashGLSL+`
uniform sampler2D hdrMap;
layout(location=0) out vec4 filtered;
layout(location=1) out vec3 radiance;
ivec2 last;
void keep(vec3 c){filtered=vec4(c,0.);radiance=min(unsquash(c),vec3(6e4));}
vec3 at(ivec2 q){return squash(texelFetch(hdrMap,clamp(q,ivec2(0),last),0).rgb);}
float tone(vec3 c){return sqrt(dot(c,vec3(.299,.587,.114)));}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  last=ivec2(screen.xy)-1;
  vec3 c=at(p);
  float m=tone(c),n=tone(at(p+ivec2(0,1))),s=tone(at(p-ivec2(0,1))),e=tone(at(p+ivec2(1,0))),w=tone(at(p-ivec2(1,0)));
  float high=max(m,max(max(n,s),max(e,w))),low=min(m,min(min(n,s),min(e,w))),range=high-low;
  if(range<max(.035,high*.09)){keep(c);return;}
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
  keep(mix(c,at(p+step_),slide));
}
`

export class Temporal{
  constructor(ctx){
    this.ctx=ctx
    this.filter=ctx.screen(fragment,'temporal')
    this.edges=ctx.screen(edgeFragment,'edges')
    this.frames=[0,1].map(()=>ctx.target({colors:['rgba16f','rg16f','r11g11b10f'],label:'history'}))
    this.plain=ctx.target({colors:['rgba16f','r11g11b10f'],label:'edges'})
    this.index=0
    this.fresh=true
  }
  get last(){return this.quality===0?this.plain:this.frames[this.index]}
  // The last finished frame, tone-weighted for the final pass.
  get picture(){return this.last.textures[0]}
  // The same frame as linear radiance before exposure.
  get radiance(){return this.last.textures.at(-1)}
  reset(){this.fresh=true}
  resize(width,height,quality){
    if(this.quality===quality&&this.width===width&&this.height===height)return
    Object.assign(this,{width,height,quality})
    // Only one of the two paths holds memory.
    for(const f of this.frames)quality>0?f.resize(width,height):f.resize(1,1)
    quality>0?this.plain.resize(1,1):this.plain.resize(width,height)
    this.fresh=true
  }
  render(frame,g,hdr){
    if(this.quality===0){
      this.plain.bind()
      this.edges.use().tex('hdrMap',hdr)
      this.ctx.quad()
      return
    }
    const past=this.frames[this.index],next=this.frames[this.index^=1]
    const e=frame.lastEye
    next.bind()
    this.filter.use().tex('hdrMap',hdr).tex('gDepthMap',g.depth).tex('gNormalMap',g.normal).tex('gEmitMap',g.emit).tex('gTrackMap',g.track)
      .tex('pastColor',past.textures[0]).tex('pastPlace',past.textures[1])
      .set('lastEye',e.x,e.y,e.z)
      .set('deviceBack',frame.deviceBack.elements)
      .set('fresh',this.fresh||frame.cut?1:0)
    this.ctx.quad()
    this.fresh=false
  }
}
