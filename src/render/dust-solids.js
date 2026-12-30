import {H} from '../game/common.js'

// Height of whatever stands on each column of the dust grid, in metres above
// the street. Buildings lose height bay by bay as they come down, and high
// rubble blocks the lowest layer.
export class DustSolids{
  constructor(shape){
    this.shape=shape
    this.heights=new Float32Array(shape.nx*shape.nz)
    this.version=''
  }
  // `corner` is the world position of the grid's north-west corner.
  update(arena,corner){
    const version=[arena.revision,arena.ruinRevision??0,corner[0],corner[1]].join()
    if(this.arena===arena&&version===this.version)return false
    this.arena=arena
    this.version=version
    this.heights.fill(0)
    for(const b of arena.city.towers)this.tower(b,corner)
    for(const r of arena.ruins)if(!r.elevated&&r.s.y>1.2)
      this.block(r.p.x-r.s.x*.38,r.p.x+r.s.x*.38,r.p.z-r.s.z*.38,r.p.z+r.s.z*.38,r.p.y+r.s.y,corner)
    return true
  }
  tower(b,corner){
    const {nx,nz,cell}=this.shape,top=b.rows.length-1
    if(top<0||b.x+b.w<corner[0]||b.z+b.d<corner[1]||b.x-b.w>corner[0]+nx*cell||b.z-b.d>corner[1]+nz*cell)return
    const whole=!b.rows[top].scar
    if(whole){
      this.block(b.x-b.w*.5,b.x+b.w*.5,b.z-b.d*.5,b.z+b.d*.5,b.base+(top+1)*H,corner)
      return
    }
    const tiles=b.rows[top].tiles
    for(let i=0;i<tiles.length;i++){
      let floor=top
      while(floor>=0&&!b.rows[floor].tiles[i].alive)floor--
      const {p}=tiles[i]
      if(floor>=0)this.block(p.x-b.dx*.5,p.x+b.dx*.5,p.z-b.dz*.5,p.z+b.dz*.5,b.base+(floor+1)*H,corner)
    }
  }
  // A column counts as built when its centre lies inside the footprint.
  block(x0,x1,z0,z1,height,corner){
    const {nx,nz,cell}=this.shape,first=(v,o)=>Math.max(0,Math.ceil((v-o)/cell-.5))
    const i1=Math.min(nx,first(x1,corner[0])),j1=Math.min(nz,first(z1,corner[1]))
    for(let j=first(z0,corner[1]);j<j1;j++)for(let i=first(x0,corner[0]);i<i1;i++){
      const k=j*nx+i
      if(this.heights[k]<height)this.heights[k]=height
    }
  }
}
