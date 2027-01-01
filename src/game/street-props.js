import {vec,quat,MAT as M} from './common.js'
import {Batch} from './batches.js'
import {crownShape,woodShape,twinOf} from './flora.js'
import {Mover} from './movers.js'
import {afar} from './afar.js'

// Reach in metres at low, medium and high detail: small fittings, then the
// branches of a tree, then its middle crown, then that crown in a shadow.
export const fittings=[60,140,250]
const boughs=[18,32,46],crowns=[60,110,180]
// From here on only what is large is drawn, then only crowns without a stem, and
// at last nothing: a tree is two pixels wide.
const bulks=[220,360,520],stems=[320,480,700],woods=[800,1150,1500]
const CELL=56,MARGIN=14
const beside=d=>Math.max(0,Math.abs(d)-CELL*.5)**2
// The lenses that updateSignals recolours, and the boards of district-lamps.js. All else
// on a lamp is fixed.
const lens=a=>a.signal||a.shape==='rod'&&a.s.x===.26
const opaque=a=>a.mat!==M.GLASS&&a.mat!==M.GLOW
// Blocks far off are in the shadow map of the whole city only, where a texel is
// 13 to 25 cm wide: no plant in a planter shows there, nor the rounding of a box.
const PLANTS=1
export const shades=[27,50,80]
const plainCasters=new WeakMap()
function distantCasters(parts){
  let list=plainCasters.get(parts)
  if(!list)plainCasters.set(parts,list=parts.filter(a=>opaque(a)&&(a.mat!==M.GRASS||Math.max(a.s.x,a.s.y,a.s.z)>PLANTS))
    .map(a=>a.shape==='trim'?{...a,shape:'box'}:a))
  return list
}
const temp=vec(),stem=vec(),turn=quat()
// A tree is one wood mesh and one crown mesh, each with a version for every
// distance in the same box: -1 is the close-up, 2 the farthest. Beyond level 0
// the branches are hidden, so a single rod stands in for the wood.
export function treeView(batch,o,level){
  const [wood,crown]=o.parts
  if(!wood?.girth)return batch.parts(o.parts,o.p,o.q)
  const twin=twinOf(wood),close=level<0?'+':''
  if(level<1){
    temp.copy(wood.p).applyQuaternion(o.q).add(o.p)
    batch.add(woodShape(wood.shape,twin)+close,temp,wood.s,turn.multiplyQuaternions(o.q,wood.q),wood.color,wood.mat,wood.param)
  }else if(level<3){
    temp.set(0,wood.p.y-wood.s.y*.24,0).applyQuaternion(o.q).add(o.p)
    batch.add('rod',temp,stem.set(wood.girth,wood.s.y*.52,wood.girth),o.q,wood.color,wood.mat,wood.param)
  }
  if(!crown)return
  temp.copy(crown.p).applyQuaternion(o.q).add(o.p)
  batch.add(crownShape(crown.shape,Math.min(2,Math.max(0,level)),twin)+close,temp,crown.s,turn.multiplyQuaternions(o.q,crown.q),crown.color,crown.mat,crown.param)
}
// Metres from the hull of a tree within which its close-up is drawn.
const closeUps=[10,16,24]
export const treeLevel=(d2,detail)=>d2<(closeUps[detail]+2.5)**2?-1:d2<boughs[detail]**2?0:d2<crowns[detail]**2?1:2
// Metres from the edge of a block within which its flower heads show petals.
export const petals=[18,24,32]
const plainer=new WeakMap()
const withoutPetals=parts=>{
  let list=plainer.get(parts)
  if(!list)plainer.set(parts,list=parts.map(a=>a.shape==='blossom'?{...a,shape:'farBlossom'}:a))
  return list
}
const draft=new Batch()
// Takes out of a list whoever remove() in arena.js has marked.
function strike(list,records){
  let n=0
  for(const mover of list){
    if(mover.body.removed)records.delete(mover.body)
    else list[n++]=mover
  }
  list.length=n
}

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
    this.loose=[]      // set free since the last look
    this.length=-1
    const map=new Map()
    for(const o of arena.objects||[]){
      if(o.active||o.vehicle||o.military||o.rubble||o.kind==='plane')continue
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
      if((o.kind==='lamp'||o.kind==='sign')&&o.parts.some(lens))block.lamps.push(o)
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
    this.loose.push(o)
    this.length=-1
  }
  // Keeps what can move in two lists, cars and others. In a collapse something
  // comes or goes in every picture and the city holds thousands of things, so the
  // list of objects is read from end to end only when the numbers do not add up.
  track({objects,active}){
    const {still}=this,last=objects[objects.length-1]
    if(active)for(const o of active)if(still.has(o))this.free(o)
    if(this.length===objects.length&&this.last===last)return
    if(!this.mend(objects))this.sort(objects)
    this.length=objects.length
    this.last=last
  }
  follow(o){
    const mover=this.records.get(o)??new Mover(o)
    o.removed=false
    this.records.set(o,mover)
    ;(o.roadParts?this.cars:this.others).push(mover)
  }
  // What is new stands at the end, and whatever remove() in arena.js has taken out
  // is marked. Returns whether every object is accounted for after that.
  mend(objects){
    const {cars,others,still,records}=this
    if(!records.size)return false
    strike(cars,records)
    strike(others,records)
    for(const o of this.loose)if(!records.has(o))this.follow(o)
    this.loose.length=0
    for(let i=objects.length-1;i>=0&&!records.has(objects[i])&&!still.has(objects[i]);i--)this.follow(objects[i])
    return records.size+still.size===objects.length
  }
  sort(objects){
    const {cars,others,still}=this,old=this.records,present=new Set(objects)
    for(const o of [...still.keys()])if(!present.has(o))this.free(o)
    this.records=new Map()
    this.loose.length=cars.length=others.length=0
    for(const o of present)if(!still.has(o)){
      if(old.has(o))this.records.set(o,old.get(o))
      this.follow(o)
    }
  }
  // Each block picks its detail by the distance to its edge, so nothing in it
  // is nearer. Only small fittings are ever left out.
  place(world,eye,detail,close=0){
    for(const block of this.blocks){
      const {trees}=block
      const d=block.distance=trees.distance=beside(block.x-eye.x)+beside(block.z-eye.z)+eye.y*eye.y
      const level=d<(fittings[detail]+(block.level===0?MARGIN:0))**2?0:d<(bulks[detail]+(block.level===1?MARGIN:0))**2?1:2
      const crown=d<(boughs[detail]+(trees.level===0?8:0))**2?0:d<(crowns[detail]+(trees.level===1?MARGIN:0))**2?1:
        d<(stems[detail]+(trees.level===2?MARGIN:0))**2?2:d<(woods[detail]+(trees.level===3?MARGIN*3:0))**2?3:4
      const near=this.closest(block,eye,detail,!crown)
      if(block.stale||crown!==trees.level||near!==trees.near){
        if(near!==trees.near)block.recast=true
        trees.level=crown
        trees.near=near
        world.put(trees,crown<4?this.wood(block,crown):null)
      }
      const before=!level&&close?this.before(block,eye,close):0
      const bloom=!level&&d<(petals[detail]+(block.bloom?8:0))**2
      if(block.stale||level!==block.level||before!==block.before||bloom!==block.bloom){
        block.before=before
        block.bloom=bloom
        block.stale=false
        if((level>1)!==(block.level>1))block.relit=true
        block.level=level
        world.put(block,this.model(block,level))
      }
      if((level<2||block.relit)&&this.relit(block))world.put(block.lights,level<2?this.lights(block):null)
    }
  }
  // Marks what stands right before the eye, to be drawn from its close-up model.
  // The number that comes back changes when anything comes near or is left behind.
  before(block,eye,close){
    let sign=0
    if(block.distance<(close+MARGIN)**2)for(const o of block.props)if(o.kind!=='tree'&&o.kind!=='hedge'){
      const reach=close+Math.max(o.s.x,o.s.z)*.5+(o.near?2:0)
      o.near=(o.p.x-eye.x)**2+(o.p.z-eye.z)**2+Math.max(0,eye.y-o.p.y-4)**2<reach*reach
      sign=sign*31+(o.near?2:1)|0
    }
    return sign
  }
  // Which trees of a block stand close enough for their close-ups. The number
  // that it returns changes whenever one of them comes or goes.
  closest(block,eye,detail,some){
    let sign=0,any=false
    if(!some&&!block.trees.near)return 0
    for(const o of block.props)if(o.kind==='tree'){
      const d=(o.p.x-eye.x)**2+(o.p.z-eye.z)**2+Math.max(0,eye.y-10)**2
      o.closeUp=d<(closeUps[detail]+(o.closeUp?4:2.5))**2
      sign=sign*31+(o.closeUp?2:1)|0
      any||=o.closeUp
    }
    return any?sign:0
  }
  wood(block,level){
    const batch=draft.reset()
    for(const o of block.props)if(o.kind==='tree')treeView(batch,o,!level&&o.closeUp?-1:level)
    return batch
  }
  model(block,level){
    const batch=draft.reset()
    for(const o of block.props)if(o.kind!=='tree'){
      if(level>1){batch.parts(afar(o.parts),o.p,o.q);continue}
      const into=block.before&&o.near?batch.close:batch
      into.parts(block.lamps.includes(o)?o.parts.filter(a=>!lens(a)):o.parts,o.p,o.q)
      if(!level&&o.streetDetail)into.parts(block.bloom?o.streetDetail:withoutPetals(o.streetDetail),o.p,o.q)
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
        if(o.kind==='tree')treeView(batch,o,casts<2?2:o.closeUp?0:1)   // the shade of real twigs near by
        else batch.parts(casts<2?distantCasters(o.parts):o.parts.filter(opaque),o.p,o.q)
      }
      shadows.put(block,batch)
    }
  }
}
