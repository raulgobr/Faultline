// Towers open up around the player. Entrances slide apart, the stairwell is cut
// into the floors, and the storey he is on gets walls, stairs and furniture,
// with the ones above and below it. All of it is built in small portions, one
// a step, and taken away again when he has gone. Nothing happens elsewhere.
import {H,MAT as M,part,clamp} from './common.js'
import {floorPlan} from './floor-plan.js'
import {flights,lastLanding} from './stairs.js'
import {openTower,closeTower,gatesOf,drawLeaves,lastFlight} from './openings.js'

const DOORSTEP=12, BRUSH=3, LEAVE=40  // metres: to a door, to a wall, and away
const TOWERS=2                       // open at the same time
const FEET=1.64, SLIDE=7, PACE=1.9   // leaves move when he is this near a door
const LOOK=6                         // steps between two looks around
const plaster=0xd9d5cb, screed=0x9a948a
const none=[]

// How badly the player wants this tower open: metres to its next way in, 0
// inside it, Infinity when it can stay closed.
function pull(b,eye){
  if(!b.rows.length)return Infinity
  const dx=Math.max(0,Math.abs(eye.x-b.x)-b.w/2),dz=Math.max(0,Math.abs(eye.z-b.z)-b.d/2)
  if(dx>DOORSTEP||dz>DOORSTEP)return Infinity
  const feet=eye.y-FEET,top=b.base+b.rows.length*H
  if(feet>top+DOORSTEP)return Infinity
  if(!dx&&!dz&&feet<top-.2)return 0
  let best=feet<top&&dx<BRUSH&&dz<BRUSH?Math.max(dx,dz):Infinity
  for(const gate of gatesOf(b).values())if(gate.tile.alive)best=Math.min(best,eye.distanceTo(gate.door.p))
  if(b.head&&b.rows.length===floorPlan(b).storeys)best=Math.min(best,eye.distanceTo(b.head.door.p))
  return best<DOORSTEP?best:Infinity
}
const away=(b,eye)=>Math.max(Math.abs(eye.x-b.x)-b.w/2,Math.abs(eye.z-b.z)-b.d/2,eye.y-FEET-b.top)

// Walls and stairs of one storey: what is drawn, what is solid, and the bay
// that carries each piece.
function shellOf(b,f,plan){
  const y=b.base+f*H,{core}=plan,pieces=[],home=core.i*b.nz+core.j
  const put=(bay,drawn,solid=drawn)=>pieces.push({bay,drawn,solid})
  for(const w of plan.walls(f)){
    const wall=part((w.x0+w.x1)/2,y+(w.y0+w.y1)/2,(w.z0+w.z1)/2,w.x1-w.x0,w.y1-w.y0,w.z1-w.z0,plaster,M.PLAIN)
    put(w.i*b.nz+w.j,wall)
  }
  // The pavement runs through below the house. Indoors it is covered.
  if(!f)put(-1,part(b.x,y-.12,b.z,b.w-.72,.27,b.d-.72,screed,M.CONCRETE),null)
  const {stairs}=b.well,last=lastFlight(b)
  const add=({parts,solids})=>{
    for(const a of parts)put(home,a,null)
    for(const a of solids)put(home,null,a)
  }
  if(f<=last)add(flights(stairs,y,!f))
  if(f===last)add(lastLanding(stairs,y+H))
  return pieces
}

