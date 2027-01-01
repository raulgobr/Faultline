import {TAU,UP,quat,rot,vec} from './common.js'
import {BIOME,biomeAt,heightAt} from './terrain.js'
import {NATURE} from './world.js'
import {blame} from './score.js'
import {gradient,groundUnder,inCountry} from './terrain-contact.js'

// Rockfall. A blast on a steep hillside, a bowl that is torn into it, a stamping foot
// or an earthquake breaks boulders loose. They are bodies like any other rubble: they
// roll and jump downhill through the trees, over cars and people and into the
// villages, until the ground is level enough to hold them.
const STEEP=.42               // rise per metre from which a stone does not hold, about 23 degrees
const MOST=26                 // boulders that are on their way or lie where they stopped
const LATEST=40               // seconds that one is watched
const QUAKE={every:.55,around:130}
const GREY=[0x827f78,0x74716b,0x8b877f,0x7b7974,0x6a6863]
const ROUGH=17                // the material of broken ground, whose grain sticks to the piece
const grade={x:0,z:0},at=vec(),push=vec()
// Three boxes turned against each other are round enough to roll.
const TURNS=[rot(0,0),rot(Math.PI/4,0,Math.PI/5),rot(0,Math.PI/4,Math.PI/4)]

// What a blow does to the slope: [stones, least size, largest size].
function crumbs(steep,bare,size){
  const loose=Math.min(1,(steep-STEEP)/.5)
  return {count:Math.round((bare?2.5:.8)+loose*(bare?5:2.4)*Math.min(1.3,size/12)),least:.45,most:Math.min(2.3,.9+loose*.7+size*.045)}
}
export class Rockfall{
  constructor(arena){
    this.name='rockfall'
    this.arena=arena
    this.stones=[]
    this.quake=0
    this.wait=0
    this.unpaid=false
  }
  event(kind,p,size){
    if(kind==='quakeStart'){
      this.quake=Math.min(1,(size||1)*.8)
      // Whose earthquake it is: what its stones hit is paid only if the player set it off.
      this.unpaid=!!this.arena.unpaid
    }else if(kind==='quakeEnd')this.quake=0
    else if((kind==='excavate'||kind==='blast'&&size>7||kind==='bossStep')&&p&&p.z<NATURE.bottom)this.loosen(p,kind==='bossStep'?7:size)
  }
  // A blow at p with a reach of `size` metres.
  loosen(p,size){
    if(!inCountry(p.x,p.z)||p.y-heightAt(p.x,p.z)>size*.6)return 0
    gradient(p.x,p.z,grade,4)
    const steep=Math.hypot(grade.x,grade.z)
    if(steep<STEEP)return 0
    const {arena}=this,kind=biomeAt(p.x,p.z),{count,least,most}=crumbs(steep,kind===BIOME.ROCK||kind===BIOME.SNOW,size)
    let n=0
    for(let i=0;i<count;i++){
      const turn=arena.random()*TAU,far=size*(.35+.55*arena.random())
      at.set(p.x+Math.cos(turn)*far,0,p.z+Math.sin(turn)*far)
      n+=this.drop(at,least+(most-least)*arena.random()**1.7,p,size)?1:0
    }
    return n
  }
  // One boulder out of the ground at a place, away from p and downhill.
  drop(place,size,p=null,force=0){
    const {arena,stones}=this,{x,z}=place
    if(stones.length>=MOST||!inCountry(x,z))return null
    gradient(x,z,grade,2)
    const steep=Math.hypot(grade.x,grade.z)
    if(steep<STEEP*.8)return null
    const s=vec(size,size*(.72+.2*arena.random()),size*(.8+.25*arena.random())),round=s.clone().multiplyScalar(.74)
    const stone={kind:'rubble',boulder:true,active:true,rubble:true,s,q:rot(arena.random()*TAU,arena.random()*TAU),
      p:vec(x,groundUnder(arena,x,z)+size*.34,z),
      parts:[{p:vec(),q:quat(),s:s.clone(),shape:'crag',mat:ROUGH,color:GREY[Math.floor(arena.random()*GREY.length)]}],
      hulls:TURNS.map(q=>({p:vec(),q,s:round,weight:1}))}
    push.set(-grade.x,0,-grade.z).normalize().multiplyScalar(1.5+3.5*arena.random())
    if(p)push.add(at.set(x-p.x,0,z-p.z).setLength(Math.min(7,force*.3))).setY(2+Math.min(6,force*.25)*arena.random())
    arena.addRubble(stone,push,false)
    // It starts to roll the way that it goes.
    stone.body.setAngvel(at.crossVectors(UP,push).multiplyScalar(.9/size),true)
    stone.body.setAngularDamping(.34)
    stone.body.enableCcd(true)
    stones.push({body:stone,born:arena.time,dust:0,air:0})
    return stone
  }
  step(dt){
    if(this.quake)this.shake(dt)
    const {stones,arena}=this
    for(let i=stones.length-1;i>=0;i--){
      const a=stones[i],{body}=a.body
      if(!body||arena.time-a.born>LATEST||body.isSleeping()){stones.splice(i,1);continue}
      this.trail(a,dt)
    }
  }
  // Every time that one touches the slope it throws up earth.
  trail(a,dt){
    const {arena}=this,{p,s}=a.body,u=a.body.body.linvel(),speed=Math.hypot(u.x,u.y,u.z)
    a.dust-=dt
    const low=p.y-s.y*.5-groundUnder(arena,p.x,p.z)
    if(low>.35){a.air+=dt;return}
    const landed=a.air>.16
    a.air=0
    if(speed<4||a.dust>0&&!landed)return
    a.dust=.16
    at.copy(p).setY(p.y-s.y*.5)
    arena.emit('trackDust',at.clone(),Math.min(1.6,.35+speed*.045)*Math.min(1.4,s.x),vec(u.x,0,u.z).multiplyScalar(.2))
  }
  // The mountains around the player while the earth quakes.
  shake(dt){
    const {arena}=this,eye=arena.viewer??arena.origin
    if(!eye||eye.z>NATURE.bottom+60||(this.wait-=dt)>0)return
    this.wait=QUAKE.every/this.quake
    for(let i=0;i<5;i++){
      const turn=arena.random()*TAU,far=30+QUAKE.around*arena.random()
      at.set(eye.x+Math.cos(turn)*far,0,eye.z+Math.sin(turn)*far)
      if(!inCountry(at.x,at.z)||biomeAt(at.x,at.z)===BIOME.WATER)continue
      gradient(at.x,at.z,grade,3)
      if(Math.hypot(grade.x,grade.z)>STEEP*1.5&&blame(arena,this.unpaid,()=>this.drop(at,.6+1.5*arena.random()**2)))return
    }
  }
  dispose(){this.stones.length=0}
}
export function createRockfall(arena){
  return arena.city.expanded?new Rockfall(arena):null
}
