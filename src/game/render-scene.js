// Instance lists for one frame, prepared on the CPU.
//
// SceneBatches owns a set of batches. A batch (batches.js) is a Map from
// shape name to an instance list {array, count, dirty, dirtyFrom, dirtyTo}
// with sixteen floats per instance. Draw instances 0..count of each list.
//
//   batch          contents                                    rewritten
//   world          towers, street furniture, bridges, ruins    changed owners
//   terrain        ground, roads, fixed parts                  their trim, see
//                                                              ground-cells.js
//   far[i].batch   far shores in one piece, and boats          never
//   sectors.seen   what systems and districts hand in as        marked lists
//                  sectors, see static-sectors.js
//   moving         traffic, crews, people, debris, sections,   every frame
//                  boats that were hit
//   rooms          people in windows, drivers                  when posed
//   ground.shade   contact shade, ground.spill light pools     every frame
//   shadowCity     closed storeys and wreckage of all towers   changed owners
//   nearCity       the same object as shadowCity
//   mounted        fire escapes, columns, railings near by     changed owners
//   shadowObjects  furniture, bridges, ruins, then movers      movers, on cast
//   shadowPiles    solid steps of the ruins, for flash light   grown piles
//
// Uploads. When `dirty` is set, send all of the list if dirtyFrom is -1, else
// instances dirtyFrom to min(dirtyTo, count). Then clear dirty and set both to
// -1. The first `fixed` instances of a list stay from frame to frame.
//
// Static geometry is resident: it is not culled against the view, because
// submitting it costs the card less than choosing it costs the processor. What
// stands several hundred metres away keeps only its large parts, see afar.js, so
// the lists stay as long as they are, however many districts there are.
// The unit of change is an owner (resident-batch.js): one tower, one bridge,
// one ruin, or the furniture, trees or signal lenses of one block. An owner is
// packed again when it is damaged or when its distance crosses a detail band,
// and only its range is sent. Gaps between owners hold zero-sized instances.
// Owners carry `distance` (squared, eye to bounds). arrange() stores the near
// ones first, which keeps overdraw low. Bounds of the chunks:
// towers[i].b {x,z,w,d,base,top}, props.blocks[i] {x,z} 56 m square,
// ruins[i].ruin {p,s}, bridges[i].bridge.units[j] {p,radius}, far[i] {center,radius}.
import {vec,quat,ID,MAT as M} from './common.js'
import {Batch,bodyModel} from './batches.js'
import {ResidentBatch} from './resident-batch.js'
import {StreetProps,treeView,treeLevel,fittings} from './street-props.js'
import {farSectors} from './far-sectors.js'
import {GroundCells} from './ground-cells.js'
import {StaticSectors} from './static-sectors.js'
import {towerModel,towerCasters,mountedCasters} from './tower-parts.js'
import {dressed} from './roof-looks.js'
import {CloseFacades} from './close-facades.js'
import {castStorey} from './window-holes.js'
import {NearRooms} from './room-close.js'
import {PANELS,ROAD,OUTLINE,HULLS} from './movers.js'
import {GroundLight} from './ground-light.js'
import {Sightlines} from './occlusion.js'
import {BLEND_REACH,displayed} from './motion.js'
import {Tracks,TAG} from './tracks.js'
import {ruinParts} from './ruin-model.js'
import {PileQueue} from './pile-queue.js'
import {placeFleet} from './fleet-view.js'
import {solidParts} from './close-ups.js'
import {DentList} from './car-dents.js'
import {furnish} from './cabin-parts.js'
import {placeGear} from './medic-gear.js'
import {Meadow} from './meadow.js'
export {exterior} from './tower-parts.js'

