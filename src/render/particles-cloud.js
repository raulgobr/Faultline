import {frameBlock,lightBlock,mathGLSL} from './glsl.js'
import {beamGLSL} from './light-beams.js'
import {shadowGLSL} from './shadows.js'
import {environmentGLSL,cityLightGLSL,hazeGLSL,dustShadeGLSL} from './modules.js'
import {heatGLSL} from './particles-heat.js'
import {visorGLSL} from './visor.js'

// Smoke, dust, burning gas and flames. Every sprite is a real volume: a
// ball that is marched in a few steps through the noise cube, with the
// scene in front of or inside it. Sun, sky and lamps light each step, and
// hot gas glows by its temperature. They are drawn at half resolution.
const shared=`
flat VARY vec4 ball;      // centre, bounding radius
flat VARY vec3 radii;
flat VARY vec4 state;     // age 0-1, random number, heat, share of sunlight
flat VARY vec4 tone;      // linear colour, opacity
flat VARY float id;
flat VARY vec3 skyTop,skyLow,lamp,lampWay;
flat VARY mat3 roll;
flat VARY vec3 veil;      // shares of view, sun and sky left by the collapse dust
flat VARY vec2 incline;     // metres up per metre to the east and the south, only under a bed of flames
`
const vertex=frameBlock+lightBlock+mathGLSL+beamGLSL+environmentGLSL+cityLightGLSL+dustShadeGLSL+`
layout(location=0) in vec3 position;
layout(location=3) in vec4 center;
layout(location=4) in vec4 dimensions;
layout(location=5) in vec4 rotation;
layout(location=6) in vec4 pigment;
${shared.replaceAll('VARY','out')}
mat3 turned(vec3 a,float r){
  float c=cos(r),s=sin(r);
  vec3 t=(1.-c)*a;
  return mat3(t.x*a+vec3(c,s*a.z,-s*a.y),t.y*a+vec3(-s*a.z,c,s*a.x),t.z*a+vec3(s*a.y,-s*a.x,c));
}
void main(){
  id=dimensions.w;
  state=rotation;
  tone=vec4(toLinear(pigment.rgb),pigment.a);
  radii=dimensions.xyx*.56;
  vec3 to=center.xyz-eye;
  float reach=max(radii.x,radii.y),far=length(to);
  ball=vec4(center.xyz,reach);
  // Billows roll as they rise. Dust sheets only turn around the vertical.
  float a=rotation.y*6.2831853;
  bool flame=id==41.&&rotation.z>1.325;
  vec3 axis=rotation.z<0.?vec3(0.,1.,0.):normalize(vec3(cos(a),.35*sin(a*3.),sin(a)));
  roll=flame?mat3(1.):turned(axis,center.w*1.6);
  // Burning ground is one wide bed of flames that lies on its slope.
  bool bed=flame&&rotation.w>2.5;
  incline=bed?vec2(rotation.x,center.w):vec2(0.);

  // A blast (seed from 1 up) pushes the dust in front of it away until its
  // smoke has aged. Fires inside the cloud and their soot stay behind it.
  float push=rotation.y>=1.?clamp(.5-.5*rotation.x+rotation.z*1.4,0.,.92):0.;
  veil=vec3(mix(throughDust(eye,center.xyz),1.,push),dustShade(center.xyz));
  skyTop=cityIrradiance(center.xyz,vec3(0.,1.,0.))*veil.z;
  skyLow=cityIrradiance(center.xyz,vec3(0.,-1.,0.))*veil.z;
  lamp=vec3(0.);
  vec3 way=vec3(0.,1e-3,0.);
  for(int i=0;i<lightCount.x;i++){
    vec3 d=lightPlace[i].xyz-center.xyz;
    float r=lightPlace[i].w,d2=dot(d,d);
    if(d2>r*r)continue;
    vec3 c=lightPower[i].rgb*sq(1.-sq(d2/(r*r)))/(d2+reach*reach*.6+1.);
    if(i>=lightCount.z)c*=lightCone(i,d*inversesqrt(d2+1e-3));
    lamp+=c;
    way+=d*inversesqrt(d2+1e-3)*luma(c);
  }
  lampWay=normalize(way);

  // From inside, the volume covers the whole view.
  vec4 whole=vec4(position.xy*2.,0.,1.);
  vec3 ahead=to/far;
  if(bed){
    // It leans, so a ball around it has to do.
    reach+=length(incline)*radii.x;
    if(far<reach*1.3){gl_Position=whole;return;}
    vec3 side=normalize(cross(ahead,upDir)),up=cross(side,ahead);
    gl_Position=viewProj*vec4(center.xyz+(side*position.x+up*position.y)*2.*reach*far/sqrt(far*far-reach*reach),1.);
    return;
  }
  // The tangents from the eye to the upright body, on the plane through its middle. What
  // is tall and seen from its foot reaches much farther down in the picture than up.
  vec3 side=normalize(vec3(-ahead.z,0.,ahead.x+1e-6)),up=cross(side,ahead),A=ahead/radii*far,B=up/radii;
  float aa=dot(A,A),ab=dot(A,B),bb=dot(B,B),k=sq(far/(radii.x*radii.y))-bb;
  if(aa<1.2||k<.1*bb){gl_Position=whole;return;}
  float shift=ab/k;
  vec2 half_=vec2(radii.x*sqrt((aa+ab*shift)/(aa-1.)),sqrt(aa/k+shift*shift))*1.02;
  gl_Position=viewProj*vec4(center.xyz+side*position.x*half_.x*2.+up*(position.y*half_.y*2.+shift),1.);
}`

