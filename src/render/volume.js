import {reduceShader,marchShader,resolveShader,compositeShader,LAMPS} from './volume-shaders.js'
export {hazeGLSL} from './volume-haze.js'

// Haze, shafts of light and the dust cloud, marched at half size, steadied
// over time and laid over the lit image. Low quality has none of it: there
// throughAir() in the lighting pass covers the whole distance.
const LEVELS=[null,{steps:48,shafts:8,relief:1},{steps:72,shafts:14,relief:2}]

export class Volume{
  constructor(ctx,renderer){
    this.ctx=ctx
    this.renderer=renderer
    this.half=ctx.target({colors:['r32f'],filter:'nearest',label:'half depth'})
    this.raw=ctx.target({colors:['rgba16f','r16f'],filter:'nearest',label:'air'})
    this.history=[0,1].map(()=>ctx.target({colors:['rgba16f'],label:'air history'}))
    this.reduce=ctx.screen(reduceShader(),'half depth')
    this.resolve=ctx.screen(resolveShader(),'air resolve')
    this.composite=ctx.screen(compositeShader(),'air composite')
    this.march=[]
    this.lampPlace=new Float32Array(LAMPS*4)
    this.lampPower=new Float32Array(LAMPS*4)
    this.fresh=true
  }
  *shadersFor(quality){
    if(!quality||this.march[quality])return
    this.march[quality]=this.ctx.screen(marchShader(LEVELS[quality]),'air march')
    yield
  }
  resize(width,height,quality){
    this.quality=quality
    if(!quality)return
    for(const _ of this.shadersFor(quality));
    const w=Math.ceil(width/2),h=Math.ceil(height/2)
    if(!this.raw.resize(w,h))return
    this.half.resize(w,h)
    for(const t of this.history)t.resize(w,h)
    this.fresh=true
  }
  // The strongest lights near the camera or the cloud shine inside the dust.
  lamps(frame){
    const {place,power,info}=this.renderer.lights,count=info?.[2]??0,best=[],e=frame.eye
    for(let i=0;i<count;i++){
      const o=i*4,d=(place[o]-e.x)**2+(place[o+1]-e.y)**2+(place[o+2]-e.z)**2
      best.push([(power[o]+power[o+1]+power[o+2])*place[o+3]/(d+900),o])
    }
    best.sort((a,b)=>b[0]-a[0]).length=Math.min(best.length,LAMPS)
    best.forEach(([,o],i)=>{
      this.lampPlace.set(place.subarray(o,o+4),i*4)
      this.lampPower.set(power.subarray(o,o+4),i*4)
    })
    return best.length
  }
  render(frame,g,hdr){
    if(!this.quality)return
    const {ctx,renderer}=this,gl=ctx.gl
    gl.disable(gl.DEPTH_TEST)
    gl.depthMask(false)
    ctx.mark('air depth')
    this.half.bind()
    this.reduce.use().tex('depthMap',g.depth)
    ctx.quad()
    ctx.mark('air march')
    this.raw.bind()
    const p=this.march[this.quality].use(),lamps=this.lamps(frame)
    for(const part of [renderer.shadows,renderer.environment,renderer.cityLight,renderer.dust])part.bind(p)
    p.tex('halfDepth',this.half.texture).set('lampPlace',this.lampPlace).set('lampPower',this.lampPower).set('lamps',lamps)
    ctx.quad()
    ctx.mark('air resolve')
    const [now,before]=this.history
    now.bind()
    this.resolve.use().tex('current',this.raw.texture).tex('currentFront',this.raw.textures[1]).tex('history',before.texture)
      .tex('halfDepth',this.half.texture).set('fresh',this.fresh||frame.cut?1:0)
    ctx.quad()
    this.fresh=false
    this.history.reverse()
    ctx.mark('air composite')
    // Alpha of the lit image keeps the share of solid picture that is left.
    // The temporal filter trusts its history less where that is low.
    hdr.bind()
    gl.enable(gl.BLEND)
    gl.blendFuncSeparate(gl.ONE,gl.SRC_ALPHA,gl.ZERO,gl.SRC_ALPHA)
    this.composite.use().tex('depthMap',g.depth).tex('halfDepth',this.half.texture).tex('air',now.texture)
    ctx.quad()
    gl.disable(gl.BLEND)
    gl.depthMask(true)
    gl.enable(gl.DEPTH_TEST)
  }
  // Nothing to hand over: hazeGLSL works from the frame block alone.
  bind(program){return program}
  release(){this.fresh=true}
}
