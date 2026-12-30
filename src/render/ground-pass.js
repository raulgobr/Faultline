import {frameBlock,mathGLSL} from './glsl.js'
import {instanceVertex} from './geometry-pass.js'
import {shadowGLSL} from './shadows.js'
import {groundDecalGLSL} from './materials/ground-decals.js'

// Contact shade below cars and debris, headlight pools and light from
// doorways. Drawn over the lit image with one premultiplied blend.
const fragment=frameBlock+mathGLSL+shadowGLSL+groundDecalGLSL

export class GroundPass{
  constructor(ctx,geometry){
    this.ctx=ctx
    this.geometry=geometry
    this.program=ctx.program(instanceVertex,fragment,'ground light')
  }
  render(frame,g,target,ground,shadows){
    const gl=this.ctx.gl
    target.bind()
    gl.depthMask(false)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
    this.program.use().set('pass',frame.viewProj.elements).set('device',0).set('spill',0).tex('gAlbedoMap',g.albedo).tex('gNormalMap',g.normal)
    shadows.bind(this.program)
    this.geometry.draw(ground.shade)
    this.program.set('spill',1)
    this.geometry.draw(ground.spill)
    gl.disable(gl.BLEND)
    gl.depthMask(true)
  }
}
