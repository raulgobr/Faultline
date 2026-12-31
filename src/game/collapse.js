import {H,UP,MAT,clamp,vec} from './common.js'
import {onLand,WATER} from './world.js'
import {advanceBlocks,design,forgetContacts,grain,isYielding,readPose} from './crush-front.js'
import {breakTile,chipSection,detachUnsupported,fracture,pointVelocity,shear,weakestJoint} from './structure.js'
import {findProbes,frameOf,refresh,weigh} from './block.js'
import {abandon,crush,drawFront,flushStruck,isFootless,startCell} from './front.js'
import {snap} from './snap.js'
import {breakMix,thud} from './debris.js'
import {emptyQueue,heapSpoil,spill,standing} from './spoil.js'
import {flattenCars} from './burial.js'
import {footing} from './footing.js'
import {bayLoad} from './masonry.js'
import {shedRoof} from './roof-support.js'
import {tornRoof} from './wreckage.js'
import {bridgeContact} from './bridge-contact.js'
import {bridgeBlast,bridgeShot} from './bridge-damage.js'
import {gravity} from './gravity.js'

// How a building comes down. The failed storey is crushed between the block
// above and the stump below, the front then eats its way through whichever
// side gives first, and every lost bay leaves as debris. crush-front.js knows
// the forces and front.js the broken bays. This module runs the event.
const crumbs=5
const remeshEvery=.13
// Pieces of up to this many bays shatter on a hard landing. Larger ones snap.
const brittle=12
// What the survivors of a one-sided cut can carry, relative to the weight on
// them. They hold just long enough for the block to start toppling over them.
const hinge=1.1
// A stump of up to this many storeys cannot carry the building on top of it.
// It gives way when this much solid masonry, in metres, lies on each floor.
const stubborn=3
const choked=.55

export function collapse(arena,b){
  const {source,chain=arena.score.beginChain()}=b.failure
  let {joint}=b.failure
  b.failure=null
  // The storey that was about to fail may have been crushed from above by now.
  if(b.rows[joint.row.f]!==joint.row)joint=weakestJoint(b)
  if(!joint)return
  // Brick tenements have a local masonry finish above their underlying
  // curtain wall style. Save its colour before the source rows detach.
  if(b.residential)b.rubbleColor??=b.rows[0].tiles[0].parts.find(a=>a.mat>=MAT.FACADE&&a.mat<MAT.ROOF)?.color
  design(b)
  const s=shear(b,joint,source),{seam}=s
  b.leaning??={dir:s.dir.clone(),amount:clamp((joint.eccentricity??0)*8/b.w,.25,1)}
  s.chain=chain
  s.unpaid=b.unpaid=!!chain.unpaid
  arena.crowd?.occupants?.detach(b,arena.crowd.time)
  arena.changed.add(b)
  const p=vec(b.x,b.top+H*.5,b.z),floors=1+s.layers.length
  arena.score.destroy(b,floors,chain)
  arena.award(p,2000+floors*620,'collapse',chain)
  arena.emit('collapse',p.clone(),b.w*.56,s.dir,s)
  arena.emit('dust',p.clone(),b.w*.48,s.dir)
  const spark=seam.tiles.find(t=>t.alive&&t.wall&&b.rows.at(-1)?.tiles[t.i*b.nz+t.j].alive)
  if(spark)arena.emit('fire',spark.p.clone().setY(b.top),4)
  b.front={time:arena.time+(seam.load>0?0:.9),chain,dir:s.dir.clone(),source}
  if(s.layers.length){
    launch(arena,s)
    loadSeam(arena,s,b,joint)
  }else{
    // Nothing stands on it. The top storey just comes apart.
    for(const tile of seam.tiles)if(tile.alive)spill(arena,standing(b,chain),tile,vec(),s,bayLoad(b,tile).volume)
    shedRoof(arena,b,s.crown,null,chain)
  }
  review(arena,b,p,source,chain)
}

// A lower cut can still fail after losing the weight above. Recalculate
// connectivity because the upper floors may have held a bay in tension.
function review(arena,b,p,source,chain){
  const loose=[],islands=detachUnsupported(b,loose)
  if(loose.length)arena.wound(b,loose,p,'shear',chain,islands)
  const next=weakestJoint(b)
  if(next&&!b.failure)b.failure={joint:next,source,at:arena.time+.25+next.delay,chain}
}

