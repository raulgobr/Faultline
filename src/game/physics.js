import R from '@dimforge/rapier3d-simd-compat'
import { vec, quat, ID, H, EDGE, MAT, SHOT_OUT, toVec, clamp } from './common.js'
import { Walker } from './walker.js'
import { roofFeature } from './roof-support.js'
import { deckCell } from './bridge-model.js'
import { stepWorld, dropBody } from './solver.js'
import { LateColliders } from './late-colliders.js'
import { LOOSE } from './mounting.js'
import { gatesOf, pierced, slabPieces } from './openings.js'
import { emptyFrame } from './window-holes.js'
import {gravity} from './gravity.js'
import {CENTRAL,LANDS,OUTER_ROADS,WATER,onLand,limitToLand,limitToWorld} from './world.js'
import {inCountry,skyLift} from './terrain-contact.js'
import {CountrySolid} from './footing-solid.js'
import {settle} from './footing-walk.js'

// Metres, seconds and metric tonnes. An impulse of 1 moves a 1 t body by
// 1 m/s. A separate layer keeps tiny chips from locking up large piles.
const WORLD=1, SOLID=2, RUBBLE=4, PLAYER=8, FALLING=16, HELD=32, CHIP=64, LIGHT=128
const groups=(type,mask=0xffff)=>(type<<16)|mask
// Pieces up to this mass lie through each other, but on everything heavier.
const light=.3
const box = s => R.ColliderDesc.cuboid(s.x*.5,s.y*.5,s.z*.5)
export const stepSize=1/60
export {gravity}
// Surfaces closer than this after a step have been in contact during it.
const contactGap=.02
// Metres a second at which light rubble moves aside for the player.
const SHOVE=3.5
// Cars this close to the player keep a body to lean on, stand on or run into.
const walkReach=6
let initialized

export function massOf(obj) {
  if(obj.mass)return obj.mass
  const {s,kind}=obj
  const volume=s.x*s.y*s.z
  switch(kind) {
    case 'tanker':return 13.4
    case 'suv':return 2.04
    case 'cab':return 1.66
    case 'car':return 1.48
    case 'desk':return .052
    case 'chair':return .014
    case 'lamp':return .164
    case 'bin':return .042
    case 'tree':return volume*.29
    case 'sculpture':return 3.8
    case 'section':return clamp(volume*.14,5,120)
    default: {
      const mat=obj.parts?.[0]?.mat
      const window=mat===MAT.GLASS||mat>=MAT.FACADE&&mat<MAT.ROOF
      // The glass collider includes its hollow aluminium frame, and the
      // envelope of a rubble cluster includes voids between the fragments.
      return clamp(volume*(window?.19:obj.parts?.length>3?.48:1.55),.008,28)
    }
  }
}

// Debris and falling blocks come and go by the dozen during a collapse. The
// next step brings them into the queries, which is soon enough for a ray.
const passing=obj=>obj.rubble||obj.kind==='falling'

function collisionGroups(obj) {
  if(obj.kind==='falling')return groups(obj.hanging?FALLING|SOLID:FALLING,WORLD|SOLID|RUBBLE|LIGHT|HELD)
  if(!obj.rubble)return groups(SOLID)
  // What a block sheds is on its way out from under it. A guided body would
  // squeeze it through the nearest wall. Blocks at rest are solid again.
  // Whole floor slabs also pass each other in the air. They break on landing,
  // and the pieces then stack up like any other rubble.
  const mask=0xffff&~(obj.crushed?FALLING:0)&~(obj.crushed&&obj.kind==='section'?RUBBLE|LIGHT:0)
  if(obj.mass<.05)return groups(CHIP,WORLD|SOLID|RUBBLE|HELD)
  return obj.mass<light?groups(LIGHT,mask&~(CHIP|LIGHT)):groups(RUBBLE,mask)
}

// Project the half extents of an oriented box onto a world-space axis.
export function halfExtent(s,q,axis) {
  const local=axis.clone().applyQuaternion(q.clone().invert())
  return .5*(Math.abs(local.x)*s.x+Math.abs(local.y)*s.y+Math.abs(local.z)*s.z)
}

// One mesh replaces hundreds of static Rapier objects. Each box occupies 12
// consecutive triangles so ray features still identify the exact struck part.
const triangles=[0,4,6,0,6,2, 1,3,7,1,7,5, 0,1,5,0,5,4,
  2,6,7,2,7,3, 0,2,3,0,3,1, 4,5,7,4,7,6]
