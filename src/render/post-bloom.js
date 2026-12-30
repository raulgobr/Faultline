import {mathGLSL} from './glsl.js'

// Light scattered inside the lens: six halvings of the picture, then back up
// with a small tent at each step. Every step is a weighted average, so the
// glow never adds energy and a fire cannot paint the whole screen orange.
const LEVELS=[4,5,6]
const SPREAD=.62

// Thirteen bilinear taps in five overlapping boxes (Jimenez 2014). The first
// halving weighs each box by its brightness, which stops single hot pixels
// from flashing, and limits how strong a light can get.
const down=mathGLSL+`
in vec2 uv;
out vec3 color;
uniform sampler2D source,exposureMap;
uniform vec2 texel;
uniform float first;
float gain;
vec3 at(float x,float y){
  vec3 c=textureLod(source,uv+vec2(x,y)*texel,0.).rgb;
  return first>.5?c*min(1.,9./max(max(c.r,max(c.g,c.b))*gain,1e-4)):c;
}
void main(){
  gain=texelFetch(exposureMap,ivec2(0),0).r;
  vec3 a=at(-2.,2.),b=at(0.,2.),c=at(2.,2.),d=at(-2.,0.),e=at(0.,0.),f=at(2.,0.),g=at(-2.,-2.),h=at(0.,-2.),i=at(2.,-2.);
  vec3 inner=(at(-1.,1.)+at(1.,1.)+at(-1.,-1.)+at(1.,-1.))*.25;
  vec3 nw=(a+b+d+e)*.25,ne=(b+c+e+f)*.25,sw=(d+e+g+h)*.25,se=(e+f+h+i)*.25;
  if(first<.5){color=inner*.5+(nw+ne+sw+se)*.125;return;}
  float w0=.5/(1.+luma(inner)*gain),w1=.125/(1.+luma(nw)*gain),w2=.125/(1.+luma(ne)*gain),
    w3=.125/(1.+luma(sw)*gain),w4=.125/(1.+luma(se)*gain);
  color=(inner*w0+nw*w1+ne*w2+sw*w3+se*w4)/(w0+w1+w2+w3+w4);
}
`
const up=`
in vec2 uv;
out vec4 color;
uniform sampler2D source;
uniform vec2 texel;
uniform float spread;
vec3 at(float x,float y){return textureLod(source,uv+vec2(x,y)*texel,0.).rgb;}
void main(){
  vec3 c=at(0.,0.)*4.+(at(-1.,0.)+at(1.,0.)+at(0.,-1.)+at(0.,1.))*2.+at(-1.,-1.)+at(1.,-1.)+at(-1.,1.)+at(1.,1.);
  color=vec4(c*.0625,spread);
}
`

export class Bloom{
  constructor(ctx){
    this.ctx=ctx
    this.down=ctx.screen(down,'bloom down')
    this.up=ctx.screen(up,'bloom up')
    this.levels=Array.from({length:Math.max(...LEVELS)},(_,i)=>
      ctx.target({colors:['r11g11b10f'],label:'bloom '+i}))
  }
  get texture(){return this.levels[0].texture}
  // A wide blur at a sixteenth of the size, for the local exposure.
  get around(){return this.levels[3].texture}
  // The smallest level is never blended over and serves the light meter.
  get smallest(){return this.levels[this.count-1]}
  resize(width,height,quality){
    if(this.width===width&&this.height===height&&this.quality===quality)return
    Object.assign(this,{width,height,quality})
    this.count=LEVELS[quality]
    this.levels.forEach((level,i)=>i<this.count
      ?level.resize(Math.max(2,Math.ceil(width/2**(i+1))),Math.max(2,Math.ceil(height/2**(i+1))))
      :level.resize(1,1))
  }
  shrink(scene,exposure){
    const {ctx,levels,count}=this
    let source=scene,w=this.width,h=this.height
    this.down.use().tex('exposureMap',exposure)
    for(let i=0;i<count;i++){
      levels[i].bind()
      this.down.tex('source',source).set('texel',1/w,1/h).set('first',i?0:1)
      ctx.quad()
      source=levels[i].texture;w=levels[i].width;h=levels[i].height
    }
  }
  spread(){
    const {ctx,levels,count}=this,gl=ctx.gl
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
    this.up.use().set('spread',SPREAD)
    for(let i=count-2;i>=0;i--){
      const small=levels[i+1]
      levels[i].bind()
      this.up.tex('source',small.texture).set('texel',1/small.width,1/small.height)
      ctx.quad()
    }
    gl.disable(gl.BLEND)
  }
}