export function launch(arena,s){
  s.cells=new Set()
  s.met=new Map()
  s.still=0
  s.meshed=arena.time
  readPose(s)
  s.damage=(at,radius,dir,round=false)=>strikeBlock(arena,s,at,radius,dir,round)
  arena.falling.push(s)
  arena.physics.attach(s,true)
}

function reattach(arena,s){
  arena.physics.remove(s)
  arena.physics.attach(s,true)
  s.meshed=arena.time
}

export function wake(arena,s){
  if(s.hanging){
    s.hanging=null
    arena.physics.regroup(s)
  }
  s.still=0
}

// The survivors of the cut carry the block for a moment. How long, and to
// which side it leans, depends on how many are left and where they stand.
function loadSeam(arena,s,b,joint){
  const {seam,dir}=s,live=seam.tiles.filter(t=>t.alive)
  const lean=b.leaning?.amount??0,pull=.45+.5*lean
  // Load sheds onto the columns nearest the cut. They have buckled first.
  const share=live.map(t=>t.strength*(1-pull*clamp(((t.p.x-b.x)*dir.x+(t.p.z-b.z)*dir.z)*2/b.w,-1,1)))
  const total=share.reduce((n,v)=>n+v,0)
  const hold=(clamp(.86-.8*joint.failure,.3,.84)*(1-lean)+hinge*lean)*s.materialMass*gravity
  live.forEach((tile,n)=>startCell(arena,b,seam,tile,s,
    hold*share[n]/total*(.85+.3*grain(b,seam.f,tile.i,tile.j,3))))
  drawFront(arena,s)
}

// Weapons work on a moving block exactly as they do on a standing tower.
function strikeBlock(arena,s,at,radius,dir,round){
  const b=s.tower,{chain}=s,islands=[]
  const tiles=chipSection(s,at,radius,dir,round,islands)
  if(!tiles.length)return
  wake(arena,s)
  s.recast=true
  const direct=tiles.length-arena.dropIslands(b,islands,chain,s)
  shedRoof(arena,b,s.looseRoof,s,chain)
  s.looseRoof=null
  if(s.hulls.length)reattach(arena,s)
  else arena.crash(s,at,null)
  arena.emit('shatter',at.clone(),Math.min(radius,7),at.clone().sub(s.p).normalize(),breakMix(tiles,b))
  arena.award(at,tiles.length*75,'structure')
  for(const t of tiles.slice(0,Math.min(5,direct))){
    const a=t.parts.find(part=>!part.detail)||t.slab
    const p=a.p.clone().sub(s.center).applyQuaternion(s.q).add(s.p)
    const piece=arena.piece({...a,p,q:s.q.clone().multiply(a.q)},pointVelocity(s,p).add(arena.scatter(4)))
    piece.originTower=b
    piece.chain=chain
  }
  return true
}

// Whoever started a chain of damage is paid for everything in it. Nobody is
// for what the missiles of the city's own forces have started.
const FREE={unpaid:true}
const charge=(arena,chain)=>{arena.unpaid=!!chain?.unpaid}
export function advanceFalls(arena,dt){
  try{advance(arena,dt)}finally{arena.unpaid=false}
}
function advance(arena,dt){
  for(const b of arena.city.towers){
    if(b.failure&&arena.time>=b.failure.at){
      charge(arena,b.failure.chain)
      collapse(arena,b)
    }
    if(b.front){
      charge(arena,b.front.chain)
      watchStump(arena,b)
    }
    if(b.spoil||b.cellar||b.lobes?.size){
      charge(arena,b.spoilChain)
      bury(arena,b)
    }
  }
  arena.unpaid=false
  emptyQueue(arena)
  if(!arena.falling.length)return
  flattenCars(arena,dt)
  const blocks=arena.falling.filter(s=>s.body)
  for(const s of blocks){
    s.age+=dt
    s.motionStep=dt
    s.loaded=s.yielding=false
    if(s.hanging&&(s.stale||!supported(arena,s)))wake(arena,s)
  }
  const world=footing(arena)
  const contacts=advanceBlocks(blocks,world,dt)
  for(const c of contacts){
    if(!c.s.body||c.other&&!c.other.body)continue
    charge(arena,c.s.chain)
    greet(arena,c)
    c.s.loaded=true
    if(isYielding(c))c.s.yielding=true
    crush(arena,c)
  }
  for(const s of blocks)if(s.body&&!s.hanging){
    charge(arena,s.chain)
    follow(arena,s,contacts)
  }
  arena.unpaid=false
  flushStruck(arena)
  forgetContacts()
}

