import {frameBlock,mathGLSL,readGLSL} from './glsl.js'
import {powerGLSL} from './power-bits.js'
import {instanceVertex} from './geometry-pass.js'
import {shadowGLSL} from './shadows.js'
import {groundDecalGLSL} from './materials/ground-decals.js'

// Contact shade below cars and debris, headlight pools and light from
// doorways. Drawn over the lit image with one premultiplied blend. The scene
// depth is read here instead of tested, because the stamps need the ground
// below them: over a fresh crater or past a quay there is nothing to shade.
const fragment=frameBlock+mathGLSL+powerGLSL+readGLSL+shadowGLSL+groundDecalGLSL

export class GroundPass{
  constructor(ctx,geometry){
    this.ctx=ctx
    this.geometry=geometry
    this.program=ctx.program(instanceVertex,fragment,'ground light')
  }
  render(frame,g,target,ground,shadows){
    const gl=this.ctx.gl
    target.bind()
    gl.disable(gl.DEPTH_TEST)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
    this.program.use().set('pass',frame.viewProj.elements).set('device',0).set('spill',0)
      .tex('gAlbedoMap',g.albedo).tex('gNormalMap',g.normal).tex('gDepthMap',g.depth)
      .tex('turbulence',this.geometry.textures.turbulence)   // the grass of the shared vertex shader sways
    shadows.bind(this.program)
    this.geometry.draw(ground.shade)
    this.program.set('spill',1)
    this.geometry.draw(ground.spill)
    gl.disable(gl.BLEND)
    gl.enable(gl.DEPTH_TEST)
  }
}
