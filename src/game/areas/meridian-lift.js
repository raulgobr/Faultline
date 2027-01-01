import {MAT as M,clamp,part,quat,rot,vec} from '../common.js'
import {TAG} from '../tracks.js'
import {placeMoving} from './pier-models.js'
import {BASE} from './meridian-towers-plates.js'
import {NEEDLE,model} from './meridian-models.js'
import {RAIL,railAt} from './meridian-towers-needle.js'

// The lift of the needle: a cabin of glass on a rail outside the shaft. Whoever
// walks in is taken to the other end, there is no button. It needs the mains:
// without them it creeps down on its battery. When the shaft breaks below it, it
// falls, and lets its passenger go.
const STAND=1.68                 // from the feet of the player to the eye
export const TOP=NEEDLE.pod+1.82
const FLOOR=.13
const SPEED=14,PULL=4.5,CREEP=3  // metres per second, per second squared
const WAIT=.9                    // seconds in the cabin until the door closes
const WIDE=2.5,DEEP=2.3,HIGH=2.7
const NEAR=9,CALL=60             // metres from which it comes, and from which nobody sees it jump
const GLASS=0xb5d2d6

const pane=(x,z,w,d)=>part(x,HIGH/2,z,w,HIGH-.1,d,GLASS,M.GLASS)
// Glass on two sides; the door is open while it waits.
const shell=()=>[model('mdCabin'),...[-1,1].map(s=>({...part(s*WIDE/2,HIGH/2,0,DEEP-.1,HIGH-.1,.05,GLASS,M.GLASS),q:rot(0,Math.PI/2)}))]
const door=()=>[...shell(),pane(0,DEEP/2,WIDE-.1,.05)]

export class Lift{
  constructor(arena,needle){
    this.arena=arena
    this.needle=needle
    this.h=0                      // metres above its lower end
    this.v=0
    this.goal=0
    this.wait=0
    this.used=false               // its passenger has not got out since the last ride
    this.rider=null
    this.gone=false
    this.p=vec()
    this.turn=RAIL.angle+needle.def.yaw
    this.q=rot(0,this.turn)
    this.open=shell()
    this.shut=door()
    this.offset=vec()
    // What has to stand for it to work, from the ground up.
    this.shaft=needle.members.filter(m=>/^shaft|^cup/.test(m.id))
    this.place()
  }
  place(){
    const r=railAt(this.h)
    this.p.set(this.needle.p.x+Math.sin(this.turn)*r,BASE+FLOOR+this.h,this.needle.p.z+Math.cos(this.turn)*r)
  }
  get resting(){return this.v===0&&this.h===this.goal}
  get lit(){return this.arena.power?.lit(this.needle.p.x,this.needle.p.z)!==false}
  // The place of a point on the floor of the cabin: across the door, and towards it.
  within(eye,spare=0){
    const o=this.offset.set(eye.x-this.p.x,eye.y-STAND-this.p.y,eye.z-this.p.z).applyQuaternion(back.copy(this.q).conjugate())
    return Math.abs(o.x)<WIDE/2+spare&&Math.abs(o.z)<DEEP/2+spare&&o.y>-.6&&o.y<1.2
  }
  step(dt,player){
    if(this.gone)return
    if(!this.whole())return this.fall(player)
    if(!player)return
    const inside=!player.craft&&!player.flying&&this.within(player.eye)
    if(this.resting){
      if(!inside){this.wait=0;this.used=false;this.call(player);return}
      if(this.used||!this.lit&&!this.h)return
      if((this.wait+=dt)<WAIT)return
      this.rider=player
      this.goal=this.h?0:TOP
      this.wait=0
    }
    this.drive(dt)
    if(this.rider)this.carry(inside)
  }
  // It comes to the floor where somebody stands before the door.
  call({eye,craft}){
    if(craft||!this.lit)return
    const other=this.h?0:TOP,r=railAt(other),x=this.needle.p.x+Math.sin(this.turn)*r-eye.x,z=this.needle.p.z+Math.cos(this.turn)*r-eye.z
    if(x*x+z*z>NEAR*NEAR||Math.abs(eye.y-STAND-other-BASE)>4)return
    // Nobody waits for a lift that is out of sight.
    this.h=Math.abs(this.h-other)>CALL?clamp(this.h,other-CALL,other+CALL):this.h
    this.goal=other
    this.place()
  }
  drive(dt){
    if(!this.lit)this.goal=0
    const left=this.goal-this.h,way=Math.sign(left),most=this.lit?SPEED:CREEP
    const pace=Math.min(most,Math.abs(this.v)+PULL*dt,Math.sqrt(2*PULL*Math.abs(left))+.12)
    this.v=way*pace
    if(Math.abs(left)<=pace*dt){this.h=this.goal;this.v=0}else this.h+=this.v*dt
    this.place()
  }
  carry(inside){
    const {rider,offset}=this
    // Whoever flies out through the open top is on his own.
    if(rider.flying||rider.craft||!inside&&!this.within(rider.eye,3)){this.rider=null;return}
    offset.x=clamp(offset.x,-WIDE/2+.45,WIDE/2-.45)
    offset.z=clamp(offset.z,-DEEP/2+.45,DEEP/2-.45)
    offset.setY(STAND).applyQuaternion(this.q)
    rider.eye.copy(this.p).add(offset)
    rider.velocity.y=0
    if(!this.resting)return
    this.rider=null
    this.used=true
  }
  // Is everything there that carries the rail up to the cabin?
  whole(){
    for(const m of this.shaft){
      if(m.p.y-m.structure.p.y>this.h+8&&!this.rider)return true
      if(!m.standing)return false
    }
    return true
  }
  fall(player){
    const {arena}=this
    this.gone=true
    if(this.rider===player)player.velocity.y=Math.min(0,this.v)
    this.rider=null
    arena.emit('steelBreak',this.p.clone(),3,vec(0,1,0))
    arena.addRubble({kind:'rubble',active:true,rubble:true,crushed:true,p:this.p.clone().setY(this.p.y+HIGH/2),q:this.q.clone(),s:vec(WIDE,HIGH,DEEP),
      parts:this.open.map(a=>({...a,p:a.p.clone().setY(a.p.y-HIGH/2)})),originTower:this.needle,breakUntil:arena.time+.3},vec(0,-1,0))
  }
  draw(scene){
    if(this.gone)return
    const {eye}=scene,d=this.p.distanceToSquared(eye)
    if(d>SEEN*SEEN||!scene.visible(this.p.x-eye.x,this.p.y-eye.y,this.p.z-eye.z,3))return
    placeMoving(scene,this.resting?this.open:this.shut,this.p,this.q,scene.tracks.follow(this,this.p,this.q)*TAG,false)
  }
  card(){
    return this.rider?{id:'lift',title:this.goal?'Lift to the Sky Deck':'Lift to the street',text:Math.round(this.h)+' m',bar:this.h/TOP,tone:'info'}:null
  }
}
const SEEN=700,back=quat()
