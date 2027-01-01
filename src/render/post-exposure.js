import {frameBlock,mathGLSL} from './glsl.js'

// Automatic exposure that never waits for the graphics card. A single pixel
// carries the adapted brightness from frame to frame:
//   r exposure   g adapted level (log2)   b how much of the sun is in view
//
// Per look: the scene level the grade was made for, how far the eye may open
// or close around it in stops, and the exposure at that level. `open` and
// `hold` set the local part, see localGain below.
export const METERS={
  day:{level:-1.35,darker:1.6,brighter:.75,exposure:.42,open:.15,hold:.04},
  gold:{level:-2.6,darker:1.9,brighter:1.3,exposure:.8,open:.22,hold:.05},
  rain:{level:-1.9,darker:1.1,brighter:.7,exposure:.5,open:.17,hold:.05},
  // Fires and blasts are the brightest lights of the night. The eye closes for
  // them by up to two stops, and never opens so far that the night turns grey.
  night:{level:-5.3,darker:1.2,brighter:3.2,exposure:2,open:.13,hold:.07},
  storm:{level:-3.5,darker:1,brighter:1.6,exposure:1.25,open:.15,hold:.06}
}
const meterOf=look=>METERS[look?.id]??METERS.day
// Between two looks every number lies between theirs, the exposure in even stops.
export function meterFor(look){
  if(!look?.to)return meterOf(look)
  const a=meterOf(look.from),b=meterOf(look.to),t=look.share
  const between=Object.fromEntries(Object.keys(a).map(k=>[k,a[k]+(b[k]-a[k])*t]))
  return {...between,exposure:a.exposure**(1-t)*b.exposure**t}
}
// Seconds until nine tenths of a change in brightness are absorbed.
export const ADAPT={bright:.6,dark:1.2}
// The vision mask changes the scene at once, dust and all. For as long as that
// takes, and a moment longer, the eye follows within SWIFT seconds.
const SWIFT=.12,MOMENT=.25
// Behind the mask, shade is opened and glare held back by this much more.
export const MASKED={open:.11,hold:.15}
export const approach=(dt,seconds)=>1-Math.pow(.1,dt/seconds)
const STRENGTH=.62
// The mask as night glass, the gift of Dynamo Flats: how much brighter the darkest night is.
const NIGHT_GLASS=3.4

// The same formula as in the shader, for the tests.
export function exposureFor(level,meter=METERS.day){
  const l=Math.min(meter.level+meter.brighter,Math.max(meter.level-meter.darker,level))
  return meter.exposure*2**((meter.level-l)*STRENGTH)
}

const fragment=frameBlock+mathGLSL+`
out vec4 state;
uniform sampler2D scene,stateMap,gDepthMap;
uniform vec4 meter;       // level, stops down, stops up, exposure
uniform vec2 rate;        // share of the way covered this frame: to bright, to dark
uniform float jump;
// Average brightness in stops, weighted towards the centre of the view.
float average(float low,float high){
  float sum=0.,total=0.;
  for(int y=0;y<9;y++)for(int x=0;x<15;x++){
    vec2 at=(vec2(float(x),float(y))+.5)/vec2(15.,9.),d=(at-vec2(.5,.46))*vec2(1.5,1.3);
    float w=.18+exp(-2.6*dot(d,d));
    sum+=w*clamp(log2(max(luma(textureLod(scene,at,0.).rgb),1e-4)),low,high);
    total+=w;
  }
  return sum/total;
}
// Open sky around the sun's place on screen, 0 to 1.
float sunInView(){
  vec4 p=cleanViewProj*vec4(sun,0.);
  if(p.w<=0.)return 0.;
  vec2 at=p.xy/p.w;
  float edge=max(abs(at.x),abs(at.y)),seen=0.;
  if(edge>1.25)return 0.;
  for(int i=0;i<12;i++){
    float r=sqrt((float(i)+.5)/12.)*.014,a=float(i)*2.39996;
    vec2 q=clamp(at*.5+.5+r*vec2(cos(a)*tanY/tanX,sin(a)),.002,.998);
    seen+=step(1.,textureLod(gDepthMap,q,0.).r);
  }
  return seen/12.*(1.-smoothstep(.95,1.25,edge));
}
void main(){
  vec4 old=texelFetch(stateMap,ivec2(0),0);
  // Average twice. The second time, fire and black corners only count as
  // much as the brightest and darkest ordinary parts of the picture.
  float rough=average(-8.,2.);
  float level=clamp(average(rough-2.6,rough+1.4),meter.x-meter.y,meter.x+meter.z);
  float share=level>old.g?rate.x:rate.y;
  if(jump>.5||old.a<.5)share=1.;
  level=mix(old.g,level,share);
  float visible=mix(old.b,sunInView(),share==1.?1.:min(1.,rate.x*4.));
  state=vec4(meter.w*exp2((meter.x-level)*${STRENGTH}),level,visible,1.);
}
`