// First contact with something new is a blow. Later contact is just load.
function greet(arena,c){
  const {s,at,normal,closing}=c,met=s.met
  const target=c.other??c.b??'ground',last=met.get(target)
  met.set(target,arena.time)
  if(closing<3||last!==undefined&&arena.time-last<.6)return
  if(target!==s.tower||closing>9)s.blow=Math.max(s.blow??0,closing)
  const mass=s.materialMass+s.load,size=clamp(3+closing*.45+Math.cbrt(mass)*.32,4,16)
  arena.emit('chunkHit',at.clone(),size,normal.clone(),{mass,speed:closing})
  arena.emit('impact',at.clone(),size,normal.clone(),s)
  arena.emit(at.y<WATER?'splash':'dust',at.clone(),size,normal.clone())
  if(target===s.tower)return
  thud(arena,at,size*1.2,closing,mass)
  if(c.b&&!c.other)punch(arena,c,mass)
}

// A building takes a blow as a whole before single bays start to give way.
// The energy of the impact decides how deep the damage reaches. What it costs
// to break those bays is taken from the speed of the block.
const perBay=1.6
function punch(arena,{s,b,at,normal,closing},mass){
  // Scraping down a facade tears at every floor edge on the way.
  const slide=Math.max(0,s.velocity.lengthSq()-closing*closing)
  const energy=mass*(closing*closing+.15*slide)/2000
  if(energy<perBay*4)return
  const radius=clamp(3.4*Math.cbrt(energy),5,15)
  const tiles=fracture(b,at.clone().addScaledVector(normal,-radius*.3),radius)
  if(!tiles.length)return
  arena.wound(b,tiles,at.clone(),'impact',s.chain)
  s.velocity.addScaledVector(normal,closing*Math.min(.45,tiles.length*perBay/energy*.5))
}

function follow(arena,s,contacts){
  for(const cell of s.cells)if(!cell.wall&&!cell.burst&&cell.u>H*.3)burst(arena,s,cell)
  abandon(arena,s)
  meetBridge(arena,s)
  if(!s.body)return
  arena.structures?.under(s)
  if(s.stale)lighten(arena,s)
  if(!s.body||fail(arena,s))return
  drawFront(arena,s)
  s.frame=frameOf(s)
  s.body.setNextKinematicTranslation(s.p)
  s.body.setNextKinematicRotation(s.q)
  trail(arena,s)
  rest(arena,s,contacts)
}

// A leaning block hangs over its own weakest floors, and a landing sends the
// shock through all of them. Either way it parts along the damage it carries.
function fail(arena,s){
  const {blow=0}=s
  s.blow=0
  if(arena.time-(s.snapped??-1)<.25)return false
  if(s.bays<=brittle){
    // A few rooms that tumble over the rubble are soon ground to pieces.
    if(s.loaded&&!s.still)s.ground=(s.ground??0)+s.motionStep
    if(blow<7&&!(s.ground>1.1))return false
    arena.crash(s,s.p.clone().setY(s.p.y+s.frame.low.y),null,UP,Math.max(blow,4))
    return true
  }
  if(blow>=5)return breakUp(arena,s,clamp(Math.round(s.bays/30+blow*.08),2,6),clamp(blow*.07,.4,1.5))
  const limit=.26+.16*grain(s.tower,s.layers.length,2,s.breaks??0,83)
  if(s.loaded&&s.layers.length>5&&s.angle>limit&&(s.breaks??0)<6)return breakUp(arena,s,s.bays>110?3:2,1.1)
  return false
}