const fragment=frameBlock+mathGLSL+shadowGLSL+environmentGLSL+cityLightGLSL+hazeGLSL+heatGLSL+visorGLSL+`
${shared.replaceAll('VARY','in')}
uniform sampler3D noise;
uniform sampler2D farMap;   // view distance of the scene at this resolution
uniform vec2 texel;         // of the cloud image
uniform float software;
out vec4 color;

// Where the first step starts, for each pixel. Every 2 x 2 group holds four
// evenly spread offsets, which the enlarging filter below averages out.
float firstStep(ivec2 p){
  int a=((p.x^p.y)&1)*2+(p.y&1),b=((p.x>>1^p.y>>1)&1)*2+(p.y>>1&1);
  return fract((float(a)*4.+float(b)+.5)/16.+frameIndex*.61803399);
}
// How solid the volume is at a point of the unit ball, 0 to 1. \`m\` returns
// the finer noise, which also decides where the gas is hottest.
float thickness(vec3 q,vec3 shift,float zoom,float lod,out vec4 n,out vec4 m){
  float r2=dot(q,q),age=state.x;
  vec3 s=roll*q*zoom+shift;
  n=textureLod(noise,s,lod);
  m=textureLod(noise,s*2.63+(n.a-.5)*.31+vec3(0.,-age*.21,0.),lod+1.);
  float solid=smoothstep(.16,.82,n.r*.6+m.g*.28+m.b*.12),body=1.-r2;
  if(id==40.&&state.z<0.){
    // Mineral dust: soft veils with a dense heart.
    float d=body*1.5-(1.-solid)*(1.32+.5*age);
    return clamp(d*2.1,0.,1.);
  }
  // Burning gas has a crisp skin. Smoke is softer, and frays with age.
  float d=body*1.55-(1.-solid)*(1.3+.5*age);
  return clamp(d*mix(2.6,4.6,smoothstep(0.,.4,state.z))*(1.-.45*age),0.,1.);
}
// The same without fine detail, for looking towards the sun.
float bulk(vec3 q,vec3 shift,float zoom,float lod){
  float n=textureLod(noise,roll*q*zoom+shift,lod+.7).r;
  return clamp(((1.-dot(q,q))*1.5-(1.-smoothstep(.16,.82,n))*1.2)*2.2,0.,1.);
}

// A tongue of fire. It is wide and bright at the base and frays upward.
vec4 flameAt(vec3 q,vec3 shift,float lod){
  float y=q.y*.5+.5,tall=radii.y/radii.x,rise=state.w>1.5?time*1.5+state.y*7.:state.x*1.1;
  vec3 s=vec3(q.x,q.y*tall-rise*1.25,q.z)*.34+shift;
  vec4 n=textureLod(noise,s,lod),m=textureLod(noise,s*2.4+(n.a-.5)*.24-vec3(0.,rise*.23,0.),lod);
  vec2 lean=(vec2(n.a,m.b)-.5)*vec2(1.5,1.1)*y;
  float w=mix(.86,.13,pow(y,.85))*smoothstep(-.03,.16,y),r=length(q.xz+lean)/max(w,.02);
  float d=1.12-r-(1.-n.r)*(.35+1.5*y)+(m.g-.5)*.75;
  d=clamp(d*2.3,0.,1.)*(1.-smoothstep(.72,1.,y));
  float heat=1960.-560.*y-330.*r*(.4+y)+(m.r-.5)*560.;
  return vec4(heatLight(heat),d);
}
// Ground in flames: many tongues side by side. The ball is as high as the highest
// of them, and its lower half is in the earth.
vec4 bedAt(vec3 q,vec3 shift,float lod){
  float rise=time*.26+state.y*7.,y=max(q.y,0.),r2=dot(q.xz,q.xz);
  vec3 s=vec3(q.x*radii.x,q.y*radii.y*.42,q.z*radii.x)*.115-vec3(0.,rise,0.)+shift;
  vec4 n=textureLod(noise,s,lod+.6),m=textureLod(noise,s*2.3+(n.a-.5)*.3-vec3(0.,rise*.7,0.),lod+.6);
  float d=clamp((n.r*1.5-.3-y*1.15-.35*r2*r2+(m.g-.5)*.75)*2.6,0.,1.);
  return vec4(heatLight(1210.+470.*d*(1.-.7*y)-190.*y+(m.r-.5)*430.),d);
}
vec4 march(vec3 dir,float from,float to,float scene,float noiseStep){
  bool dust=id==40.&&state.z<0.,flame=id==41.,bed=flame&&state.w>2.5;
  float span=length(dir),reach=ball.w,cover=reach/max(from,.5);
  int steps=int(clamp((flame?5.:dust?4.:6.)+cover*3.,4.,quality>1.5?9.:6.));
  if(quality<.5)steps=3;
  float dt=(to-from)/float(steps),metres=dt*span;
  float a=state.y,zoom=dust?clamp(.3+reach*.022,.3,.75):mix(.5,.36,clamp(state.z*2.5,0.,1.))+.05*min(reach*.25,3.);
  vec3 shift=vec3(a*7.31,a*3.77+(dust?0.:-state.x*.12),a*5.19);
  float lod=clamp(log2(zoom/reach*96.*from*texel.y*tanY*2.),0.,4.);
  // Optical depth through the middle follows the opacity of the sprite.
  float sigma=-log(max(1.-min(tone.a,.985),.012))*(dust?2.1:2.5)/reach;
  vec3 inward=sun/radii*reach,L=normalize(sun);
  float forward=dot(dir/span,sun);
  float phase=.72+(dust?.85:.4)*pow(max(forward,0.),5.)+.12*forward*forward;
  float lit=sunlightFast(eye+dir*mix(from,to,noiseStep))*min(state.w,1.)*veil.y;
  // Thin out in front of walls and streets over a good distance, so that
  // window frames do not print through as stripes. Fire clings to them.
  float soft=span/mix(clamp(reach*.45,.25,3.5),.25,clamp(state.z*4.,0.,1.));
  vec3 beam=sunColor*lit*phase;
  float open=.42+.58*min(state.w,1.);
  float cold=airLeft(gl_FragCoord.xy*texel); // how solid cold smoke is to the vision mask
  vec3 sum=vec3(0.);
  float clear=1.;
  for(int i=0;i<steps;i++){
    float t=from+(float(i)+noiseStep)*dt;
    vec3 q=eye+dir*t-ball.xyz;
    q.y-=dot(q.xz,incline);
    q/=radii;
    if(flame){
      vec4 f=bed?bedAt(q,shift,lod):flameAt(q,shift,lod);
      if(f.a<=0.)continue;
      float glow=1.-exp(-f.a*metres*(bed?2.3:3.4)/reach);
      sum+=clear*f.rgb*glow*tone.a;
      clear*=1.-glow*.42*tone.a;
      continue;
    }
    vec4 n,m;
    float d=thickness(q,shift,zoom,lod,n,m)*min((scene-t)*soft,1.);
    if(d<=.004)continue;
    float gone=1.-exp(-d*sigma*metres),r2=dot(q,q);
    // Sunlight that is left after the way in, and the shade of the next fold.
    float along_=dot(q,L),depth=max(0.,sqrt(max(along_*along_+1.-r2,0.))-along_);
    float ahead=quality<.5?.4:bulk(q+L*.2,shift,zoom,lod);
    float inside=exp(-(depth*.55+ahead*1.25)*sigma*reach*(dust?.6:.32));
    float direct=.72*inside+.2*exp(-depth*sigma*reach*.12);
    float crease=mix(.38,1.,smoothstep(.15,.75,n.r))*mix(.55,1.,r2);
    vec3 sky=mix(skyLow,skyTop,clamp(q.y*.45+.5+(n.r-.5)*.5,0.,1.))*crease*open;
    vec3 c=tone.rgb*(beam*direct+sky+lamp*(.42+.58*max(0.,dot(q,lampWay)*.6+.4))*crease),glow=vec3(0.);
    float solid=cold;
    if(state.z>0.){
      // The rind cools first. Folds stay hot longer than crests.
      float hot=state.z*(1.2-.9*r2+(n.b-.5)*1.1-(m.g-.45)*.75);
      glow=heatLight(470.+1800.*hot)*mix(.55,1.,cold); // without its soot it would dazzle
      solid=max(cold,smoothstep(.2,.6,hot));
    }
    sum+=clear*gone*(c*solid+glow);
    clear*=1.-gone*solid;
    if(clear<.025)break;
  }
  return vec4(sum,1.-clear);
}

// The gravity well: a black ball, a bright rim and a tilted, spinning disk.
vec4 singularity(vec2 p){
  float r=length(p);
  if(r>1.)return vec4(0.);
  vec2 u=mat2(.97,-.243,.243,.97)*p;
  float disk=length(u*vec2(1.,3.86)),a=time*(2.34-r)+r*7.31;
  vec2 cell=mat2(cos(a),-sin(a),sin(a),cos(a))*p;
  vec4 dust=textureLod(noise,vec3(cell*vec2(.54,.84),time*.03),0.);
  float halo=exp(-19.*abs(r-.364))*(.18+dust.b);
  float stream=exp(-4.3*abs(disk-.546))*(.16+dust.g+dust.a*.44);
  float ring=exp(-135.*abs(r-.348));
  vec3 c=tone.rgb*(.43+halo*5.+stream*3.4)+vec3(.62,.58,1.)*ring*16.;
  float alpha=min(1.,halo+stream+ring);
  if(r<.338){c=vec3(.0012,.0007,.0024)+ring*tone.rgb*6.;alpha=1.;}
  alpha*=(1.-smoothstep(.79,1.,r))*tone.a;
  return vec4(c*alpha,alpha);
}
void main(){
  vec2 at=gl_FragCoord.xy*texel*2.-1.-jitter.xy;
  vec3 dir=cross(upDir,rightDir)+rightDir*at.x*tanX+upDir*at.y*tanY;
  float scene=texelFetch(farMap,ivec2(gl_FragCoord.xy),0).r;
  vec3 o=eye-ball.xyz,v=dir;
  o.y-=dot(o.xz,incline);
  v.y-=dot(v.xz,incline);
  o/=radii;
  v/=radii;
  float a=dot(v,v),b=dot(o,v),root=b*b-a*(dot(o,o)-1.);
  if(root<=0.)discard;
  root=sqrt(root);
  float from=max((-b-root)/a,.16),to=min((-b+root)/a,scene);
  if(to<=from)discard;
  if(id>=44.){
    vec3 h=eye+dir*(-b/a)-ball.xyz;
    color=singularity(vec2(dot(h,rightDir),dot(h,upDir))/ball.w);
    return;
  }
  color=march(dir,from,to,scene,firstStep(ivec2(gl_FragCoord.xy)))*veil.x;
  if(color.a<.002)discard;
  vec3 middle=eye+dir*mix(from,to,.4);
  color.rgb=throughAir(color.rgb/color.a,eye,middle)*color.a;
}`

