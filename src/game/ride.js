import {vec,quat,UP} from './common.js'
import {displayed} from './motion.js'
import {intact} from './indoor-damage.js'

// A building that comes down takes its visitor along. The piece that holds his
// storey carries him, everything else that falls passes him by, and in the end
// he climbs out on top of what is left. Nothing of this costs him any armor.
// Whoever flies is not carried: the floors sink away and he flies out through
// whatever is falling. A driver has his vehicle around him.
const STAND=1.68, MIDDLE=.74
const CLIMB=8            // metres a second, up through the rubble
const CALM=.5            // seconds without anything falling around him
const NEAR=1.4           // metres around a falling block that count as inside it
const OVERHEAD=14        // rubble this far above him still has to be climbed
const none=[]
const at=vec(), last=vec(), offset=vec(), turned=vec(), turn=quat()

// Is this point inside the box around a falling block?
function within(s,p){
  at.copy(p).sub(s.p)
  turned.set(1,0,0).applyQuaternion(s.q)
  if(Math.abs(at.dot(turned))>s.s.x/2+NEAR)return false
  turned.set(0,1,0).applyQuaternion(s.q)
  if(Math.abs(at.dot(turned))>s.s.y/2+NEAR)return false
  turned.set(0,0,1).applyQuaternion(s.q)
  return Math.abs(at.dot(turned))<=s.s.z/2+NEAR
}
const holds=(s,{row,bay,tile})=>s.layers.some(r=>r.f===row.f&&r.tiles[bay]===tile)

export class Ride{
  constructor(arena){
    this.arena=arena
    this.block=null        // the falling piece that carries him
    this.home=vec()        // his eye, where it was in the standing building
    this.place=null        // {b,row,bay,tile,storey}: where he stood a step ago
    this.cargo=none        // what is drawn of his storey on the way down
    this.loose=false       // falling things and debris do not touch him
    this.climbing=false
    this.calm=0
    this.scar=0
  }
  // True while he cannot walk or fly.
  get holding(){return !!this.block||this.climbing}
  // He is somewhere else all at once, or sits in a vehicle.
  reset(){
    this.release()
    this.loose=this.climbing=false
    this.arena.physics.pass(false)
  }
  // From here on he moves by himself, through whatever is coming down.
  release(){
    this.block=this.place=null
    this.cargo=none
    this.calm=0
  }
  note(b,row,bay,storey){
    const place=this.place??={b,row,bay,tile:null,storey}
    place.b=b;place.row=row;place.bay=bay;place.storey=storey
    place.tile=row.tiles[bay]
  }
  step(player,dt){
    const {arena,place}=this,{falling}=arena
    if(player.craft){
      if(this.holding||this.loose)this.reset()
      return
    }
    if(this.block)return player.flying?this.release():this.carry(player,dt)
    if(this.climbing)return this.climb(player,dt)
    if(!falling.length&&!this.loose)return
    if(place&&place.b.rows[place.row.f]!==place.row){
      const s=falling.find(s=>s.tower===place.b&&holds(s,place))
      this.place=s?place:null
      if(s&&!player.flying)return this.board(s,player)
    }
    // Something comes down on him, or past him.
    if((place||this.loose)&&falling.some(s=>!s.hanging&&within(s,player.eye))){
      this.pass(true)
      this.calm=0
    }else if(this.loose&&(this.calm+=dt)>CALM){
      this.climbing=true
      this.climb(player,dt)
    }
  }
  board(s,player){
    this.block=s
    this.home.copy(player.eye)
    this.calm=0
    this.pass(true)
    this.pack()
    player.tether=null
  }
  // Walls and furniture that still hang on the piece that carries him.
  pack(){
    const {block,place}=this,row=block.layers.find(r=>r.f===place.row.f),storey=place.storey
    this.cargo=[]
    this.scar=row?.scar
    if(!row||!storey)return
    for(const list of [storey.shell,storey.goods??none])for(const piece of list){
      if(piece.drawn&&intact(storey,piece)&&(piece.bay<0||row.tiles[piece.bay].alive))this.cargo.push(piece.drawn)
    }
  }
  // The piece breaks up on the way. He stays with the part that has his bay,
  // or with the one around him when that bay is gone.
  heir(eye){
    const {falling}=this.arena,{place}=this
    return falling.find(s=>s.tower===place.b&&holds(s,place)&&place.tile.alive)??
      falling.find(s=>s.tower===place.b&&!s.hanging&&within(s,eye))
  }
  carry(player,dt){
    const {arena,place}=this,{eye,velocity}=player
    if(!arena.falling.includes(this.block)){
      const s=this.block=this.heir(eye)??null
      if(s){
        // The new piece moves on from here, wherever it came from.
        this.home.copy(eye).sub(s.p).applyQuaternion(turn.copy(s.q).invert()).add(s.center)
        this.pack()
      }
    }else if(this.scar!==this.block.layers.find(r=>r.f===place.row.f)?.scar)this.pack()
    const {block}=this
    if(block){
      last.copy(eye)
      this.move(this.home,block,eye)
      const low=arena.streetHeight(eye)+STAND,buried=eye.y<low
      if(buried)eye.y=low
      velocity.subVectors(eye,last).divideScalar(dt)
      this.calm=buried||block.hanging?this.calm+dt:0
      if(this.calm<CALM)return
    }
    this.release()
  }
  // Up through the rubble until there is room to stand and no debris overhead.
  climb({eye,velocity,flying},dt){
    const {physics}=this.arena
    this.pass(false)
    at.set(eye.x,eye.y-MIDDLE,eye.z)
    if(physics.walker.free(at)&&!this.covered(eye)){
      this.loose=this.climbing=false
      if(!flying)velocity.set(0,0,0)
      return
    }
    eye.y+=CLIMB*dt
    velocity.set(0,CLIMB,0)
  }
  covered(eye){
    const hit=this.arena.physics.ray(eye,UP,OVERHEAD,null,true)
    return !!hit&&(hit.obj.kind==='ruin'||hit.obj.kind==='falling'||!!hit.obj.rubble)
  }
  pass(loose){
    this.loose=loose||this.loose
    this.arena.physics.pass(loose)
  }
  // Where the eye belongs in a picture between two steps of the solver.
  view(view){
    if(this.block)this.move(this.home,displayed(this.block,view),view.eye)
  }
  move(p,{p:to,q},out){return out.copy(p).sub(this.block.center).applyQuaternion(q).add(to)}
  draw(batch,view){
    if(!this.block||!this.cargo.length)return
    const {p,q}=displayed(this.block,view)
    offset.copy(this.block.center).applyQuaternion(q).negate().add(p)
    batch.parts(this.cargo,offset,q)
  }
}
