import {mathGLSL} from './glsl.js'
import {environmentGLSL} from './environment-glsl.js'
import {paintShader} from './environment-night.js'

// Turns a packed sky photograph into the texture that skyRadiance() and
// envSpecular() read. That takes well under a frame, and runs at once when the player
// chooses another look. While the time of day changes by itself the next sky is made in
// PIECES beside the one on show, and then mixed into it step by step.
//
// Level 0 is the unpacked picture. Every following level halves the size and
// is blurred with the reflection lobe of one roughness: (level/last) squared.
export const SKY_WIDTH=2048
export const SKY_LEVELS=7
const SOURCE_WIDTH=1024
const SAMPLES=[0,16,64,128,256,512,1024]
const PIECES=8                  // bands of a large level, so that no picture feels the work
const TURNS=3                   // pictures in which the whole mixture is made anew
export const roughnessAt=level=>(level/(SKY_LEVELS-1))**2

// The file format is described in tools/art/build-sky.py, which has the same
// code in Python. The lower half of the file refines the upper half.
const unpackShader=mathGLSL+`
uniform sampler2D packedSky;
uniform vec4 code;  // knee, peak, gamma, gain of the fine layer
uniform vec3 haze;  // first row of haze, its depth in degrees opposite the sun and under it
uniform vec3 low,span; // the stored grey ramp runs from low to low+span
uniform vec3 sunDir,ground,horizon,zenith;
uniform float photo;
in vec2 uv;
out vec4 color;
vec3 unpackTexel(ivec2 px){
  vec3 coarse=texelFetch(packedSky,px,0).rgb;
  vec3 fine=texelFetch(packedSky,px+ivec2(0,textureSize(packedSky,0).y/2),0).rgb;
  vec3 t=pow(clamp(low+span*(coarse+(fine-128./255.)/code.w),0.,1.),vec3(code.z));
  return code.x*t/(1.+code.x/code.y-t);
}
void main(){
  ivec2 px=ivec2(gl_FragCoord.xy);
  int first=int(haze.x);
  // Without the picture an even gradient of the same light takes its place.
  vec3 c=mix(horizon,zenith,smoothstep(.5,.1,uv.y));
  if(photo>.5&&px.y<first)c=unpackTexel(px);
  else if(photo>.5){
    // The haze continues the last row downwards. Averaged, or the leftover
    // noise of single columns would draw stripes.
    c=vec3(0.);
    for(int i=-12;i<=12;i++)c+=unpackTexel(ivec2((px.x+i*3+${SKY_WIDTH})%${SKY_WIDTH},first-1))/25.;
  }
  float angle=(uv.x-.5)*2.*PI,below=max(0.,float(px.y-first))*180./${SKY_WIDTH/2}.;
  float toward=.5+.5*dot(vec2(sin(angle),-cos(angle)),normalize(sunDir.xz));
  float keep=exp(-sq(below/mix(haze.y,haze.z,toward)))*(1.-smoothstep(45.,90.,below));
  color=vec4(mix(ground,c,keep),1.);
}
`
// Two finished skies, level by level. A blurred mixture is the mixture of the blurred.
const mixShader=mathGLSL+`
uniform sampler2D skyMap,nextSky;
uniform vec4 parts; // how much of either sky, and of its stars
uniform vec4 glare; // for either sky: radiance that only its sun exceeds, and how much of that is seen
uniform float level;
out vec4 color;
vec3 clouded(vec3 c,vec2 sun){
  float l=max(luma(c),sun.x);
  return c*mix(sun.x*(1.3-.3*sun.x/l)/l,1.,sun.y);
}
void main(){
  ivec2 at=ivec2(gl_FragCoord.xy);
  vec4 a=texelFetch(skyMap,at,int(level)),b=texelFetch(nextSky,at,int(level));
  color=vec4(clouded(a.rgb,glare.xy)*parts.x+clouded(b.rgb,glare.zw)*parts.y,a.a*parts.z+b.a*parts.w);
}
`
const halveShader=environmentGLSL+`
in vec2 uv;
out vec4 color;
void main(){color=vec4(textureLod(skyMap,uv,0.).rgb,1.);}
`
// Filtered importance sampling: few directions, each reading a mip level as
// wide as the share of the lobe it stands for.
const blurShader=mathGLSL+environmentGLSL+`
uniform float alpha,count,texel; // roughness squared, directions, solid angle of a source texel
uniform vec2 size;
in vec2 uv;
out vec4 color;
void main(){
  // The first and last row meet in one point. Give them its exact direction,
  // or rough domes would show a pinwheel straight above.
  float v=uv.y*size.y<1.?0.:uv.y*size.y>size.y-1.?1.:uv.y;
  float a=(uv.x-.5)*2.*PI,p=v*PI;
  vec3 n=vec3(sin(p)*sin(a),cos(p),-sin(p)*cos(a));
  mat3 frame=basisAround(n);
  vec3 sum=vec3(0.);
  float total=0.,a2=alpha*alpha;
  for(float i=0.;i<count;i++){
    float share=(i+.5)/count,turn=2.*PI*fract(i*.61803399);
    float tan2=a2*share/(1.-share),cos2=1./(1.+tan2),nl=2.*cos2-1.;
    if(nl<=0.)continue;
    vec3 h=frame*vec3(sqrt(tan2*cos2)*vec2(cos(turn),sin(turn)),sqrt(cos2));
    float d=cos2*(a2-1.)+1.,solid=4.*PI*d*d/(a2*count);
    float level=max(0.,.5*log2(solid/texel)+1.);
    sum+=textureLod(skyMap,skyUV(2.*sqrt(cos2)*h-n),level).rgb*nl;
    total+=nl;
  }
  color=vec4(sum/total,1.);
}
`

