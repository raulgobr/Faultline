import {frameBlock,mathGLSL} from './glsl.js'
import {LIST,ROW,lampHueGLSL} from './lamp-field.js'
import {hazeGLSL} from './volume-haze.js'
import {environmentGLSL,dustShadeGLSL} from './modules.js'

// The shine around every street lamp: a hot point that never gets smaller
// than a pixel, so the streets of a whole city show from the air as strings of
// lights, and the halo that the night air draws around it. One draw call places
// them all from the list in lamp-field.js.
const HALO=5.2 // metres
const vertex=frameBlock+mathGLSL+environmentGLSL+hazeGLSL+dustShadeGLSL+lampHueGLSL+`
uniform sampler2D lampPlaces;
out vec2 at;
flat out vec4 shine; // colour, strength of the halo
flat out vec2 core;  // width of the hot point in metres, its strength
void main(){
  vec4 lamp=texelFetch(lampPlaces,ivec2(gl_InstanceID%${ROW},gl_InstanceID/${ROW}),0);
  vec3 to=lamp.xyz-eye;
  float far=length(to),pixel=2.*tanY*screen.w*far;
  gl_Position=vec4(2.,2.,2.,1.);
  if(lamp.w<=0.||far>1500.)return;
  float clear=exp(-hazeDepth(eye,lamp.xyz)*.8)*throughDust(eye,lamp.xyz)*lampOn(lamp.xz);
  bool warning=lamp.w>1.5&&lamp.w<2.5;
  // Seen from above, the head hides its lens and the pavement shines instead.
  float below=smoothstep(-.35,.25,-to.y/far);
  float wide=max(.17,pixel*1.05);
  core=vec2(wide,mix(1.6,5.,below)*min(1.,.06/(wide*wide)+.05));
  shine=vec4(lampHue(lamp.xz)*clear*hour.x,(.030+.020*hour.y)*mix(.55,1.,below));
  if(warning){
    // Swells and fades like the ones on the towers, see metals.js.
    float beat=pow(.5+.5*sin(time*2.1+lamp.x),6.);
    shine=vec4(vec3(1.,.10,.035)*clear*hour.x*mix(.12,1.,beat),.045);
    core.y=mix(6.,9.,below)*min(1.,.06/(wide*wide)+.09);
  }
  if(lamp.w>2.5){
    // Lights of a runway: they shine upwards, in their own colour, without a halo.
    vec3 tone=lamp.w<3.5?vec3(1.,.88,.68):lamp.w<4.5?vec3(1.,.55,.12):lamp.w<5.5?vec3(.08,1.,.30):lamp.w<6.5?vec3(.10,.28,1.):vec3(1.,.07,.03);
    shine=vec4(tone*clear*hour.x,.004);
    core.y=5.*min(1.,.06/(wide*wide)+.14);
  }
  float size=max(${HALO},wide*3.);
  vec2 corner=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  at=corner*size;
  gl_Position=viewProj*vec4(lamp.xyz+(rightDir*corner.x+upDir*corner.y)*size,1.);
}
`
const fragment=frameBlock+`
uniform sampler2D gDepthMap;
in vec2 at;
flat in vec4 shine;
flat in vec2 core;
out vec4 color;
void main(){
  float d=texelFetch(gDepthMap,ivec2(gl_FragCoord.xy),0).r;
  float gap=d>=1.?9.:proj[3][2]/(proj[2][2]+d*2.-1.)-1./gl_FragCoord.w;
  float r=length(at);
  // The point of light hides behind anything, its halo fades into the wall.
  float point=exp(-r*r/(core.x*core.x))*core.y*step(-.35,gap);
  float window=max(0.,1.-r/${HALO}),halo=shine.a*window*window*(1.+.5*clamp(-at.y/(r+.2),-1.,1.))/(r+.32)*smoothstep(-2.5,2.,gap);
  color=vec4(shine.rgb*(point+halo),0.);
}
`

export class LampGlow{
  constructor(ctx){
    this.ctx=ctx
    this.program=ctx.program(vertex,fragment,'lamp glow')
  }
  // Adds the lights to the lit image. Costs nothing by day.
  render(frame,g,target,lamps,parts){
    if(!(frame.look.night>0)||!lamps.count)return
    const {ctx}=this,{gl,empty}=ctx
    ctx.mark('lamp glow')
    target.bind()
    gl.disable(gl.DEPTH_TEST)
    gl.depthMask(false)
    gl.disable(gl.CULL_FACE)
    gl.enable(gl.BLEND)
    gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ZERO,gl.ONE)
    const p=this.program.use()
    for(const part of parts)part.bind(p)
    p.tex('lampPlaces',lamps.places).tex('gDepthMap',g.depth)
    gl.bindVertexArray(empty)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,Math.min(LIST,lamps.count))
    gl.disable(gl.BLEND)
    gl.enable(gl.CULL_FACE)
    gl.depthMask(true)
    gl.enable(gl.DEPTH_TEST)
  }
}
