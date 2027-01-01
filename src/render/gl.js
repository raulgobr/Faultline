// Thin layer over WebGL2 shared by every module in src/render.
// Programs find their own uniforms and texture units, targets own their
// textures, and one uniform block carries everything that belongs to a frame.
import {TRACKS} from '../game/tracks.js'

export const FRAME_SLOT=0
export const LIGHT_SLOT=1
export const TRACK_SLOT=2

const header=`#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler3D;
precision highp sampler2DArray;
precision highp sampler2DShadow;
precision highp isampler2D;
precision highp usampler2D;
`
// One oversized triangle. `uv` runs from 0 to 1 over the visible area.
export const screenVertex=`
out vec2 uv;
void main(){
  uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
  gl_Position=vec4(uv*2.-1.,1.,1.);
}
`

export class Program{
  constructor(gl,vert,frag,label='program'){
    this.gl=gl
    this.label=label
    this.id=gl.createProgram()
    this.shaders=[[vert,gl.VERTEX_SHADER],[frag,gl.FRAGMENT_SHADER]].map(([text,type])=>{
      const shader=gl.createShader(type)
      gl.shaderSource(shader,header+text)
      gl.compileShader(shader)
      gl.attachShader(this.id,shader)
      return shader
    })
    gl.linkProgram(this.id)
    this.fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  }
  // Ready to answer without waiting? Firefox compiles in the order of the
  // calls and lets every question wait for that, but not one about a fence.
  // Chrome passes the fence early and compiles side by side.
  built(parallel){
    const gl=this.gl
    if(this.fence){
      if(gl.getSyncParameter(this.fence,gl.SYNC_STATUS)!==gl.SIGNALED)return false
      this.pass()
    }
    return !parallel||gl.getProgramParameter(this.id,parallel.COMPLETION_STATUS_KHR)
  }
  pass(){
    this.gl.deleteSync(this.fence)
    this.fence=null
  }
  // Reading the link status waits for the driver. Doing it on first use
  // lets all programs compile side by side while the city is generated.
  finish(){
    const gl=this.gl
    if(!gl.getProgramParameter(this.id,gl.LINK_STATUS)){
      // A lost context has neither a status nor a log.
      if(gl.isContextLost())throw Error(this.label+': WebGL context lost')
      const log=this.shaders.map(s=>gl.getShaderInfoLog(s)).filter(Boolean).join('\n')||gl.getProgramInfoLog(this.id)
      throw Error(this.label+': '+log)
    }
    for(const s of this.shaders)gl.deleteShader(s)
    if(this.fence)this.pass()
    this.shaders=null
    this.uniforms=new Map()
    gl.useProgram(this.id)
    const samplers=new Set([gl.SAMPLER_2D,gl.SAMPLER_3D,gl.SAMPLER_CUBE,gl.SAMPLER_2D_SHADOW,
      gl.SAMPLER_2D_ARRAY,gl.SAMPLER_2D_ARRAY_SHADOW,gl.INT_SAMPLER_2D,gl.UNSIGNED_INT_SAMPLER_2D,
      gl.INT_SAMPLER_3D,gl.UNSIGNED_INT_SAMPLER_3D])
    let unit=0
    const count=gl.getProgramParameter(this.id,gl.ACTIVE_UNIFORMS)
    for(let i=0;i<count;i++){
      const info=gl.getActiveUniform(this.id,i),loc=gl.getUniformLocation(this.id,info.name)
      if(loc===null)continue
      const u={loc,type:info.type,size:info.size,unit:-1}
      if(samplers.has(info.type)){u.unit=unit++;gl.uniform1i(loc,u.unit)}
      this.uniforms.set(info.name.replace(/\[0\]$/,''),u)
    }
    for(const [name,slot] of [['Frame',FRAME_SLOT],['Lights',LIGHT_SLOT],['Tracks',TRACK_SLOT]]){
      const block=gl.getUniformBlockIndex(this.id,name)
      if(block!==gl.INVALID_INDEX)gl.uniformBlockBinding(this.id,block,slot)
    }
  }
  use(){
    if(this.shaders)this.finish()
    this.gl.useProgram(this.id)
    return this
  }
  // Numbers, arrays and typed arrays. Names the compiler removed are ignored.
  set(name,a,b,c,d){
    const u=this.uniforms.get(name),gl=this.gl
    if(!u)return this
    const l=u.loc,list=typeof a==='object'
    switch(u.type){
      case gl.FLOAT:list?gl.uniform1fv(l,a):gl.uniform1f(l,a);break
      case gl.FLOAT_VEC2:list?gl.uniform2fv(l,a):gl.uniform2f(l,a,b);break
      case gl.FLOAT_VEC3:list?gl.uniform3fv(l,a):gl.uniform3f(l,a,b,c);break
      case gl.FLOAT_VEC4:list?gl.uniform4fv(l,a):gl.uniform4f(l,a,b,c,d);break
      case gl.FLOAT_MAT4:gl.uniformMatrix4fv(l,false,a);break
      case gl.FLOAT_MAT3:gl.uniformMatrix3fv(l,false,a);break
      case gl.INT_VEC2:list?gl.uniform2iv(l,a):gl.uniform2i(l,a,b);break
      default:list?gl.uniform1iv(l,a):gl.uniform1i(l,a)
    }
    return this
  }
  // `sampler` is an optional sampler object, for example to read a shadow
  // map as plain depth in one shader and through a comparison in another.
  tex(name,texture,target=this.gl.TEXTURE_2D,sampler=null){
    const u=this.uniforms.get(name),gl=this.gl
    if(!u)return this
    gl.activeTexture(gl.TEXTURE0+u.unit)
    gl.bindTexture(target,texture)
    gl.bindSampler(u.unit,sampler)
    if(!this.bound)return this
    if(!this.bound.includes(u))this.bound.push(u)
    u.target=target;u.texture=texture;u.sampler=sampler
    return this
  }
  // For a pass that lets others draw in between, on the same units: fresh() at its
  // start notes the textures that it binds from there on, again() puts them back.
  fresh(){
    this.bound??=[]
    this.bound.length=0
    return this
  }
  again(){
    const {gl}=this
    this.use()
    for(const {unit,target,texture,sampler} of this.bound){
      gl.activeTexture(gl.TEXTURE0+unit)
      gl.bindTexture(target,texture)
      gl.bindSampler(unit,sampler)
    }
    return this
  }
}