export function breakUp(arena,s,count,kick){
  const pieces=snap(s,count,kick)
  if(!pieces){s.snapped=arena.time;return false}
  arena.falling.splice(arena.falling.indexOf(s),1)
  arena.physics.remove(s)
  let heir=pieces[0]
  for(const o of pieces){
    launch(arena,o)
    o.snapped=arena.time
    o.met=new Map(s.met)
    o.frame=frameOf(o)
    if(o.bays>heir.bays)heir=o
  }
  for(const cell of s.cells){
    cell.s=heir
    heir.cells.add(cell)
  }
  s.cells.clear()
  for(const o of pieces){
    o.recast=true
    drawFront(arena,o)
  }
  const at=s.p.clone(),size=clamp(Math.sqrt(s.bays)*.7,4,11)
  arena.emit('creak',at.clone(),size,s.dir)
  arena.emit('shatter',at.clone(),size*.7,s.dir,breakMix(pieces[0].layers.flatMap(r=>r.tiles.filter(t=>t.alive)),s.tower))
  arena.emit('dust',at,size,s.dir)
  return true
}

// Bays have been lost. Contact and weight follow at once, the heavier
// meshes a few steps later.
function lighten(arena,s){
  if(s.thinner){
    s.thinner=false
    findProbes(s)
    weigh(s)
  }
  if(s.bays<=crumbs){
    if(s.bays)arena.crash(s,s.p.clone(),null,UP,Math.abs(s.velocity.y))
    else drop(arena,s)
    return
  }
  if(arena.time-s.meshed<remeshEvery+s.bays*5e-4)return
  refresh(s)
  s.recast=true
  reattach(arena,s)
}

function drop(arena,s){
  abandon(arena,s,true)
  arena.falling.splice(arena.falling.indexOf(s),1)
  arena.physics.remove(s)
}

// Panes and panels fly out along the storey while its floors close.
function burst(arena,s,cell){
  const {b,row,tile}=cell
  cell.burst=true
  if(!tile.wall)return
  const sides=[[tile.i===b.nx-1,1,0],[tile.i===0,-1,0],[tile.j===b.nz-1,0,1],[tile.j===0,0,-1]]
  for(let n=0;n<4;n++){
    const [open,x,z]=sides[n]
    if(!open||row.burst&1<<n)continue
    row.burst|=1<<n
    const out=vec(x,0,z),at=vec(b.x+x*b.w*.5,b.base+(cell.f+.45)*H,b.z+z*b.d*.5)
    arena.emit('facadeBurst',at,(x?b.d:b.w)*.5,out)
    arena.emit('shatter',at.clone(),6,out.clone(),breakMix([tile],b))
  }
}

function trail(arena,s){
  if(s.age<(s.nextDust??0)||s.loaded||s.velocity.lengthSq()<16)return
  s.nextDust=s.age+.24
  const local=vec(arena.range(-.42,.42)*s.s.x,-s.s.y*.5,arena.range(-.42,.42)*s.s.z)
  arena.emit('dust',local.applyQuaternion(s.q).add(s.p),4.3,s.dir)
}

// What pushes a block up or sideways holds it. What lies on top of it does not.
const carries=(c,s)=>c.push>0&&(c.s===s?c.normal.y>-.2:c.other===s&&c.normal.y<.2)

// Members that hold their load bring the block to a stop. It stays where it
// is, still solid and breakable, until something it stands on goes.
function rest(arena,s,contacts){
  const calm=s.loaded&&!s.yielding&&s.velocity.lengthSq()<.16&&s.spin<.04
  s.still=calm?s.still+1:0
  if(s.still<24)return
  const under=contacts.filter(c=>carries(c,s)),main=under.find(c=>c.s===s)
  // Two blocks that lean on each other come to rest together or not at all.
  if(!main||under.some(c=>{
    const o=c.s===s?c.other:c.s
    return o&&!o.hanging&&o.still<24
  }))return
  s.velocity.set(0,0,0)
  s.spin=0
  const supports=under.map(c=>c.s===s?{b:c.b,f:c.f,tile:c.tile,cell:c.cell,other:c.other}:{tile:c.probe.tile,other:c.s})
  s.hanging={rest:true,at:main.at.clone(),normal:main.normal.clone(),other:main.b,supports,
    ground:arena.craters?.revision??0,piles:arena.ruinRevision}
  arena.physics.regroup(s)
  arena.emit('creak',s.hanging.at.clone(),6,s.hanging.normal)
}

