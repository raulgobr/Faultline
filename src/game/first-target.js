import {vec} from './common.js'

// The first thing to do in a run: one marked tower, one sentence, two shots. goal.js puts
// the sentence on its card, and the ring at the tower comes from here. It is the tall one
// to the right of where a run begins. Two bolts of the Impulse tool at this wall take away
// what carries the west side, so it falls across the street onto the next tower.
const PLACE={x:84,z:28},FLOOR=5
// Where to hit that wall, in metres from its middle, as long as this bay of it stands. The
// second hole belongs beside the first: a bolt that flies through the same one only breaks
// what is behind it.
const SPOTS=[{bay:3,at:6.4},{bay:0,at:-5.2},{bay:4,at:10.4}]
// The first hole cracks the columns around it. So the second bolt brings the tower down
// even for somebody who aims badly or shoots through the same hole again.
const CRACKED=.15
// Metres from the tower, and seconds of the run, after which the player has something
// else in mind.
const FAR=260,LONG=90

export class FirstTarget{
  constructor(arena,player,tower){
    this.name='firstTarget'
    this.arena=arena
    this.player=player
    this.tower=tower
    this.floors=tower.rows.length
    this.p=vec()
    this.seen=-1            // the revision of the city for which the mark is right
    this.hit=false          // the tower has a hole
    this.over=false         // for the rest of this run
    this.look()
  }
  // A free sandbox asks for nothing, and an operation has a goal of its own. With another
  // gravity or with earthquakes nobody knows where the tower comes down.
  get active(){
    const {score,missions,rules}=this.arena
    return !this.over&&score.mode!=='sandbox'&&!missions?.run&&(rules?.gravity??1)===1&&!rules?.disasters
  }
  get line(){return this.hit?'One more shot at the ring.':'Two shots at the ring. The tower falls on the next one.'}

  // The mark moves on when it is hit and the tower still stands.
  look(){
    const {rows,x,z,w}=this.tower,wall=rows[FLOOR]?.tiles,spot=wall&&SPOTS.find(({bay})=>wall[bay].alive)
    this.seen=this.arena.revision
    this.hit=rows.some(row=>row.scar>0)
    this.tower.frail=this.hit&&!this.over?CRACKED:0
    if(spot)this.p.set(x-w*.5,wall[0].p.y,z+spot.at)
  }
  // It falls, or something else has become more important. Stars for a hole in this very
  // tower are part of it.
  get past(){
    const {arena:{score,response,time},tower,player:{eye}}=this
    return tower.rows.length<this.floors||score.counts.tower>0||time>LONG||
      !this.hit&&response?.level>0||Math.hypot(eye.x-tower.x,eye.z-tower.z)>FAR
  }
  step(){
    if(this.over)return
    if(this.seen!==this.arena.revision)this.look()
    this.over=!this.active||this.past
    if(this.over)this.tower.frail=0
  }
  marks(add){
    if(this.active)add(this.p,'Shoot here','warn',true)
  }
}

export function createFirstTarget(arena,player){
  const tower=arena.city.towers.find(b=>b.x===PLACE.x&&b.z===PLACE.z&&b.rows.length>FLOOR)
  return tower&&player?new FirstTarget(arena,player,tower):null
}
