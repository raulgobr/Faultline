import {MAT as M} from './common.js'
import {Batch} from './batches.js'
import {Mover} from './movers.js'

const CELL=56
const beside=d=>Math.max(0,Math.abs(d)-CELL*.5)**2
// The lenses that updateSignals recolours. All else on a lamp is fixed.
const lens=a=>a.signal||a.shape==='rod'&&a.s.x===.26
const opaque=a=>a.mat!==M.GLASS&&a.mat!==M.GLOW
// All wood of a tree casts a shadow, and the first shells of leaves, which
// make up its outline. With the inner ones too no leaf is left in the sun.
const SHELLS=5
function treeCasters(parts){
  let shells=0
  return parts.filter(a=>a.mat!==M.TREE||shells++<SHELLS)
}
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
    for(const o of arena.objects){
      if(o.active||o.vehicle||o.military||o.rubble)continue
      const i=Math.floor(o.p.x/CELL),j=Math.floor(o.p.z/CELL),key=i*65536+j
      let block=map.get(key)
      if(!block){
        block={x:(i+.5)*CELL,z:(j+.5)*CELL,props:[],lamps:[],phases:[],level:-1,distance:0,
          stale:true,relit:true,casts:false,recast:false,lights:{distance:-1}}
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
  // Small fittings are left out beyond `reach`. Nothing else ever is.
  place(world,eye,reach){
    for(const block of this.blocks){
      block.distance=beside(block.x-eye.x)+beside(block.z-eye.z)+eye.y*eye.y
      const level=block.distance<(reach+(block.level===0?14:0))**2?0:1
      if(block.stale||level!==block.level){
        block.stale=false
        block.level=level
        world.put(block,this.model(block,level))
      }
      if(this.relit(block))world.put(block.lights,this.lights(block))
    }
  }
  model(block,level){
    const batch=draft.reset()
    for(const o of block.props){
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
  cast(shadows,reach){
    for(const block of this.blocks){
      const near=block.distance<(reach+(block.casts?14:0))**2
      if(near===block.casts&&!block.recast)continue
      block.casts=near
      block.recast=false
      if(!near){shadows.put(block);continue}
      const batch=draft.reset()
      for(const o of block.props)batch.parts(o.kind==='tree'?treeCasters(o.parts):o.parts.filter(opaque),o.p,o.q)
      shadows.put(block,batch)
    }
  }
}
