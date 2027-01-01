import {Temporal} from './post-temporal.js'
import {Bloom} from './post-bloom.js'
import {Exposure} from './post-exposure.js'
import {Finish} from './post-finish.js'
import {Mask} from './post-mask.js'

// From linear HDR light to the canvas: temporal filter, bloom, exposure,
// tone curve. `history` is the last filtered frame in linear radiance before
// exposure. `exposure` is a 1x1 texture whose red channel is the exposure,
// see exposureGLSL in post-exposure.js.
export class Post{
  constructor(ctx){
    this.ctx=ctx
    this.temporal=true       // asks frame.js to jitter the camera
    this.filter=new Temporal(ctx)
    this.bloom=new Bloom(ctx)
    this.meter=new Exposure(ctx)
    this.finish=new Finish(ctx)
    this.mask=new Mask(ctx)
  }
  get history(){return this.filter.radiance}
  get exposure(){return this.meter.texture}
  // The next frame starts without history: new light, new city, new size.
  reset(){
    this.filter.reset()
    this.meter.reset()
  }
  resize(width,height,quality){
    this.filter.resize(width,height,quality)
    this.bloom.resize(width,height,quality)
  }
  // The image that is left to be blended into and filtered: the lit one, or
  // while the vision mask is worn, what that makes of it.
  seen(frame,g,lit){
    if(!(frame.visor>0))return lit
    this.ctx.mark('mask')
    return this.mask.render(frame,g,lit,this.meter.texture)
  }
  // `rain` is laid over the filtered picture: drops are too quick for the filter.
  render(frame,g,hdr,rain=null){
    const {ctx,bloom,meter}=this,gl=ctx.gl
    gl.disable(gl.DEPTH_TEST)
    gl.depthMask(false)
    gl.disable(gl.BLEND)
    ctx.mark('temporal')
    this.filter.render(frame,g,hdr)
    ctx.mark('bloom')
    bloom.shrink(this.filter.radiance,meter.texture)
    meter.render(frame,bloom.smallest.texture,g.depth)
    bloom.spread()
    ctx.mark('finish')
    this.finish.render(frame,this.filter.picture,bloom,meter.texture,rain)
    if(frame.visor>0)this.mask.frame()
    gl.enable(gl.DEPTH_TEST)
    gl.depthMask(true)
  }
  release(){
    this.reset()
    this.mask.warm.forget()
  }
}