const front=vec(), right=vec(), up=vec(), temp=vec(), tq=quat()
// Metres at low, medium and high detail.
const towerBands=[68,110,165], skylineBands=[114,190,330], afarBands=[420,620,820]
const rubbleNear=[16,40,90], rubbleMid=[54,120,220]
const mountedReach=[77,94,130]
const bodyReach=[52,80,120], roadReach=[102,166,250]
// Casters that stand still cost nothing per frame, so they reach further.
const casterReach=[91,177,260], moverShade=[91,134,177], debrisReach=[115,200,320]
// The wide map covers 261 m to each side. A tower throws its shadow into it from
// four hundred metres further up the sun at most.
const TOWER_SHADE=680
// Close-up models (close-ups.js) stand in for plain shapes this near, in metres
// from the hull of a thing.
export const closeReach=[10,16,24]
// Cars carry their fine trim only inside this distance (see updateCar).
const TRIM=48,CAR_RADIUS=12
// Seconds between two pictures, after which every pile is brought up to date.
const PAUSE=.25
// Frames without a change before a bridge counts as standing still.
const SETTLED=30
// One owner is packed here at a time. put() copies out of it.
const draft=new Batch()
const sq=x=>x*x
const nearFirst=(a,b)=>a.distance-b.distance
const beside=(d,half)=>sq(Math.max(0,Math.abs(d)-half))