export class Exposure{
  constructor(ctx){
    this.ctx=ctx
    this.program=ctx.screen(fragment,'exposure')
    this.states=[0,1].map(()=>ctx.target({colors:['rgba16f'],filter:'nearest',label:'exposure'}))
    for(const s of this.states)s.resize(1,1)
    this.index=0
    this.visor=this.swift=0
    this.start()
  }
  // A sensible value for the very first frame, before anything was metered.
  start(){
    const gl=this.ctx.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.states[this.index].fbo)
    gl.clearBufferfv(gl.COLOR,0,[METERS.day.exposure,METERS.day.level,0,0])
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    this.fresh=true
  }
  get texture(){return this.states[this.index].texture}
  reset(){this.fresh=true}
  render(frame,small,depth){
    const old=this.states[this.index],next=this.states[this.index^=1]
    const m=meterFor(frame.look)
    // Eyes adapt in real time, also while the city runs at a quarter speed.
    // Lightning is over before they have begun to.
    const dt=frame.dt*(frame.slow?4:1)*(frame.lightning>.02?.12:1),visor=frame.visor??0
    this.swift=visor===this.visor?Math.max(0,this.swift-dt):MOMENT
    this.visor=visor
    const {bright,dark}=this.swift>0?{bright:SWIFT,dark:SWIFT}:ADAPT
    const glass=frame.arena?.gifts?.has('power')?1+(NIGHT_GLASS-1)*visor*(frame.look.night??0):1
    next.bind()
    this.program.use().tex('scene',small).tex('stateMap',old.texture).tex('gDepthMap',depth)
      .set('meter',m.level,m.darker,m.brighter,m.exposure*glass)
      .set('rate',approach(dt,bright),approach(dt,dark))
      .set('jump',this.fresh||frame.cut?1:0)
    this.ctx.quad()
    this.fresh=false
  }
}
// A street in shade under an open sky spans more stops than a screen can
// show. As in a darkroom, dark areas get a little more light and bright ones
// a little less, by the brightness of their surroundings, so the texture
// inside an area keeps its contrast. A pixel far from the average around it
// sits at an edge and goes by its own brightness, which avoids halos.
// Both brightnesses are in stops above middle grey.
const EDGE=2
export function localGain(own,around,{open,hold}){
  const d=(own-around)/EDGE,base=own+(around-own)*Math.exp(-d*d)
  return 2**(-(base<0?open:hold)*Math.min(3,Math.max(-5,base)))
}
export const localGLSL=`
uniform vec2 dodge;         // open, hold
float localGain(float own,float around){
  float d=(own-around)*${1/EDGE},base=mix(own,around,exp(-d*d));
  return exp2(-(base<0.?dodge.x:dodge.y)*clamp(base,-5.,3.));
}
`
// For shaders that need the adapted exposure: bind `exposureMap`.
export const exposureGLSL=`
uniform sampler2D exposureMap;
float adaptedExposure(){return texelFetch(exposureMap,ivec2(0),0).r;}
`
