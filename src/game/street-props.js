import {vec,quat,MAT as M} from './common.js'
import {Batch} from './batches.js'
import {crownShape} from './flora.js'
import {Mover} from './movers.js'

// Reach in metres at low, medium and high detail: small fittings, then the
// branches of a tree, then its middle crown, then that crown in a shadow.
export const fittings=[60,140,250]
const boughs=[18,36,64],crowns=[60,110,180],shades=[27,50,80]
const CELL=56,MARGIN=14
const beside=d=>Math.max(0,Math.abs(d)-CELL*.5)**2
// The lenses that updateSignals recolours. All else on a lamp is fixed.
const lens=a=>a.signal||a.shape==='rod'&&a.s.x===.26
const opaque=a=>a.mat!==M.GLASS&&a.mat!==M.GLOW
const temp=vec(),stem=vec(),turn=quat()
// A tree is one wood mesh and one crown mesh. The crown has a version for every
// distance in the same box. Beyond the nearest one the branches are hidden, so a
// single rod stands in for the wood.
export function treeView(batch,o,level){
  const [wood,crown]=o.parts
  if(!level||!crown)return batch.parts(o.parts,o.p,o.q)
  temp.set(0,wood.p.y-wood.s.y*.24,0).applyQuaternion(o.q).add(o.p)
  batch.add('rod',temp,stem.set(wood.girth,wood.s.y*.52,wood.girth),o.q,wood.color,wood.mat)
  temp.copy(crown.p).applyQuaternion(o.q).add(o.p)
  batch.add(crownShape(crown.shape,level),temp,crown.s,turn.multiplyQuaternions(o.q,crown.q),crown.color,crown.mat,crown.param)
}
export const treeLevel=(d2,detail)=>d2<boughs[detail]**2?0:d2<crowns[detail]**2?1:2
const draft=new Batch()

// Trees, lamps and street furniture that nobody has set loose, grouped by
// city block. A block is rebuilt when one of its objects breaks free. The
// objects that can move are kept apart, so a frame only visits those.
export class StreetProps{
  constructor(arena){
    this.blocks=[]
    this.still=new Map()
    this.records=new Map()
    this.cars=[]
    this.others=[]
    this.length=-1
    const map=new Map()
    for(const o of arena.objects||[]){
      if(o.active||o.vehicle||o.military||o.rubble)continue
      const i=Math.floor(o.p.x/CELL),j=Math.floor(o.p.z/CELL),key=i*65536+j
      let block=map.get(key)
      if(!block){
        // Three owners per block: furniture, trees and signal lenses.
        block={x:(i+.5)*CELL,z:(j+.5)*CELL,props:[],lamps:[],phases:[],level:-1,distance:0,
          stale:true,relit:true,casts:0,recast:false,trees:{level:-1,distance:0},lights:{distance:-1}}
        map.set(key,block)
        this.blocks.push(block)
      }
      block.props.push(o)
      if(o.kind==='lamp'&&o.parts.some(lens))block.lamps.push(o)
      this.still.set(o,block)
    }
  }
  free(o){
    const block=this.still.get(o)
    this.still.delete(o)
    block.props.splice(block.props.indexOf(o),1)
    const lamp=block.lamps.indexOf(o)
    if(lamp>=0)block.lamps.splice(lamp,1)
    block.stale=block.relit=block.recast=true
    this.length=-1
  }
  // Sort what can move into cars and others. The object list only ever
  // grows at the end or loses members, so its length and last object tell
  // whether it changed.
  track({objects,active}){
    if(active)for(const o of active)if(this.still.has(o))this.free(o)
    const {cars,others,still}=this,last=objects[objects.length-1]
    if(this.length===objects.length&&this.last===last)return
    const old=this.records,records=this.records=new Map()
    cars.length=others.length=0
    for(const o of objects)if(!still.has(o)){
      const mover=old.get(o)||new Mover(o)
      records.set(o,mover)
      ;(o.roadParts?cars:others).push(mover)
    }
    if(objects.length-records.size<still.size){
      const present=new Set(objects)
      for(const o of [...still.keys()])if(!present.has(o))this.free(o)
    }
    this.length=objects.length
    this.last=last
  }
  // Each block picks its detail by the distance to its edge, so nothing in it
  // is nearer. Only small fittings are ever left out.
  place(world,eye,detail){
    for(const block of this.blocks){
      const {trees}=block
      const d=block.distance=trees.distance=beside(block.x-eye.x)+beside(block.z-eye.z)+eye.y*eye.y
      const level=d<(fittings[detail]+(block.level===0?MARGIN:0))**2?0:1
      const crown=d<(boughs[detail]+(trees.level===0?8:0))**2?0:d<(crowns[detail]+(trees.level===1?MARGIN:0))**2?1:2
      if(block.stale||crown!==trees.level){
        trees.level=crown
        world.put(trees,this.wood(block,crown))
      }
      if(block.stale||level!==block.level){
        block.stale=false
        block.level=level
        world.put(block,this.model(block,level))
      }
      if(this.relit(block))world.put(block.lights,this.lights(block))
    }
  }
  wood(block,level){
    const batch=draft.reset()
    for(const o of block.props)if(o.kind==='tree')treeView(batch,o,level)
    return batch
  }
  model(block,level){
    const batch=draft.reset()
    for(const o of block.props)if(o.kind!=='tree'){
      batch.parts(block.lamps.includes(o)?o.parts.filter(a=>!lens(a)):o.parts,o.p,o.q)
      if(!level&&o.streetDetail)batch.parts(o.streetDetail,o.p,o.q)
    }
    return batch
  }
  // True when a traffic light has moved on since the last call.
  relit(block){
    const {lamps,phases}=block
    let changed=block.relit
    block.relit=false
    for(let i=0;i<lamps.length;i++)if(phases[i]!==lamps[i].state){phases[i]=lamps[i].state;changed=true}
    return changed
  }
  lights(block){
    const batch=draft.reset()
    for(const o of block.lamps)batch.parts(o.parts.filter(lens),o.p,o.q)
    return batch
  }
  // Every part casts its own shadow. Glass and light panels cast none.
  cast(shadows,reach,detail){
    for(const block of this.blocks){
      const d=block.distance
      const casts=d<(shades[detail]+(block.casts===2?MARGIN:0))**2?2:d<(reach+(block.casts?MARGIN:0))**2?1:0
      if(casts===block.casts&&!block.recast)continue
      block.casts=casts
      block.recast=false
      if(!casts){shadows.put(block);continue}
      const batch=draft.reset()
      for(const o of block.props){
        if(o.kind==='tree')treeView(batch,o,casts===2?1:2)
        else batch.parts(o.parts.filter(opaque),o.p,o.q)
      }
      shadows.put(block,batch)
    }
  }
}
