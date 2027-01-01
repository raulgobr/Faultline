// Towers open up around the player. Entrances slide apart, the stairwell is cut
// into the floors, and the storey he is on gets walls, stairs and furniture,
// with the ones above and below it. All of it is built in small portions, one
// a step, and taken away again when he has gone. Nothing happens elsewhere.
import {blame} from './score.js'
import {H,MAT as M,part,vec,clamp} from './common.js'
import {floorPlan} from './floor-plan.js'
import {furnishing} from './furnish.js'
import {Ride} from './ride.js'
import {flights,landing,lastLanding,stairLamps,stairLights,openLeaf} from './stairs.js'
import {openTower,closeTower,gatesOf,drawLeaves,lastFlight} from './openings.js'
import {bayAt,breaks,intact,mark,WALLS,GOODS,LOOSE,ALL} from './indoor-pieces.js'
import {loosen,strikeInside,takeInside,blastInside} from './indoor-damage.js'
import {breakAway} from './crowd-blast.js'

const DOORSTEP=12, BRUSH=3, LEAVE=40  // metres: to a door, to a wall, and away
const SEEN=150, KEPT=5                // a hole shows the rooms behind it from afar: metres, storeys
const TOWERS=2                       // open at the same time
const FEET=1.64, SLIDE=7, PACE=1.9   // leaves move when he is this near a door
const CALLER=2.4                     // and when a soldier is this near
const LOOK=6                         // steps between two looks around
const ROOMS=5                        // furnished in one step
const plaster=0xd9d5cb
const THROWN=9                       // pieces of furniture that one broken bay sets loose
const WORN=12                        // damaged storeys that are remembered after they close
const CUT=0, MESH=1, READY=2, LEAVING=3   // what is done next with an open tower
const none=[]

// How badly the player wants this tower open: metres to its next way in, 0
// inside it, Infinity when it can stay closed. Whoever drives passes many doors
// and uses none of them: then only the walls count.
function pull(b,eye,driving){
  if(!b.rows.length)return Infinity
  const dx=Math.max(0,Math.abs(eye.x-b.x)-b.w/2),dz=Math.max(0,Math.abs(eye.z-b.z)-b.d/2)
  if(dx>DOORSTEP||dz>DOORSTEP)return Infinity
  const feet=eye.y-FEET,top=b.base+b.rows.length*H
  if(feet>top+DOORSTEP)return Infinity
  if(!dx&&!dz&&feet<top-.2)return 0
  let best=feet<top&&dx<BRUSH&&dz<BRUSH?Math.max(dx,dz):Infinity
  if(driving)return best
  for(const gate of gatesOf(b).values())if(gate.tile.alive)best=Math.min(best,eye.distanceTo(gate.door.p))
  if(b.head&&b.rows.length===floorPlan(b).storeys)best=Math.min(best,eye.distanceTo(b.head.door.p))
  return best<DOORSTEP?best:Infinity
}
// From the seat of a vehicle two places count: his own, and where its bow will be soon.
const wish=(b,eye,bow)=>bow?Math.min(pull(b,eye,true),pull(b,bow,true)):pull(b,eye,false)
const torn=({storeys})=>{for(const s of storeys.values())if(s.row.scar)return true;return false}
const away=(b,eye)=>Math.max(Math.abs(eye.x-b.x)-b.w/2,Math.abs(eye.z-b.z)-b.d/2,eye.y-FEET-b.top)