// Every shell numbers its corners alike, so all of them read one long list.
let boxes=new Uint32Array(0)
function corners(count){
  if(boxes.length<count*36){
    boxes=new Uint32Array(Math.max(256,count*2)*36)
    for(let i=0;i<boxes.length;i++)boxes[i]=triangles[i%36]+Math.floor(i/36)*8
  }
  return boxes.subarray(0,count*36)
}
// How far a mesh reaches from its own origin.
function extent(vertices){
  let most=0
  for(let i=0;i<vertices.length;i+=3)most=Math.max(most,vertices[i]**2+vertices[i+1]**2+vertices[i+2]**2)
  return Math.sqrt(most)
}
// All of them are written into the same long list. The solver keeps a copy of its
// own, so a collider must not hold on to this one, see createShell().
let points=new Float32Array(0)
function shell(parts){
  const size=parts.length*24
  if(points.length<size)points=new Float32Array(size*2)
  const vertices=points.subarray(0,size)
  for(let i=0,at=0;i<parts.length;i++){
    const {p,q,s}=parts[i].geometry || parts[i].part,{x:a,y:b,z:c,w}=q
    for(let n=0;n<8;n++,at+=3){
      const x=(n&1?.5:-.5)*s.x,y=(n&2?.5:-.5)*s.y,z=(n&4?.5:-.5)*s.z
      const u=2*(b*z-c*y),v=2*(c*x-a*z),t=2*(a*y-b*x)
      vertices[at]=x+w*u+b*t-c*v+p.x
      vertices[at+1]=y+w*v+c*u-a*t+p.y
      vertices[at+2]=z+w*t+a*v-b*u+p.z
    }
  }
  return R.ColliderDesc.trimesh(vertices,corners(parts.length)).setFriction(.79).setCollisionGroups(groups(WORLD))
}

// Uprights with the same footprint form one column of a tower. A footprint
// never changes, so its number is looked up once and stays with the part.
// Copies of a part inherit the record, which then belongs to somebody else.
function upright(b,row,tile,part){
  const own=part.upright
  if(own&&own.part===part&&own.tile===tile&&own.row===row)return own
  return part.upright={row,tile,part,column:part.s.y===H&&!part.q.x&&!part.q.z?columnOf(b,part):-1}
}
// Six numbers tell a footprint from the others. Their sum finds the few that it
// has to be compared with: a city has a hundred thousand uprights to look up.
function columnOf(b,{p,s,q}){
  const columns=b.columns??={count:0,found:new Map()},key=p.x+p.z*3.7+s.x*11.3+s.z*17.9+q.y*23.1+q.w*29.7
  let list=columns.found.get(key)
  if(!list)columns.found.set(key,list=[])
  for(const a of list)if(a.x===p.x&&a.z===p.z&&a.w===s.x&&a.d===s.z&&a.sin===q.y&&a.cos===q.w)return a.column
  list.push({x:p.x,z:p.z,w:s.x,d:s.z,sin:q.y,cos:q.w,column:columns.count})
  return columns.count++
}

// Find the member under a point on a tower's mesh. Rays report no usable
// triangle index in this solver release, and the boxes are known exactly.
const local=vec(), turn=quat()
function partAt(data,p){
  if(!data.storeys){
    data.storeys=new Map()
    for(const item of data.mesh){
      const {p:c,s,q}=item.geometry||item.part
      const rise=Math.abs(q.x)+Math.abs(q.z)<.001?s.y*.5:s.length()*.5
      for(let f=Math.floor((c.y-rise-.05)/H);f<=Math.floor((c.y+rise+.05)/H);f++){
        if(!data.storeys.has(f))data.storeys.set(f,[])
        data.storeys.get(f).push(item)
      }
    }
  }
  let best,least=Infinity
  for(const item of data.storeys.get(Math.floor(p.y/H))??data.mesh){
    const {p:c,s,q}=item.geometry||item.part
    local.subVectors(p,c).applyQuaternion(turn.copy(q).invert())
    const x=Math.abs(local.x)-s.x*.5,y=Math.abs(local.y)-s.y*.5,z=Math.abs(local.z)-s.z*.5
    // Zero on the surface. A buried overlap is further from its own skin.
    const outside=Math.max(x,y,z)
    const gap=outside>0?Math.hypot(Math.max(x,0),Math.max(y,0),Math.max(z,0)):-outside
    if(gap<least){least=gap;best=item}
  }
  return best
}

