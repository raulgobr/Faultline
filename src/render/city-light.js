import {environmentGLSL} from './environment-glsl.js'
import {BlockMap,MAP} from './block-map.js'
import {GRID,LightSchedule} from './city-light-schedule.js'
import {VOLUME_SIZE} from './city-light-glsl.js'
import {JOBS,WORK_SIZE,copyFragment,shadeFragment,storeFragment,storeVertex,traceFragment,traceVertex} from './city-light-passes.js'

export {cityLightGLSL} from './city-light-glsl.js'

const RAYS=32
// Blocks refreshed per frame while light is out of date: low, medium, high.
const PACE=[0,3,5]
// Seconds between two uploads of the block map during a collapse.
const MAP_DELAY=.09
// Changes of the sun: turn as one minus the cosine, brightness as a share.
// Below the first pair nobody sees them, above the second it is a new look.
const DRIFT={turn:1.5e-5,shift:.02},SWITCH={turn:.003,shift:.2}

// Light between the buildings. Keeps the city as a height map on the graphics
// card and traces a volume of bounced light through it, a few blocks per
// frame. A settled city costs nothing.
export class CityLight{
  constructor(ctx,environment){
    this.ctx=ctx
    this.environment=environment
    this.map=new BlockMap()
    this.schedule=new LightSchedule()
    const gl=ctx.gl
    this.height=this.storage(gl.RG16F,MAP.levels)
    this.facade=this.storage(gl.RG32UI,1)
    this.roof=gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.roof)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.height,0)
    this.shade=ctx.target({colors:['rg16f'],filter:'nearest',label:'city shade'})
    this.volume=ctx.target({colors:['rgba16f'],label:'city light'})
    this.work=ctx.target({colors:['rgba16f','rgba16f','rgba16f'],filter:'nearest',label:'city light work'})
    this.shadeProgram=ctx.screen(shadeFragment,'city shade')
    this.copyProgram=ctx.screen(copyFragment,'city shade copy')
    this.trace=ctx.program(traceVertex,traceFragment(environmentGLSL,RAYS),'city light rays')
    this.store=ctx.program(storeVertex,storeFragment,'city light store')
    this.jobData=new Float32Array(JOBS*4)
    this.shade.resize(MAP.width,MAP.depth)
    this.work.resize(...WORK_SIZE)
    this.volume.resize(...VOLUME_SIZE)
    this.lastUpload=-1
  }
  storage(format,levels){
    const gl=this.ctx.gl,texture=gl.createTexture(),smooth=levels>1
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,texture)
    gl.texStorage2D(gl.TEXTURE_2D,levels,format,MAP.width,MAP.depth)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,smooth?gl.LINEAR_MIPMAP_NEAREST:gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,smooth?gl.LINEAR:gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    return texture
  }
  resize(width,height,quality){this.quality=quality}
  update(frame){
    const {arena,sun}=frame,gl=this.ctx.gl
    const moved=this.map.city!==arena.city,turned=this.compare(frame)
    let changes=[]
    if(moved||frame.cut||frame.time-this.lastUpload>MAP_DELAY||frame.time<this.lastUpload){
      changes=this.map.update(arena)
      if(changes.length){this.upload(changes);this.lastUpload=frame.time}
    }
    // Shops, lamps and windows of these blocks have just gone dark or lit up.
    const power=frame.power?.changed
    if(power)this.schedule.disturb([{x0:power.x0-MAP.left,x1:power.x1-MAP.left,z0:power.z0-MAP.top,z1:power.z1-MAP.top}],sun)
    if(!changes.length&&!turned&&!this.schedule.pending)return
    gl.disable(gl.DEPTH_TEST)
    gl.depthMask(false)
    if(changes.length||turned){
      this.castShade()
      if(moved||turned>1){this.schedule.reset();this.filled=false}
      else if(turned)this.schedule.fade()
      else this.schedule.disturb(changes,sun)
    }
    if(this.quality>0)this.refresh(frame)
    gl.depthMask(true)
    gl.enable(gl.DEPTH_TEST)
  }
  // 0 when the sun is where the light was traced for, 1 after a small drift,
  // 2 for a different time of day.
  compare({sun,sunColor}){
    const last=this.sunlight
    let result=2
    if(last){
      const turn=1-sun.x*last[0]-sun.y*last[1]-sun.z*last[2]
      let shift=0
      for(let i=0;i<3;i++)shift=Math.max(shift,Math.abs(sunColor[i]-last[i+3])/Math.max(last[i+3],.05))
      if(turn<DRIFT.turn&&shift<DRIFT.shift)return 0
      if(turn<SWITCH.turn&&shift<SWITCH.shift)result=1
    }
    this.sunlight=[sun.x,sun.y,sun.z,...sunColor]
    return result
  }
  // An empty volume is filled at once, so that the first picture already shows
  // settled light. That takes a few milliseconds. A camera cut may also take
  // a little more than a normal frame.
  refresh(frame){
    if(!this.filled)for(let i=0;i<GRID.blocks*5;i+=JOBS)this.sweep(JOBS,frame.eye)
    else if(frame.cut)for(let i=0;i<4;i++)this.sweep(JOBS,frame.eye)
    else this.sweep(PACE[this.quality],frame.eye)
    this.filled=true
  }
  sweep(count,eye){
    const jobs=this.schedule.pick(count,eye)
    if(!jobs.length)return
    const {gl,empty}=this.ctx,data=this.jobData
    jobs.forEach((j,i)=>data.set([j.x,j.z,j.weight,j.sweep],i*4))
    gl.bindVertexArray(empty)
    this.work.bind()
    const trace=this.trace.use().set('jobs',data)
    this.environment.bind(trace)
    this.bind(trace)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,jobs.length)
    this.volume.bind()
    const [red,green,blue]=this.work.textures
    this.store.use().set('jobs',data).tex('red',red).tex('green',green).tex('blue',blue)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,jobs.length*GRID.layers*3)
  }
  upload(changes){
    const gl=this.ctx.gl,{levels,facade}=this.map
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,this.height)
    const put=(level,{x0,z0,x1,z1},format,type,data)=>{
      const width=MAP.width>>level,x=x0>>level,z=z0>>level
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH,width)
      gl.texSubImage2D(gl.TEXTURE_2D,level,x,z,(x1-1>>level)+1-x,(z1-1>>level)+1-z,format,type,data,(z*width+x)*2)
    }
    for(const r of changes)levels.forEach((data,level)=>put(level,r,gl.RG,gl.FLOAT,data))
    gl.bindTexture(gl.TEXTURE_2D,this.facade)
    for(const r of changes)put(0,r,gl.RG_INTEGER,gl.UNSIGNED_INT,facade)
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH,0)
  }
  // The shade heights share a texture with the roofs, in the second channel.
  castShade(){
    const {ctx}=this,gl=ctx.gl
    this.shade.bind()
    this.shadeProgram.use().tex('cityHeight',this.height).tex('cityFacade',this.facade).set('cityCeiling',this.map.ceiling)
    ctx.quad()
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.roof)
    gl.viewport(0,0,MAP.width,MAP.depth)
    gl.colorMask(false,true,false,false)
    this.copyProgram.use().tex('source',this.shade.texture)
    ctx.quad()
    gl.colorMask(true,true,true,true)
  }
  bind(program){
    return program.set('cityCeiling',this.map.ceiling)
      .tex('cityVolume',this.volume.texture).tex('cityHeight',this.height).tex('cityFacade',this.facade)
  }
  release(){
    this.map.city=null
  }
}