// Walls and stairs of one storey: what is drawn, what is solid, and the bay
// that carries each piece. The furnishing draws the walls.
function shellOf(b,f,plan){
  const y=b.base+f*H,{core}=plan,pieces=[],home=core.i*b.nz+core.j
  for(const [k,w] of plan.walls(f).entries()){
    const wall=part((w.x0+w.x1)/2,y+(w.y0+w.y1)/2,(w.z0+w.z1)/2,w.x1-w.x0,w.y1-w.y0,w.z1-w.z0,plaster,M.WALL)
    wall.wall=k
    pieces.push({bay:w.i*b.nz+w.j,drawn:null,solid:wall,wall:true})
  }
  const {stairs}=b.well,last=lastFlight(b)
  const add=({parts,solids})=>{
    for(const a of parts)pieces.push({bay:home,drawn:a,solid:null})
    for(const a of solids)pieces.push({bay:home,drawn:null,solid:a})
  }
  add({parts:stairLights(stairs,y,f<=last,f===last),solids:none})
  if(f<=last)add(flights(stairs,y,!f))
  add(landing(stairs,y,f))
  if(f===last)add(lastLanding(stairs,y+H))
  if(f===last&&b.head)add({parts:[openLeaf(stairs,y+H)],solids:none})
  return pieces
}

