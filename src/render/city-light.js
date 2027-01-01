import {environmentGLSL} from './environment-glsl.js'
import {BlockMap,MAP,SEA} from './block-map.js'
import {overlap} from './block-frame.js'
import {GRID,LightSchedule} from './city-light-schedule.js'
import {WATER} from '../game/world.js'
import {VOLUME_SIZE} from './city-light-glsl.js'
import {RidgeShade} from './ridge-shade.js'
import {JOBS,WORK_SIZE,copyFragment,shadeFragment,storeFragment,storeVertex,traceFragment,traceVertex} from './city-light-passes.js'

export {cityLightGLSL} from './city-light-glsl.js'

const RAYS=32
// Blocks refreshed per frame while light is out of date: low, medium, high.
const PACE=[0,3,5]
// Work for the first picture: every block once, those near the player five times.
const FIRST=GRID.blocks+512
// Seconds between two uploads of the block map during a collapse.
const MAP_DELAY=.09
// Numbers that one call sends: a megabyte.
const PARCEL=1<<18
// Changes of the sun: turn as one minus the cosine, brightness as a share.
// Below the first pair nobody sees them, above the second it is a new look.
const DRIFT={turn:1.5e-5,shift:.02},SWITCH={turn:.003,shift:.2}
// The shade of a sun that has moved while it was hidden is made in so many bands.
const BANDS=16
// Metres per second at which light spreads over land that has come in.
const SPREAD=220

// The box around the rectangles and the longest shadow that anything in them can
// throw, as x, z, width and depth in texels. A crown shades twenty metres.
export function shadeOf(rects,sun,high,{x=0,z=0}={}){
  const flat=Math.hypot(sun.x,sun.z)||1,reach=(high-WATER)*flat/Math.max(sun.y,.02)
  const dx=-sun.x/flat*reach,dz=-sun.z/flat*reach
  const right=x+MAP.width,bottom=z+MAP.depth
  let x0=right,z0=bottom,x1=x,z1=z
  for(const r of rects){
    x0=Math.min(x0,r.x0,r.x0+dx);x1=Math.max(x1,r.x1,r.x1+dx)
    z0=Math.min(z0,r.z0,r.z0+dz);z1=Math.max(z1,r.z1,r.z1+dz)
  }
  x0=Math.max(x,Math.floor(x0)-20);z0=Math.max(z,Math.floor(z0)-20)
  x1=Math.min(right,Math.ceil(x1)+20);z1=Math.min(bottom,Math.ceil(z1)+20)
  return [x0,z0,Math.max(0,x1-x0),Math.max(0,z1-z0)]
}

