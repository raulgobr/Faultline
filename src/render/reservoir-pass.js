import {reservoirFragment,reservoirVertex} from './materials/reservoir.js'
import {AREA,CELL,RUNS} from '../game/reservoir-field.js'
import {drainedAt} from '../game/reservoir-front.js'
import {flatAt,groundAt} from '../game/world.js'
import {RESERVOIR} from '../game/terrain.js'

// Draws the water of the valley of Stillwater Dam into the geometry buffers, in one
// call: square patches of one grid, fine ones near the eye and coarse ones far away,
// and only those with water in them. At rest that is the lake and the brook. The maps
// go to the card when the water has moved and not otherwise.
const PATCH=16
const FINEST=10,RINGS=3                 // metres of the smallest patch, and how often it doubles
const REACH=[44,56,64]                  // steps of a patch to where the next coarser one begins, by quality
const MOST=420                          // patches in one picture
const NODE=5                            // metres between two heights of the ground, as in terrain.js
const SIGHT=1500
const SOIL=.27                          // what fields and lanes lie above the ground of flat land
const {left,top,nx,nz}=AREA,WIDE=nx*CELL,LONG=nz*CELL
const acrossOf=ring=>Math.ceil(WIDE/(FINEST*2**ring)),downOf=ring=>Math.ceil(LONG/(FINEST*2**ring))

// Cut from the north-west corner to the south-east one, as the ground is.
function grid(){
  const points=new Float32Array((PATCH+1)**2*2),index=new Uint16Array(PATCH*PATCH*6)
  for(let j=0,n=0;j<=PATCH;j++)for(let i=0;i<=PATCH;i++){points[n++]=i;points[n++]=j}
  for(let j=0,n=0;j<PATCH;j++)for(let i=0;i<PATCH;i++,n+=6){
    const a=j*(PATCH+1)+i,b=a+PATCH+1
    index.set([a,b+1,a+1,a,b,b+1],n)
  }
  return {points,index}
}
// Heights and slopes of the ground at the corners of its squares, and how far the soil
// of flat land lies above its zero.
function land(){
  const w=WIDE/NODE+1,h=LONG/NODE+1,out=new Float32Array(w*h*4)
  for(let j=0,n=0;j<h;j++)for(let i=0;i<w;i++,n+=4){
    const x=Math.min(left+i*NODE,left+WIDE-.01),z=Math.min(top+j*NODE,top+LONG-.01)
    out[n]=groundAt(x,z)
    out[n+3]=flatAt(x,z)?SOIL:0
  }
  for(let j=0,n=0;j<h;j++)for(let i=0;i<w;i++,n+=4){
    const a=i?4:0,b=i<w-1?4:0,c=j?w*4:0,d=j<h-1?w*4:0
    out[n+1]=(out[n+b]-out[n-a])/((a+b)/4*NODE)
    out[n+2]=(out[n+d]-out[n-c])/((c+d)/4/w*NODE)
  }
  return {w,h,out}
}

