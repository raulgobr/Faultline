import {frameBlock,mathGLSL} from './glsl.js'
import {squashGLSL} from './post-temporal.js'
import {toneGLSL,bindGrade} from './post-tone.js'
import {exposureGLSL,localGLSL,meterFor,MASKED} from './post-exposure.js'

// The last pass: sharpen, lens glow, tone curve, grade, grain and dither.
const fragment=frameBlock+mathGLSL+squashGLSL+toneGLSL+exposureGLSL+localGLSL+`
in vec2 uv;
out vec4 color;
uniform sampler2D scene,glowMap,aroundMap,rainMap;
uniform float raining;
uniform vec2 full;          // size of the canvas
uniform float sharpness,glow,grain,calm;
// Contrast adaptive sharpening on five taps (the RCAS form of AMD's CAS).
// It solves for the strongest boost that stays inside the local range, so
// edges get crisp without halos.
vec3 sharpened(){
  ivec2 p=ivec2(uv*screen.xy),last=ivec2(screen.xy)-1;
  vec3 e=texelFetch(scene,p,0).rgb;
  vec3 n=texelFetch(scene,min(p+ivec2(0,1),last),0).rgb,s=texelFetch(scene,max(p-ivec2(0,1),0),0).rgb;
  vec3 r=texelFetch(scene,min(p+ivec2(1,0),last),0).rgb,l=texelFetch(scene,max(p-ivec2(1,0),0),0).rgb;
  vec3 low=min(min(n,s),min(l,r)),high=max(max(n,s),max(l,r));
  vec3 a=min(low,e)/max(4.*high,1e-4),b=(1.-max(high,e))/min(4.*low-4.,-1e-4);
  float lobe=clamp(peakOf(max(-a,b)),-.1875,0.)*sharpness;
  return unsquash((lobe*(n+s+l+r)+e)/(4.*lobe+1.));
}
// Light scattered in the eye around a visible sun. It fades within a few
// degrees and has no streaks, rings or dirt.
vec3 veil(float visible){
  vec2 ndc=uv*2.-1.;
  vec3 d=normalize(cross(upDir,rightDir)+rightDir*ndc.x*tanX+upDir*ndc.y*tanY);
  float x=acos(clamp(dot(d,sun),-1.,1.));
  return sunColor*visible*climate.w*(.055*exp(-x*9.)+.02*exp(-x*2.6));
}
void main(){
  vec4 lens=texelFetch(exposureMap,ivec2(0),0);
  vec3 c=sharpened();
  if(raining>0.){
    vec4 rain=texelFetch(rainMap,ivec2(uv*screen.xy),0);
    c=c*(1.-rain.a)+rain.rgb;
  }
  vec2 stops=log2(max(vec2(luma(c),luma(textureLod(aroundMap,uv,0.).rgb))*lens.r/.18,1e-4));
  c=mix(c,textureLod(glowMap,uv,0.).rgb,glow)*localGain(stops.x,stops.y);
  if(lens.b>.004)c+=veil(lens.b);
  c*=lens.r;
  vec2 q=uv-.5;
  float corner=dot(q,q);
  c*=1.-corner*(.2+.3*calm);
  c=toneMap(c);
  // Bullet time: cooler and a little paler, never a colour filter.
  float l=luma(c);
  c=mix(c,mix(vec3(l),c,.72)*vec3(.86,.985,1.1),calm);
  c=toDisplay(c);
  // Triangular noise hides the steps of 8-bit colour. Film grain sits on
  // the middle tones and leaves blacks and whites clean.
  vec2 seed=gl_FragCoord.xy+vec2(mod(frameIndex,61.)*17.31,mod(frameIndex,53.)*29.17);
  float noise=hash12(seed)+hash12(seed+91.7)-1.,mid=toDisplay(vec3(l)).g;
  color=vec4(c+noise*(1./255.+grain*4.*mid*(1.-mid)),1.);
}
`

// quality:       low  medium high
const SHARPNESS=[.3,.62,.62]
const GLOW=[.045,.05,.05]
const GRAIN=[0,.003,.004]

export class Finish{
  constructor(ctx){
    this.ctx=ctx
    this.program=ctx.screen(fragment,'finish')
    this.calm=0
  }
  render(frame,scene,bloom,exposure,rain=null){
    const gl=this.ctx.gl,w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,q=frame.quality
    // Ease the slow-motion look in and out over about a fifth of a second.
    this.calm=frame.cut?frame.slow:this.calm+(frame.slow-this.calm)*(1-Math.exp(-14*frame.dt*(frame.slow?4:1)))
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.viewport(0,0,w,h)
    const p=this.program.use(),meter=meterFor(frame.look),visor=frame.visor??0
    p.tex('scene',scene).tex('glowMap',bloom.texture).tex('aroundMap',bloom.around).tex('exposureMap',exposure)
      .tex('rainMap',rain??this.ctx.black).set('raining',rain?1:0)
      .set('sharpness',frame.viewState?.sharpen===false?0:SHARPNESS[q]).set('glow',GLOW[q]).set('grain',GRAIN[q]).set('calm',this.calm)
      .set('dodge',meter.open+MASKED.open*visor,meter.hold+MASKED.hold*visor)
    bindGrade(p,frame.look)
    this.ctx.quad()
  }
}
