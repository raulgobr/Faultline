import {PATCH,floodFragment,floodVertex} from './materials/flood.js'
import {FIELD,CELL} from '../game/flood-field.js'
import {drained,fallenBack,seaLevel,swell} from '../game/flood-wave.js'
import {WATER} from '../game/world.js'

// Draws the water of a flood into the geometry buffers: square patches of one
// grid, small ones around the eye and larger ones further out. Nothing here
// runs, and only the shader exists, as long as there is no flood.
const FINEST=[1.5,1,.75]             // metres between two points, by quality
const RINGS=8,REACH=72               // a ring ends REACH of its own steps away
const MOST=1200                      // patches in one picture
const LOW=-8,HIGH=11                 // between these heights lies all of the water
const EDGE_OF_SIGHT=9000             // metres: the haze hides what lies beyond, from the summit too

function grid(){
  const points=new Float32Array((PATCH+1)**2*2),index=new Uint16Array(PATCH*PATCH*6)
  for(let j=0,n=0;j<=PATCH;j++)for(let i=0;i<=PATCH;i++){points[n++]=i;points[n++]=j}
  for(let j=0,n=0;j<PATCH;j++)for(let i=0;i<PATCH;i++){
    const a=j*(PATCH+1)+i,b=a+PATCH+1
    index.set([a,b,a+1,a+1,b,b+1],n)
    n+=6
  }
  return {points,index}
}

