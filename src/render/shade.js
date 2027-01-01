import {frameBlock,lightBlock,mathGLSL,readGLSL,trackBlock} from './glsl.js'
import {TRACK_SLOT} from './gl.js'
import {TRACKS} from '../game/tracks.js'
import {shadowGLSL} from './shadows.js'
import {ridgeGLSL} from './ridge-shade.js'

// How much sunlight, and how much light of the strongest flash, reaches each
// pixel. The six depth maps have a pass of their own, because WebGL 2 grants
// a shader only sixteen textures and the lighting pass has ten others.
const fragment=frameBlock+lightBlock+mathGLSL+readGLSL+trackBlock+shadowGLSL+ridgeGLSL+`
uniform sampler2D gTrackMap;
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
  vec3 p=kind==3?eye:worldAt(uv,depth),q=p;
  float facing=dot(N,sun);
  // The shadows may be a picture old. Look where a moving body was then, or
  // it would wear the shadow of a body beside it.
  int number=int(texelFetch(gTrackMap,px,0).r*255.+.5);
  if(number>1&&kind!=3)q=placeBefore(p,number);
  // People are round but made of flat triangles, which would shade each other
  // in jagged patches where the light grazes them. Look from a little further
  // out there, and across a plane that leans towards the sun.
  if(kind==2){
    q+=N*.045*(1.-smoothstep(0.,.45,facing));
    N=normalize(N+sun*.9);
  }
  // Leaves and skin are lit from behind as well. Kind 6 never sees the sun.
  if(kind!=6&&(facing>0.||kind==1||kind==2))
    shade.x=ridgeLight(p);
  if(shade.x>0.)shade.x*=sunlight(q,kind==1?sun:N,ign(gl_FragCoord.xy,frameIndex));
  if(lightCount.y>0)shade.y=flashVisibility(p-lightPlace[0].xyz);
}
`
export const shadeGLSL=`
uniform sampler2D shadeMap; // r = share of sunlight, g = share of light 0
`
export class Shade{
  constructor(ctx,ridge){
    this.ctx=ctx
    this.program=ctx.screen(fragment,'shade')
    this.target=ctx.target({colors:['rg16f'],filter:'nearest',label:'shade'})
    this.ridge=ridge
    this.tracks=ctx.gl.createBuffer()
    ctx.upload(this.tracks,new Float32Array(TRACKS*12))
  }
  resize(width,height){this.target.resize(width,height)}
  // `tracks` leads from every moving body to where it was in the shadow maps.
  render(frame,g,shadows,tracks){
    const {ctx}=this,{gl}=ctx
    if(tracks)ctx.upload(this.tracks,tracks)
    gl.bindBufferBase(gl.UNIFORM_BUFFER,TRACK_SLOT,this.tracks)
    this.target.bind()
    gl.disable(gl.DEPTH_TEST)
    gl.depthMask(false)
    this.ridge.bind(shadows.bind(this.program.use())).tex('gNormalMap',g.normal).tex('gDepthMap',g.depth).tex('gTrackMap',g.track)
    ctx.quad()
    gl.bindBufferBase(gl.UNIFORM_BUFFER,TRACK_SLOT,ctx.trackBuffer)
    gl.depthMask(true)
    gl.enable(gl.DEPTH_TEST)
  }
  bind(program){return program.tex('shadeMap',this.target.texture)}
}
