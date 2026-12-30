import {frameBlock,lightBlock,mathGLSL,readGLSL} from './glsl.js'
import {shadowGLSL} from './shadows.js'

// How much sunlight, and how much light of the strongest flash, reaches each
// pixel. The six depth maps have a pass of their own, because WebGL 2 grants
// a shader only sixteen textures and the lighting pass has ten others.
const fragment=frameBlock+lightBlock+mathGLSL+readGLSL+shadowGLSL+`
out vec2 shade;
in vec2 uv;
void main(){
  shade=vec2(0.,1.);
  ivec2 px=ivec2(gl_FragCoord.xy);
  float depth=texelFetch(gDepthMap,px,0).r;
  if(depth>=1.)return;
  vec4 stored=texelFetch(gNormalMap,px,0);
  vec3 N=normalize(stored.xyz);
  int kind=int(stored.w);
  // The hand-held device has a lens of its own and stands where the eye is.
  vec3 p=kind==3?eye:worldAt(uv,depth);
  // Leaves and skin are lit from behind as well. Kind 6 never sees the sun.
  if(kind!=6&&(dot(N,sun)>0.||kind==1||kind==2))
    shade.x=sunlight(p,kind==1?sun:N,ign(gl_FragCoord.xy,frameIndex));
  if(lightCount.y>0)shade.y=flashVisibility(p-lightPlace[0].xyz);
}
`
export const shadeGLSL=`
uniform sampler2D shadeMap; // r = share of sunlight, g = share of light 0
`
export class Shade{
  constructor(ctx){
    this.ctx=ctx
    this.program=ctx.screen(fragment,'shade')
    this.target=ctx.target({colors:['rg16f'],filter:'nearest',label:'shade'})
  }
  resize(width,height){this.target.resize(width,height)}
  render(frame,g,shadows){
    const gl=this.ctx.gl
    this.target.bind()
    gl.disable(gl.DEPTH_TEST)
    gl.depthMask(false)
    shadows.bind(this.program.use()).tex('gNormalMap',g.normal).tex('gDepthMap',g.depth)
    this.ctx.quad()
    gl.depthMask(true)
    gl.enable(gl.DEPTH_TEST)
  }
  bind(program){return program.tex('shadeMap',this.target.texture)}
}
