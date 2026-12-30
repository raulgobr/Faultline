import {frameBlock,mathGLSL,readGLSL} from './glsl.js'
import {instanceVertex} from './geometry-pass.js'

// Contact shade below cars and debris, headlight pools and light from
// doorways. Drawn over the lit image with one premultiplied blend. The scene
// depth is read here instead of tested, because the stamps need the ground
// below them: over a fresh crater or past a quay there is nothing to shade.
const fragment=frameBlock+mathGLSL+readGLSL+`
in vec3 w;in vec2 uv;flat in vec4 tint;flat in float id;
uniform float spill;
out vec4 color;
void main(){
  float depth=texelFetch(gDepthMap,ivec2(gl_FragCoord.xy),0).r;
  if(depth<gl_FragCoord.z)discard;
  float drop=w.y-worldAt(gl_FragCoord.xy*screen.zw,depth).y;
  vec2 p=abs(2.*uv-1.);
  float shape=1.-smoothstep(0.,1.,length(p));
  if(id==34.)shape=1.-smoothstep(0.,1.,length(max(vec2(0.),p-vec2(.441,.591))*vec2(1.82,2.47)));
  if(id==36.)shape=(1.-smoothstep(0.,.21+.84*uv.y,p.x))*smoothstep(.03,.24,uv.y)*(1.-smoothstep(.21,1.,uv.y));
  if(id==38.)shape=(1.-smoothstep(.22+.291*uv.y,1.-.33*uv.y,p.x))*smoothstep(.01,.82,uv.y);
  float a=tint.a*shape*(1.-smoothstep(.3,.7,drop));
  if(spill<.5){color=vec4(0.,0.,0.,a);return;}
  vec3 albedo=texelFetch(gAlbedoMap,ivec2(gl_FragCoord.xy),0).rgb;
  color=vec4(albedo*toLinear(tint.rgb)*a*(1.+2.2*climate.x+1.6*climate.y),0.);
}
`
export class GroundPass{
  constructor(ctx,geometry){
    this.ctx=ctx
    this.geometry=geometry
    this.program=ctx.program(instanceVertex,fragment,'ground light')
  }
  render(frame,g,target,ground){
    const gl=this.ctx.gl
    target.bind()
    gl.disable(gl.DEPTH_TEST)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
    this.program.use().set('pass',frame.viewProj.elements).set('device',0).set('spill',0)
      .tex('gAlbedoMap',g.albedo).tex('gDepthMap',g.depth)
    this.geometry.draw(ground.shade)
    this.program.set('spill',1)
    this.geometry.draw(ground.spill)
    gl.disable(gl.BLEND)
    gl.enable(gl.DEPTH_TEST)
  }
}