const formats=gl=>({
  rgba8:[gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE],srgb8a8:[gl.SRGB8_ALPHA8,gl.RGBA,gl.UNSIGNED_BYTE],
  rgba16f:[gl.RGBA16F,gl.RGBA,gl.HALF_FLOAT],rg16f:[gl.RG16F,gl.RG,gl.HALF_FLOAT],r16f:[gl.R16F,gl.RED,gl.HALF_FLOAT],
  r32f:[gl.R32F,gl.RED,gl.FLOAT],rgba32f:[gl.RGBA32F,gl.RGBA,gl.FLOAT],
  r11g11b10f:[gl.R11F_G11F_B10F,gl.RGB,gl.HALF_FLOAT],rgb10a2:[gl.RGB10_A2,gl.RGBA,gl.UNSIGNED_INT_2_10_10_10_REV],
  r8:[gl.R8,gl.RED,gl.UNSIGNED_BYTE],rg8:[gl.RG8,gl.RG,gl.UNSIGNED_BYTE],
  depth24:[gl.DEPTH_COMPONENT24,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT],depth32f:[gl.DEPTH_COMPONENT32F,gl.DEPTH_COMPONENT,gl.FLOAT]
})

// A framebuffer with its own textures. `depth` is a format name, or an
// existing depth texture to share. resize() reallocates only on change.
export class Target{
  constructor(gl,{colors=['rgba16f'],depth=null,filter='linear',wrap='clamp',mips=false,label='target'}={}){
    Object.assign(this,{gl,colors,depthFormat:typeof depth==='string'?depth:null,filter,wrap,mips,label})
    this.shared=depth&&typeof depth!=='string'?depth:null
    this.fbo=gl.createFramebuffer()
    this.textures=[]
    this.depth=this.shared
    this.width=this.height=0
  }
  get texture(){return this.textures[0]}
  allocate(format,filter){
    const gl=this.gl,texture=gl.createTexture(),[internal]=formats(gl)[format]
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,texture)
    this.levels=this.mips?1+Math.floor(Math.log2(Math.max(this.width,this.height))):1
    gl.texStorage2D(gl.TEXTURE_2D,format.startsWith('depth')?1:this.levels,internal,this.width,this.height)
    const mode=filter==='linear'?gl.LINEAR:gl.NEAREST,edge=this.wrap==='repeat'?gl.REPEAT:gl.CLAMP_TO_EDGE
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,mode)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,this.levels>1&&mode===gl.LINEAR?gl.LINEAR_MIPMAP_LINEAR:mode)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,edge)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,edge)
    return texture
  }
  resize(width,height){
    width=Math.max(1,Math.round(width));height=Math.max(1,Math.round(height))
    if(width===this.width&&height===this.height)return false
    this.release()
    const gl=this.gl
    this.width=width;this.height=height
    this.textures=this.colors.map(c=>this.allocate(c,this.filter))
    if(this.depthFormat)this.depth=this.allocate(this.depthFormat,'nearest')
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo)
    this.textures.forEach((t,i)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,t,0))
    if(this.depth)gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,this.depth,0)
    gl.drawBuffers(this.textures.length?this.textures.map((_,i)=>gl.COLOR_ATTACHMENT0+i):[gl.NONE])
    if(!this.textures.length)gl.readBuffer(gl.NONE)
    return true
  }
  // Asks whether the card accepts this combination of images.
  check(){
    const gl=this.gl
    if(!this.width)return
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo)
    const status=gl.checkFramebufferStatus(gl.FRAMEBUFFER)
    if(status!==gl.FRAMEBUFFER_COMPLETE&&!gl.isContextLost())throw Error(this.label+': framebuffer '+status)
  }
  bind(){
    const gl=this.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo)
    gl.viewport(0,0,this.width,this.height)
    return this
  }
  // The next resize() allocates again, also at the same size.
  release(){
    for(const t of this.textures)this.gl.deleteTexture(t)
    if(this.depthFormat&&this.depth)this.gl.deleteTexture(this.depth)
    this.textures=[]
    if(this.depthFormat)this.depth=null
    this.width=this.height=0
  }
}

