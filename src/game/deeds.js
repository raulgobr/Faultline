import {UPGRADES} from './upgrades.js'

// What the third step of an upgrade asks for beside its points, `arena.deeds`. It listens to
// the city and calls career.deed(id) with the id of the upgrade once the deed is done.
// Every deed counts once for the whole career, in any run but not in the free sandbox.
const LOOK=.25            // seconds between two looks
const CHAIN=3,CAUGHT=3,STARS=6
const SIGHT=420           // metres that the beam of the arc cutter is followed
const WORKS=12            // seconds after the beam in which a crane or bridge may still come down
const ALOFT=4             // seconds in the air before a landing is one

const nameOf=new Map(UPGRADES.map(u=>[u.id,u]))

class Deeds{
  constructor(arena,player){
    this.name='deeds'
    this.arena=arena
    this.player=player
    this.wait=0
    this.felled=0           // cranes and bridges that were down at the last look
    this.cutUntil=-Infinity
    this.top=0              // the highest star of this hunt
    this.craft=null         // the helicopter that he flies, and for how long it has been up
    this.air=0
  }
  get counts(){
    const {career,score}=this.arena
    return !!career?.deed&&score.mode!=='sandbox'&&!score.ended
  }
  done(id){
    const {arena,player}=this,u=nameOf.get(id)
    if(!this.counts||!arena.career.deed(id))return
    arena.emit('notice',player.eye.clone(),1,null,{text:'Deed done: '+u.deed,sub:u.name+' step 3 is open',tone:'good'})
  }

  event(kind,p,size){
    if(kind==='wellCaught'&&size>=CAUGHT)this.done('well')
    else if(kind==='cleanCut')this.done('charges')
    // Whoever is stopped has not got away.
    else if(kind==='disabled')this.top=0
  }
  step(dt){
    this.land(dt)
    if((this.wait-=dt)>0)return
    this.wait=LOOK
    if(!this.counts)return
    const {score,boss}=this.arena
    if(score.bestChain>=CHAIN)this.done('impulse')
    if(boss?.broken>0)this.done('armor')
    this.cut()
    this.flee()
  }
  // The beam lies on a crane or a bridge, and soon after that one of them is down.
  cut(){
    const {arena,player}=this,{beam,physics,time,score:{counts}}=arena,felled=counts.crane+counts.bridge
    if(beam){
      const hit=physics?.ray(player.eye,player.dir,SIGHT,null,true),{kind,structure}=hit?.obj??{}
      if((kind==='bridge'||structure?.kind==='crane')&&hit.p.distanceToSquared(beam)<9)this.cutUntil=time+WORKS
    }
    if(felled>this.felled&&time<this.cutUntil)this.done('cutter')
    this.felled=felled
  }
  // Stars that the sandbox or an operation holds do not fade, so nobody shakes them off.
  flee(){
    const {response}=this.arena
    if(!response)return
    const {level}=response
    if(response.fixed>=0)this.top=0
    else if(level)this.top=Math.max(this.top,level)
    else{
      if(this.top>=STARS)this.done('getaway')
      this.top=0
    }
  }
  land(dt){
    const {craft}=this.player??{}
    if(craft!==this.craft){
      this.craft=craft
      this.air=0
    }
    if(craft?.wings!=='helicopter')return
    if(!craft.flight.down)this.air+=dt
    else{
      if(this.air>ALOFT&&craft.hp>0)this.done('flight')
      this.air=0
    }
  }
}

export function createDeeds(arena,player){
  return new Deeds(arena,player)
}
