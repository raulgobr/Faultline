import {vec,quat,MAT as M} from './common.js'
import {Batch} from './geometry.js'
import {crownShape} from './flora.js'

// Trees, lamps and kerbside objects rest for most of a run. Pack them once into
// cells of the city instead of every frame. The frame loop only handles an object
// after something has knocked it loose. Signal lenses change colour in place, so
// they stay in the frame loop too.
const CELL=28,MARGIN=7
const sq=x=>x*x
const at=vec(),stem=vec(),turn=quat()
// Reach of each detail level in metres, for low quality and per quality step.
// 0 near crowns and trim, 1 trim, 2 plain parts, 3 far crowns, 4 only trees and landmarks.
const reach=[[10,11],[24,19],[52,30],[110,53]]

// The crown has a version for every distance in one box. Beyond the nearest one
// the branches are hidden, so a single rod stands in for the wood.
export function treeView(batch,o,level){
  const [wood,crown]=o.parts
  if(level===0){batch.parts(o.parts,o.p,o.q);return}
  at.set(0,wood.p.y-wood.s.y*.24,0).applyQuaternion(o.q).add(o.p)
  batch.add('rod',at,stem.set(wood.girth,wood.s.y*.52,wood.girth),o.q,wood.color,wood.mat)
  at.copy(crown.p).applyQuaternion(o.q).add(o.p)
  batch.add(crownShape(crown.shape,level),at,crown.s,turn.multiplyQuaternions(o.q,crown.q),crown.color,crown.mat,crown.param)
}
// Everything a thing shows at one level, apart from its signal lenses.
function pack(batch,o,level){
  if(o.kind==='tree'){treeView(batch,o,level===0?0:level<3?1:2);return}
  if(level===4&&(o.kind==='lamp'||Math.max(o.s.x,o.s.y,o.s.z)<2))return
  batch.parts(o.signals?o.still:o.parts,o.p,o.q)
  if(level<2&&o.streetDetail)batch.parts(o.streetDetail,o.p,o.q)
}
export function objectShadow(batch,o,near){
  if(o.kind==='tree')treeView(batch,o,near?1:2)
  // A collision hull is too stout to draw the shadow of a pole beside the player.
  else if(near)batch.parts(o.still??o.parts,o.p,o.q)
  else if(o.hulls)batch.parts(o.hulls,o.p,o.q)
  else if(o.s.lengthSq()>.36)batch.add('box',o.p,o.s,o.q)
}

// A packed cell never grows again. Give back the spare room of its arrays.
function trimmed(batch){
  for(const store of batch.shapes.values())store.array=store.array.slice(0,store.count*16)
  return batch
}

class Cell{
  constructor(){
    this.items=new Set()
    this.lo=vec(Infinity,Infinity,Infinity)
    this.hi=vec(-Infinity,-Infinity,-Infinity)
    this.clear()
  }
  clear(){
    this.batches=[]
    this.shadows=[]
    this.lamps=[...this.items].filter(o=>o.signals)
    this.level=this.drawn=-1
  }
  add(o){
    this.items.add(o)
    for(const a of o.parts){
      // Leaf depth is a share of the width.
      const half=.5*(a.mat===M.TREE?Math.max(a.s.x,a.s.y)*1.5:a.s.length())
      at.copy(a.p).applyQuaternion(o.q).add(o.p)
      this.lo.min(stem.copy(at).subScalar(half))
      this.hi.max(stem.copy(at).addScalar(half))
    }
  }
  seal(){
    this.center=this.lo.clone().lerp(this.hi,.5)
    this.half=this.hi.clone().sub(this.center)
    this.radius=this.half.length()
    this.clear()
  }
  batch(level){
    if(!this.batches[level]){
      const batch=new Batch()
      for(const o of this.items)pack(batch,o,level)
      this.batches[level]=trimmed(batch)
    }
    return this.batches[level]
  }
  shadow(near){
    if(!this.shadows[near]){
      const batch=new Batch()
      for(const o of this.items)objectShadow(batch,o,near)
      this.shadows[near]=trimmed(batch)
    }
    return this.shadows[near]
  }
}

export class StreetBatches{
  constructor(){
    this.cells=[]
    this.home=new Map()
  }
  setup(props=[]){
    this.home.clear()
    const grid=new Map()
    for(const o of props){
      o.packed=!o.active
      if(o.active)continue
      const key=Math.floor(o.p.x/CELL)*4096+Math.floor(o.p.z/CELL)
      if(!grid.has(key))grid.set(key,new Cell())
      const cell=grid.get(key),lenses=o.parts.filter(a=>a.signal)
      o.signals=lenses.length?lenses:undefined
      if(o.signals)o.still=o.parts.filter(a=>!a.signal)
      cell.add(o)
      this.home.set(o,cell)
    }
    this.cells=[...grid.values()]
    for(const cell of this.cells)cell.seal()
    this.stale=true
  }
  // True while an object still rests in its cell. The frame after a blow takes it out.
  holds(o){
    if(!o.packed)return false
    if(!o.active)return true
    o.packed=false
    const cell=this.home.get(o)
    this.home.delete(o)
    if(cell?.items.delete(o)){
      cell.clear()
      this.stale=true
    }
    return false
  }
  // Decide what to draw. Returns true when the packed streets have to change. Cells
  // just outside the view come along, so a turning camera seldom repacks anything.
  update(scene,eye,detail){
    let changed=this.stale
    for(const cell of this.cells){
      const {center:c,half:h}=cell,dx=c.x-eye.x,dy=c.y-eye.y,dz=c.z-eye.z
      const d2=sq(Math.max(0,Math.abs(dx)-h.x))+sq(Math.max(0,Math.abs(dz)-h.z))+sq(Math.max(0,Math.abs(dy)-h.y))
      cell.distance=d2
      let level=4
      for(let i=0;i<4;i++)if(d2<sq(reach[i][0]+detail*reach[i][1]+(cell.level<=i&&cell.level>=0?4:0))){level=i;break}
      cell.level=level
      cell.seen=scene.visible(dx,dy,dz,cell.radius)&&!scene.sight.hidden(dx,dy,dz,h.x,h.y,h.z)
      if(cell.seen&&cell.drawn!==level)changed=true
    }
    if(!changed)return false
    this.stale=false
    for(const cell of this.cells){
      const {center:c}=cell
      cell.drawn=cell.seen||scene.visible(c.x-eye.x,c.y-eye.y,c.z-eye.z,cell.radius+MARGIN)&&cell.distance<sq(60)?cell.level:-1
    }
    return true
  }
  draw(batch){
    for(const cell of this.cells)if(cell.drawn!==-1)batch.append(cell.batch(cell.drawn))
  }
  shadows(batch,range,near){
    for(const cell of this.cells)if(cell.distance<sq(range))batch.append(cell.shadow(cell.distance<sq(near)?1:0))
  }
  // Live signal lenses, and soft contact shade under what stands close by.
  live(moving,ground,eye,limit){
    for(const cell of this.cells){
      if(cell.seen&&cell.distance<sq(limit))for(const o of cell.lamps)moving.parts(o.signals,o.p,o.q)
      if(cell.distance<sq(ground.reach))for(const o of cell.items){
        const d2=o.p.distanceToSquared(eye)
        if(d2<sq(ground.reach))ground.prop(o,d2)
      }
    }
  }
}
