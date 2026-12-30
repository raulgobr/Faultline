// Minimal versions of the lighting modules. They keep the frame complete
// while the real ones are developed, and document what each must provide.
import {frameBlock,mathGLSL} from './glsl.js'

const looks={day:{sun:[3.1,2.85,2.5],zenith:[.16,.34,.78],horizon:[.62,.8,1.02],ground:[.2,.19,.17]},
  gold:{sun:[1.9,1.05,.46],zenith:[.1,.17,.36],horizon:[.72,.5,.34],ground:[.13,.1,.08]},
  rain:{sun:[.1,.1,.1],zenith:[.5,.56,.64],horizon:[.7,.75,.8],ground:[.16,.16,.16]}}

export const environmentGLSL=`
uniform vec3 zenithColor,horizonColor,groundColor;
vec3 skyRadiance(vec3 d){
  vec3 c=mix(horizonColor,zenithColor,pow(clamp(d.y,0.,1.),.45));
  return mix(c,groundColor,smoothstep(0.,-.06,d.y));
}
vec3 envSpecular(vec3 d,float rough){
  vec3 soft=mix(groundColor,mix(horizonColor,zenithColor,.5),smoothstep(-.6,.6,d.y));
  return mix(skyRadiance(d),soft,clamp(rough*1.4,0.,1.));
}
vec3 skyIrradiance(vec3 n){return mix(groundColor,mix(horizonColor,zenithColor,.55),n.y*.5+.5);}
vec3 sunDisc(vec3 d,vec3 s,vec3 c){
  float x=acos(clamp(dot(d,s),-1.,1.));
  return c*(900.*(1.-smoothstep(.0044,.0052,x))+.6*exp(-x*22.));
}
`
export class Environment{
  constructor(){this.sunColor=[3,3,3]}
  setLook(id){
    const l=looks[id]??looks.day
    this.l=l
    this.sunColor=l.sun
  }
  bind(p){p.set('zenithColor',this.l.zenith).set('horizonColor',this.l.horizon).set('groundColor',this.l.ground)}
}

export const cityLightGLSL=`
vec3 cityIrradiance(vec3 p,vec3 n){return skyIrradiance(n)*mix(.55,1.,smoothstep(0.,60.,p.y));}
vec4 cityReflection(vec3 p,vec3 d,float rough){return vec4(0.);}
`
export class CityLight{resize(){} update(){} bind(){} release(){}}

export const hazeGLSL=`
vec3 throughAir(vec3 radiance,vec3 from,vec3 to){
  float d=distance(from,to),amount=1.-exp(-d*mix(.00028,.0009,climate.y));
  return mix(radiance,horizonColor*.9,amount);
}
`
export class Volume{resize(){} render(){} release(){}}
export class Dust{step(){} emit(){} clear(){} bind(){}}

export const occlusionGLSL=`
vec2 occlusionAt(vec2 uv,float depth,vec3 normal){return vec2(1.);}
vec3 multiBounce(float ao,vec3 albedo){return vec3(ao);}
float specularOcclusion(float nv,float ao,float rough){return ao;}
`
export class Occlusion{resize(){} render(){} bind(){}}
export const reflectionGLSL=`vec4 reflectionAt(vec2 uv,float depth,vec3 normal){return vec4(0.);}`
export class Reflections{resize(){} render(){} bind(){}}

const billboard=frameBlock+`
layout(location=0) in vec3 position;layout(location=1) in vec3 normal;layout(location=2) in vec2 st;
layout(location=3) in vec4 center;layout(location=4) in vec4 dimensions;layout(location=5) in vec4 rotation;layout(location=6) in vec4 pigment;
out vec2 uv;out vec4 tint;flat out float id;
vec3 turn(vec3 p){return p+2.*cross(rotation.xyz,cross(rotation.xyz,p)+rotation.w*p);}
void main(){
  uv=st;tint=pigment;id=dimensions.w;
  vec3 l=position*dimensions.xyz,w=center.xyz+turn(l);
  if(id>=40.){float a=center.w;vec2 d=mat2(cos(a),sin(a),-sin(a),cos(a))*l.xy;w=center.xyz+rightDir*d.x+upDir*d.y;}
  gl_Position=viewProj*vec4(w,1.);
}`
const sprite=frameBlock+mathGLSL+`
in vec2 uv;in vec4 tint;flat in float id;out vec4 color;
uniform sampler2D gDepthMap;uniform float glow;
void main(){
  if(gl_FragCoord.z>texelFetch(gDepthMap,ivec2(gl_FragCoord.xy),0).r)discard;
  float a=tint.a;
  if(id>=40.)a*=1.-smoothstep(.1,1.,length(uv*2.-1.));
  color=vec4(toLinear(tint.rgb)*(glow>.5?4.:1.)*a,glow>.5?0.:a);
}`
export class Particles{
  constructor(ctx,geometry){this.ctx=ctx;this.geometry=geometry;this.program=ctx.program(billboard,sprite,'sprites')}
  resize(){}
  render(frame,g,target,fx){
    const gl=this.ctx.gl
    target.bind()
    gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE_MINUS_SRC_ALPHA)
    this.program.use().tex('gDepthMap',g.depth).set('glow',0)
    this.geometry.draw(fx.alpha)
    this.program.set('glow',1)
    this.geometry.draw(fx.glow)
    gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST)
  }
}

const tone=frameBlock+mathGLSL+`
in vec2 uv;out vec4 color;uniform sampler2D scene;
void main(){
  vec3 c=texture(scene,uv).rgb*.42;
  c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
  color=vec4(toDisplay(c)+(ign(gl_FragCoord.xy,0.)-.5)/255.,1.);
}`
export class Post{
  constructor(ctx){this.ctx=ctx;this.program=ctx.screen(tone,'tone');this.temporal=false;this.history=null}
  resize(){}
  render(frame,g,hdr){
    const gl=this.ctx.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight)
    gl.disable(gl.DEPTH_TEST)
    this.program.use().tex('scene',hdr)
    this.ctx.quad()
    gl.enable(gl.DEPTH_TEST)
  }
}
