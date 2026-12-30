import {frameBlock,mathGLSL,KIND} from './glsl.js'
import {ScreenSpace,cameraGLSL,diceGLSL,facingGLSL} from './screen-space.js'

// Ambient occlusion and contact shadows at half size, in two passes:
//   search  horizons around each pixel for two radii, and a short march
//           towards the sun
//   settle  blur along surfaces, then average with the frames before
// Result: r = open share of the sky, g = sun past small things close by,
// b = distance, a = number of frames averaged.

// Metres. The first radius shapes corners, ledges and the feet of things. The
// second darkens alleys, arcades and the space between vehicles.
const NEAR=2.2,WIDE=9
// How much of the extra shade found by the wide radius is kept. The light
// volume of the city already darkens whole streets.
const WIDE_SHARE=.6

const search=frameBlock+mathGLSL+cameraGLSL+diceGLSL+`
const int LEAF=${KIND.LEAF},SKIN=${KIND.SKIN};
uniform sampler2D gDepthMap,gNormalMap,halfDepth;
uniform ivec2 halfSize;
out vec4 found;
${facingGLSL}
float quickAcos(float x){
  float a=min(abs(x),1.),r=(1.5707963-.156583*a)*sqrt(1.-a);
  return x>=0.?r:PI-r;
}
// Cosine of the angle between the eye and what stands at a half-size pixel,
// for both radii. Beyond a radius it falls back to the bare hemisphere.
vec2 rise(vec2 at,int level,vec3 p,vec3 n,vec3 v,float low,vec2 reach){
  ivec2 px=clamp(ivec2(at)>>level,ivec2(0),max(halfSize>>level,ivec2(1))-1);
  vec3 d=cameraPoint(((vec2(px)+.5)*float(2<<level)-.5)*screen.zw,texelFetch(halfDepth,px,level).r)-p;
  // Paint, joints and rounding errors in depth lie within a few centimetres
  // of the surface. Without this every road marking gets a dark outline.
  d-=n*clamp(dot(d,n),0.,.03-p.z*.0012);
  // Things in front of the surface count as thin: rails, signs, people.
  float span=length(vec3(d.xy,d.z*1.35));
  return mix(vec2(low),vec2(dot(d,v)/max(length(d),1e-4)),clamp((reach-span)/(reach*.62),0.,1.));
}
// Ground-truth ambient occlusion: the cosine weighted opening between the
// horizons on both sides, averaged over a few slices around the view ray.
float ambient(ivec2 px,vec3 p,vec3 n,vec4 r){
  vec3 v=normalize(-p);
  float scale=proj[1][1]*float(halfSize.y)*.5/-p.z;
  vec2 pixels=min(vec2(${NEAR.toFixed(1)},${WIDE.toFixed(1)})*scale,vec2(.55,1.)*float(halfSize.y));
  vec2 reach=pixels/scale,sum=vec2(0.);
  if(pixels.y<2.5)return 1.;
  int slices=quality>1.5?3:2,close=quality>.5?4:5,all=close+(quality>1.5?3:quality>.5?2:0);
  for(int s=0;s<slices;s++){
    float turn=(float(s)+r.x)*PI/float(slices),shift=fract(r.y+float(s)*.618);
    vec3 along=vec3(cos(turn),sin(turn),0.);
    vec3 side=along-dot(along,v)*v,axis=normalize(cross(side,v)),inSlice=n-axis*dot(n,axis);
    float size=max(length(inSlice),1e-4),cosN=clamp(dot(inSlice,v)/size,0.,1.);
    float tilt=sign(dot(side,inSlice))*quickAcos(cosN),sinN=sin(tilt);
    vec2 right=vec2(-sinN),left=vec2(sinN);
    for(int i=0;i<all;i++){
      float t=i<close?pixels.x*pow((float(i)+shift)/float(close),1.8):
        mix(pixels.x,pixels.y,pow((float(i-close)+shift)/float(all-close),1.3));
      t+=1.2;
      int level=clamp(int(log2(t)-2.8),0,4);
      vec2 at=vec2(px)+.5,o=along.xy*t;
      right=max(right,rise(at+o,level,p,n,v,-sinN,reach));
      left=max(left,rise(at-o,level,p,n,v,sinN,reach));
    }
    for(int k=0;k<2;k++){
      float a=quickAcos(right[k]),b=-quickAcos(left[k]);
      sum[k]+=size*.25*(2.*cosN+2.*(a+b)*sinN-cos(2.*a-tilt)-cos(2.*b-tilt));
    }
  }
  sum=clamp(sum/float(slices),0.,1.);
  float open=quality>.5?sum.x*mix(1.,min(1.,sum.y/max(sum.x,.02)),${WIDE_SHARE}):sum.x;
  return mix(1.,open,smoothstep(2.5,9.,pixels.y));
}
// Short march towards the sun for what the shadow map is too coarse to hold:
// tyres on asphalt, shoes, kerbs, window ledges.
float contact(vec3 p,vec3 n,float noise){
  float z=-p.z;
  vec3 l=mat3(view)*sun;
  if(sunOn<.5||dot(n,l)<.02||z>120.)return 1.;
  float reach=clamp(z*.045,.35,1.2),thick=.08+reach*.45,lift=.032+z*.0016;
  vec3 start=p+n*(.004+z*.0008);
  vec4 a=proj*vec4(start,1.),b=proj*vec4(start+l*reach,1.);
  if(b.w<.2)b=mix(a,b,clamp((a.w-.2)/max(a.w-b.w,1e-4),0.,1.));
  // Screen position and inverse distance both run straight along the ray.
  vec3 from=vec3(a.xy/a.w*.5+.5,1./a.w),to=vec3(b.xy/b.w*.5+.5,1./b.w);
  int count=quality>1.5?14:quality>.5?11:8;
  float shade=0.;
  for(int i=0;i<count;i++){
    float t=(float(i)+noise)/float(count);
    vec3 q=mix(from,to,t*(.35+.65*t));
    if(any(lessThan(q.xy,vec2(0.)))||any(greaterThan(q.xy,vec2(1.))))break;
    ivec2 px=min(ivec2(q.xy*screen.xy),ivec2(screen.xy)-1);
    float s=axisDistance(texelFetch(gDepthMap,px,0).r),gap=1./q.z-s;
    if(gap<=0.||gap>thick)continue;
    // Only what rises above the receiving plane casts. Flat ground can
    // therefore never shade itself, whatever the depth precision.
    if(dot(cameraPoint((vec2(px)+.5)*screen.zw,s)-p,n)<lift)continue;
    vec2 edge=min(q.xy,1.-q.xy);
    shade=(1.-smoothstep(.55,1.,t))*smoothstep(0.,.03,min(edge.x,edge.y));
    break;
  }
  return 1.-shade*(1.-smoothstep(70.,120.,z));
}
void main(){
  ivec2 px=ivec2(gl_FragCoord.xy),full=fullPixel(px);
  float z=texelFetch(halfDepth,px,0).r;
  if(z>=NOTHING){found=vec4(1.,1.,NOTHING,0.);return;}
  vec4 packed_=texelFetch(gNormalMap,full,0),r=dice(px);
  vec3 p=cameraPoint(fullUV(px),z),n=mat3(view)*normalize(packed_.xyz);
  if(int(packed_.w)==LEAF){
    // A crown is a cloud of cards that cut through each other. Seen from the
    // front each card is open, and its own shadow comes from the shadow map.
    found=vec4(ambient(px,p,normalize(n*.4+normalize(-p)),r),1.,z,0.);
    return;
  }
  n=facingAt(full,p,n);
  float sunny=contact(p,n,r.z);
  // The flat triangles of a round body must not shade each other, see shade.js.
  if(int(packed_.w)==SKIN)sunny=mix(1.,sunny,smoothstep(.1,.5,dot(n,mat3(view)*sun)));
  found=vec4(ambient(px,p,n,r),sunny,z,0.);
}
`