export class Indoors{
  constructor(arena){
    this.arena=arena
    this.open=[]              // {b,plan,cut,cache,storeys:Map}
    this.storeys=new Set()    // for the renderer: {parts,version,distance}
    this.lamps=[]             // of the storeys that are furnished
    this.where={tower:null,floor:0}
    this.count=0
    this.furnish=null
  }
  step(dt){
    const {arena}=this,eye=arena.trafficGrid?.player?.eye
    if(!eye)return
    if(this.count++%LOOK===0)this.look(eye)
    this.locate(eye)
    if(!this.open.length)return
    let busy=false
    for(const o of this.open){
      this.slide(o,eye,dt)
      if(!busy)busy=this.advance(o,eye)
    }
  }
  // Opens the nearest towers and closes those he has left.
  look(eye){
    let best=null,least=Infinity
    for(const b of this.arena.city.towers){
      const d=pull(b,eye)
      if(d<least&&!this.open.some(o=>o.b===b)){least=d;best=b}
    }
    for(let i=this.open.length-1;i>=0;i--){
      const {b}=this.open[i]
      if(!b.rows.length||away(b,eye)>LEAVE)this.close(i)
    }
    if(!best)return
    if(this.open.length>=TOWERS){
      let worst=-1,far=least
      this.open.forEach(({b},i)=>{
        const d=pull(b,eye)
        if(d>far){far=d;worst=i}
      })
      if(worst<0)return
      this.close(worst)
    }
    this.open.push({b:best,plan:floorPlan(best),cut:false,cache:null,storeys:new Map()})
  }
  // Which storey of which open tower holds the player.
  locate(eye){
    const {where,arena}=this
    arena.inside=null
    arena.physics.indoors=false
    for(const {b} of this.open){
      if(Math.abs(eye.x-b.x)>b.w/2||Math.abs(eye.z-b.z)>b.d/2)continue
      const floor=Math.floor((eye.y-FEET+.3-b.base)/H)
      if(floor<0||floor>b.rows.length)continue
      arena.physics.indoors=true
      if(floor===b.rows.length)continue
      where.tower=b
      where.floor=floor
      arena.inside=where
    }
  }
  slide(o,eye,dt){
    if(!o.cut)return
    for(const gate of gatesOf(o.b).values()){
      const {p}=gate.door,wide=Number(Math.abs(eye.y-p.y)<5&&Math.hypot(eye.x-p.x,eye.z-p.z)<SLIDE)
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
    if(!o.cut){
      openTower(b)
      o.cut=true
      physics.rebuild(b)
      return true
    }
    const top=b.rows.length-1
    // Bays have broken, or whole storeys have gone.
    if(o.cache!==b.shapeCache){
      o.cache=b.shapeCache
      for(const [f,s] of storeys)if(f>top||s.row!==b.rows[f])this.drop(o,f)
      else s.stale=true
    }
    if(top<0)return false
    const at=clamp(Math.floor((eye.y-FEET+.3-b.base)/H),0,top)
    for(const f of storeys.keys())if(Math.abs(f-at)>2){this.drop(o,f);return true}
    for(let k=0;k<3;k++){
      const f=at+(k?3-2*k:0)
      if(f<0||f>top)continue
      let s=storeys.get(f)
      if(!s){
        s={b,f,row:b.rows[f],shell:shellOf(b,f,o.plan),goods:null,parts:none,lamps:none,colliders:[null,null],
          stale:false,version:0,distance:0}
        storeys.set(f,s)
        this.storeys.add(s)
        this.mesh(s,0,s.shell)
        return true
      }
      if(!s.goods){
        s.goods=this.goodsOf(b,f,o.plan,s)
        this.mesh(s,1,s.goods)
        return true
      }
      if(s.stale){
        s.stale=false
        this.mesh(s,0,s.shell)
        this.mesh(s,1,s.goods)
        return true
      }
    }
    return false
  }
  goodsOf(b,f,plan,storey){
    const set=this.furnish?.(b,f,plan)
    if(!set)return none
    const bay=p=>clamp(Math.floor((p.x-b.x+b.w/2)/b.dx),0,b.nx-1)*b.nz+clamp(Math.floor((p.z-b.z+b.d/2)/b.dz),0,b.nz-1)
    storey.lights=set.lamps.map(lamp=>({...lamp,bay:bay(lamp.p),floor:f}))
    return [...set.parts.map(a=>({bay:bay(a.p),drawn:a,solid:null})),
      ...set.solids.map(a=>({bay:bay(a.p),drawn:null,solid:a}))]
  }
  // What hangs in a broken bay, or stood on a floor that has gone, is gone.
  holds({b,f,row},bay){
    if(bay<0)return true
    return row.tiles[bay].alive&&(!f||b.rows[f-1].tiles[bay].alive)
  }
  // Collision mesh 0 holds walls and stairs, mesh 1 the furniture.
  mesh(s,layer,pieces){
    const {physics}=this.arena,items=[]
    for(const {bay,solid} of pieces)if(solid&&this.holds(s,bay)){
      const tile=s.row.tiles[bay]
      items.push({row:s.row,tile,part:solid.color===undefined?tile.slab:solid,geometry:solid})
    }
    if(s.colliders[layer])physics.release(s.colliders[layer])
    s.colliders[layer]=items.length?physics.annex(s.b,items):null
    s.parts=[]
    for(const list of [s.shell,s.goods??none])for(const {bay,drawn} of list)if(drawn&&this.holds(s,bay))s.parts.push(drawn)
    s.lamps=(s.lights??none).filter(lamp=>this.holds(s,lamp.bay))
    s.version++
    this.lamps=[...this.storeys].flatMap(a=>a.lamps)
  }
  drop(o,f){
    const s=o.storeys.get(f)
    for(const c of s.colliders)if(c)this.arena.physics.release(c)
    o.storeys.delete(f)
    this.storeys.delete(s)
    if(s.lamps.length)this.lamps=this.lamps.filter(lamp=>!s.lamps.includes(lamp))
  }
  close(i){
    const [o]=this.open.splice(i,1)
    for(const f of [...o.storeys.keys()])this.drop(o,f)
    if(o.cut){
      closeTower(o.b)
      this.arena.physics.rebuild(o.b)
    }
    if(this.arena.inside?.tower===o.b)this.arena.inside=null
  }
  // The moving leaves of all doors, for a batch in world space.
  draw(batch){
    for(const {b,cut} of this.open)if(cut&&b.rows.length)for(const gate of gatesOf(b).values()){
      if(gate.tile.alive&&b.rows[0].tiles.includes(gate.tile))drawLeaves(gate,(parts,p,q)=>batch.parts(parts,p,q))
    }
  }
  dispose(){
    this.open.length=0
    this.storeys.clear()
    this.lamps=[]
    this.arena=null
  }
}