// Light between the buildings. Keeps the city as a height map on the graphics
// card and traces a volume of bounced light through it, a few blocks per
// frame. A settled city costs nothing.
export class CityLight{
  constructor(ctx,environment,ridge=new RidgeShade(ctx)){
    this.ctx=ctx
    this.environment=environment
    this.ridge=ridge
    this.map=new BlockMap()
    this.schedule=new LightSchedule()
    // What can be seen of the map: it spreads to the edge of the window.
    this.rim=this.map.frame.whole
    this.came=[]
    const gl=ctx.gl
    this.height=this.storage(gl.RG16F,MAP.levels)
    this.facade=this.storage(gl.RG32UI,1)
    this.roof=gl.createFramebuffer()
    this.sheet=gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.roof)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.height,0)
    this.parcel=new Float32Array(PARCEL)
    this.parcelWords=new Uint32Array(this.parcel.buffer)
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
    this.lastUpload=-1
    this.shadeHeight=0
    this.band=BANDS
    this.sliding=false
  }
  storage(format,levels){
    const gl=this.ctx.gl,texture=gl.createTexture(),smooth=levels>1
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,texture)
    gl.texStorage2D(gl.TEXTURE_2D,levels,format,MAP.width,MAP.depth)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,smooth?gl.LINEAR_MIPMAP_NEAREST:gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,smooth?gl.LINEAR:gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT)
    return texture
  }
  // Low quality looks up the open sky in the map and never needs the volume.
  resize(width,height,quality){
    this.quality=quality
    if(!quality||!this.volume.resize(...VOLUME_SIZE))return
    this.schedule.reset()
    this.filled=false
  }
  update(frame){
    const {arena,sun}=frame,gl=this.ctx.gl
    const moved=this.map.city!==arena.city,turned=this.slide(frame,this.compare(frame))
    let changes=[]
    if(!moved)this.follow(frame)
    if(moved||frame.cut||this.map.growing||frame.time-this.lastUpload>MAP_DELAY||frame.time<this.lastUpload){
      changes=this.map.update(arena)
      if(changes.length){
        if(moved)this.flood()
        for(const r of moved?this.map.land:changes)this.upload(r)
        changes=changes.filter(r=>!r.water)
        if(this.map.moving)this.came.push(...changes)
        else this.schedule.shores(moved?this.map.land:changes,moved)
        this.lastUpload=frame.time
      }
    }
    // Shops, lamps and windows of these blocks have just gone dark or lit up.
    const power=frame.power?.changed
    if(power)this.schedule.disturb([{x0:power.x0-MAP.left,x1:power.x1-MAP.left,z0:power.z0-MAP.top,z1:power.z1-MAP.top}],sun)
    if(!changes.length&&!turned&&!this.schedule.pending&&this.band===BANDS)return
    gl.disable(gl.DEPTH_TEST)
    gl.depthMask(false)
    if(changes.length||turned){
      this.castShade(moved||turned?null:changes,sun)
      if(moved||turned>1){this.schedule.reset();this.filled=false}
      else if(turned)this.schedule.fade()
      else if(!this.map.moving)this.schedule.disturb(changes,sun)
    }
    if(this.band<BANDS){
      if(this.band>=0)this.castBand(this.band)
      this.band++
    }
    if(this.quality>0)this.refresh(frame)
    gl.depthMask(true)
    gl.enable(gl.DEPTH_TEST)
  }
  // The window goes with the player. What comes in stays out of sight until it
  // is complete and lit, then the light spreads over it.
  follow({eye,cut,sun,dt=1/60}){
    const {map,schedule}=this,{frame}=map
    if(map.follow(eye,cut)){
      schedule.follow(frame)
      this.came=[]
      this.rim=overlap(this.rim,frame.known)??frame.known
    }
    if(map.moving&&!map.growing&&!map.changes.length){
      const rects=map.arrive()
      schedule.open(rects,this.came)
      schedule.disturb(rects,sun)
      this.came=[]
    }
    const {rim}=this,{whole}=frame
    if(map.moving||rim.x0===whole.x0&&rim.z0===whole.z0&&rim.x1===whole.x1&&rim.z1===whole.z1||this.quality>0&&schedule.dark)return
    const d=SPREAD*dt
    this.rim={x0:Math.max(whole.x0,rim.x0-d),z0:Math.max(whole.z0,rim.z0-d),x1:Math.min(whole.x1,rim.x1+d),z1:Math.min(whole.z1,rim.z1+d)}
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
  // A time of day that changes by itself never makes all light anew at once. The light
  // follows the sky, and the sun moves while no ray of it gets through.
  slide({look},turned){
    const was=this.sliding
    this.sliding=!!look?.to
    if(!was&&!this.sliding||turned>1&&!this.sliding)return turned
    // The mountains get their new shadow with the next picture, see renderer.js.
    if(turned>1)this.band=-1
    this.schedule.fade()
    return 0
  }
  // An empty volume is filled at once, so that the first picture already shows
  // settled light. That takes a few milliseconds. A camera cut may also take
  // a little more than a normal frame.
  refresh(frame){
    if(!this.filled)for(let i=0;i<FIRST;i+=JOBS)this.sweep(JOBS,frame.eye)
    else if(frame.cut)for(let i=0;i<4;i++)this.sweep(JOBS,frame.eye)
    else this.sweep(PACE[this.quality],frame.eye)
    this.filled=true
  }
  sweep(count,eye){
    const jobs=this.schedule.pick(count,eye,this.sliding)
    if(!jobs.length)return
    const {gl,empty}=this.ctx,data=this.jobData
    for(let i=0;i<jobs.length;i++){
      const {x,z,weight,sweep}=jobs[i]
      data[i*4]=x;data[i*4+1]=z;data[i*4+2]=weight;data[i*4+3]=sweep
    }
    gl.bindVertexArray(empty)
    this.work.bind()
    const trace=this.trace.use().set('jobs',data)
    this.environment.bind(trace)
    this.bind(trace,this.map.frame.whole)
    trace.set('cityWindow',this.map.frame.x,this.map.frame.z)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,jobs.length)
    this.volume.bind()
    const [red,green,blue]=this.work.textures
    this.store.use().set('jobs',data).tex('red',red).tex('green',green).tex('blue',blue)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,jobs.length*GRID.layers*3)
  }
  // Open water everywhere. The card fills that in sooner than it can be sent.
  flood(){
    const gl=this.ctx.gl,plain=[SEA,0,0,0],low=[WATER,WATER,0,0]
    this.schedule.follow(this.map.frame)
    this.rim=this.map.frame.whole
    this.came=[]
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.sheet)
    const fill=(texture,level)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,level)
    for(let level=0;level<MAP.levels;level++){
      fill(this.height,level)
      gl.clearBufferfv(gl.COLOR,0,low)
    }
    fill(this.facade,0)
    gl.clearBufferuiv(gl.COLOR,0,plain)
  }
  upload(land){for(const rect of this.map.frame.stored(land))this.stow(rect)}
  stow(rect){
    const gl=this.ctx.gl,{levels,facade}=this.map
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,this.height)
    for(let level=0;level<levels.length;level++)this.send(level,rect,gl.RG,gl.FLOAT,levels[level],this.parcel)
    gl.bindTexture(gl.TEXTURE_2D,this.facade)
    this.send(0,rect,gl.RG_INTEGER,gl.UNSIGNED_INT,facade,this.parcelWords)
  }
  // Only the rows of the rectangle itself. Asked to pick them out of the whole
  // map, a browser may copy everything in between.
  send(level,{x0,z0,x1,z1},format,type,data,parcel){
    const gl=this.ctx.gl,row=(MAP.width>>level)*2,x=x0>>level,wide=(x1-1>>level)+1-x,end=(z1-1>>level)+1
    const most=Math.floor(PARCEL/(wide*2))
    for(let z=z0>>level;z<end;z+=most){
      const rows=Math.min(most,end-z)
      for(let i=0,at=z*row+x*2;i<rows;i++,at+=row)parcel.set(data.subarray(at,at+wide*2),i*wide*2)
      gl.texSubImage2D(gl.TEXTURE_2D,level,x,z,wide,rows,format,type,parcel.subarray(0,rows*wide*2))
    }
  }
  // The shade heights share a texture with the roofs, in the second channel.
  // They change where the city did and in the shadow behind it, as long as it
  // was before a tower fell. Without rectangles all of them are made again.
  castShade(rects,sun){
    if(rects&&!rects.length)return
    const {map}=this,{frame}=map,high=Math.max(map.ceiling,this.shadeHeight)
    this.shadeHeight=map.ceiling
    this.shadeBox(rects?shadeOf(rects,sun,high,frame):[frame.x,frame.z,MAP.width,MAP.depth])
  }
  castBand(i){
    const {frame}=this.map,high=MAP.depth/BANDS
    this.shadeBox([frame.x,frame.z+i*high,MAP.width,high])
  }
  shadeBox([x,z,w,d]){
    const {ctx,map}=this,{frame}=map,gl=ctx.gl,boxes=frame.stored({x0:x,z0:z,x1:x+w,z1:z+d})
    const draw=()=>{for(const r of boxes){gl.scissor(r.x0,r.z0,r.x1-r.x0,r.z1-r.z0);ctx.quad()}}
    gl.enable(gl.SCISSOR_TEST)
    this.shade.bind()
    this.ridge.bind(this.shadeProgram.use()).tex('cityHeight',this.height).tex('cityFacade',this.facade).set('cityCeiling',map.ceiling).set('cityWindow',frame.x,frame.z)
    draw()
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.roof)
    gl.viewport(0,0,MAP.width,MAP.depth)
    gl.colorMask(false,true,false,false)
    this.copyProgram.use().tex('source',this.shade.texture)
    draw()
    gl.colorMask(true,true,true,true)
    gl.disable(gl.SCISSOR_TEST)
  }
  bind(program,{x0,z0,x1,z1}=this.rim){
    return program.set('cityCeiling',this.map.ceiling).set('cityFrame',x0,z0,x1,z1)
      .tex('cityVolume',this.volume.texture??this.ctx.black).tex('cityHeight',this.height).tex('cityFacade',this.facade)
  }
  release(){
    // Drop the buildings, bridges and unfinished shore generators now.
    // Only the land rectangles are needed to erase the map on the next run.
    const {map}=this
    map.city=map.regions=null
    map.towers.length=map.spans.length=map.rising.length=0
  }
}
