import {frameBlock,mathGLSL} from './glsl.js'
import {environmentGLSL} from './modules.js'

// Ash that comes down around the player: flakes in a box that goes with the eye.
// The number of a flake and the time give its place, so the processor has no part
// in it. Some still glow in the first minute.
export const FLAKES=3200
const BOX=24                  // metres of air that come round again and again
const vertex=frameBlock+mathGLSL+environmentGLSL+`
uniform vec4 fall;            // metres that the wind has come in x and z, metres fallen, how much ash
uniform vec4 glow;            // colour of the fire in the sky, share of flakes that burn
flat out vec4 tint;
out vec2 at;
void main(){
  gl_Position=vec4(2.,2.,2.,1.);
  tint=vec4(0.);at=vec2(0.);
  float n=float(gl_InstanceID);
  vec4 h=vec4(hash22(vec2(n*3.17,7.1)),hash22(vec2(11.3,n*5.71)));
  if(h.w>fall.w)return;
  float pace=mix(.55,1.25,h.z),sway=time*mix(.5,1.3,h.x)+n;
  vec3 p=vec3(h.x,h.y,h.z)*${BOX}.+vec3(fall.x*pace,-fall.z*pace,fall.y*pace)+vec3(sin(sway),.0,cos(sway*.83))*.55;
  p=eye+mod(p-eye+${BOX/2}.,${BOX}.)-${BOX/2}.;
  vec3 to=p-eye;
  float far=length(to);
  if(far<.55||far>${BOX/2}.)return;
  float size=mix(.008,.032,h.y*h.y*h.w/max(fall.w,.01)),least=far*tanY*screen.w*.95,thin=min(1.,size/least);
  size=max(size,least);
  // Flat flakes that turn: one sees them from the side as well.
  float spin=sway*2.3,flat_=mix(.25,1.,abs(sin(spin)));
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  at=c;
  vec2 r=vec2(cos(n+sway*.4),sin(n+sway*.4)),k=vec2(c.x*r.x-c.y*flat_*r.y,c.x*r.y+c.y*flat_*r.x)*size;
  gl_Position=viewProj*vec4(p+rightDir*k.x+upDir*k.y,1.);
  vec3 light=skyIrradiance(vec3(0.,1.,0.))*.9+sunColor*sunOn*.35+glow.rgb;
  bool hot=h.z<glow.a;
  float fade=thin*smoothstep(${BOX/2}.,${BOX/2-6}.,far)*smoothstep(.55,1.4,far);
  tint=vec4(mix(vec3(.10),vec3(.70),step(.45,h.x)*(.5+.5*h.y))*light,.95*fade);
  if(hot)tint=vec4(vec3(9.,2.6,.45)*(.6+.4*sin(sway*9.)),fade);
}`
const fragment=frameBlock+`
uniform sampler2D gDepthMap;
flat in vec4 tint;
in vec2 at;
out vec4 color;
void main(){
  float d=texelFetch(gDepthMap,ivec2(gl_FragCoord.xy),0).r;
  if(d<1.&&proj[3][2]/(proj[2][2]+d*2.-1.)<1./gl_FragCoord.w)discard;
  float a=tint.a*smoothstep(1.05,.55,length(at));
  color=vec4(tint.rgb*a,a);
}`

export class Ash{
  constructor(ctx){
    this.ctx=ctx
    this.program=ctx.program(vertex,fragment,'ash')
  }
  render(frame,g,target,{ash,fallen,warm,burning},environment){
    const {ctx}=this,gl=ctx.gl,p=this.program.use()
    target.bind()
    environment.bind(p)
    p.tex('gDepthMap',g.depth).set('fall',fallen.x,fallen.z,fallen.y,ash).set('glow',warm[0]*.05,warm[1]*.05,warm[2]*.05,burning)
    gl.disable(gl.CULL_FACE)
    gl.enable(gl.BLEND)
    gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE_MINUS_SRC_ALPHA)
    gl.bindVertexArray(ctx.empty)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,[700,1800,FLAKES][frame.quality])
    gl.disable(gl.BLEND)
    gl.enable(gl.CULL_FACE)
  }
}
