import {quat,vec} from '../../game/common.js'
import {FleetView} from '../../game/fleet-view.js'
import {setSmallWakes} from './sealife.js'

// Distance from every point of the harbour to the nearest wall, pier or
// footing. Drawn by the graphics card for a new city, and again when a pier
// loses its footing: each solid that stands in the water adds a soft-edged
// rectangle and MIN blending keeps the closest one. The water material reads
// it for foam lines and wall shade. All quays from Fernhill to the runways and
// to the new town lie in this square around `x` and `z`.
export const SHORE={extent:1345,size:2048,range:24,x:199,z:175}
const LEVEL=-3.6

const vertexText=`
layout(location=0) in vec4 box;   // centre xz, half size xz
layout(location=1) in vec2 turn;  // cos, sin of the yaw
uniform vec4 area;                // half extent, range in metres, middle
out vec2 at;
flat out vec2 rim;
void main(){
  vec2 corner=vec2(gl_VertexID==1||gl_VertexID==2||gl_VertexID==4?1.:-1.,gl_VertexID==2||gl_VertexID>3?1.:-1.);
  rim=box.zw;
  at=corner*(box.zw+area.y);
  vec2 p=box.xy+vec2(turn.x*at.x+turn.y*at.y,turn.x*at.y-turn.y*at.x);
  gl_Position=vec4((p-area.zw)/area.x,0.,1.);
}`
const fragmentText=`
in vec2 at;
flat in vec2 rim;
uniform vec4 area;
out vec4 color;
void main(){
  vec2 d=max(abs(at)-rim,0.);
  color=vec4(length(d)/area.y);
}`

// Everything solid that crosses the water line, as rotated rectangles.
export function shoreSolids(city){
  const list=[],axis=vec(),q=quat()
  const add=a=>{
    if(a.p.y+a.s.y*.5<LEVEL||a.p.y-a.s.y*.5>LEVEL+.35||a.s.x>3500)return
    // Yaw only: piles and walls stand upright.
    axis.set(1,0,0).applyQuaternion(q.copy(a.q||q.identity()))
    const run=Math.hypot(axis.x,axis.z)||1
    list.push([a.p.x,a.p.z,a.s.x*.5,a.s.z*.5,axis.x/run,-axis.z/run])
  }
  // Under an arch the water flows on: only its piers stand in it.
  for(const a of city.fixed)if(a.shape!=='rod'&&!a.open)add(a)
  for(const b of city.bridges||[])for(const u of b.units)if(u.role!=='deck'&&u.standing!==false)
    for(const a of u.parts)add(a)
  return list
}
function footings(city){
  let n=0
  for(const b of city.bridges||[])for(const p of b.pylons||[])if(p.footing.standing)n++
  return n
}

export class Shoreline{
  constructor(ctx){
    this.ctx=ctx
    this.program=ctx.program(vertexText,fragmentText,'shoreline')
    this.target=ctx.target({colors:['r8'],label:'shoreline'})
    this.city=null
    this.ready=false
    this.fleet=new FleetView()
  }
  // Leaves framebuffer and viewport changed, as every pass does.
  update(city){
    const piers=footings(city)
    if(city===this.city&&piers===this.piers)return
    this.city=city
    this.piers=piers
    this.paint(this.target,shoreSolids(city))
    this.ready=true
  }
  // Rectangles as [x,z,half width,half depth,cos,sin of the yaw].
  paint(target,solids){
    const {gl}=this.ctx,{extent,size,range,x,z}=SHORE
    const vao=gl.createVertexArray(),buffer=gl.createBuffer()
    target.resize(size,size)
    target.bind()
    gl.clearColor(1,1,1,1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.clearColor(0,0,0,0)
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(solids.flat()),gl.STATIC_DRAW)
    for(const [slot,count,offset] of [[0,4,0],[1,2,16]]){
      gl.enableVertexAttribArray(slot)
      gl.vertexAttribPointer(slot,count,gl.FLOAT,false,24,offset)
      gl.vertexAttribDivisor(slot,1)
    }
    gl.disable(gl.DEPTH_TEST)
    gl.disable(gl.CULL_FACE)
    gl.enable(gl.BLEND)
    gl.blendEquation(gl.MIN)
    gl.blendFunc(gl.ONE,gl.ONE)
    this.program.use().set('area',extent,range,x,z)
    gl.drawArraysInstanced(gl.TRIANGLES,0,6,solids.length)
    gl.blendEquation(gl.FUNC_ADD)
    gl.disable(gl.BLEND)
    gl.enable(gl.CULL_FACE)
    gl.enable(gl.DEPTH_TEST)
    gl.bindVertexArray(null)
    gl.deleteBuffer(buffer)
    gl.deleteVertexArray(vao)
  }
  bind(program,{arena,viewState}){
    const {places,turns,heights,strength,boils,trail,trailArea,trailHull}=this.fleet.update(arena,viewState)
    program.set('trail',trail).set('trailArea',trailArea).set('trailHull',trailHull)
    program.set('boats',places).set('boatTurns',turns).set('boatRise',heights).set('wakePower',strength).set('boils',boils)
    const {craft,craftPower,craftCount}=this.fleet
    program.set('craftCount',craftCount)
    if(craftCount)program.set('craft',craft).set('craftPower',craftPower)
    setSmallWakes(program,arena)
    program.tex('shoreMap',this.ready?this.target.texture:this.ctx.white)
    program.set('shoreArea',SHORE.x,SHORE.z,this.ready?SHORE.extent:0,SHORE.range)
  }
}