function supported(arena,s){
  const {supports,ground}=s.hanging
  if(ground!==(arena.craters?.revision??0))return false
  return supports.every(({b,f,tile,cell,other})=>other?other.hanging&&other.body&&tile.alive:
    !tile||(cell?cell.b.crushing?.get(f*1024+tile.i*b.nz+tile.j)===cell&&!isFootless(cell):
      tile.alive&&b.rows[f]?.tiles[tile.i*b.nz+tile.j]===tile))
}

// A deck gives way under a building and slows it. Only small pieces break up
// on it.
function meetBridge(arena,s){
  if(!arena.bridges?.length||arena.time<(s.bridgeAt??0)||s.p.y+s.frame.low.y>55)return
  const hit=bridgeContact(s,arena.bridges)
  if(!hit)return
  const {other,at,normal,closing}=hit
  s.bridgeAt=arena.time+.06
  if(other.role==='stay')return bridgeShot(arena,{obj:other,p:at,normal},'cut',normal.clone().negate())
  bridgeBlast(arena,at,clamp(7+closing*.6,10,19),{obj:other,normal})
  if(s.bays<=12)return arena.crash(s,at,null,normal,closing)
  s.velocity.addScaledVector(normal,closing*.35)
  strikeBlock(arena,s,at,4.6,normal.clone().negate())
}

// A low stump that is choked with rubble goes under, one storey after another.
function sink(arena,b){
  if(b.front||beingCrushed(b)||!b.rows.length||b.rows.length>stubborn||arena.time<(b.sinkAt??0))return
  if(b.cellar<b.rows.length*b.w*b.d*choked||arena.falling.some(s=>s.tower===b&&!s.hanging))return
  b.sinkAt=arena.time+.3
  const row=b.rows.at(-1),chain=b.spoilChain,source=standing(b,chain)
  const still={velocity:vec(),dir:b.leaning?.dir??vec(1),chain}
  for(const tile of row.tiles)if(tile.alive){
    spill(arena,source,tile,vec(),still,bayLoad(b,tile).volume)
    breakTile(row,tile)
  }
  arena.emit('dust',vec(b.x,b.top,b.z),b.w*.3,still.dir.clone())
  lower(arena,b,chain)
}

// The heap rises while the block above is still being eaten away. What had
// collected inside the stump comes to light once that is gone.
function bury(arena,b){
  if(b.cellar)sink(arena,b)
  if(arena.time<(b.heapAt??0))return
  b.heapAt=arena.time+.16
  const over=!b.front&&!beingCrushed(b)&&!arena.falling.some(s=>s.tower===b&&!s.hanging)
  heapSpoil(arena,b,b.front?.dir??b.leaning?.dir??UP,over)
}

// The bays under a block that has come to rest hold it. Their part is over.
function beingCrushed(b){
  if(b.crushing)for(const cell of b.crushing.values())if(!cell.s.hanging)return true
  return false
}

function watchStump(arena,b){
  lower(arena,b,b.front.chain)
  if(!beingCrushed(b)&&arena.time-b.front.time>.5)settleStump(arena,b)
}

// The front has stopped. Dress the break, let go of whatever hangs loose and
// look whether the rest can stand.
function settleStump(arena,b){
  const {chain,dir,source}=b.front
  b.front=null
  lower(arena,b,chain)
  // Every column of the new top storey used to go on. Tear each one off once.
  const top=b.rows.at(-1)
  if(top&&!top.torn){
    top.torn=true
    tornRoof(b)
  }
  arena.changed.add(b)
  review(arena,b,vec(b.x,b.top,b.z),source??vec(b.x+dir.x*20,b.top,b.z+dir.z*20),chain)
}

// Storeys that have been crushed completely no longer belong to the tower.
export function lower(arena,b,chain){
  const N=b.nx*b.nz
  let lost=0
  while(b.rows.length&&b.rows.at(-1).scar===N){
    b.rows.pop()
    lost++
  }
  if(!lost)return
  b.top=b.base+b.rows.length*H
  b.levels=b.rows.length
  arena.score.destroy(b,lost,arena.unpaid?FREE:chain)
  arena.crowd?.occupants?.detach(b,arena.crowd.time)
  arena.changed.add(b)
}