const settle=frameBlock+cameraGLSL+`
uniform sampler2D found,history;
uniform ivec2 halfSize;
out vec4 kept;
float inverseAt(ivec2 px){return 1./texelFetch(found,clamp(px,ivec2(0),halfSize-1),0).b;}
void main(){
  ivec2 px=ivec2(gl_FragCoord.xy);
  vec4 c=texelFetch(found,px,0);
  if(c.b>=NOTHING){kept=vec4(1.,1.,NOTHING,0.);return;}
  // One over the distance is linear across a plane, so its slope predicts
  // every neighbour on the same surface, even on a road seen at an angle.
  float inv=1./c.b;
  vec2 back=inv-vec2(inverseAt(px-ivec2(1,0)),inverseAt(px-ivec2(0,1)));
  vec2 ahead=vec2(inverseAt(px+ivec2(1,0)),inverseAt(px+ivec2(0,1)))-inv;
  vec2 slope=mix(back,ahead,step(abs(ahead),abs(back)));
  vec2 sum=vec2(0.),square=vec2(0.),total=vec2(0.);
  int radius=quality>.5?2:1;
  for(int y=-radius;y<=radius;y++)for(int x=-radius;x<=radius;x++){
    vec4 s=texelFetch(found,clamp(px+ivec2(x,y),ivec2(0),halfSize-1),0);
    float miss=abs(1./s.b-inv-dot(slope,vec2(x,y)))/inv;
    // Contact shadows keep a tighter blur than the soft ambient term.
    vec2 w=max(0.,1.-miss*40.)*exp(-float(x*x+y*y)*vec2(.16,.42));
    sum+=w*s.rg;square+=w*s.rg*s.rg;total+=w;
  }
  vec2 mean=sum/total,room=sqrt(max(square/total-mean*mean,0.))*.7+.03;
  vec4 world=vec4(toWorld(cameraPoint(fullUV(px),c.b)),1.);
  vec4 was=prevViewProj*world,now=cleanViewProj*world;
  vec2 old=(vec2(px)+.5)/vec2(halfSize)+(was.xy/was.w-now.xy/now.w)*.5;
  float frames=0.;
  if(cameraCut<.5&&was.w>.1&&all(greaterThan(old,vec2(0.)))&&all(lessThan(old,vec2(1.)))){
    vec4 before=textureLod(history,old,0.);
    float tolerance=c.b*(.02+1.5*c.b*length(slope));
    if(abs(before.b-was.w)<tolerance){
      frames=min(before.a+1.,14.);
      mean=mix(clamp(before.rg,mean-room,mean+room),mean,1./(frames+1.));
    }
  }
  kept=vec4(mean,c.b,frames);
}
`

