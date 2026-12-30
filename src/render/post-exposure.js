import {frameBlock,mathGLSL} from './glsl.js'

// Automatic exposure that never waits for the graphics card. A single pixel
// carries the adapted brightness from frame to frame:
//   r exposure   g adapted level (log2)   b how much of the sun is in view
//
// Per look: the scene level the grade was made for, how far the eye may open
// or close around it in stops, and the exposure at that level.
export const METERS={
  day:{level:-1.35,darker:1.5,brighter:.75,exposure:.42},
  gold:{level:-2.1,darker:1.3,brighter:.8,exposure:.62},
  rain:{level:-1.9,darker:.8,brighter:.7,exposure:.5}
}
// Seconds until nine tenths of a change in brightness are absorbed.
export const ADAPT={bright:.6,dark:1.2}
export const approach=(dt,seconds)=>1-Math.pow(.1,dt/seconds)
const STRENGTH=.62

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
    const m=METERS[frame.look?.id]??METERS.day
    // Eyes adapt in real time, also while the city runs at a quarter speed.
    const dt=frame.dt*(frame.slow?4:1)
    next.bind()
    this.program.use().tex('scene',small).tex('stateMap',old.texture).tex('gDepthMap',depth)
      .set('meter',m.level,m.darker,m.brighter,m.exposure)
      .set('rate',approach(dt,ADAPT.bright),approach(dt,ADAPT.dark))
      .set('jump',this.fresh||frame.cut?1:0)
    this.ctx.quad()
    this.fresh=false
  }
}
// For shaders that need the adapted exposure: bind `exposureMap`.
export const exposureGLSL=`
uniform sampler2D exposureMap;
float adaptedExposure(){return texelFetch(exposureMap,ivec2(0),0).r;}
`