export class SceneBatches{
  constructor(){
    this.world=new ResidentBatch()
    this.terrain=new ResidentBatch()
    this.streets=new GroundCells()
    this.moving=new Batch()
    this.dents=new DentList()
    this.rooms=new Batch()
    this.nearRooms=new NearRooms()
    this.ground=new GroundLight()
    this.shadowCity=this.nearCity=new ResidentBatch()
    this.mounted=new ResidentBatch()
    this.shadowPiles=new Batch()
    this.shadowObjects=new ResidentBatch()
    this.sight=new Sightlines()
    this.tracks=new Tracks()
    // People as smooth bodies, see crowd-bones.js. They have a pass of their own.
    this.bodies=null
    this.frame=0
    this.models=new WeakMap()
    this.sections=new WeakMap()
    this.towers=[]
    this.fronts=new CloseFacades()
    this.far=[]
    this.sectors=new StaticSectors()
    this.ruins=[]
    this.piles=new PileQueue(entry=>this.showRuin(entry))
    this.lost=[]
    this.bridges=[]
    this.storeys=new Map()
  }
  // The run is over, and the next one gets a scene of its own.
  release(){
    for(const batch of Object.values(this))if(batch instanceof Batch)batch.drop()
  }
  setup(arena){
    this.streets.setup(arena.city.fixed,this.terrain)
    this.far=farSectors(arena.city)
    this.sectors.gather(arena,this)
    for(const batch of [this.world,this.shadowCity,this.mounted,this.shadowObjects])batch.empty()
    // `near` is the owner of the storeys that are drawn as close-ups.
    this.towers=arena.city.towers.map(b=>({b,lod:-1,cache:null,distance:0,mounted:false,zone:null,near:{distance:0}}))
    this.fronts.reset()
    this.bridges=(arena.bridges||[]).map(bridge=>({bridge,revision:bridge.revision,still:SETTLED,resident:false,casts:false,distance:1e9}))
    this.props=new StreetProps(arena)
    this.meadow=new Meadow(arena.city)
    this.ruins=[]
    this.pilesAt=NaN
    this.storeys.clear()
    this.ruinVersion=this.version=-1
    this.roomVersion=null
    this.arranged=false
  }
  camera(cam){
    this.eye=cam.position
    this.facing=cam.quaternion
    front.set(0,0,-1).applyQuaternion(cam.quaternion)
    right.set(1,0,0).applyQuaternion(cam.quaternion)
    up.set(0,1,0).applyQuaternion(cam.quaternion)
    this.sy=Math.tan(cam.fov*Math.PI/360)
    this.sx=this.sy*cam.aspect
    this.rx=Math.hypot(1,this.sx)
    this.ry=Math.hypot(1,this.sy)
  }
  visible(x,y,z,r){
    const d=x*front.x+y*front.y+z*front.z
    if(d+r<.05)return false
    return Math.abs(x*right.x+y*right.y+z*right.z)<d*this.sx+r*this.rx&&
      Math.abs(x*up.x+y*up.y+z*up.z)<d*this.sy+r*this.ry
  }
  // Whether something at the squared distance d2, with a hull of this radius,
  // deserves its close-up: (scene.closeTo(d2,r)?moving.close:moving).parts(…).
  // `farther` is for what is large and stands free against the sky.
  closeTo(d2,radius=0,farther=1){return d2<sq(this.close*farther+radius)}
  update(arena,cam,quality,castShadows,view){
    this.camera(cam)
    const eye=cam.position,detail=quality==='high'?2:quality==='medium'?1:0
    this.close=closeReach[detail]
    this.detail=detail
    this.streets.place(this.terrain,eye,detail)
    for(const g of this.far)g.visible=this.visible(g.center.x-eye.x,g.center.y-eye.y,g.center.z-eye.z,g.radius)
    this.sectors.update(this,castShadows)
    this.placeStoreys(arena.indoors,eye,detail)
    this.placeTowers(arena,eye,detail)
    this.placeRuins(arena,eye,detail)
    this.placeBridges()
    this.steel=arena.structures
    this.steel?.place(this)
    // What was set loose leaves the resident lists in the frame it moves.
    this.props.track(arena)
    this.props.place(this.world,eye,detail,this.close)
    this.meadow.place(this.world,eye,detail,draft,this.props.still)
    this.world.arrange(nearFirst,!this.arranged)
    this.arranged=true
    if(castShadows)this.castStill(casterReach[detail],detail)
    this.moving.reset()
    arena.indoors?.draw(this.moving,view)
    this.tracks.begin(castShadows)
    this.ground.begin(detail,arena)
    this.lightGround(eye)
    if(arena.skids)this.ground.skids(arena.skids,eye)
    this.placeRooms(arena.crowd?.occupants)
    this.placeSpans(eye,castShadows)
    this.dents.clear()
    this.placeCars(this.props.cars,view,detail,castShadows)
    this.placeOthers(this.props.others,view,detail,castShadows)
    if(arena.response?.missiles)this.placeMissiles(arena.response.missiles,view)
    placeGear(this,arena,view,castShadows)
    placeFleet(this,arena,view,castShadows)
    if(arena.systems)for(const system of arena.systems)system.draw?.(this,view,castShadows)
    if(arena.falling.length)this.sight.update(arena.city.towers,eye)
    for(const body of arena.falling)this.section(displayed(body,view),eye,detail,castShadows,body)
    this.bodies=arena.crowd?.bodies??null
    if(arena.crowd)this.placePeople(arena.crowd,eye,castShadows)
  }
  // A damaged tower gets new visible and shadow geometry. Otherwise a tower
  // changes only when the camera crosses a detail band. The margins keep a
  // moving camera from switching back and forth. The storeys beside him are
  // close-ups and are packed again as he walks, see close-facades.js.
  placeTowers(arena,eye,detail){
    const edited=this.version!==arena.revision
    this.version=arena.revision
    this.fronts.begin(eye,detail)
    for(const entry of this.towers){
      const b=entry.b
      if(entry.gates!==b.gateRevision){entry.gates=b.gateRevision;entry.stale=true;entry.fronts=null}
      if(edited&&(entry.cache!==b.shapeCache||entry.paint!==b.paint)){
        entry.cache=b.shapeCache
        entry.paint=b.paint
        entry.stale=true
        entry.mounted=null
        entry.recast=true
        entry.fronts=null
      }
      const d=entry.near.distance=entry.distance=beside(b.x-eye.x,b.w*.5)+beside(b.z-eye.z,b.d*.5)+sq(Math.max(0,eye.y-b.top))
      const near=b.rows.length?towerBands:rubbleNear,mid=b.rows.length?skylineBands:rubbleMid
      const lod=d<sq(near[detail]+(entry.lod===0?6:0))?0:d<sq(mid[detail]+(entry.lod===1?9:0))?1:d<sq(afarBands[detail]+(entry.lod===2?25:0))?2:3
      const shift=lod!==entry.lod
      entry.lod=lod
      const turn=this.fronts.turn(entry,eye)
      if(entry.stale||shift||turn)this.showTower(entry,eye,entry.stale||shift)
      const casts=d<sq(TOWER_SHADE+(entry.casts?25:0))
      if(entry.recast||casts!==entry.casts){
        entry.recast=false
        entry.casts=casts
        this.shadowCity.put(entry,casts?towerCasters(draft.reset(),b,this.storeys.keys(),entry.zone,entry.sides):null)
      }
      const mounted=d<sq(mountedReach[detail]+(entry.mounted?9:0))
      if(mounted!==entry.mounted){
        entry.mounted=mounted
        this.mounted.put(entry,mounted?mountedCasters(draft.reset(),b):null)
      }
    }
  }
  // The storeys in the zone and the rest of the tower are packed apart. Both in
  // the same picture when a storey goes from one to the other.
  showTower(entry,eye,whole){
    const {b,zone}=entry
    if(whole||zone?.from!==entry.next?.from||zone?.to!==entry.next?.to){
      entry.stale=false
      entry.zone=entry.next
      this.world.put(entry,towerModel(draft.reset(),b,entry.lod,entry.zone))
    }
    if(!entry.zone&&!zone)return
    this.world.put(entry.near,entry.zone?this.fronts.pack(draft.reset(),entry,eye):null)
    entry.recast=true
  }
  // Walls, stairs and furniture of the storeys that are open to the player.
  placeStoreys(indoors,eye,detail){
    if(!indoors||!indoors.storeys.size&&!this.storeys.size)return
    for(const storey of this.storeys.keys())if(!indoors.storeys.has(storey)){
      this.storeys.delete(storey)
      this.world.put(storey)
      this.shadowCity.put(storey)
      this.recast(storey.b)
    }
    // Before its furniture is there, a storey has version 0 and nothing to draw.
    for(const storey of indoors.storeys){
      const drawn=this.storeys.get(storey)??0
      if(drawn===storey.version&&!this.nearRooms.stale(storey,eye,detail))continue
      this.world.put(storey,this.nearRooms.fill(draft.reset(),storey,eye,detail))
      if(drawn===storey.version)continue
      this.storeys.set(storey,storey.version)
      this.shadowCity.put(storey,castStorey(draft.reset(),storey.b,storey))
      if(!drawn)this.recast(storey.b)
    }
  }
  // The rest of the tower casts a shadow without its open storeys.
  recast(b){for(const entry of this.towers)if(entry.b===b)entry.recast=true}
  // Deposits grow independently. Only the models that gained a layer are
  // built again, spread over several frames, see pile-queue.js.
  placeRuins(arena,eye,detail){
    if(this.ruinVersion!==arena.ruinRevision){
      this.ruinVersion=arena.ruinRevision
      this.shadowPiles.reset()
      const old=new Map(this.ruins.map(entry=>[entry.ruin,entry]))
      this.ruins=(arena.ruins||[]).map(ruin=>{
        for(const step of ruin.steps||[])this.shadowPiles.add('box',step.p,step.s)
        const entry=old.get(ruin)??{ruin,distance:0,wanted:0,parts:null,lod:-1,version:-1,tall:0,job:null,since:0,casts:false}
        old.delete(ruin)
        return entry
      })
      for(const entry of old.values()){this.world.put(entry);this.lost.push(entry)}
    }
    for(const entry of this.ruins){
      const {p,s}=entry.ruin
      const d=entry.distance=beside(p.x-eye.x,s.x*.5)+beside(p.z-eye.z,s.z*.5)+sq(Math.max(0,p.y-eye.y,eye.y-p.y-s.y))
      entry.wanted=d<sq(rubbleNear[detail]+(entry.lod===0?4:0))?0:d<sq(rubbleMid[detail]+(entry.lod===1?7:0))?1:2
    }
    // After a pause without pictures nothing is left to be spread.
    const late=!(arena.time-this.pilesAt<PAUSE)
    this.pilesAt=arena.time
    this.piles.advance(this.ruins,late)
    // A new pile may not be missing in the picture. Until it is its turn, it
    // has the shape that is good enough from afar.
    for(const entry of this.ruins)if(!entry.parts){
      const {ruin}=entry
      this.showRuin(Object.assign(entry,{parts:ruinParts(ruin,2),lod:2,version:ruin.revision,tall:ruin.s.y}))
    }
  }
  showRuin(entry){
    entry.casts=false
    this.world.put(entry,this.ruinModel(entry))
  }
  ruinModel({parts}){
    const batch=draft.reset()
    batch.parts(parts)
    return batch
  }
  // Every movement of a bridge raises its revision. While it stands still
  // its parts, already in world space, are resident like a tower.
  placeBridges(){
    for(const entry of this.bridges){
      const {bridge}=entry
      if(entry.revision!==bridge.revision){
        entry.revision=bridge.revision
        entry.still=0
        if(entry.resident)this.world.put(entry)
        entry.resident=false
      }else if(!entry.resident&&++entry.still>SETTLED){
        entry.resident=true
        const batch=draft.reset()
        for(const u of bridge.units)if(u.visible)batch.parts(u.parts)
        this.world.put(entry,batch)
      }
    }
  }
  placeSpans(eye,castShadows){
    for(const entry of this.bridges)if(!entry.resident)for(const u of entry.bridge.units)if(u.visible){
      if(castShadows)this.castSpan(this.shadowObjects,u)
      if(this.visible(u.p.x-eye.x,u.p.y-eye.y,u.p.z-eye.z,u.radius))this.moving.parts(u.parts)
    }
  }
  castSpan(batch,u){
    for(const a of u.parts)if(!a.detail)batch.add(a.shape,a.p,a.s,a.q)
  }
  // Casters that stand still come first in shadowObjects and stay there. The
  // lists are drawn only after a cast, so they are never changed in between.
  castStill(reach,detail){
    const shadows=this.shadowObjects
    this.props.cast(shadows,reach,detail)
    for(const entry of this.lost)shadows.put(entry)
    this.lost.length=0
    for(const entry of this.ruins)if(!entry.casts){
      entry.casts=true
      shadows.put(entry,this.ruinModel(entry))
    }
    for(const entry of this.bridges)if(entry.casts!==entry.resident){
      entry.casts=entry.resident
      const batch=entry.resident?draft.reset():null
      if(batch)for(const u of entry.bridge.units)if(u.visible)this.castSpan(batch,u)
      shadows.put(entry,batch)
    }
    this.steel?.cast(shadows,reach)
    shadows.arrange(nearFirst)
    shadows.reset()
  }
  lightGround(eye){
    const {reach}=this.ground
    for(const entry of this.towers)if(entry.distance<sq(reach+3))this.ground.shops(entry.b,eye)
    for(const block of this.props.blocks)if(block.distance<reach*reach)for(const o of block.props){
      const dx=o.p.x-eye.x,dy=o.p.y-eye.y,dz=o.p.z-eye.z,d=dx*dx+dy*dy+dz*dz
      if(d<reach*reach&&this.visible(dx,-eye.y,dz,14))this.ground.prop(o,d)
    }
  }
  // The crowd poses people behind windows less often than it is drawn. Only
  // the drivers behind them are new in every frame.
  placeRooms(occupants){
    const {rooms}=this
    if(occupants&&occupants.version===this.roomVersion)return rooms.reset()
    rooms.release()
    if(!occupants)return
    this.roomVersion=occupants.version
    const {parts}=occupants.rig
    for(const span of occupants.visible)for(let i=span.start;i<span.end;i++){
      const a=parts[i]
      rooms.add(a.shape,a.p,a.s,a.q,a.color,0,span.visibility,span.bay.glass??span.bay.key)
    }
    rooms.hold()
  }
  placeCars(cars,view,detail,castShadows){
    const {eye,ground,moving,shadowObjects,tracks}=this,frame=++this.frame
    const shade=castShadows?moverShade[detail]:0,reach=ground.reach**2,cast=shade**2
    const blend=view?.motion&&!view.resetMotion&&view.alpha<1
    const nearby=sq(Math.max(ground.reach,shade)+BLEND_REACH)
    const panels=bodyReach[detail]**2,road=roadReach[detail]**2,boxes=shadowObjects.list('box')
    for(const mover of cars){
      const o=mover.body
      // Skip the history lookup and the blend for distant cars outside the
      // picture. Allow a full step of travel at the edge and keep offscreen
      // cars that can still cast a shadow or light the road.
      if(blend){
        const x=o.p.x-eye.x,y=o.p.y-eye.y,z=o.p.z-eye.z
        if(x*x+y*y+z*z>=nearby&&!this.visible(x,y,z,CAR_RADIUS+BLEND_REACH))continue
      }
      const shown=blend?displayed(o,view):o,{p,q}=shown
      const dx=p.x-eye.x,dy=p.y-eye.y,dz=p.z-eye.z,dist=dx*dx+dy*dy+dz*dz
      if(dist<cast){
        if(dist<panels||o.caster)(this.closeTo(dist,o.s.z*.5)?shadowObjects.close:shadowObjects).place(mover.car(HULLS,frame),p,q)
        else boxes.push(p,o.s,q,0xffffff,0,0,1)
      }
      // Headlight pools reach well ahead of the car.
      if(dist<reach&&this.visible(dx,-eye.y,dz,16))ground.prop(shown,dist)
      if(!this.visible(dx,dy,dz,CAR_RADIUS))continue
      if(o.dents&&dist<TRIM*TRIM)this.dents.add(o.dents,p,q,dist)
      // Turning wheels and fine trim are written part by part, close by.
      const tag=tracks.follow(o,p,q)*TAG
      const into=this.closeTo(dist,o.s.z*.5)?moving.close:moving
      if(dist<TRIM*TRIM&&o.parts!==o.bodyParts)into.parts(o.parts,p,q,tag)
      else into.place(mover.car(dist<panels?PANELS:dist<road?ROAD:OUTLINE,frame),p,q,tag)
      // Keep the driver until the nearest windshield pixel is beyond
      // the shader fade distance, even on the lowest detail preset.
      if(dist<TRIM*TRIM&&dist<sq(20+o.s.z*.5)&&!o.cabinObscured&&o.cabin)furnish(this.rooms,o.cabin,o,p,q)
    }
  }
  placeOthers(others,view,detail,castShadows){
    const {eye,ground,moving,tracks}=this,reach=ground.reach**2,far=debrisReach[detail]**2
    for(const mover of others){
      const o=displayed(mover.body,view),{p,q,s,rubble}=o
      const dx=p.x-eye.x,dy=p.y-eye.y,dz=p.z-eye.z,dist=dx*dx+dy*dy+dz*dz
      const radius=rubble?Math.max(s.x,s.y,s.z)*.92+.8:o.wide??12
      if(castShadows&&dist<moverShade[detail]**2)this.castOther(o,this.closeTo(dist,Math.max(s.x,s.z)*.5))
      if(dist<reach&&this.visible(dx,rubble?dy:-eye.y,dz,radius+4))ground.prop(o,dist)
      if(!this.visible(dx,dy,dz,radius)||radius<2.6&&dist>far)continue
      const tag=tracks.follow(mover.body,p,q)*TAG,into=this.closeTo(dist,Math.max(s.x,s.z)*.5,o.closer)?moving.close:moving
      if(rubble){
        into.place(mover.model(),p,q,tag)
        if(o.fractureParts&&dist<far)moving.place(this.model(o.fractureParts),p,q,tag)
        continue
      }
      if(o.kind==='tree')treeView(moving,o,treeLevel(dist,detail))
      else into.parts(o.parts,p,q,tag)
      if(o.inside&&dist<sq(20+s.z*.5))furnish(this.rooms,o.inside,o,p,q)
      if(o.streetDetail&&dist<fittings[detail]**2)into.parts(o.streetDetail,p,q,tag)
    }
  }
  // Thin and fast. Beyond a few hundred metres only flame and trail are seen.
  placeMissiles(missiles,view){
    const {eye,moving,tracks}=this
    for(const m of missiles){
      const {p,q}=displayed(m,view),dx=p.x-eye.x,dy=p.y-eye.y,dz=p.z-eye.z
      if(!this.visible(dx,dy,dz,3))continue
      const d2=dx*dx+dy*dy+dz*dz,into=this.closeTo(d2,1.5)?moving.close:moving
      into.parts(d2<sq(65)?m.full:m.distant,p,q,tracks.follow(m,p,q)*TAG)
    }
  }
  // A thing right in front of the camera casts the shadow of its real parts,
  // or the plain hulls around it would shade its close-up model. Goliath has sheets of
  // its own for that, its close-up would be too much for every shadow map.
  castOther(o,near=false){
    const shadow=near?this.shadowObjects.close:this.shadowObjects
    if(o.kind==='tree')treeView(this.shadowObjects,o,1)
    else if(near&&o.military&&o.parts&&o.kind!=='boss')shadow.parts(solidParts(o.parts),o.p,o.q)
    else if(o.kind==='structure')shadow.place(this.model(o.casters),o.p,o.q)
    else if(o.casters)shadow.parts(o.casters,o.p,o.q)
    else if(o.kind==='lamp'||o.kind==='sculpture')shadow.parts(o.parts,o.p,o.q)
    else if(o.military&&o.hulls){
      for(const a of o.hulls)shadow.add('box',temp.copy(a.p).applyQuaternion(o.q).add(o.p),a.s,tq.multiplyQuaternions(o.q,a.q||ID))
    }else if(o.s.lengthSq()>.36)shadow.add('box',o.p,o.s,o.q)
  }
  model(parts){
    let model=this.models.get(parts)
    if(!model)this.models.set(parts,model=bodyModel(parts))
    return model
  }
  // A falling part of a tower. Chipping a panel replaces the local parts
  // array, so the packed model follows a cut at once.
  sectionModel(o){
    let c=this.sections.get(o.parts)
    if(c)return c
    let radius=o.s.length()*.5
    const crown=[],coarse=[]
    for(const a of o.parts){
      radius=Math.max(radius,a.p.length()+.5*a.s.length())
      if(!a.cosmetic||a.mount||a.mat===M.GLOW||a.pillar)coarse.push(a)
      if(a.p.y>o.s.y*.5&&a.s.lengthSq()>3&&!a.cosmetic)crown.push(a)
    }
    c={radius:radius+1.25,near:bodyModel(dressed(o.parts)),coarse:bodyModel(coarse),crown:bodyModel(crown)}
    this.sections.set(o.parts,c)
    return c
  }
  section(o,eye,detail,castShadows,body=o){
    const c=this.sectionModel(o),{moving,shadowObjects}=this
    if(castShadows){
      // Reuse the solver's surviving runs of bays. A missing row no
      // longer casts the solid shadow of a tower's entire outer box.
      for(const a of o.hulls||[])shadowObjects.add('box',temp.copy(a.p).applyQuaternion(o.q).add(o.p),a.s,o.q)
      shadowObjects.place(c.crown,o.p,o.q)
    }
    const dx=o.p.x-eye.x,dy=o.p.y-eye.y,dz=o.p.z-eye.z
    if(!this.visible(dx,dy,dz,c.radius)||this.sight.hidden(dx,dy,dz,c.radius))return
    const near=dx*dx+dy*dy+dz*dz<sq(towerBands[detail]+c.radius)
    const tag=this.tracks.follow(body,o.p,o.q)*TAG
    moving.place(near?c.near:c.coarse,o.p,o.q,tag)
    if(near&&o.fractureParts)moving.place(this.model(o.fractureParts),o.p,o.q,tag)
  }
  // Trunk and head are rigid and can be followed from picture to picture.
  // Arms and legs swing around them.
  packPeople({parts,rig,bodies}){
    const {moving,tracks}=this
    let next=0
    bodies?.follow(tracks)
    for(let i=0;i<(rig?.marked??0);i++){
      const {key,p,q,from,to,row}=rig.marks[i]
      moving.parts(parts,null,ID,0,next,from)
      moving.parts(parts,null,ID,(row<0?tracks.follow(key,p,q):bodies.numbers[row])*TAG,from,to)
      next=to
    }
    moving.parts(parts,null,ID,0,next)
  }
  placePeople(crowd,eye,castShadows){
    for(const a of crowd.people||[])this.ground.foot(a,a.p.distanceToSquared(eye))
    this.packPeople(crowd)
    crowd.blood?.draw(this.moving,eye)
    if(!castShadows)return
    const boxes=this.shadowObjects.list('box')
    for(const a of crowd.parts)if(a.s.y>.24)boxes.push(a.p,a.s,a.q,0xffffff,0,0,a.coverage??1)
  }
}