// The largest image, and how many of them one pass can fill. Firefox answers
// such a question only after everything it was given before, so all of them
// come ahead of the first shader.
const known=new WeakMap()
export function limits(gl){
  if(!known.has(gl))known.set(gl,{size:gl.getParameter(gl.MAX_TEXTURE_SIZE),
    buffers:Math.min(gl.getParameter(gl.MAX_DRAW_BUFFERS),gl.getParameter(gl.MAX_COLOR_ATTACHMENTS))})
  return known.get(gl)
}

// Shared services handed to every module's constructor.
export class RenderContext{
  constructor(gl,images={}){
    this.gl=gl
    this.images=images
    if(!gl.getExtension('EXT_color_buffer_float'))throw Error('Float render targets unavailable')
    limits(gl)
    this.floatLinear=!!gl.getExtension('OES_texture_float_linear')
    this.anisotropy=gl.getExtension('EXT_texture_filter_anisotropic')
    this.parallel=gl.getExtension('KHR_parallel_shader_compile')
    this.compiling=new Set()
    this.targets=[]
    this.empty=gl.createVertexArray()
    this.frameBuffer=this.uniformBuffer(FRAME_SLOT)
    this.lightBuffer=this.uniformBuffer(LIGHT_SLOT)
    this.trackBuffer=this.uniformBuffer(TRACK_SLOT)
    this.upload(this.trackBuffer,new Float32Array(TRACKS*12))
    this.white=this.solid(255,255,255,255)
    this.black=this.solid(0,0,0,0)
    this.profile=null
  }
  uniformBuffer(slot){
    const gl=this.gl,buffer=gl.createBuffer()
    gl.bindBufferBase(gl.UNIFORM_BUFFER,slot,buffer)
    return buffer
  }
  upload(buffer,data){
    const gl=this.gl
    gl.bindBuffer(gl.UNIFORM_BUFFER,buffer)
    gl.bufferData(gl.UNIFORM_BUFFER,data,gl.DYNAMIC_DRAW)
  }
  solid(...rgba){
    const gl=this.gl,t=gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D,t)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(rgba))
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
    return t
  }
  program(vert,frag,label){
    const program=new Program(this.gl,vert,frag,label)
    for(const p of this.compiling)if(!p.shaders)this.compiling.delete(p)
    this.compiling.add(program)
    return program
  }
  screen(frag,label){return this.program(screenVertex,frag,label)}
  // Resolves when every shader so far is ready to draw, without waiting
  // inside a call. `pause` gives the page a turn, 'driver' a longer one.
  async compiled(pause){
    const {gl,parallel,compiling}=this
    gl.flush()
    while(compiling.size&&!gl.isContextLost()){
      let found=0
      for(const p of compiling){
        if(p.shaders&&!p.built(parallel))continue
        if(p.shaders)p.finish()
        compiling.delete(p)
        found++
        await pause('shader')
      }
      if(!found)await pause('driver')
    }
  }
  target(options){
    const target=new Target(this.gl,options)
    this.targets.push(target)
    return target
  }
  // An answer about a framebuffer has to wait for everything the browser was
  // given before, shaders included. So loading asks once, when that is done,
  // and play never does.
  verify(){for(const target of this.targets)target.check()}
  // Fullscreen pass with the current program into the current framebuffer.
  quad(){
    const gl=this.gl
    gl.bindVertexArray(this.empty)
    gl.drawArrays(gl.TRIANGLES,0,3)
  }
  // Marks the start of a pass. The GPU lab installs a timer here.
  mark(name){this.profile?.(name)}
}