// For the lighting pass. Needs frameBlock.
export const occlusionGLSL=`
uniform sampler2D occlusionMap;
// x: open share of the sky, y: sun past small things close by. Takes the
// half-size pixels that lie on the same surface as the full-size one.
vec2 occlusionAt(vec2 uv,float depth,vec3 normal){
  if(depth>=1.||depth<.032)return vec2(1.);
  float z=proj[3][2]/(proj[2][2]+depth*2.-1.);
  vec2 at=(uv*screen.xy-.5)*.5,part=fract(at);
  ivec2 base=ivec2(floor(at)),last=textureSize(occlusionMap,0)-1;
  vec3 sum=vec3(0.);
  for(int i=0;i<4;i++){
    ivec2 o=ivec2(i&1,i>>1);
    vec4 s=texelFetch(occlusionMap,min(base+o,last),0);
    vec2 b=mix(1.-part,part,vec2(o));
    float off=(s.b-z)/z;
    sum+=vec3(s.rg,1.)*(b.x*b.y+.01)/(4e-4+off*off);
  }
  return sum.xy/sum.z;
}
// Light that bounces inside a corner takes on the colour of its walls and
// brightens pale materials (Jimenez et al. 2016).
vec3 multiBounce(float ao,vec3 albedo){
  vec3 a=2.0404*albedo-.3324,b=-4.7951*albedo+.6417,c=2.7552*albedo+.6903;
  return max(vec3(ao),((ao*a+b)*ao+c)*ao);
}
// The part of a reflection that is blocked, narrower for smooth surfaces.
float specularOcclusion(float nv,float ao,float rough){
  return clamp(pow(nv+ao,exp2(-16.*rough-1.))-1.+ao,0.,1.);
}
`

export class Occlusion{
  constructor(ctx){
    this.ctx=ctx
    this.space=ScreenSpace.of(ctx)
    this.search=ctx.screen(search,'occlusion')
    this.settle=ctx.screen(settle,'occlusion filter')
    this.found=ctx.target({colors:['rgba16f'],filter:'nearest',label:'occlusion'})
    this.sides=[0,1].map(()=>ctx.target({colors:['rgba16f'],label:'occlusion history'}))
    this.current=0
  }
  get texture(){return this.sides[this.current].texture}
  resize(width,height){
    this.space.resize(width,height)
    const {width:w,height:h}=this.space
    this.size=[w,h]
    for(const t of [this.found,...this.sides])t.resize(w,h)
  }
  render(frame,g){
    const {ctx,space}=this,gl=ctx.gl
    gl.disable(gl.DEPTH_TEST)
    gl.depthMask(false)
    space.consume()
    space.prepare(frame,g)
    ctx.mark('occlusion search')
    this.found.bind()
    this.search.use().set('halfSize',this.size)
      .tex('gDepthMap',g.depth).tex('gNormalMap',g.normal).tex('halfDepth',space.depth).tex('noiseTile',space.noise)
    ctx.quad()
    ctx.mark('occlusion settle')
    const history=this.texture
    this.current^=1
    this.sides[this.current].bind()
    this.settle.use().set('halfSize',this.size).tex('found',this.found.texture).tex('history',history)
    ctx.quad()
    gl.depthMask(true)
    gl.enable(gl.DEPTH_TEST)
  }
  bind(program){return program.tex('occlusionMap',this.texture)}
}