export class FloodPass{
  constructor(ctx,textures,shoreline){
    this.ctx=ctx
    this.textures=textures
    this.shoreline=shoreline
    this.program=ctx.program(floodVertex,floodFragment,'flood')
    this.walls=ctx.target({colors:['r8'],label:'street walls'})
    this.patches=new Float32Array(MOST*4)
    this.planes=new Float32Array(16)
    this.count=0
    this.mesh=this.map=this.field=null
  }
  build(){
    const {gl}=this.ctx,{points,index}=grid(),vao=gl.createVertexArray()
    const mesh=this.mesh={vao,points:gl.createBuffer(),index:gl.createBuffer(),patches:gl.createBuffer(),size:index.length}
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.points)
    gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0,2,gl.FLOAT,false,8,0)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.index)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,index,gl.STATIC_DRAW)
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.patches)
    gl.bufferData(gl.ARRAY_BUFFER,this.patches,gl.DYNAMIC_DRAW)
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(1,4,gl.FLOAT,false,16,0)
    gl.vertexAttribDivisor(1,1)
    gl.bindVertexArray(null)
  }
  // The map of arrival times, one plain texel until it is ready.
  load(field){
    const {gl}=this.ctx,ready=field.ready
    if(this.map)gl.deleteTexture(this.map)
    this.map=gl.createTexture()
    this.field=field
    this.revision=field.revision
    this.ready=ready
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,this.map)
    const [nx,nz,data]=ready?[FIELD.nx,FIELD.nz,field.picture()]:[1,1,new Float32Array([0,1,0,0])]
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,nx,nz,0,gl.RGBA,gl.FLOAT,data)
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],
      [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)
  }
  // Runs before the geometry buffers are bound: it draws the walls of the
  // streets when the flood begins and whenever a building has fallen.
  prepare(arena){
    const flood=arena?.flood
    if(!flood?.active||!flood.field){
      if(this.field)this.release()
      return this.active=false
    }
    if(!this.mesh)this.build()
    const {field}=flood
    if(this.field!==field||this.ready!==field.ready||this.revision!==field.revision)this.load(field)
    if(this.standing!==field.towers.size||this.city!==arena.city){
      this.city=arena.city
      this.standing=field.towers.size
      this.shoreline.paint(this.walls,streetSolids(arena.city))
    }
    return this.active=true
  }
  release(){
    const {gl}=this.ctx
    if(this.map)gl.deleteTexture(this.map)
    this.walls.release()
    this.map=this.field=this.city=null
    this.standing=-1
  }

  draw(frame,fx,stillWater){
    if(!this.active)return
    const {gl}=this.ctx,{flood}=frame.arena,p=this.program.use()
    this.choose(frame)
    const alpha=frame.viewState?.alpha??1,t=flood.time-(1-alpha)/60,{ebb,field}=flood
    p.set('floodArea',FIELD.left,FIELD.top,1/(FIELD.nx*CELL),1/(FIELD.nz*CELL))
    p.set('floodCourse',field.dx,field.dz,field.start,t)
    p.set('floodState',seaLevel(t,ebb),swell(t),1-drained(t,ebb),WATER*fallenBack(t,ebb))
    // Foam that moves along needs to be renewed before it is stretched out of
    // shape: two layers take turns.
    const turn=t/9%1,run=1.7*9*(t>ebb?-1:1)
    p.set('floodDrift',run*turn,run*((turn+.5)%1),2*Math.abs(turn-.5),0)
    p.tex('floodMap',this.map).tex('turbulence',this.textures.turbulence)
    this.shoreline.bind(p,frame)
    p.tex('streetMap',this.walls.texture).set('ripples',fx.ripples??stillWater)
    gl.bindVertexArray(this.mesh.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,this.mesh.patches)
    gl.bufferSubData(gl.ARRAY_BUFFER,0,this.patches,0,this.count*4)
    // The crest curls over, and its inside can be seen.
    gl.disable(gl.CULL_FACE)
    gl.drawElementsInstanced(gl.TRIANGLES,this.mesh.size,gl.UNSIGNED_SHORT,0,this.count)
    gl.enable(gl.CULL_FACE)
  }

  // Which patches are in view, and how fine each one has to be.
  choose(frame){
    this.finest=FINEST[frame.quality]??FINEST[2]
    this.sides(frame.cleanViewProj.elements)
    this.count=0
    const size=this.finest*2**RINGS*PATCH,{x,z}=this.eye=frame.eye
    const i1=Math.floor((x+EDGE_OF_SIGHT)/size),j1=Math.floor((z+EDGE_OF_SIGHT)/size)
    for(let j=Math.floor((z-EDGE_OF_SIGHT)/size);j<=j1;j++)
      for(let i=Math.floor((x-EDGE_OF_SIGHT)/size);i<=i1;i++)this.divide(i*size,j*size,size,RINGS)
  }
  divide(x,z,size,ring){
    if(!this.inView(x,z,size))return
    const {eye}=this,step=size/PATCH
    if(ring>0){
      const dx=Math.max(x-eye.x,0,eye.x-x-size),dz=Math.max(z-eye.z,0,eye.z-z-size),reach=REACH*step*.5
      if(dx*dx+dz*dz+eye.y*eye.y<reach*reach){
        const half=size*.5
        this.divide(x,z,half,ring-1)
        this.divide(x+half,z,half,ring-1)
        this.divide(x,z+half,half,ring-1)
        this.divide(x+half,z+half,half,ring-1)
        return
      }
    }
    if(this.count===MOST)return
    const k=this.count++*4
    this.patches[k]=x
    this.patches[k+1]=z
    this.patches[k+2]=step
    this.patches[k+3]=REACH*step
  }
  // Left, right, bottom and top of the view as planes.
  sides(m){
    const {planes}=this
    for(let k=0;k<4;k++){
      const axis=k>>1,sign=k&1?-1:1
      for(let c=0;c<4;c++)planes[k*4+c]=m[c*4+3]+sign*m[c*4+axis]
    }
  }
  inView(x,z,size){
    const {planes}=this,margin=6
    for(let k=0;k<16;k+=4){
      const a=planes[k],b=planes[k+1],c=planes[k+2]
      if(a*(a>0?x+size+margin:x-margin)+b*(b>0?HIGH:LOW)+c*(c>0?z+size+margin:z-margin)+planes[k+3]<0)return false
    }
    return true
  }
}

// Everything that stands in the streets when they are under water and is
// large enough to have foam along its foot.
const LEVEL=1.6
function streetSolids(city){
  const list=[]
  for(const b of city.towers)if(b.rows.length)list.push([b.x,b.z,b.w*.5,b.d*.5,1,0])
  for(const a of city.fixed){
    if(a.p.y+a.s.y*.5<LEVEL+.5||a.p.y-a.s.y*.5>LEVEL||a.s.x*a.s.z<4||a.s.x>3500||a.shape==='rod')continue
    const {y=0,w=1}=a.q??{},yaw=2*Math.atan2(y,w)
    list.push([a.p.x,a.p.z,a.s.x*.5,a.s.z*.5,Math.cos(yaw),Math.sin(yaw)])
  }
  return list
}
