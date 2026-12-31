import {NoiseVolume} from './particles-noise.js'
import {Clouds} from './particles-cloud.js'
import {Lamps} from './particles-light.js'
import {ShardPass} from './particles-shards.js'
import {StreamerPass} from './particles-streamers.js'
import {Twister} from './twister.js'

// Smoke, fire, sparks, glass and light, blended into the lit image after
// everything solid. `fx` is {alpha, glow, source}: the instance lists that
// Effects.build() filled, and the Effects object itself for its shards.
//
// Colour is premultiplied. Alpha is how much of the picture behind is
// hidden, and pure light has none. The alpha channel of the image then
// tells the temporal filter where the solid picture is covered.
export class Particles{
  constructor(ctx,geometry,renderer){
    this.ctx=ctx
    this.pass=geometry
    const light=[renderer?.shadows,renderer?.environment,renderer?.cityLight,renderer?.volume,renderer?.dust]
    this.noise=new NoiseVolume(ctx)
    this.clouds=new Clouds(ctx,this.noise,light)
    this.twister=new Twister(ctx,this.noise,light)
    this.lamps=new Lamps(ctx,this.noise,light)
    this.shards=new ShardPass(ctx,light)
    this.streamers=new StreamerPass(ctx,this.noise,light)
    this.fbo=ctx.gl.createFramebuffer()
  }
  resize(width,height){this.clouds.resize(width,height)}
  // Time of the last tick, moved on by the part of a tick that has passed.
  clock(frame,fx){
    const alpha=frame.viewState?.alpha
    return fx.time+(alpha==null||frame.viewState.resetMotion?0:(alpha-1)/60)
  }
  // Chips and rubble crumbs, into the geometry buffers that are bound now.
  geometry(frame,fx){
    if(fx?.shards)this.shards.geometry(fx.shards,this.clock(frame,fx))
  }
  // Only the colour of the target is attached here, because the shaders
  // read the depth of the scene.
  attach(target){
    const gl=this.ctx.gl,color=target.color??target.texture
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo)
    if(this.color!==color){
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,color,0)
      this.color=color
    }
    gl.viewport(0,0,target.width,target.height)
  }
  render(frame,g,target,fx){
    const gl=this.ctx.gl,source=fx.source
    gl.disable(gl.DEPTH_TEST)
    gl.depthMask(false)
    gl.disable(gl.CULL_FACE)
    const funnel=this.twister.ready(source?.funnel)?source.funnel:null
    const cloudy=this.clouds.render(g,fx.alpha,this.pass,funnel&&((far,w,h)=>this.twister.render(frame,funnel,far,w,h)))
    this.attach(target)
    gl.enable(gl.BLEND)
    gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE_MINUS_SRC_ALPHA)
    this.clouds.composite(g)
    if(source?.streamers)this.streamers.render(g,source.streamers,this.clock(frame,source))
    this.lamps.render(g,fx.alpha,fx.glow,this.pass)
    if(source?.shards)this.shards.render(g,source.shards,this.clock(frame,source),cloudy?this.clouds.image.texture:null)
    gl.disable(gl.BLEND)
    gl.enable(gl.CULL_FACE)
    gl.depthMask(true)
    gl.enable(gl.DEPTH_TEST)
  }
  release(){
    this.shards.release()
    this.streamers.release()
  }
}