export class SkyFilter{
  constructor(ctx){
    const gl=ctx.gl
    this.ctx=ctx
    this.unpack=ctx.screen(unpackShader,'sky unpack')
    this.paint=ctx.screen(paintShader,'sky painting')
    this.halve=ctx.screen(halveShader,'sky halve')
    this.blur=ctx.screen(blurShader,'sky blur')
    this.mixing=ctx.screen(mixShader,'sky mixing')
    this.source=ctx.target({colors:['rgba16f'],wrap:'repeat',mips:true,label:'sky source'})
    this.fbo=gl.createFramebuffer()
    // The sky of the look, the one that comes next, and what lies between the two.
    const [shown,spare,mixed]=[0,1,2].map(()=>this.reserve(SKY_LEVELS,gl.RGBA16F,gl.LINEAR,gl.LINEAR_MIPMAP_LINEAR))
    Object.assign(this,{shown,spare,mixed,texture:shown,pictures:new Map(),beat:0})
  }
  reserve(levels,format,large,small){
    const gl=this.ctx.gl,texture=gl.createTexture()
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,texture)
    gl.texStorage2D(gl.TEXTURE_2D,levels,format,SKY_WIDTH,SKY_WIDTH/2)
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,small],[gl.TEXTURE_MAG_FILTER,large],
      [gl.TEXTURE_WRAP_S,gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)
    return texture
  }
  // Sending a picture is all that the main thread would have to wait for when the look
  // changes. So each goes to the card once, and stays there.
  // The numbers in the file are not colours: no colour management, no flip.
  keep(image,info){
    if(!image||this.pictures.has(info))return
    const gl=this.ctx.gl
    this.pictures.set(info,this.reserve(1,gl.RGBA8,gl.NEAREST,gl.NEAREST))
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,image)
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.BROWSER_DEFAULT_WEBGL)
  }
  // The rows of one band, counted from the top.
  into(level,texture=this.texture,band=0,bands=1){
    const gl=this.ctx.gl,width=SKY_WIDTH>>level,high=width/2,first=Math.floor(high*band/bands)
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,level)
    gl.viewport(0,0,width,high)
    gl.scissor(0,first,width,Math.floor(high*(band+1)/bands)-first)
    return [width,high]
  }
  // Gets the shader ready that turns the packed photograph into light.
  develop(info){
    const e=info.encoding,picture=this.pictures.get(info)
    this.unpack.use().tex('packedSky',picture??this.ctx.black).set('photo',picture?1:0)
      .set('code',[e.knee,e.peak,e.gamma,e.fineGain]).set('low',e.low).set('span',e.span).set('haze',[e.skyRows,...e.hazeFade])
      .set('sunDir',info.sun).set('ground',info.ground).set('horizon',info.horizon).set('zenith',info.zenith)
  }
  // All work for one sky. Whoever takes it in pieces does one of them in work().
  *make(info,texture,pieces=1){
    const {ctx,source}=this,gl=ctx.gl
    for(let i=0;i<pieces;i++){
      this.into(0,texture,i,pieces)
      if(info.paint===undefined)this.develop(info)
      else this.paint.use().set('weather',info.paint).set('moon',info.sun).set('groundTone',info.ground)
      ctx.quad()
      yield
    }
    source.resize(SOURCE_WIDTH,SOURCE_WIDTH/2)
    source.bind()
    gl.scissor(0,0,source.width,source.height)
    this.halve.use().tex('skyMap',texture)
    ctx.quad()
    gl.bindTexture(gl.TEXTURE_2D,source.texture)
    gl.generateMipmap(gl.TEXTURE_2D)
    yield
    for(let level=1;level<SKY_LEVELS;level++)for(let i=0;i<pieces;i++){
      const size=this.into(level,texture,i,pieces)
      this.blur.use().tex('skyMap',source.texture).set('texel',2*Math.PI**2/(source.width*source.height))
        .set('size',size).set('alpha',roughnessAt(level)**2).set('count',SAMPLES[level])
      ctx.quad()
      yield
    }
  }
  // Runs `step` and leaves the card as the other passes want to find it.
  work(step){
    const {ctx}=this,gl=ctx.gl
    ctx.mark('sky')
    gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.enable(gl.SCISSOR_TEST)
    const answer=step()
    gl.disable(gl.SCISSOR_TEST)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.enable(gl.DEPTH_TEST)
    return answer
  }
  render(info){
    this.texture=this.shown
    this.work(()=>{for(const _ of this.make(info,this.shown));})
  }
  // The next sky, a piece with every call. True as soon as it is there.
  prepare(info,whole=false){
    if(this.coming!==info){
      this.coming=info
      this.beat=0
      this.pieces=this.make(info,this.spare,whole?1:PIECES)
    }
    while(this.pieces){
      if(this.work(()=>this.pieces.next().done))this.pieces=null
      if(!whole)break
    }
    return !this.pieces
  }
  // Mixes the two. The large level takes two pictures, all others together a third. Before
  // the first three are done the map still holds what an earlier change has left.
  mix(parts,glare,whole=false){
    const draw=(level,band,bands)=>{
      this.into(level,this.mixed,band,bands)
      this.mixing.set('level',level)
      this.ctx.quad()
    }
    this.work(()=>{
      this.mixing.use().tex('skyMap',this.shown).tex('nextSky',this.spare).set('parts',parts).set('glare',glare)
      const turn=this.beat++%TURNS
      for(let i=0;i<TURNS-1;i++)if(whole||turn===i)draw(0,i,TURNS-1)
      if(whole||turn===TURNS-1)for(let level=1;level<SKY_LEVELS;level++)draw(level,0,1)
    })
    if(whole||this.beat>=TURNS)this.texture=this.mixed
  }
  // The next one has come. What was on show makes room.
  arrive(){
    ;[this.shown,this.spare]=[this.spare,this.shown]
    this.texture=this.shown
    this.coming=null
  }
}