// Distance of the scene for each cloud pixel. Alternating between the
// nearest and the farthest of four pixels keeps both sides of every edge.
const shrink=frameBlock+`
uniform sampler2D gDepthMap;out float far;
float metres(float d){return proj[3][2]/(proj[2][2]+d*2.-1.);}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy),last=ivec2(screen.xy)-1;
  vec4 d;
  for(int i=0;i<4;i++)d[i]=texelFetch(gDepthMap,min(p*2+ivec2(i&1,i>>1),last),0).r;
  bool near=((p.x+p.y)&1)==0;
  float z=near?min(min(d.x,d.y),min(d.z,d.w)):max(max(d.x,d.y),max(d.z,d.w));
  far=z>=1.?1e5:metres(z);
}`
// Back to full size with a tent as wide as two cloud pixels, which cancels
// the pattern of firstStep(). Cloud pixels at another distance than the
// scene behind this pixel count for less.
const spread=frameBlock+`
uniform sampler2D gDepthMap,farMap,clouds;out vec4 color;
void main(){
  ivec2 size=textureSize(clouds,0)-1;
  vec2 at=gl_FragCoord.xy*.5-.5;
  ivec2 base=ivec2(floor(at+.5));
  float d=texelFetch(gDepthMap,ivec2(gl_FragCoord.xy),0).r,z=d>=1.?1e5:proj[3][2]/(proj[2][2]+d*2.-1.);
  vec4 sum=vec4(0.);
  float total=0.;
  for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){
    ivec2 o=base+ivec2(x,y),q=clamp(o,ivec2(0),size);
    vec2 w=max(1.-abs(vec2(o)-at)*.5,0.);
    if(w.x*w.y<=0.)continue;
    float s=texelFetch(farMap,q,0).r,k=w.x*w.y/(.02+abs(s-z)/min(s,z));
    sum+=texelFetch(clouds,q,0)*k;
    total+=k;
  }
  color=sum/total;
  if(color.a<.0005&&color.r<.0005)discard;
}`