export class Indoors{
  constructor(arena){
    this.arena=arena
    this.open=[]              // {b,plan,phase,cache,storeys:Map}
    this.storeys=new Set()    // {b,f,plan,parts,lamps,loose,version,distance}
    this.worn=[]              // rows whose rooms are kept with their damage
    this.where={tower:null,floor:0}
    this.ride=new Ride(arena)
    this.count=0
  }
  step(dt){
    const {arena}=this,player=arena.trafficGrid?.player,eye=player?.eye
    if(!eye)return
    const {craft}=player
    this.ride.step(player,dt)
    // The bow of a tank is at the wall long before its driver.
    if(this.count++%LOOK===0)this.look(eye,craft&&(craft.bow??eye))
    this.locate(eye)
    if(!this.open.length)return
    let busy=false
    for(let i=this.open.length-1;i>=0;i--){
      const o=this.open[i]
      this.slide(o,eye,dt)
      if(!busy)busy=o.phase===LEAVING?this.leave(o,i):this.advance(o,eye)
    }
  }
  // Opens the nearest towers and closes those he has left.
  look(eye,bow=null){
    let best=null,least=Infinity
    for(const b of this.arena.city.towers){
      const d=wish(b,eye,bow)
      if(d<least&&!this.open.some(o=>o.b===b&&o.phase!==LEAVING)){least=d;best=b}
    }
    for(const o of this.open)if(!o.b.rows.length||away(o.b,eye)>(torn(o)?SEEN:LEAVE))o.phase=LEAVING
    if(!best)return
    const again=this.open.find(o=>o.b===best)
    if(again){again.phase=again.b.well?READY:CUT;return}
    if(this.open.length<TOWERS){
      this.open.push({b:best,plan:floorPlan(best),phase:CUT,cache:null,storeys:new Map()})
      return
    }
    // Make room for it when he has no more business in one of the others.
    let worst=null,far=least
    for(const o of this.open){
      const d=wish(o.b,eye,bow)
      if(d>far){far=d;worst=o}
    }
    if(worst)worst.phase=LEAVING
  }
  // Which storey of which open tower holds the player.
  locate(eye){
    const {where,arena}=this
    arena.inside=null
    arena.physics.indoors=false
    if(this.ride.block)return
    let place=false
    for(const {b,storeys} of this.open){
      if(Math.abs(eye.x-b.x)>b.w/2||Math.abs(eye.z-b.z)>b.d/2)continue
      const floor=Math.floor((eye.y-FEET+.3-b.base)/H)
      if(floor<0||floor>b.rows.length)continue
      arena.physics.indoors=true
      if(floor===b.rows.length)continue
      where.tower=b
      where.floor=floor
      arena.inside=where
      this.ride.note(b,b.rows[floor],bayAt(b,eye),storeys.get(floor))
      place=true
    }
    if(!place)this.ride.place=null
  }
  // Doors open for the player, and for soldiers who go in after him.
  visited(b,p){
    const men=this.arena.crowd?.army?.men
    if(men?.length)for(const a of men)
      if(a.soldier?.inside===b&&Math.abs(a.p.x-p.x)<CALLER&&Math.abs(a.p.z-p.z)<CALLER)return true
    return false
  }
  slide(o,eye,dt){
    if(o.phase===CUT)return
    for(const gate of gatesOf(o.b).values()){
      const {p}=gate.door,wide=Number(Math.abs(eye.y-p.y)<5&&Math.hypot(eye.x-p.x,eye.z-p.z)<SLIDE||this.visited(o.b,p))
      if(gate.gap===wide||!gate.tile.alive)continue
      if(gate.wide!==wide){
        gate.wide=wide
        this.arena.emit('glassDoor',p.clone(),wide?1:.7,gate.door.dir)
      }
      gate.gap=clamp(gate.gap+(wide?PACE:-PACE*.6)*dt,0,1)
    }
  }
  // One portion of work, the most urgent first. True when there was some.
  advance(o,eye){
    const {b,storeys}=o,{physics}=this.arena
    if(o.phase===CUT){openTower(b);o.phase=MESH;return true}
    if(o.phase===MESH){physics.rebuild(b,true);o.phase=READY;return true}
    const top=b.rows.length-1
    // Bays have broken, or whole storeys have gone.
    if(o.cache!==b.shapeCache){
      o.cache=b.shapeCache
      for(const [f,s] of storeys)if(f>top||s.row!==b.rows[f])this.drop(o,f)
      else{s.stale=true;s.layers=ALL}
    }
    if(top<0)return false
    const at=clamp(Math.floor((eye.y-FEET+.3-b.base)/H),0,top)
    for(const [f,s] of storeys)if(Math.abs(f-at)>2&&!(s.row.scar&&storeys.size<=KEPT)){this.drop(o,f);return true}
    for(let k=0;k<3;k++){
      const f=at+(k?3-2*k:0)
      if(f<0||f>top)continue
      let s=storeys.get(f)
      if(!s){
        s=b.rows[f].worn??{b,f,plan:o.plan,row:b.rows[f],shell:shellOf(b,f,o.plan),goods:null,made:null,parts:none,lamps:none,
          colliders:[],stale:false,layers:ALL,version:0,distance:0}
        storeys.set(f,s)
        this.storeys.add(s)
        return true
      }
      // Solid only a step later: a tank that is in there already makes room first.
      if(s.colliders[0]===undefined){this.mesh(s,0,s.shell);return true}
      if(!s.made){this.furnish(s);return true}
      if(!s.goods){s.goods=this.goodsOf(s);return true}
      if(s.colliders[1]===undefined){
        this.mesh(s,1,s.goods)
        this.mesh(s,2,s.goods)
        this.show(s)
        return true
      }
      if(s.stale){this.refresh(s);return true}
    }
    // One that is seen through a hole from afar.
    for(const s of storeys.values())if(s.stale&&s.goods){this.refresh(s);return true}
    return false
  }
  // After a hit. What falls out of a broken bay, and who lives there, is on the account
  // of whoever has broken it.
  refresh(s){blame(this.arena,s.b.unpaid,()=>this.rebuild(s))}
  // `layers` says which collision meshes are out of date.
  rebuild(s){
    if(s.layers===ALL)this.shed(s)
    const {layers}=s
    s.stale=false
    s.layers=ALL
    if(layers&WALLS)this.mesh(s,0,s.shell)
    if(layers&GOODS)this.mesh(s,1,s.goods)
    if(layers&LOOSE)this.mesh(s,2,s.goods)
    this.show(s)
  }
  // A few rooms a step.
  furnish(s){
    s.work??=furnishing(s.b,s.f,s.plan)
    for(let n=0;n<ROOMS;n++){
      const {done,value}=s.work.next()
      if(!done)continue
      s.made={...value,lamps:value.lamps.concat(stairLamps(s.b.well.stairs,s.b.base+s.f*H,s.f<=lastFlight(s.b),s.f===lastFlight(s.b)))}
      s.work=null
      return
    }
  }
  goodsOf({b,made}){
    const goods=made.parts.map(a=>({bay:a.bay?a.bay[0]*b.nz+a.bay[1]:bayAt(b,a.p),drawn:a,solid:null,wall:!!a.bay}))
    for(const a of made.solids)goods.push({bay:bayAt(b,a.p),drawn:null,solid:a,goods:true})
    return mark(goods,made,p=>bayAt(b,p))
  }
  // What hangs in a broken bay, or stood on a floor that has gone, is gone.
  holds({b,f,row},bay){
    if(bay<0)return true
    return row.tiles[bay].alive&&(!f||b.rows[f-1].tiles[bay].alive)
  }
  // Collision mesh 0 holds walls and stairs, mesh 1 the heavy furniture and
  // mesh 2 what stands about loose, which only shots and the grab meet.
  mesh(s,layer,pieces){
    const {physics}=this.arena,items=[]
    for(const piece of pieces){
      const {bay,solid}=piece
      if(!solid||layer&&!(piece.thing||piece.lamp)!==(layer===1)||!intact(s,piece)||!this.holds(s,bay))continue
      const tile=s.row.tiles[bay]
      items.push({row:s.row,tile,part:breaks(piece)||solid.color!==undefined?solid:tile.slab,geometry:solid,fitting:piece,storey:s})
    }
    if(s.colliders[layer])physics.release(s.colliders[layer])
    s.colliders[layer]=items.length?physics.annex(s.b,items,layer===2):null
  }
  // What the renderer draws and which lamps burn.
  show(s){
    s.parts=[]
    for(const list of [s.shell,s.goods])for(const piece of list)if(piece.drawn&&intact(s,piece)&&this.holds(s,piece.bay))s.parts.push(piece.drawn)
    s.lamps=s.made.lamps.filter(lamp=>this.holds(s,bayAt(s.b,lamp.p)))
    s.version++
    this.arena.storeys=[...this.storeys]
    if(s.tenants)breakAway(this.arena.crowd,s)
  }
  // Light furniture of a bay that has just broken tumbles out of it.
  shed(s){
    let left=THROWN
    for(const thing of s.made.loose)if(!s.gone?.has(thing)&&!this.holds(s,bayAt(s.b,thing.p))){
      if(left-->0)loosen(this.arena,s,{thing},vec(),false)
      else (s.gone??=new Set()).add(thing)
    }
  }
  // Blows from weapons. See indoor-damage.js for what they answer.
  strike(hit,dir,amount){return strikeInside(this.arena,hit,dir,amount)}
  take(hit,dir){return takeInside(this.arena,hit,dir)}
  blast(center,radius){if(this.storeys.size)blastInside(this.arena,this.storeys,center,radius)}
  // What has been broken in a storey is still broken when he comes back.
  keep(s){
    s.stale=false
    if(s.row.worn)return
    s.row.worn=s
    if(this.worn.push(s.row)>WORN)this.worn.shift().worn=null
  }
  drop(o,f){
    const s=o.storeys.get(f)
    for(const c of s.colliders)if(c)this.arena.physics.release(c)
    s.colliders.length=0
    if(s.wreckage||s.gone)this.keep(s)
    o.storeys.delete(f)
    this.storeys.delete(s)
    this.arena.storeys=[...this.storeys]
  }
  // Takes a tower back to its closed shell, one storey a step.
  leave(o,i){
    for(const f of o.storeys.keys()){this.drop(o,f);return true}
    this.open.splice(i,1)
    if(!o.b.well)return true
    closeTower(o.b)
    this.arena.physics.rebuild(o.b,true)
    return true
  }
  // The moving leaves of all doors, for a batch in world space.
  draw(batch,view){
    this.ride.draw(batch,view)
    for(const {b} of this.open)if(b.well&&b.rows.length)for(const gate of gatesOf(b).values()){
      if(gate.tile.alive&&b.rows[0].tiles.includes(gate.tile))drawLeaves(b,gate,(parts,p,q)=>batch.parts(parts,p,q))
    }
  }
  dispose(){
    this.open.length=0
    this.storeys.clear()
    this.worn.length=0
    this.arena.storeys=none
    this.arena=null
  }
}
