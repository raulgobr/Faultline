import {frameBlock,mathGLSL} from './glsl.js'
import {hazeGLSL} from './volume-haze.js'
import {environmentGLSL} from './modules.js'
import {visorGLSL} from './visor.js'

// The last minute before the blast: air that glows blue above the open core, as
// a shaft that reaches far up and as a dome of light around it. It is a sum
// along the line of sight, added to the finished picture.
const fragment=frameBlock+mathGLSL+environmentGLSL+hazeGLSL+visorGLSL+`
in vec2 uv;
out vec4 color;
uniform sampler2D gDepthMap;
uniform vec4 core;        // place, strength
uniform vec4 shaft;       // radius, height, pulse that climbs, strength of the dome
// Light of a round, soft column around the axis through c.
float column(vec2 o,vec2 d,vec2 c,float w,float far){
  vec2 q=o-c;
  float a=max(dot(d,d),1e-5),b=dot(q,d)/a,close=max(dot(q,q)-b*b*a,0.),k=sqrt(a)/w;
  return exp(-close/(w*w))*(errorCurve(k*(far+b))-errorCurve(k*b))*.8862/k;
}
void main(){
  vec2 st=uv*2.-1.;
  vec3 ray=cross(upDir,rightDir)+rightDir*(st.x*tanX)+upDir*(st.y*tanY);
  float stretch=length(ray),d=texelFetch(gDepthMap,ivec2(gl_FragCoord.xy),0).r;
  vec3 dir=ray/stretch;
  float far=d>=1.?6e3:proj[3][2]/(proj[2][2]+d*2.-1.)*stretch;
  // Height at which the ray passes the axis.
  vec2 o=core.xz-eye.xz;
  float near=clamp(dot(o,dir.xz)/max(dot(dir.xz,dir.xz),1e-5),0.,far),y=eye.y+dir.y*near-core.y;
  float low=smoothstep(-14.,10.,y),fall=exp(-max(y,0.)/shaft.y);
  float wave=.72+.28*sin(y*.045-shaft.z)+.22*sin(y*.13-shaft.z*2.3);
  float thin=column(eye.xz,dir.xz,core.xz,shaft.x,far),wide=column(eye.xz,dir.xz,core.xz,shaft.x*5.,far);
  vec3 c=vec3(.20,.52,1.)*(thin*.052*wave+wide*.0021)*low*fall;
  c+=vec3(.55,.80,1.)*thin*.040*low*exp(-max(y,0.)/46.)*wave;
  // The dome of light close to the core.
  vec3 e=eye-core.xyz;
  float b=dot(e,dir),h=sqrt(max(dot(e,e)-b*b,0.)+60.);
  c+=vec3(.12,.40,1.)*shaft.w*(atan((far+b)/h)-atan(b/h))/h*1.15*exp(-h/210.);
  color=vec4(c*core.w*exp(-hazeDepth(eye,eye+dir*min(near,far)))*airLeft(uv),0.);
}`

export class Beam{
  constructor(ctx){
    this.ctx=ctx
    this.program=ctx.screen(fragment,'glow over the core')
  }
  render(g,lit,{site,glow,pulse},environment){
    const {ctx}=this,gl=ctx.gl,p=this.program
    ctx.mark('glow over the core')
    lit.bind()
    gl.enable(gl.BLEND)
    gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ZERO,gl.ONE)
    p.use().tex('gDepthMap',g.depth).set('core',site.x,24,site.z,glow).set('shaft',9,230,pulse,1)
    environment.bind(p)
    ctx.quad()
    gl.disable(gl.BLEND)
  }
}
