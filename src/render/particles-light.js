import {frameBlock,mathGLSL} from './glsl.js'
import {environmentGLSL,dustShadeGLSL} from './modules.js'
import {shadowGLSL} from './shadows.js'

// Light without a body: beams, tracers, flash cores and glints. Also the
// thin clear things, water jets and near glass chips. The numbers behind
// the material ids are in src/game/effects-kinds.js.
const vary=way=>`${way} vec3 w,n;${way} vec2 uv;flat ${way} vec4 tint;flat ${way} vec4 state;flat ${way} float id,param,size,seen;`
const vertex=frameBlock+dustShadeGLSL+`
layout(location=0) in vec3 position;layout(location=1) in vec3 normal;layout(location=2) in vec2 st;
layout(location=3) in vec4 center;layout(location=4) in vec4 dimensions;layout(location=5) in vec4 rotation;layout(location=6) in vec4 pigment;
layout(location=8) in float range;   // of a baked model, see geometry-pass.js
${vary('out')}
vec3 turn(vec3 p){return p+2.*cross(rotation.xyz,cross(rotation.xyz,p)+rotation.w*p);}
void main(){
  uv=st;tint=pigment;id=dimensions.w;state=rotation;param=center.w;size=dimensions.x;
  seen=throughDust(eye,center.xyz);   // share left by the collapse dust
  vec3 l=position*range*dimensions.xyz;
  if(id>=40.){
    float c=cos(param),s=sin(param);
    vec2 d=mat2(c,s,-s,c)*l.xy;
    w=center.xyz+rightDir*d.x+upDir*d.y;
    n=cross(rightDir,upDir);
  }else{w=center.xyz+turn(l);n=turn(normal);}
  gl_Position=viewProj*vec4(w,1.);
}`
const fragment=frameBlock+mathGLSL+shadowGLSL+environmentGLSL+vary('in')+`
uniform sampler2D gDepthMap;
uniform sampler3D noise;
out vec4 color;
vec3 lightOf(vec2 p,float r,out float alpha){
  float bright=state.z>0.?state.z:1.;
  vec3 c=toLinear(tint.rgb);
  alpha=1.;
  if(id==42.){alpha=exp(-6.3*r*r)*(1.-smoothstep(.6,1.,r));return c*1.5*bright;}
  if(id==43.){
    // A ball of light: white in the middle through sheer brightness.
    alpha=exp(-7.*r*r)*(1.-smoothstep(.7,1.,r));
    return mix(c,vec3(1.,.86,.66),exp(-9.*r*r))*(5.+15.*exp(-11.*r*r))*bright;
  }
  if(id==45.){
    float warp=textureLod(noise,vec3(uv*.8+vec2(state.y,state.x*.09),.3),0.).a-.5;
    alpha=exp(-26.*abs(r-.776+.16*warp))*(.7+warp);
    return c*3.2;
  }
  alpha=pow(max(1.-r,0.),1.5)*exp(-11.*abs(p.y));
  return c*11.*bright;
}
void main(){
  float d=texelFetch(gDepthMap,ivec2(gl_FragCoord.xy),0).r;
  if(gl_FragCoord.z>d)discard;
  vec3 V=normalize(eye-w),N=normalize(n);
  if(id==32.){
    // Droplets stream along the jet and scatter light at its rim.
    float rim=1.-clamp(abs(dot(N,V)),0.,1.);
    float spray=textureLod(noise,vec3(uv.x*.5,uv.y*.4-time*1.1+w.y*.11,param),0.).g;
    float a=tint.a*clamp(.24+.42*rim+.6*(spray-.35),0.,.9);
    if(param>=2.){
      // A column as thick as a burst hydrant or main has no rim. It breaks up
      // into streaks that race upwards, and its pieces join without a seam.
      float streak=textureLod(noise,vec3(uv.x*2.,w.y*.13-time*1.5,param),0.).g;
      a=tint.a*clamp(.12+1.5*(streak-.22)+.5*(spray-.35),0.,.95)*smoothstep(.04,.7,1.-rim)*step(abs(N.y),.9);
    }
    vec3 lit=skyIrradiance(vec3(0.,1.,0.))*.75+sunColor*sunlightFast(w)*(.3+.55*pow(max(dot(-V,sun),0.),6.));
    color=vec4(toLinear(tint.rgb)*lit*a,a)*seen;
    return;
  }
  if(id==37.){
    if(dot(N,V)<0.)N=-N;
    vec3 R=reflect(-V,N);
    float edge=pow(1.-clamp(dot(N,V),0.,1.),4.),mirror=.07+.93*edge;
    vec3 c=envSpecular(R,.08)*mirror;
    c+=sunColor*sunlightFast(w)*pow(max(dot(R,sun),0.),900.)*46.;
    float a=clamp(.2+edge*.6,0.,.85)*tint.a;
    color=vec4(c*tint.a+toLinear(tint.rgb)*skyIrradiance(N)*a*.45,a)*seen;
    return;
  }
  if(id<40.){
    // Beams and tracers. \`param\` marks the white-hot inner thread.
    float soft=pow(clamp(abs(dot(N,V)),0.,1.),1.6);
    color=vec4(toLinear(tint.rgb)*tint.a*soft*(5.+param*11.)*seen,0.);
    return;
  }
  vec2 p=uv*2.-1.;
  float r=length(p),alpha;
  if(r>1.)discard;
  vec3 c=lightOf(p,r,alpha);
  // Fade where the sprite cuts through a wall or the street.
  float gap=proj[3][2]/(proj[2][2]+d*2.-1.)-1./gl_FragCoord.w;
  alpha*=tint.a*smoothstep(0.,min(size*.16,.4)+.01,gap);
  color=vec4(c*alpha*seen,0.);
}`

export class Lamps{
  constructor(ctx,noise,parts){
    this.ctx=ctx
    this.noise=noise
    this.parts=parts
    this.program=ctx.program(vertex,fragment,'effect lights')
  }
  // Clear things first, then light. Clouds have their own pass.
  render(g,alpha,glow,geometry){
    const solid=[...alpha.shapes].filter(([name,l])=>name!=='billboard'&&l.count)
    if(!solid.length&&![...glow.shapes.values()].some(l=>l.count))return
    const noise=this.noise.texture,p=this.program.use()
    for(const part of this.parts)part?.bind?.(p)
    p.tex('gDepthMap',g.depth).tex('noise',noise,this.ctx.gl.TEXTURE_3D)
    if(solid.length)geometry.draw({shapes:new Map(solid)})
    geometry.draw(glow)
  }
}
