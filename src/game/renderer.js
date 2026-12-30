import { Matrix4, OrthographicCamera, PerspectiveCamera } from 'three'
import { vec } from './common.js'
import { SceneBatches } from './render-scene.js'
import { CraterMesh } from './crater-mesh.js'
import { ReflectedCity, reflectionSpan } from './reflected-city.js'
import { bridgeLights } from './harbor.js'
import { closeSun, nearCasters, FlashViews, shoreSun, shoreCasters } from './shadow-projection.js'
import { geometry, foliage } from './geometry.js'
import { lettering } from './labels.js'
import { turbulence } from './particle-shader.js'
import * as shader from './shaders.js'

import {lighting} from './looks.js'
const materials=['sky','asphalt','glassMap','smoke','leaves','shadow','frame','zBuffer','labels','turbulence','interiors','stores','brick','concrete','normalMap','reflectionFrame']
const uniformNames=['vp','shadowVP','nearVP','shoreVP','invVP','eye','sun','climate','rightDir','upDir','flash[0]','beacons[0]','scars[0]','crossings[0]','ripples[0]','excavation','reflectedBank','size','time','shadowTexel','nearTexel','flashTexel','dustActive','quality','device','slow']
const zeros=new Float32Array(16),stillWater=new Float32Array(32)

function program(gl,vert,frag) {
  const pid=gl.createProgram()
  for(const [text,type] of [[vert,gl.VERTEX_SHADER],[frag,gl.FRAGMENT_SHADER]]) {
    const s=gl.createShader(type)
    gl.shaderSource(s,text)
    gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s))
    gl.attachShader(pid,s)
    gl.deleteShader(s)
  }
  gl.linkProgram(pid)
  if(!gl.getProgramParameter(pid,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(pid))
  gl.useProgram(pid)
  materials.forEach((name,slot)=>gl.uniform1i(gl.getUniformLocation(pid,name),slot))
  gl.uniform1i(gl.getUniformLocation(pid,'sceneDepth'),materials.indexOf('zBuffer'))
  gl.uniform1i(gl.getUniformLocation(pid,'officeView'),materials.indexOf('smoke'))
  gl.uniform1i(gl.getUniformLocation(pid,'excavationMap'),materials.indexOf('smoke'))
  gl.uniform1i(gl.getUniformLocation(pid,'blockMap'),materials.indexOf('smoke'))
  // The trace and post passes never read the lighting inputs. Reuse
  // their texture units during the main pass, including on 16-unit GPUs.
  gl.uniform1i(gl.getUniformLocation(pid,'nearShadow'),materials.indexOf('normalMap'))
  gl.uniform1i(gl.getUniformLocation(pid,'shoreShadow'),materials.indexOf('zBuffer'))
  gl.uniform1i(gl.getUniformLocation(pid,'flashDepth'),materials.indexOf('reflectionFrame'))
  gl.uniform1i(gl.getUniformLocation(pid,'historyMap'),materials.indexOf('frame'))
  const u={pid}
  for(const name of uniformNames)u[name]=gl.getUniformLocation(pid,name)
  return u
}

function bindAttribute(gl,idx,len,stride,offset,divisor) {
  gl.enableVertexAttribArray(idx)
  gl.vertexAttribPointer(idx,len,gl.FLOAT,false,stride*4,offset*4)
  gl.vertexAttribDivisor(idx,divisor)
}