export class Clouds{
  constructor(ctx,noise,parts){
    this.ctx=ctx
    this.noise=noise
    this.parts=parts
    this.program=ctx.program(vertex,fragment,'clouds')
    this.shrink=ctx.screen(shrink,'cloud depth')
    this.spread=ctx.screen(spread,'cloud composite')
    this.image=ctx.target({colors:['rgba16f'],filter:'linear',label:'clouds'})
    this.far=ctx.target({colors:['r32f'],filter:'nearest',label:'cloud depth'})
  }
  resize(w,h){
    this.image.resize(Math.ceil(w/2),Math.ceil(h/2))
    this.far.resize(Math.ceil(w/2),Math.ceil(h/2))
  }
  // Fills the half-size image. Returns false when there was nothing to do.
  // `behind(far,width,height)` may draw into it before the sprites.
  render(g,batch,geometry,behind=null){
    const list=batch.shapes.get('billboard'),gl=this.ctx.gl
    this.filled=!!list?.count||!!behind
    if(!this.filled)return false
    this.far.bind()
    gl.disable(gl.BLEND)
    this.shrink.use().tex('gDepthMap',g.depth)
    this.ctx.quad()
    this.image.bind()
    gl.clearColor(0,0,0,0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
    behind?.(this.far.texture,this.image.width,this.image.height)
    if(!list?.count)return true
    const noise=this.noise.texture,p=this.program.use()
    for(const part of this.parts)part?.bind?.(p)
    p.tex('noise',noise,gl.TEXTURE_3D).tex('farMap',this.far.texture).set('texel',1/this.image.width,1/this.image.height)
    geometry.draw({shapes:new Map([['billboard',list]])})
    return true
  }
  composite(g){
    if(!this.filled)return
    this.spread.use().tex('gDepthMap',g.depth).tex('farMap',this.far.texture).tex('clouds',this.image.texture)
    this.ctx.quad()
  }
}