export class ReservoirPass{
  constructor(ctx,textures,shoreline){
    Object.assign(this,{ctx,textures,shoreline,mesh:null,field:null,front:null,revision:-1,maps:[],count:0})
    this.patches=new Float32Array(MOST*4)
    this.program=ctx.program(reservoirVertex,reservoirFragment,'reservoir')
  }
  build(){
    const {gl}=this.ctx,{points,index}=grid(),vao=gl.createVertexArray(),buffer=(target,data,use)=>{
      const b=gl.createBuffer()
      gl.bindBuffer(target,b)
      gl.bufferData(target,data,use)
      return b
    }
    gl.bindVertexArray(vao)
    buffer(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0,2,gl.FLOAT,false,8,0)
    buffer(gl.ELEMENT_ARRAY_BUFFER,index,gl.STATIC_DRAW)
    const patches=buffer(gl.ARRAY_BUFFER,this.patches,gl.DYNAMIC_DRAW)
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(1,4,gl.FLOAT,false,16,0)
    gl.vertexAttribDivisor(1,1)
    gl.bindVertexArray(null)
    this.maps=[this.map(gl.RGBA16F),this.map(gl.RGBA16F)]
    this.flooded=this.map(gl.R16F)
    this.fronts=this.map(gl.RGBA16F)
    const {w,h,out}=land()
    this.land=this.map(gl.RGBA32F,w,h,gl.NEAREST)
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,h,gl.RGBA,gl.FLOAT,out)
    this.mesh={vao,patches,size:index.length}
  }
  map(internal,w=nx,h=nz,filter=this.ctx.gl.LINEAR){
    const {gl}=this.ctx,t=gl.createTexture()
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,t)
    gl.texStorage2D(gl.TEXTURE_2D,1,internal,w,h)
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,filter],[gl.TEXTURE_MAG_FILTER,filter],
      [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)
    return t
  }
  send(map,format,data,rows=nz){
    const {gl}=this.ctx
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,map)
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,nx,rows,format,gl.FLOAT,data)
  }
  // Which patches of every size have water in them, now or once the wave has come.
  mark(field){
    const {front}=field,wet=(i,j)=>{
      if(i<0||j<0||i>=nx||j>=nz)return false
      if(field.near(i,j))return true
      const n=j*nx+i
      return !!front&&front.crest[n]>field.ground[n]-2
    }
    this.wet=[new Uint8Array(acrossOf(0)*downOf(0))]
    for(let j=0,n=0;j<downOf(0);j++)for(let i=0;i<acrossOf(0);i++,n++)
      this.wet[0][n]=wet(2*i,2*j)||wet(2*i+1,2*j)||wet(2*i,2*j+1)||wet(2*i+1,2*j+1)?1:0
    for(let ring=1;ring<=RINGS;ring++){
      const fine=this.wet[ring-1],w=acrossOf(ring),map=new Uint8Array(w*downOf(ring))
      fine.forEach((on,n)=>{
        const i=n%acrossOf(ring-1),j=(n-i)/acrossOf(ring-1)
        if(on)map[(j>>1)*w+(i>>1)]=1
      })
      this.wet.push(map)
    }
  }

  // Runs before the geometry buffers are bound. True if there is water in view.
  prepare(frame,scene){
    const system=frame.arena?.reservoir,field=system?.field
    if(!field)return this.active=false
    // While the city loads, so that nobody waits for it at the first sight of the lake.
    if(!this.mesh)this.build()
    const {eye}=frame,wide=field.front?Math.hypot(WIDE,LONG)/2:250,x=(field.front?left+WIDE/2:RESERVOIR.x)-eye.x,z=(field.front?top+LONG/2:RESERVOIR.z+40)-eye.z
    if(Math.hypot(x,z)>SIGHT+wide||!scene.visible(x,10-eye.y,z,wide))return this.active=false
    const {gl}=this.ctx,fresh=this.field!==field
    if(fresh||this.front!==field.front){
      this.front=field.front
      this.mark(field)
      if(field.front)this.send(this.fronts,gl.RGBA,field.front.picture())
    }
    if(fresh||this.revision!==field.revision){
      this.maps.reverse()
      const levels=field.picture()
      this.send(this.maps[0],gl.RGBA,levels,fresh?nz:RUNS+2)
      if(fresh)this.send(this.maps[1],gl.RGBA,levels)
      if(fresh||system.flooded)this.send(this.flooded,gl.RED,field.high)
      this.field=field
      this.revision=field.revision
    }
    this.choose(frame,scene)
    return this.active=this.count>0
  }
  choose(frame,scene){
    this.count=0
    this.reach=REACH[frame.quality]??REACH[2]
    for(let j=0;j<downOf(RINGS);j++)for(let i=0;i<acrossOf(RINGS);i++)this.divide(i,j,RINGS,frame.eye,scene)
  }
  divide(i,j,ring,eye,scene){
    const size=FINEST*2**ring
    if(i>=acrossOf(ring)||j>=downOf(ring)||!this.wet[ring][j*acrossOf(ring)+i])return
    const x=left+i*size,z=top+j*size,r=size*.72+13
    if(!scene.visible(x+size/2-eye.x,12-eye.y,z+size/2-eye.z,r))return
    if(ring>0){
      const dx=Math.max(x-eye.x,0,eye.x-x-size),dz=Math.max(z-eye.z,0,eye.z-z-size),near=this.reach*size/PATCH*.5
      if(dx*dx+dz*dz+eye.y*eye.y*.25<near*near){
        for(let k=0;k<4;k++)this.divide(2*i+(k&1),2*j+(k>>1),ring-1,eye,scene)
        return
      }
    }
    if(this.count===MOST)return
    const k=this.count++*4
    this.patches[k]=x
    this.patches[k+1]=z
    this.patches[k+2]=size/PATCH
    this.patches[k+3]=ring===RINGS?1e6:this.reach*size/PATCH
  }

  draw(frame,fx,stillWater){
    if(!this.active)return
    const {gl}=this.ctx,{reservoir,time}=frame.arena,{field,front}=this,p=this.program.use(),late=(1-(frame.viewState?.alpha??1))/60
    p.set('lakeArea',left,top,1/WIDE,1/LONG)
    p.set('lakeState',field.awake?field.late:1,time,reservoir.flooded?1:0,field.stream)
    p.set('waveState',front?front.time-late:-1,front?drainedAt(front.time):0,0,0)
    p.set('sills',reservoir.sills)
    p.tex('levelNow',this.maps[0]).tex('levelBefore',this.maps[1]).tex('floodedMap',this.flooded).tex('frontMap',this.fronts).tex('landMap',this.land)
    p.tex('turbulence',this.textures.turbulence)
    this.shoreline.bind(p,frame)
    p.set('ripples',fx.ripples??stillWater)
    gl.bindVertexArray(this.mesh.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,this.mesh.patches)
    gl.bufferSubData(gl.ARRAY_BUFFER,0,this.patches,0,this.count*4)
    gl.disable(gl.CULL_FACE)
    gl.drawElementsInstanced(gl.TRIANGLES,this.mesh.size,gl.UNSIGNED_SHORT,0,this.count)
    gl.enable(gl.CULL_FACE)
    gl.bindVertexArray(null)
  }
  release(){
    this.field=this.front=null
    this.revision=-1
  }
}
export {PATCH,NODE}