export class Physics {
  static async ready(){await (initialized ??= R.init())}
  constructor(){
    const scene=this.scene=new R.World({x:0,y:-gravity,z:0})
    scene.timestep=stepSize
    this.events=new R.EventQueue(true)
    this.targets=new Map()
    this.features=new Map()
    // Only structural debris sliding on a tower needs persistent contacts.
    // Other collision pairs continue through the ordinary start-event path.
    this.wallPairs=new Map()
    this.freshSteps=[]
    this.opened=[]
    this.dirty=false      // something that the queries know has moved
    this.late=new LateColliders()
    this.steps=0
    this.driven=null      // the vehicle that the player sits in, see pilot.js
    this.mounting=null    // what will become solid while the game runs, see mounting.js
    // Keep an untouched district as one cuboid. On its first impact
    // Craters takes over the slab and preserves the other coastlines.
    this.landColliders=new Map([[CENTRAL,this.solid(vec(0,-2,0),vec(EDGE*2,4,EDGE*2),{kind:'ground'})]])
    this.probe=scene.createCollider(R.ColliderDesc.capsule(.54,.36).setCollisionGroups(groups(PLAYER,0)))
    const land=this.landColliders
    this.walker=new Walker(scene,groups(WORLD,WORLD|SOLID|RUBBLE|LIGHT|FALLING),this.probe,
      c=>{for(const slab of land.values())if(slab===c)return true;return !!this.country?.has(c)})
  }
  expandHarbor(){
    if(this.harbor)return
    this.harbor=true
    for(const coast of LANDS){
      if(coast===CENTRAL)continue
      const {left,right,top,bottom}=coast
      const c=this.solid(vec((left+right)*.5,-2,(top+bottom)*.5),vec(right-left,4,bottom-top),{kind:'ground'})
      this.landColliders.set(coast,c)
    }
    this.country=new CountrySolid(this,groups(WORLD))
    // A wreck on the way into the city needs a floor as well.
    for(const {left,right,top,bottom} of OUTER_ROADS)
      this.solid(vec((left+right)*.5,-2,(top+bottom)*.5),vec(right-left,4,bottom-top),{kind:'ground'})
  }
  solid(p,s,owner,q=ID){
    const c=this.scene.createCollider(box(s).setTranslation(p.x,p.y,p.z).setRotation(q)
      .setFriction(.79).setCollisionGroups(groups(WORLD)))
    this.targets.set(c.handle,owner)
    this.late.add([c],p.x,p.y,p.z,s.length()*.5)
    return c
  }
  groundMesh(vertices,indices,owner){
    const shape=R.ColliderDesc.trimesh(vertices,indices).setFriction(.79).setCollisionGroups(groups(WORLD))
    const c=this.scene.createCollider(shape)
    this.targets.set(c.handle,owner)
    this.late.addMesh(c,vertices)
    return c
  }
  mountBridge(u){
    if(u.collider)this.remove(u)
    if(!u.hulls.length||u.structure&&this.mounting?.take('member',u))return
    // Keep the hundreds of resting bridge members outside simulation
    // islands. Only a visibly moving member needs a rigid body.
    u.colliders=u.hulls.map(h=>{
      const p=h.p.clone().applyQuaternion(u.q).add(u.p)
      return this.solid(p,h.s,u,u.q.clone().multiply(h.q))
    })
    u.collider=u.colliders[0]
  }
  terrace(ruin,step){
    // Independent thin boxes let Rapier's character controller test the
    // next tread without striking the vertical side of the entire heap.
    const c=this.solid(step.p,step.s,ruin)
    ruin.colliders??=[]
    ruin.colliders.push(c)
    ruin.collider??=c
    this.freshSteps.push(step)
  }
  createShell(desc,body){
    const c=this.scene.createCollider(desc,body)
    c.clearShapeCache()
    return c
  }
  // Inner walls, stairs or furniture of an open tower: one more mesh, whose
  // members name the bay that carries them.
  // Bodies pass through what is `loose`, shots and the grab do not.
  annex(b,items,loose=false){
    const desc=shell(items)
    if(loose)desc.setCollisionGroups(groups(CHIP,WORLD))
    const c=this.createShell(desc)
    this.targets.set(c.handle,b)
    this.features.set(c.handle,{mesh:items,storeys:null})
    this.late.addMesh(c,desc.shape.vertices)
    return c
  }
  // Falling blocks and debris go through a player who rides down with them.
  pass(loose){
    this.walker.groups=groups(WORLD,loose?WORLD|SOLID:WORLD|SOLID|RUBBLE|LIGHT|FALLING)
  }
  release(c){
    this.targets.delete(c.handle)
    this.features.delete(c.handle)
    this.scene.removeCollider(c,true)
    this.late.drop(c)
  }
  // Keep the tower hollow. Consecutive panes and uprights share a collider
  // until one is broken. Retain the original tile for each floor, so aiming
  // at a protruding rib removes its support, even outside the floor footprint.
  // With `passages` only floors, entrances and roof are made again: a tower
  // that opens to a visitor keeps the big mesh of its front.
  rebuild(b,passages=false) {
    const old=b.shapeCache || new Map()
    if(!b.shapeCache)passages=false
    const cache=b.shapeCache=new Map()
    if(passages)for(const [key,c] of old)if(key.startsWith('facade:')){old.delete(key);cache.set(key,c)}
    const mesh=(key,parts)=>{
      if(!parts.length)return
      let c=old.get(key)
      if(!c)c=this.annex(b,parts)
      old.delete(key)
      cache.set(key,c)
    }
    // The bays of the street doors share a mesh with the floors. A tower that
    // opens needs new floors anyway, and the big mesh of its front can stay.
    const uprights=[], order=[], facade=[], slabs=[], gates=b.rows.length?gatesOf(b):null
    const level=(row,geometry)=>{
      const pieces=pierced(b,row)&&slabPieces(geometry,b.well)
      if(pieces)for(const piece of pieces)slabs.push({row,geometry:piece})
      else slabs.push(geometry===row.slab?{part:row.slab,row}:{row,geometry})
    }

    const column=(row,tile,part)=>{
      const data=upright(b,row,tile,part),at=data.column
      if(at<0||Math.abs(part.p.y-tile.p.y)>.001){
        facade.push(data)
        return
      }
      let run=uprights[at]
      if(!run||run.at(-1).row.f+1!==row.f){
        if(run)finish(run)
        else order.push(at)
        uprights[at]=run=[]
      }
      run.push(data)
    }
    const finish=run=>{
      const {part}=run[0],{p,s,q}=part
      facade.push({run,geometry:{p:vec(p.x,p.y+H*(run.length-1)*.5,p.z),
        s:vec(s.x,H*run.length,s.z),q}})
    }
    for(const row of b.rows){
      if(!passages||row.f===0)for(const tile of row.tiles)if(tile.alive){
        const gate=row.f===0&&gates.has(tile)
        for(const part of tile.parts)if(!part.cosmetic&&!part.splinter){
          if(part.solids)for(const geometry of part.solids)slabs.push({row,tile,part,geometry})
          else if(gate)slabs.push({row,tile,part})
          else if(passages)continue
          // Whoever shoots the glass out of a window can climb through it.
          else if(part.glassEdge===SHOT_OUT)for(const geometry of emptyFrame(part,b,row.f))facade.push({row,tile,part,geometry})
          else column(row,tile,part)
        }
      }
      if(!row.scar){
        level(row,row.slab)
        continue
      }
      // Only a breached storey needs individual runs of intact slab.
      for(let i=0;i<b.nx;i++)for(let j=0;j<b.nz;){
        const first=row.tiles[i*b.nz+j]
        if(!first.alive){j++;continue}
        const begin=j
        while(j<b.nz && row.tiles[i*b.nz+j].alive)j++
        const p=first.slab.p.clone()
        p.z+=b.dz*(j-begin-1)*.5
        level(row,{p,s:vec(b.dx,.27,b.dz*(j-begin)),q:ID})
      }
    }
    for(const at of order)finish(uprights[at])
    // Keep floor runs in their own mesh. A breached tower still contributes
    // at most three broad-phase entries, while feature() resolves each tile.
    const damage=b.rows.map(r=>r.scar).join(',')
    if(!passages)mesh('facade:'+damage+':'+facade.length+':'+(b.boreRevision||0),facade)
    mesh('slabs:'+damage+':'+slabs.length+':'+(b.gateRevision||0)+':'+(b.rows[0]?.pitted?b.boreRevision||0:0),slabs)
    // The spire beacon and metal collars extend past their supporting
    // shafts. Include their exposed lips when aiming at the skyline.
    const roof=b.crown.filter(part=>!part.cosmetic||b.landmark&&part.mat===MAT.GLOW&&
      (part.shape==='ball'||part.shape==='drum')).map(part=>({part,roof:true}))
    mesh('roof:'+roof.length+':'+(b.roofRevision||0),roof)
    for(const c of old.values())this.release(c)
    b.colliders=[...cache.values()]
    b.dirty=false
  }
  feature(handle,p,face=null) {
    const owner=this.targets.get(handle)
    // Which container of a column it was, see areas/docks-stacks.js.
    if(owner?.tiers)owner.touch=p.y
    if(owner?.kind==='bridge'&&owner.role==='deck'&&owner.standing){
      const point=p.clone().sub(owner.p).applyQuaternion(owner.q.clone().invert())
      return {tile:deckCell(owner,point)}
    }
    let data=this.features.get(handle)
    if(data?.mesh)data=face===null?partAt(data,p):data.mesh[Math.floor(face/12)%data.mesh.length]
    if(!data)return
    if(data.roof)return roofFeature(this.targets.get(handle),data.part,p)
    if(data.run){
      const first=data.run[0]
      const f=Math.floor((p.y-first.part.p.y)/H+.5)
      return data.run[clamp(f,0,data.run.length-1)]
    }
    if(!data.row || data.tile)return data
    const b=this.targets.get(handle)
    const i=clamp(Math.floor((p.x-b.x+b.w*.5)/b.dx),0,b.nx-1)
    const j=clamp(Math.floor((p.z-b.z+b.d*.5)/b.dz),0,b.nz-1)
    const tile=data.row.tiles[i*b.nz+j]
    return {row:data.row,tile,part:tile.slab}
  }
  mount(obj) {
    if(obj.kind==='lamp'){
      // Include crossbars, lamp heads, housings and poles. The signal lenses
      // sit flush with the housings, so they need no overlapping volumes.
      obj.hulls=obj.parts.filter(a=>!a.whole&&(a.s.y>.11||a.s.x>1||a.s.z>1))
    }
    if(!obj.hulls){
      obj.collider=this.solid(obj.p,obj.s,obj,obj.q)
      return
    }
    // A fixed lamp has a single mesh instead of one broad-phase entry for
    // every pole, arm and housing. On release attach() uses the original
    // component hulls to recover their mass and angular inertia.
    const {x,y,z}=obj.p
    const desc=shell(obj.hulls.map(part=>({part}))).setTranslation(x,y,z).setRotation(obj.q)
    obj.collider=this.createShell(desc)
    this.targets.set(obj.collider.handle,obj)
    this.late.add([obj.collider],x,y,z,extent(desc.shape.vertices))
  }
  attach(obj,kinematic=false){
    const {p,q,s}=obj
    // Whatever moves by itself from now on needs something to land on.
    if(!kinematic||obj.kind==='falling')this.mounting?.reach(p,LOOSE+s.length()*.5)
    obj.q=q.clone()
    obj.mass=massOf(obj)
    const desc=kinematic ? R.RigidBodyDesc.kinematicPositionBased():R.RigidBodyDesc.dynamic()
    desc.setTranslation(p.x,p.y,p.z).setRotation(q)
    if(!kinematic)desc.setAngularDamping(.72).setLinearDamping(obj.mass<.06?.23:.052)
    const body=obj.body=this.scene.createRigidBody(desc)
    // Guided responders and falling towers are both kinematic. Enable their
    // contacts on the falling body only, leaving normal traffic inexpensive.
    const types=R.ActiveCollisionTypes.DEFAULT | (obj.kind==='falling'?R.ActiveCollisionTypes.KINEMATIC_KINEMATIC:0)
    if(kinematic && obj.vehicle && obj.hulls){
      // A guided car only needs one query shape. Keep its exact contours,
      // including wheel gaps, and switch to compound solids on first impact.
      const skin=shell(obj.hulls.map(part=>({part}))).setMass(obj.mass)
        .setCollisionGroups(collisionGroups(obj)).setActiveEvents(R.ActiveEvents.COLLISION_EVENTS)
      obj.collider=this.createShell(skin,body)
      obj.colliders=[obj.collider]
      this.targets.set(obj.collider.handle,obj)
      this.late.add(obj.colliders,p.x,p.y,p.z,extent(skin.shape.vertices))
      return body
    }
    const hulls=obj.hulls || [{p:vec(),q:ID,s}]
    const weights=hulls.map(a=>a.weight||a.s.x*a.s.y*a.s.z)
    const total=weights.reduce((a,b)=>a+b,0)
    obj.colliders=hulls.map((a,i)=>{
      // A trunk has to roll, which no box does. Its axis is y.
      const c=this.scene.createCollider((a.barrel?R.ColliderDesc.cylinder(a.s.y*.5,a.s.x*.5):box(a.s)).setTranslation(a.p.x,a.p.y,a.p.z).setRotation(a.q)
        .setActiveCollisionTypes(types).setCollisionGroups(collisionGroups(obj)).setMass(obj.mass*weights[i]/total)
        .setRestitution(obj.vehicle?.09:obj.masonry?.025:.125).setFriction(obj.vehicle?.64:.81)
        .setActiveEvents(R.ActiveEvents.COLLISION_EVENTS),body)
      this.targets.set(c.handle,obj)
      return c
    })
    obj.collider=obj.colliders[0]
    if(!passing(obj))this.late.add(obj.colliders,p.x,p.y,p.z,Math.max(...hulls.map(a=>a.p.length()+a.s.length()*.5)))
    return body
  }
  reshape(obj){
    obj.hulls.forEach(({p,s},i)=>{
      const c=obj.colliders[i]
      c.setHalfExtents(s.clone().multiplyScalar(.5))
      c.setTranslationWrtParent(p)
    })
    obj.body.recomputeMassPropertiesFromColliders()
    this.dirty=true
  }
  // Read persistent axle manifolds from the last solver step. New contact
  // events alone miss loaded tyres riding a long kerb or rubble terrace.
  wheelSupport(car){
    const tire=car.tireSupport??={normal:vec(),load:0,adjacent:[],up:vec()}
    const {normal,adjacent,up}=tire
    up.set(0,1,0).applyQuaternion(car.q)
    if(up.y<.45)return null
    normal.set(0,0,0)
    tire.load=0
    const narrow=this.scene.narrowPhase
    for(let i=0;i<car.hulls.length;i++){
      if(!car.hulls[i].axle)continue
      const handle=car.colliders[i].handle
      adjacent.length=0
      narrow.contactPairsWith(handle,h=>adjacent.push(h))
      for(const h of adjacent)narrow.contactPair(handle,h,this.scene.bodies,(m,flipped)=>{
        if(!m.numSolverContacts())return
        let load=0
        for(let k=0;k<m.numContacts();k++)load+=m.contactImpulse(k)
        if(load<1e-6)return
        const n=m.normal(),sign=flipped?1:-1
        if(sign*n.y<.38||sign*up.dot(n)<.6)return
        normal.addScaledVector(n,sign*load)
        tire.load+=load
      })
    }
    if(!tire.load)return null
    normal.normalize()
    return tire
  }
  shedMass(obj,mass) {
    const ratio=(obj.mass-mass)/obj.mass
    for(const c of obj.colliders)c.setMass(c.mass()*ratio)
    obj.mass-=mass
    obj.body.recomputeMassPropertiesFromColliders()
  }
  awaken(obj){
    if(!obj.body){
      for(const c of obj.colliders||[obj.collider])this.release(c)
      this.attach(obj)
    }else if(obj.body.isKinematic()){
      const velocity=obj.vehicle?vec(0,0,-obj.velocity).applyQuaternion(obj.q):obj.body.linvel()
      // A late fracture can release a car already riding down a moving
      // panel. Carry its measured descent across the change of body type.
      // Discontinuous drops are loss of support, not a downward impulse.
      if(obj.vehicle&&(obj.span||obj.deck)&&obj.bridge?.moving?.size){
        const descent=obj.body.linvel().y
        if(descent<velocity.y&&descent> -4.5)velocity.y=descent
      }
      // Reinsert the compound body so a moving guide joins a dynamic
      // solver island immediately, including tanks and aircraft wrecks.
      if(obj.hulls){
        this.remove(obj)
        this.attach(obj)
      }else obj.body.setBodyType(R.RigidBodyType.Dynamic,true)
      obj.body.setAngularDamping(.49)
      obj.body.setLinearDamping(.045)
      obj.body.setLinvel(velocity,true)
      if(obj.vehicle&&obj.turn){
        const {travel,left,radius}=obj.turn
        if(travel)obj.body.setAngvel(vec(0,(left?1:-1)*obj.velocity/radius,0),true)
        obj.turn=obj.v=null
      }
    }
    obj.active=true
  }
  // A severed block changes sides when it comes to rest or starts to move.
  regroup(obj){
    for(const c of obj.colliders??[])c.setCollisionGroups(collisionGroups(obj))
  }
  hold(obj,on){
    const mask=on ? groups(HELD,WORLD|SOLID|RUBBLE|LIGHT|FALLING) : collisionGroups(obj)
    for(const c of obj.colliders)c.setCollisionGroups(mask)
    obj.body.setGravityScale(on?0:1,true)
    obj.body.enableCcd(true)
  }
  remove(obj){
    if(!obj.collider)return this.mounting?.drop(obj)
    if(obj.kind==='ruin'&&this.freshSteps.length){
      this.freshSteps=this.freshSteps.filter(step=>!obj.steps.includes(step))
    }
    if(obj.body){
      for(const c of obj.colliders){
        this.targets.delete(c.handle)
        this.wallPairs.delete(c.handle)
        this.late.drop(c)
      }
      dropBody(this.scene,obj.body)
    }else for(const c of obj.colliders||[obj.collider])this.release(c)
    obj.collider=obj.colliders=obj.body=null
  }
  // Queries share the solver's broad phase, which only a step refreshes. A
  // step of zero length inserts new colliders without moving any body. Keep
  // the contacts it opens for the next real step to report. Rays do without:
  // this is for those who look for shapes, see late-colliders.js.
  sync(){
    if(!this.dirty&&!this.late.count)return
    this.dirty=false
    this.late.clear()
    this.scene.timestep=0
    this.steps++
    stepWorld(this.scene,this.events,this.hooks)
    this.scene.timestep=stepSize
    this.events.drainCollisionEvents((a,b,started)=>this.opened.push([a,b,started]))
  }
  first(origin,dir,max,mask,skip,filter,rough=false){
    if(!rough){
      this.mounting?.ray(origin,dir,max)
      this.stones?.ray(origin,dir,max)   // boulders, see country-cover-solid.js
    }
    if(!rough&&(this.dirty||this.late.crowded))this.sync()
    const ray=new R.Ray(origin,dir)
    const hit=this.scene.castRayAndGetNormal(ray,max,true,undefined,mask,skip?.collider,skip?.body,filter)
    return rough||!this.late.count?hit:this.late.nearer(ray,hit,max,mask,skip,filter)
  }
  // `rough` accepts a wall that was meshed again a moment ago being missed.
  // Rays start inside the vehicle that the player drives, and never end at it.
  ray(origin,dir,max=400,skip=null,includeDebris=false,rough=false) {
    const {driven}=this
    if(driven)skip??=driven
    if(driven&&skip!==driven)this.others??=c=>this.targets.get(c.handle)!==this.driven
    const hit=this.first(origin,dir,max,groups(WORLD,WORLD|SOLID|FALLING|(includeDebris?RUBBLE|LIGHT|CHIP:0)),skip,
      driven&&skip!==driven?this.others:undefined,rough)
    const car=this.guides?.cast(origin,dir,hit?.timeOfImpact??max,skip)
    const trunk=this.woods?.cast(origin,dir,car?.dist??hit?.timeOfImpact??max)
    if(trunk||car)return trunk??car
    if(!hit)return null
    const p=origin.clone().addScaledVector(dir,hit.timeOfImpact)
    const handle=hit.collider.handle
    return {p,normal:toVec(hit.normal),dist:hit.timeOfImpact,obj:this.targets.get(handle),...this.feature(handle,p)}
  }
  // Hostile sight and projectiles share the same cover. A held vehicle or
  // loose slab can screen the player. A shower of chips cannot blind a crew.
  responseRay(origin,dir,max,skip=null){
    this.coverFilter??=collider=>{
      const a=this.targets.get(collider.handle)
      if(!a?.rubble)return true
      const s=a.s
      return a.mass>=.1&&Math.max(s.x*s.y,s.x*s.z,s.y*s.z)>=.64
    }
    const hit=this.first(origin,dir,max,groups(WORLD,WORLD|SOLID|FALLING|RUBBLE|LIGHT|HELD),skip,this.coverFilter)
    const car=this.guides?.cast(origin,dir,hit?.timeOfImpact??max,skip)
    const trunk=this.woods?.cast(origin,dir,car?.dist??hit?.timeOfImpact??max)
    if(trunk||car)return trunk??car
    if(!hit)return null
    return {p:origin.clone().addScaledVector(dir,hit.timeOfImpact),normal:toVec(hit.normal),
      dist:hit.timeOfImpact,obj:this.targets.get(hit.collider.handle)}
  }
  launchBlocked(obj,dir,range){
    this.guides?.near(obj.p,range+obj.s.length()*.5)
    this.mounting?.ray(obj.p,dir,range,obj.s.length()*.5)
    this.sync()
    const mask=groups(WORLD,WORLD|SOLID|RUBBLE|LIGHT|FALLING)
    for(const c of obj.colliders){
      if(this.scene.castShape(c.translation(),c.rotation(),dir,c.shape,0,range,false,
        undefined,mask,undefined,obj.body))return true
    }
    return false
  }
  // `hug` keeps the feet of somebody who walks on a slope that falls away.
  move(eye,delta,hug=false){
    // Whoever jumps out of an aircraft may be higher up than anybody can fly.
    const reach=walkReach+delta.length(),highest=Math.max(232+skyLift(eye.z),eye.y)
    this.guides?.near(eye,reach)
    this.woods?.near(eye,reach)
    this.stones?.near(eye,reach)
    // A new wall across the city is nothing to walk into.
    if(this.dirty||this.late.near(eye,reach))this.sync()
    // A terrace can form under a stationary player between movement ticks.
    // Lift just the feet that it displaced, leaving ordinary ascent to
    // Rapier's autostep and a flying player completely unaffected.
    for(const {p,s} of this.freshSteps){
      const feet=eye.y-1.64
      if(feet<p.y-s.y*.5-.05||feet>p.y+s.y*.5)continue
      if(Math.abs(eye.x-p.x)<s.x*.5 && Math.abs(eye.z-p.z)<s.z*.5)
        eye.y=p.y+s.y*.5+1.68
    }
    this.freshSteps.length=0
    const at=vec(eye.x,eye.y-.74,eye.z)
    // Indoors a walker keeps his feet on the stairs on the way down.
    const standing=this.walker.move(at,delta,this.walking,this.indoors&&this.walking&&delta.y<=0)
    if(this.walker.touched.length)this.shoulder(at,delta)
    eye.set(at.x,at.y+.74,at.z)
    if(this.harbor)limitToWorld(eye,1)
    else limitToLand(eye,CENTRAL,1)
    if(this.country&&inCountry(eye.x,eye.z)){
      eye.y=Math.min(eye.y,highest)
      return this.walking=settle(this,eye,delta,hug,standing)
    }
    const solid=!this.harbor||onLand(eye.x,eye.z)
    const ground=solid?this.craters?.heightAt(eye.x,eye.z)??0:WATER
    eye.y=clamp(eye.y,ground+1.67,highest)
    return this.walking=standing||solid&&eye.y<=ground+1.68
  }
  // Light rubble in the way of the player gives way, such as the panel that
  // stands in the hole it was broken out of.
  shoulder({x,y,z},delta){
    const pace=Math.min(SHOVE,Math.hypot(delta.x,delta.z)/stepSize)
    for(const {collider,normal} of this.walker.touched){
      const obj=this.targets.get(collider.handle),body=obj?.rubble&&obj!==this.held&&collider.parent()
      if(!body||(normal.x*delta.x+normal.z*delta.z)>=0)continue
      const v=body.linvel(),missing=pace+v.x*normal.x+v.z*normal.z
      if(missing<=0)continue
      const push=missing*obj.mass
      body.applyImpulseAtPoint({x:-normal.x*push,y:0,z:-normal.z*push},{x,y:y+.3,z},true)
    }
  }
  // World position of a manifold. The solver stops a fast body at the surface
  // and can part the two shapes before the step ends. Such a hit has no
  // solver contacts left, so take its points from the shapes that touched.
  contactPoint(manifold,first){
    const solved=manifold.numSolverContacts(),count=solved||manifold.numContacts()
    if(!count)return null
    const point=vec(),sum=vec()
    if(solved){
      for(let i=0;i<solved;i++)sum.add(manifold.solverContactPoint(i))
      return sum.divideScalar(solved)
    }
    const body=this.scene.getCollider(first)
    let touching=0
    for(let i=0;i<count;i++){
      if(manifold.contactDist(i)>contactGap)continue
      sum.add(point.copy(manifold.localContactPoint1(i)))
      touching++
    }
    if(!touching)return null
    return sum.divideScalar(touching).applyQuaternion(body.rotation()).add(body.translation())
  }
  step() {
    this.steps++
    stepWorld(this.scene,this.events,this.hooks)
    this.dirty=false
    this.late.clear()
    const contacts=[]
    const read=(a,b,first,second,patch=null,ongoing=false)=>{
      // Read the contact patch before mutating the scene. The reported normal
      // points out of the second surface, toward the first body.
      this.scene.narrowPhase.contactPair(a,b,this.scene.bodies,(manifold,flipped)=>{
        const point=this.contactPoint(manifold,flipped?b:a)
        if(!point)return
        const normal=toVec(manifold.normal()).multiplyScalar(flipped?1:-1)
        let impulse=0
        for(let i=0;i<manifold.numContacts();i++)impulse+=manifold.contactImpulse(i)
        contacts.push([first,second,{point,normal,impulse,patch,ongoing,first:this.feature(a,point,flipped?manifold.subshape2():manifold.subshape1()),
          second:this.feature(b,point,flipped?manifold.subshape1():manifold.subshape2())}])
      })
    }
    const report=(a,b,started)=>{
      const first=this.targets.get(a),second=this.targets.get(b)
      if(!first||!second||first===second)return
      const owner=first.kind==='tower'?second:second.kind==='tower'?first:null
      if(owner?.rubble&&(owner.originTower||owner.masonry||owner.kind==='section')&&
        owner.originTower!==(owner===first?second:first)){
        const [h,k]=owner===first?[a,b]:[b,a]
        let surfaces=this.wallPairs.get(h)
        if(!started){surfaces?.delete(k);return}
        if(!surfaces)this.wallPairs.set(h,surfaces=new Map())
        surfaces.set(k,{tower:owner===first?second:first,tiles:new WeakSet(),fresh:true})
      }else if(started)read(a,b,first,second)
    }
    for(const pair of this.opened)report(...pair)
    this.opened.length=0
    this.events.drainCollisionEvents(report)
    for(const [h,surfaces] of this.wallPairs){
      const obj=this.targets.get(h)
      for(const [k,patch] of surfaces){
        if(!obj||patch.tower!==this.targets.get(k)){surfaces.delete(k);continue}
        if(patch.fresh||obj.speedBefore>3||obj.beforeW&&Math.hypot(obj.beforeW.x,obj.beforeW.y,obj.beforeW.z)>2){
          const before=contacts.length
          read(h,k,obj,patch.tower,patch,!patch.fresh)
          if(contacts.length>before)patch.fresh=false
        }
      }
      if(!surfaces.size)this.wallPairs.delete(h)
    }
    return contacts
  }
  read(obj){
    obj.p.copy(obj.body.translation())
    obj.q.copy(obj.body.rotation())
  }
  dispose(){
    if(!this.scene)return
    this.events.free()
    this.scene.free()
    this.targets.clear()
    this.features.clear()
    this.wallPairs.clear()
    this.freshSteps.length=this.opened.length=0
    this.late.clear()
    this.landColliders.clear()
    this.craters=this.guides=this.woods=this.stones=this.driven=this.mounting=this.country=null
    this.scene=this.events=this.walker=this.probe=null
  }
}
