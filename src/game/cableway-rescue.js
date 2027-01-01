import {Firecopter} from './firecopter.js'

// People who hang in a cabin that does not move. The helicopters of the city fly to them
// and have no time for anybody else, until everybody is out of the cabins. One of them
// shows: it is the one of the fire brigade, and the bucket on its line hangs at the door.
//   bound   helicopters that are busy here: the police takes them off those it sends
const BOUND=2
const SURE=3,RESCUED=180        // seconds until somebody calls for help, and until all are out
const STILL=.05                 // m/s
const FROM=900,ABOVE=21,ASIDE=5 // metres to the side from which it comes, above the cabin, and beside the rope
const hangs=c=>c.hanging&&c.state!=='dock'&&c.aboard>0&&Math.abs(c.v)<STILL

class Lifter extends Firecopter{
  // It goes where the cabin is, and not to the water.
  dip(){this.go('lift',this.cabin.p.x+this.cabin.side*ASIDE,this.cabin.p.z)}
  wanted(d){return this.phase==='lift'?Math.max(this.cabin.p.y+ABOVE+Math.max(0,d-12)*.12,d>60?super.wanted(d):0):super.wanted(d)}
  // From the side on which the player is not.
  come(cabin,eye){
    this.cabin=cabin
    this.start(cabin.p.x+((eye?.x??0)<cabin.p.x?FROM:-FROM),cabin.p.z+FROM*.3)
  }
  over(cabin){
    if(cabin===this.cabin)return
    this.cabin=cabin
    this.dip()
  }
}

export class Rescue{
  constructor(line){
    this.line=line
    this.cabin=null             // that hangs there now
    this.since=0
    this.called=false
    this.lifter=line.arena.wildfire?new Lifter(line.arena.wildfire):null
  }
  get bound(){return this.called?BOUND:0}
  // Several times a second.
  watch(eye){
    const {line,lifter}=this,{arena}=line
    if(!this.cabin||!hangs(this.cabin)){
      const next=line.cabins.find(hangs)??null
      // From one cabin to the next it is the same rescue.
      if(next&&!this.cabin)this.since=arena.time
      this.cabin=next
      if(!next)return this.end()
    }
    const long=arena.time-this.since
    if(!this.called&&long>SURE)this.call(eye)
    if(long>RESCUED)for(const c of line.cabins)if(hangs(c))c.aboard=0
    if(lifter?.phase==='lift')lifter.over(this.cabin)
  }
  call(eye){
    const {line:{arena},cabin,lifter}=this
    this.called=true
    if(lifter&&!lifter.out)lifter.come(cabin,eye)
    arena.emit('notice',cabin.p.clone(),1,null,{text:'Cabins stuck above the pass',sub:'Both helicopters fly to them',tone:'good'})
  }
  end(){
    this.called=false
    const {lifter}=this
    if(lifter?.phase==='lift')lifter.go('home',lifter.craft.p.x<0?-3000:3000,lifter.craft.p.z)
  }
  step(dt){if(this.lifter?.out)this.lifter.step(dt)}
  dispose(){if(this.lifter?.out)this.lifter.leave()}
}