export class Renderer {
  constructor(gl,images){
    this.gl=gl
    this.programs={
      surface:program(gl,shader.vertex,shader.surface),depth:program(gl,shader.vertex,shader.depth),
      rooms:program(gl,shader.vertex,shader.rooms),
      pavement:program(gl,shader.vertex,shader.pavement),
      sky:program(gl,shader.quad,shader.horizon),fx:program(gl,shader.vertex,shader.particles),
      trace:program(gl,shader.quad,shader.trace),post:program(gl,shader.quad,shader.finish)
    }
    this.geometry={}
    this.batchData=new Map()
    for(const [name,array] of Object.entries(geometry())){
      const buffer=gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
      gl.bufferData(gl.ARRAY_BUFFER,array,gl.STATIC_DRAW)
      this.geometry[name]={buffer,vertices:array.length/8}
    }
    this.textures={}
    const maps={interiors:images.glassMap,stores:images.glassMap,concrete:images.asphalt,
      brick:images.asphalt,...images,leaves:images.leaves||foliage(),labels:lettering(),turbulence:turbulence()}
    for(const name of materials){
      const texture=this.textures[name]=gl.createTexture()
      this.bindTexture(name)
      const image=maps[name]
      if(image){
        if(name==='labels'){
          // Lettering is a coverage mask. Reclaim three channels at all mips.
          const mask=new Uint8Array(image.width*image.height)
          for(let i=0;i<mask.length;i++)mask[i]=image.data[i*4]
          gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,image.width,image.height,0,gl.RED,gl.UNSIGNED_BYTE,mask)
        }else if(image.data)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,image.width,image.height,0,gl.RGBA,gl.UNSIGNED_BYTE,image.data)
        else {
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true)
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
        }
        gl.generateMipmap(gl.TEXTURE_2D)
        this.filter(gl.LINEAR_MIPMAP_LINEAR,gl.LINEAR,name==='smoke'||name==='leaves'?gl.CLAMP_TO_EDGE:gl.REPEAT)
      }
    }
    this.beacons=new Float32Array(12)
    this.scars=new Float32Array(32)
    this.reflectTarget=gl.createFramebuffer()
    this.shadowTarget=gl.createFramebuffer()
    this.nearTarget=gl.createFramebuffer()
    this.flashTarget=gl.createFramebuffer()
    this.nearTexture=gl.createTexture()
    this.shoreTarget=gl.createFramebuffer()
    this.shoreTexture=gl.createTexture()
    this.mapSizes=new Map()
    this.flashTexture=gl.createTexture()
    this.historyTexture=gl.createTexture()
    this.blockTexture=gl.createTexture()
    this.cutTexture=gl.createTexture()
    this.craterMesh=new CraterMesh()
    this.nearVP=new Matrix4()
    this.flashViews=new FlashViews()
    this.forward=vec()
    this.shadowEye=vec()
    this.target=gl.createFramebuffer()
    this.roomTarget=gl.createFramebuffer()
    this.roomTexture=gl.createTexture()
    this.fxTarget=gl.createFramebuffer()
    this.scene=new SceneBatches()
    this.camera=new PerspectiveCamera(72,1,.12,2300)
    this.deviceCamera=new PerspectiveCamera(57,1,.01,8)
    this.vp=new Matrix4()
    this.invVP=new Matrix4()
    this.light=new OrthographicCamera(-261,261,223,-223,1,860)
    this.sun=vec()
    this.shadowVP=new Matrix4()
    this.centeredSun=new Matrix4()
    this.offset=new Matrix4()
    this.crossings=new Float32Array(24)
    this.nextShadow=-1
    this.right=vec()
    this.up=vec()
  }
  setLook(id){
    const look=lighting(id)
    if(this.look===look)return
    this.look=look
    this.sun.set(...look.sun).normalize()
    const light=this.light
    light.position.copy(this.sun).multiplyScalar(400)
    light.position.y+=39
    light.lookAt(0,39,0)
    light.updateMatrixWorld()
    this.centeredSun.multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse)
    this.shoreVP=shoreSun(this.sun)
    this.sx=this.sz=undefined
    this.nextShadow=-1
    this.bakeShore=true
  }
  updateMap(texture,width,height,data){
    // Reuse storage between damage updates and across resets of the city.
    const g=this.gl
    const size=this.mapSizes.get(texture)
    if(size&&size.width===width&&size.height===height&&data&&g.texSubImage2D){
      g.texSubImage2D(g.TEXTURE_2D,0,0,0,width,height,g.RGBA,g.UNSIGNED_BYTE,data)
    }else{
      g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,width,height,0,g.RGBA,g.UNSIGNED_BYTE,data)
      this.mapSizes.set(texture,{width,height})
    }
  }
  filter(min,mag,wrap) {
    const g=this.gl
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,wrap)
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,wrap)
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,min)
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,mag)
  }
  bindTexture(name) {
    const g=this.gl
    g.activeTexture(g.TEXTURE0+materials.indexOf(name))
    g.bindTexture(g.TEXTURE_2D,this.textures[name])
  }
  bindExtra(slot,texture){
    const g=this.gl
    g.activeTexture(g.TEXTURE0+materials.indexOf(slot))
    g.bindTexture(g.TEXTURE_2D,texture)
  }
  resize(quality) {
    const g=this.gl
    const width=g.drawingBufferWidth,height=g.drawingBufferHeight
    if(this.width===width && this.height===height && quality===this.quality)return
    const resized=this.width!==width||this.height!==height
    const reflectionsChanged=(this.quality==='high')!==(quality==='high')
    const first=!this.width
    this.width=width
    this.height=height
    this.quality=quality
    const maximum=g.getParameter(g.MAX_TEXTURE_SIZE)
    const shadowSize=Math.min(maximum,quality==='high'?2304:quality==='medium'?1536:896)
    const closeSize=Math.min(maximum,quality==='high'?1536:quality==='medium'?1024:512)
    const flashSize=quality==='high'?144:quality==='medium'?96:64
    const depth=(name,w,h)=>{
      this.bindTexture(name)
      g.texImage2D(g.TEXTURE_2D,0,g.DEPTH_COMPONENT24,w,h,0,g.DEPTH_COMPONENT,g.UNSIGNED_INT,null)
      g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,this.textures[name],0)
    }
    const check=()=>{
      if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('Graphics buffer unavailable')
    }
    // A window resize or a change in adaptive resolution does not change
    // the sun camera. Keep its depth texture and avoid a large reallocation.
    if(this.shadowSize!==shadowSize||this.nearSize!==closeSize||this.flashSize!==flashSize){
      this.shadowSize=shadowSize
      this.nearSize=closeSize
      this.flashSize=flashSize
      this.nextShadow=-1
      this.flashViews.valid=false
      this.bakeShore=true
      const oldShore=this.shoreSize
      this.shoreSize=Math.min(maximum,quality==='low'?1024:2048)
      for(const [target,texture,w,h] of [
        [this.shadowTarget,this.textures.shadow,shadowSize,shadowSize],
        [this.shoreTarget,this.shoreTexture,this.shoreSize,this.shoreSize/2],
        [this.nearTarget,this.nearTexture,closeSize,closeSize],
        [this.flashTarget,this.flashTexture,flashSize*3,flashSize*2]
      ]){
        if(target===this.shoreTarget&&oldShore===this.shoreSize)continue
        g.bindFramebuffer(g.FRAMEBUFFER,target)
        this.bindExtra('shadow',texture)
        g.texImage2D(g.TEXTURE_2D,0,g.DEPTH_COMPONENT24,w,h,0,g.DEPTH_COMPONENT,g.UNSIGNED_INT,null)
        g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,texture,0)
        this.filter(g.LINEAR,g.LINEAR,g.CLAMP_TO_EDGE)
        g.texParameteri(g.TEXTURE_2D,g.TEXTURE_COMPARE_MODE,g.COMPARE_REF_TO_TEXTURE)
        g.texParameteri(g.TEXTURE_2D,g.TEXTURE_COMPARE_FUNC,g.LEQUAL)
        g.drawBuffers([g.NONE])
        g.readBuffer(g.NONE)
        check()
      }
      this.bindTexture('shadow')
    }
    // A CPU-driven detail change can keep the same pixel dimensions.
    // Keep room, colour and depth storage intact in that case.
    if(resized){
      g.bindFramebuffer(g.FRAMEBUFFER,this.target)
      depth('zBuffer',width,height)
      this.filter(g.NEAREST,g.NEAREST,g.CLAMP_TO_EDGE)
      // The room pass runs before the city. Both can share one depth
      // attachment and reuse the particle atlas's texture unit.
      g.bindFramebuffer(g.FRAMEBUFFER,this.roomTarget)
      g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,this.textures.zBuffer,0)
      g.activeTexture(g.TEXTURE0+materials.indexOf('smoke'))
      g.bindTexture(g.TEXTURE_2D,this.roomTexture)
      g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,width,height,0,g.RGBA,g.UNSIGNED_BYTE,null)
      this.filter(g.NEAREST,g.NEAREST,g.CLAMP_TO_EDGE)
      g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,this.roomTexture,0)
      check()
      g.bindFramebuffer(g.FRAMEBUFFER,this.target)
      this.bindTexture('frame')
      g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,width,height,0,g.RGBA,g.UNSIGNED_BYTE,null)
      this.filter(g.LINEAR,g.LINEAR,g.CLAMP_TO_EDGE)
      g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,this.textures.frame,0)
    }
    g.bindFramebuffer(g.FRAMEBUFFER,this.target)
    // Only the high preset needs a normal buffer. Keep the two post-process
    // samplers complete on lower presets with a single unused texel.
    const high=quality==='high'
    this.bindTexture('normalMap')
    if(first||reflectionsChanged||high&&resized)g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,high?width:1,high?height:1,0,g.RGBA,g.UNSIGNED_BYTE,null)
    this.filter(g.NEAREST,g.NEAREST,g.CLAMP_TO_EDGE)
    g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT1,g.TEXTURE_2D,high?this.textures.normalMap:null,0)
    g.drawBuffers(high?[g.COLOR_ATTACHMENT0,g.COLOR_ATTACHMENT1]:[g.COLOR_ATTACHMENT0])
    check()
    this.rw=high?Math.ceil(width*.5):1
    this.rh=high?Math.ceil(height*.5):1
    g.bindFramebuffer(g.FRAMEBUFFER,this.reflectTarget)
    this.bindTexture('reflectionFrame')
    if(first||reflectionsChanged||high&&resized)g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,this.rw,this.rh,0,g.RGBA,g.UNSIGNED_BYTE,null)
    this.filter(g.LINEAR,g.LINEAR,g.CLAMP_TO_EDGE)
    g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,this.textures.reflectionFrame,0)
    check()
    // Effects sample the opaque scene depth for soft intersections. They
    // share the color texture but never sample an attached depth texture.
    g.bindFramebuffer(g.FRAMEBUFFER,this.fxTarget)
    g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,this.textures.frame,0)
    check()
    g.bindFramebuffer(g.FRAMEBUFFER,null)
    this.camera.aspect=this.deviceCamera.aspect=width/height
    this.deviceCamera.updateProjectionMatrix()
  }
  draw(batch) {
    const g=this.gl
    if(!batch)return
    for(const [name,instances] of batch.shapes) {
      if(!instances.count)continue
      const geom=this.geometry[name]
      let draw=this.batchData.get(instances)
      if(!draw) {
        draw={vao:g.createVertexArray(),buffer:g.createBuffer()}
        this.batchData.set(instances,draw)
        g.bindVertexArray(draw.vao)
        g.bindBuffer(g.ARRAY_BUFFER,geom.buffer)
        bindAttribute(g,0,3,8,0,0)
        bindAttribute(g,1,3,8,3,0)
        bindAttribute(g,2,2,8,6,0)
        g.bindBuffer(g.ARRAY_BUFFER,draw.buffer)
        for(let i=0;i<4;i++)bindAttribute(g,3+i,4,16,i*4,1)
      }else g.bindVertexArray(draw.vao)
      if(instances.dirty) {
        g.bindBuffer(g.ARRAY_BUFFER,draw.buffer)
        g.bufferData(g.ARRAY_BUFFER,instances.array.subarray(0,instances.count*16),g.DYNAMIC_DRAW)
        instances.dirty=false
      }
      if(name==='leaf')g.disable(g.CULL_FACE)
      g.drawArraysInstanced(g.TRIANGLES,0,geom.vertices,instances.count)
      if(name==='leaf')g.enable(g.CULL_FACE)
    }
  }
  setUniforms(name) {
    const g=this.gl,u=this.programs[name],cam=this.camera
    g.useProgram(u.pid)
    const v=(loc,t)=>g.uniform3f(loc,t.x,t.y,t.z)
    g.uniformMatrix4fv(u.vp,false,(name==='depth'?this.shadowVP:this.vp).elements)
    g.uniformMatrix4fv(u.shadowVP,false,this.shadowVP.elements)
    g.uniformMatrix4fv(u.invVP,false,this.invVP.elements)
    v(u.eye,cam.position)
    v(u.sun,this.sun)
    if(u.climate!=null)g.uniform4fv(u.climate,this.look.climate)
    v(u.rightDir,this.right)
    v(u.upDir,this.up)
    g.uniform2f(u.size,this.width,this.height)
    g.uniform1f(u.time,this.time)
    g.uniform1f(u.quality,this.quality==='low'?0:this.quality==='medium'?1:2)
    g.uniform1f(u.slow,this.slow)
    g.uniform1f(u.device,0)
    if(u.excavation!=null)g.uniform1f(u.excavation,0)
    g.uniform1f(u.shadowTexel,1/this.shadowSize)
    g.uniform4fv(u['flash[0]'],this.flashes)
    if(name==='trace')g.uniform1f(u.reflectedBank,this.reflected?.bank||0)
    if(name==='surface'){
      g.uniform4fv(u['crossings[0]'],this.crossings)
      g.uniform4fv(u['ripples[0]'],this.ripples)
      g.uniform1f(u.dustActive,this.hasDust?1:0)
      g.uniformMatrix4fv(u.nearVP,false,this.nearVP.elements)
      g.uniformMatrix4fv(u.shoreVP,false,this.shoreVP.elements)
      g.uniform1f(u.nearTexel,1/this.nearSize)
      g.uniform1f(u.flashTexel,1/this.flashSize)
      g.uniform4fv(u['beacons[0]'],this.beacons)
      g.uniform4fv(u['scars[0]'],this.scars)
    }
    return u
  }
  quad() {
    this.gl.bindVertexArray(null)
    this.gl.drawArrays(this.gl.TRIANGLES,0,3)
  }
  releaseRun(){
    // Keep shader programs and shared textures, release the previous city.
    for(const draw of this.batchData.values()){
      this.gl.deleteBuffer(draw.buffer)
      this.gl.deleteVertexArray(draw.vao)
    }
    this.batchData.clear()
    this.scene=new SceneBatches()
    this.arena=null
    this.shore=null
    this.reflected=null
    this.craterMesh=new CraterMesh()
  }
  prepare(arena,view) {
    if(arena!==this.arena) {
      if(this.arena)this.releaseRun()
      this.arena=arena
      this.flashViews.valid=false
      this.bakeShore=true
      this.shore=shoreCasters(arena.city.fixed)
      this.scene.setup(arena)
      this.scars.fill(0)
      this.uploaded=-1
      this.nextShadow=-1
    }
    bridgeLights(this.crossings,arena.bridges)
    // Keep the sun's depth range centred on the active shoreline. Move
    // in block pairs so small camera movements never disturb the shadow.
    const {x,z}=this.camera.position
    const sx=Math.abs(x)<140?0:Math.round(x/112)*112
    const sz=Math.abs(z)<140?0:Math.round(z/112)*112
    if(sx!==this.sx||sz!==this.sz){
      this.sx=sx
      this.sz=sz
      this.shadowVP.multiplyMatrices(this.centeredSun,this.offset.makeTranslation(-sx,0,-sz))
      this.nextShadow=-1
    }
    this.beacons.fill(0)
    let i=0
    for(const u of arena.response?.units||[]){
      if(u.hp<=0||u.kind!=='patrol'&&u.kind!=='engine')continue
      const t=Math.floor(arena.time*15)%10
      const power=t===0||t===2?11:t===5||t===7?-11:0
      if(!power)continue
      this.beacons.set([u.p.x,u.p.y+.53*u.s.y,u.p.z,u.kind==='engine'?Math.abs(power):power],i)
      i+=4
      if(i===this.beacons.length)break
    }
    const changed=this.scene.version!==arena.revision
    if(view?.resetMotion||this.shadowEye.distanceToSquared(this.camera.position)>64)this.nextShadow=-1
    if(changed)this.nextShadow=Math.min(this.nextShadow,this.time+.045)
    this.scene.update(arena,this.camera,this.quality,this.time>=this.nextShadow,view)
  }
  surfaceHistory(field){
    const g=this.gl
    this.bindExtra('frame',this.historyTexture)
    this.hasDust=!!field?.dust.length
    if(field)field.recent(this.scars,this.time)
    else this.scars.fill(0)
    const version=field?.version??-2
    if(this.uploaded===version)return
    const size=field?.size??1
    this.updateMap(this.historyTexture,size,field?.height??size,field?.data??null)
    this.filter(g.LINEAR,g.LINEAR,g.CLAMP_TO_EDGE)
    this.uploaded=version
  }
  flashCover(arena){
    if(Math.abs(this.flashes[3])<=5)return
    if(!this.flashViews.update(this.flashes,arena.revision,arena.ruinRevision))return
    this.flashViews.gather(this.scene.shadowCity,this.scene.shadowPiles)
    const g=this.gl,side=this.flashSize
    g.bindFramebuffer(g.FRAMEBUFFER,this.flashTarget)
    g.clear(g.DEPTH_BUFFER_BIT)
    const u=this.setUniforms('depth')
    g.enable(g.POLYGON_OFFSET_FILL)
    g.polygonOffset(1.05,1)
    // A flash may start inside a multi-storey caster. Its exit face
    // must block the light just as an entrance face does from outside.
    g.disable(g.CULL_FACE)
    for(let i=0;i<6;i++){
      g.viewport((i%3)*side,(i<3?0:1)*side,side,side)
      g.uniformMatrix4fv(u.vp,false,this.flashViews.matrices[i].elements)
      this.draw(this.flashViews.casters[i])
    }
    g.enable(g.CULL_FACE)
    g.disable(g.POLYGON_OFFSET_FILL)
  }
  render(arena,view,fx={},weapon=null) {
    const g=this.gl,cam=this.camera
    this.setLook(view.look)
    this.resize(view.quality)
    this.time=arena.time
    this.slow=view.slow?1:0
    this.flashes=fx.flashes||zeros
    this.ripples=fx.ripples||stillWater
    cam.position.copy(view.eye)
    cam.quaternion.copy(view.q)
    this.right.set(1,0,0).applyQuaternion(cam.quaternion)
    this.up.set(0,1,0).applyQuaternion(cam.quaternion)
    cam.fov=view.fov
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    this.vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    this.invVP.copy(this.vp).invert()
    this.prepare(arena,view)
    const terrain=this.craterMesh
    if(terrain.update(arena.craters)){
      this.bindExtra('smoke',this.cutTexture)
      this.updateMap(this.cutTexture,512,1024,terrain.mask)
      this.filter(g.NEAREST,g.NEAREST,g.CLAMP_TO_EDGE)
      this.nextShadow=-1
    }
    terrain.nearby(view.eye,view.quality)
    g.enable(g.DEPTH_TEST)
    g.depthMask(true)
    g.depthFunc(g.LEQUAL)
    g.enable(g.CULL_FACE)
    g.cullFace(g.BACK)
    g.disable(g.BLEND)
    if(this.bakeShore){
      this.bakeShore=false
      g.bindFramebuffer(g.FRAMEBUFFER,this.shoreTarget)
      g.viewport(0,0,this.shoreSize,this.shoreSize/2)
      g.clear(g.DEPTH_BUFFER_BIT)
      const depth=this.setUniforms('depth')
      g.uniformMatrix4fv(depth.vp,false,this.shoreVP.elements)
      g.enable(g.POLYGON_OFFSET_FILL)
      g.polygonOffset(1.33,2)
      this.draw(this.shore)
      g.disable(g.POLYGON_OFFSET_FILL)
    }
    if(arena.time>=this.nextShadow){
      g.bindFramebuffer(g.FRAMEBUFFER,this.shadowTarget)
      g.viewport(0,0,this.shadowSize,this.shadowSize)
      g.clear(g.DEPTH_BUFFER_BIT)
      const depth=this.setUniforms('depth')
      g.enable(g.POLYGON_OFFSET_FILL)
      g.polygonOffset(1.65,2.)
      this.draw(this.scene.shadowCity)
      if(terrain.active)this.draw(terrain.surface)
      this.draw(this.scene.shadowObjects)
      this.shadowEye.copy(view.eye)
      this.forward.set(0,0,-1).applyQuaternion(view.q)
      closeSun(this.nearVP,this.shadowVP,view.eye,this.forward,this.quality==='high'?38:32,this.nearSize)
      g.bindFramebuffer(g.FRAMEBUFFER,this.nearTarget)
      g.viewport(0,0,this.nearSize,this.nearSize)
      g.clear(g.DEPTH_BUFFER_BIT)
      g.uniformMatrix4fv(depth.vp,false,this.nearVP.elements)
      g.polygonOffset(1.3,1)
      nearCasters(this.scene.nearCity,this.scene.shadowCity,this.nearVP)
      this.draw(this.scene.nearCity)
      if(terrain.active)this.draw(terrain.surface)
      this.draw(this.scene.shadowObjects)
      this.draw(this.scene.mounted)
      g.disable(g.POLYGON_OFFSET_FILL)
      this.nextShadow=arena.time+(this.quality==='low'?.21:arena.falling.length?.052:.098)
    }
    this.flashCover(arena)
    this.surfaceHistory(fx.history)
    this.bindExtra('normalMap',this.nearTexture)
    this.bindExtra('reflectionFrame',this.flashTexture)
    this.bindExtra('zBuffer',this.shoreTexture)
    g.viewport(0,0,this.width,this.height)
    g.bindFramebuffer(g.FRAMEBUFFER,this.roomTarget)
    g.clearColor(0,0,0,0)
    g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)
    this.setUniforms('rooms')
    this.draw(this.scene.rooms)
    g.bindFramebuffer(g.FRAMEBUFFER,this.target)
    g.activeTexture(g.TEXTURE0+materials.indexOf('smoke'))
    g.bindTexture(g.TEXTURE_2D,this.roomTexture)
    g.clearColor(.47,.59,.65,1)
    g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)
    const u=this.setUniforms('surface')
    this.draw(this.scene.world)
    if(terrain.active){
      this.bindExtra('smoke',this.cutTexture)
      g.uniform1f(u.excavation,1)
    }
    this.draw(this.scene.terrain)
    if(terrain.active){
      this.bindExtra('smoke',this.roomTexture)
      g.uniform1f(u.excavation,0)
      this.draw(terrain.surface)
      this.draw(terrain.stones)
    }
    this.draw(this.scene.moving)
    this.draw(fx.opaque)
    this.setUniforms('sky')
    this.quad()
    this.bindTexture('smoke')
    g.depthMask(false)
    g.enable(g.BLEND)
    g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA)
    const pavement=this.setUniforms('pavement')
    if(terrain.active){
      this.bindExtra('smoke',this.cutTexture)
      g.uniform1f(pavement.excavation,1)
    }
    this.draw(this.scene.ground.shade)
    g.blendFunc(g.SRC_ALPHA,g.ONE)
    this.draw(this.scene.ground.spill)
    if(terrain.active)this.bindTexture('smoke')
    this.bindTexture('zBuffer')
    g.bindFramebuffer(g.FRAMEBUFFER,this.fxTarget)
    g.disable(g.DEPTH_TEST)
    g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA)
    this.setUniforms('fx')
    this.draw(fx.alpha)
    g.blendFunc(g.SRC_ALPHA,g.ONE)
    this.draw(fx.glow)
    g.disable(g.BLEND)
    g.disable(g.DEPTH_TEST)
    // Trace on a quarter of the pixels, then use the full-resolution
    // surface mask to keep reflections confined to the actual glass.
    if(this.quality==='high'){
      this.bindTexture('frame')
      this.bindTexture('normalMap')
      this.bindExtra('smoke',this.blockTexture)
      this.reflected??=new ReflectedCity()
      if(this.reflected.update(arena,view.eye)){
        this.updateMap(this.blockTexture,reflectionSpan,reflectionSpan,this.reflected.data)
        this.filter(g.NEAREST,g.NEAREST,g.CLAMP_TO_EDGE)
      }
      g.bindFramebuffer(g.FRAMEBUFFER,this.reflectTarget)
      g.viewport(0,0,this.rw,this.rh)
      this.setUniforms('trace')
      this.quad()
      this.bindTexture('smoke')
      g.viewport(0,0,this.width,this.height)
    }
    this.bindExtra('normalMap',this.nearTexture)
    this.bindExtra('frame',this.historyTexture)
    g.depthMask(true)
    if(weapon){
      // Draw the device after tracing city reflections, before edge
      // filtering. Use the same color buffer and a very short depth range.
      // The weapon never appears in windows or the contact shadow lookup.
      g.bindFramebuffer(g.FRAMEBUFFER,this.target)
      g.enable(g.DEPTH_TEST)
      this.bindExtra('zBuffer',this.shoreTexture)
      const u=this.setUniforms('surface')
      g.uniform1f(u.device,1)
      g.uniform3f(u.eye,0,0,0)
      g.uniformMatrix4fv(u.vp,false,this.deviceCamera.projectionMatrix.elements)
      this.draw(weapon)
      this.bindTexture('zBuffer')
      g.disable(g.DEPTH_TEST)
    }
    g.bindFramebuffer(g.FRAMEBUFFER,null)
    this.bindTexture('frame')
    this.bindTexture('normalMap')
    this.bindTexture('reflectionFrame')
    this.setUniforms('post')
    this.quad()
    g.bindVertexArray(null)
  }
}

