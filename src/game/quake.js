import {H,PITCH,UP,clamp,vec} from './common.js'
import {WATER,inWorld,onLand} from './world.js'
import {bridgeShot} from './bridge-damage.js'
import {begin,MOOD,trip} from './crowd-mood.js'
import {anyWay,breakWindows,dropCornice,dropTank,giveWay,sideTowards,soundness,stripRoof,topple,tumbling} from './disaster-harm.js'
import {Cracks} from './quake-cracks.js'

// An earthquake. The ground moves in waves that grow and fade, for about 25
// seconds, and settles in two or three weaker shocks during the next minute.
// The camera stays still: the buildings sway (src/render/tremor.js reads
// `sway`), glass and cornices come down, and a few weak buildings give way,
// one after another. One kind of work is done per step, so that no single
// step has to carry all of it.
const SECONDS=25,ECHO=5.5
const BEAT=5.4                    // seconds from one wave to the next
const REACH=210                   // metres around the player in which it is shown
const FEWEST=3,MOST=7             // buildings that give way
const KINDS=9                     // kinds of work, one after another
const DOWN=vec(0,-1,0)
const LOOSE=new Set(['lamp','sign','bin','newsbox','mailbox','meter','kiosk','vendor','cabinet','rack','shelter','planter','barrier','cafe','bench','hydrant'])
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}

// How hard the ground shakes, from 0 to 1.
export function swell(t,seconds){
  if(t<=0||t>=seconds)return 0
  const beat=Math.min(BEAT,seconds*.8)
  return smooth(0,seconds*.36,t)*(1-smooth(seconds*.7,seconds,t))*(.4+.6*Math.sin(Math.PI*t/beat)**2)
}
// Seconds in which a building of this height swings once to and fro.
export const rhythm=top=>.95+.021*Math.max(0,top)

// Slender, brittle and damaged buildings are the first to give way.
export function weakness(b){
  const slender=Math.min(1,b.top/Math.min(b.w,b.d)*.2),brittle=b.residential?.5:b.style===2||b.style===4?.3:0
  return 3*(1-soundness(b))+slender+brittle
}

export class Quake{
  constructor(arena,player,{seconds,force=1,echo=false,at}={}){
    this.kind='quake'
    this.arena=arena
    this.player=player
    this.echo=echo
    this.force=force
    this.seconds=seconds??(echo?ECHO:SECONDS)
    this.age=0
    this.power=0
    this.turn=0
    this.p=(at??arena.viewer??player?.eye??vec()).clone().setY(0)
    this.due={glass:0,noise:0,roof:0,prop:0,people:0,horn:0,splash:0,deck:0,steel:0}
    // Read by src/render/tremor.js: strength, seconds, first block of a window
    // of 8 x 8, how fast each block swings, and the one that stands still.
    this.sway={power:0,time:0,x:0,z:0,beats:new Float32Array(64),perchX:1e6,perchZ:1e6,perch:0}
    this.stand=null
    this.visit=a=>this.frighten(a)
  }
  get left(){return Math.max(0,this.seconds-this.age)}
  begin(){
    const {arena,p}=this
    this.near=arena.city.towers.filter(b=>b.rows.length&&this.away(b)<REACH).sort((a,b)=>this.away(a)-this.away(b))
    this.loose=arena.objects.filter(o=>LOOSE.has(o.kind)&&!o.active&&o.p.distanceToSquared(p)<130**2)
    this.victims=this.choose()
    this.tune()
    this.plan()
    for(const boat of arena.boats??[])if(boat.afloat&&boat.p.distanceToSquared(p)<620**2)this.rock(boat)
    if(!this.echo){
      const count=2+Number(arena.random()<.5)
      this.shocks=Array.from({length:count},(_,i)=>arena.time+this.seconds+7+(i+.25+.6*arena.random())*46/count)
    }
    arena.emit('quakeStart',p.clone(),this.force,null,{seconds:this.seconds,echo:this.echo})
    if(this.echo)this.tell('Aftershock','Cracked buildings may still fall','bad')
    else this.tell('EARTHQUAKE','Weak buildings fall: keep away from tall ones','bad')
  }
  stop(){
    const {arena}=this
    this.sway.power=0
    arena.emit('quakeEnd',this.p.clone(),this.force,null,{echo:this.echo})
    if(!this.echo&&this.left<=0)this.tell('The shaking stops','Weaker shocks follow within the next minute','warn')
  }
  tell(text,sub,tone){this.arena.emit('notice',this.p.clone(),1,null,{text,sub,tone})}
  card(){
    return {title:this.echo?'AFTERSHOCK':'EARTHQUAKE',text:'Magnitude '+(5+2.1*this.force+this.power*.6).toFixed(1),tone:'bad'}
  }
  away(b){return Math.max(0,Math.hypot(b.x-this.p.x,b.z-this.p.z)-Math.min(b.w,b.d)*.5)}

  // The weakest storeys of a few buildings, spread over the strong part.
  choose(){
    const {arena,echo,force,seconds}=this,inside=arena.inside?.tower,list=[]
    for(const b of this.near){
      const d=this.away(b)
      if(b===inside||b.landmark||b.failure||b.rows.length<2||d<9)continue
      list.push({b,worth:weakness(b)*(.55+.9*arena.random())-Math.abs(d-75)/240})
    }
    list.sort((a,b)=>b.worth-a.worth)
    const count=echo?Math.floor(arena.random()*2.3*force+.3):clamp(Math.round(FEWEST+force*arena.range(0,4)),FEWEST,MOST)
    const victims=[]
    let tall=0
    for(const {b} of list){
      if(victims.length===count)break
      if(b.rows.length>13&&++tall>2)continue
      const n=b.rows.length,f=n<8?Math.floor(arena.random()*2):Math.max(1,Math.floor(n*arena.range(.14,.5)))
      const worst=b.rows.findIndex(row=>row.scar&&row.load<row.capacity*.86)
      victims.push({b,f:worst>=0?worst:f,at:0,way:this.lean(b)})
    }
    // Not two at the same moment, and none before the ground really moves.
    victims.forEach((v,i)=>{v.at=seconds*(.2+.6*(i+.15+.6*arena.random())/Math.max(1,victims.length))})
    return victims
  }
  // Which way it leans: towards what it has already lost, or anywhere.
  lean(b){
    let x=0,z=0
    for(const row of b.rows)if(row.scar)for(const t of row.tiles)if(!t.alive){x+=t.p.x-b.x;z+=t.p.z-b.z}
    return Math.hypot(x,z)>3?vec(x,0,z).normalize():sideTowards(b,anyWay(this.arena).multiplyScalar(9).add({x:b.x,y:0,z:b.z}))
  }
  // Every block swings at the pace of its tallest building.
  tune(){
    const {sway,p,arena}=this
    sway.x=Math.floor(p.x/PITCH)-4
    sway.z=Math.floor(p.z/PITCH)-4
    const tops=new Float32Array(64)
    for(const b of arena.city.towers){
      const i=Math.floor(b.x/PITCH)-sway.x,j=Math.floor(b.z/PITCH)-sway.z
      if(b.rows.length&&i>=0&&i<8&&j>=0&&j<8)tops[i*8+j]=Math.max(tops[i*8+j],b.top)
    }
    // Blocks without a building stand still, or a bridge would come apart
    // where it crosses from one block to the next.
    tops.forEach((top,i)=>{sway.beats[i]=top?Math.PI*2/rhythm(top)*(.94+.12*((i*.618)%1)):0})
  }
  // For somebody on a roof or indoors the whole picture would shake. Their own
  // block stands still, and they watch the others sway.
  hold(dt){
    const {sway,arena,stand}=this
    if(this.turn===0)this.stand=arena.inside?.tower??this.roofOf(arena.viewer)
    const x=stand?Math.floor(stand.x/PITCH):1e6,z=stand?Math.floor(stand.z/PITCH):1e6,same=x===sway.perchX&&z===sway.perchZ
    sway.perch=clamp(sway.perch+(stand&&same?dt*3:-dt*3),0,1)
    if(!same&&!sway.perch){sway.perchX=x;sway.perchZ=z}
  }
  roofOf(eye){
    if(!eye||eye.y<7)return null
    for(const b of this.near)if(eye.y>b.top-2&&eye.y<b.top+12&&Math.abs(eye.x-b.x)<b.w*.5+2&&Math.abs(eye.z-b.z)<b.d*.5+2)return b
    return null
  }
  // Where the road will open. Two or three of the cracks end in a pit.
  plan(){
    const {arena,p,seconds,echo}=this
    this.tears=[]
    const count=echo?1:6
    for(let i=0;i<count;i++){
      const along=arena.random()<.5,line=Math.round((along?p.x:p.z)/PITCH+(i%3-1)*(i>2?1:0))*PITCH
      const off=arena.range(-3.5,3.5),far=(along?p.z:p.x)+arena.range(-1,1)*(22+i*13)
      const x=along?line+off:far,z=along?far:line+off
      const turn=(along?0:Math.PI*.5)+arena.range(-.32,.32)+(arena.random()<.5?Math.PI:0)
      this.tears.push({at:seconds*(.12+.6*(i+arena.random()*.6)/count),x,z,turn,length:arena.range(15,34),pit:!echo&&i%2===1})
    }
  }
  rock(boat){
    const {arena,force}=this,push=.34*force*(boat.make?.roll??1)*.5
    boat.loose=true
    boat.spin.x+=arena.range(-1,1)*push
    boat.spin.z+=arena.range(-.4,.4)*push
  }

  step(dt){
    this.age+=dt
    const {age,arena,sway}=this
    this.power=this.force*swell(age,this.seconds)
    sway.power=this.power
    sway.time=age
    this.hold(dt)
    this.arena.disasters?.cracks?.step(dt)
    if(age>=this.seconds)return false
    switch(this.turn=(this.turn+1)%KINDS){
      case 0:this.fell();break
      case 1:this.glass();break
      case 2:this.noise();break
      case 3:this.roofs();break
      case 4:this.street();break
      case 5:this.traffic();break
      case 6:this.people();break
      case 7:this.ground();break
      default:this.lifelines()
    }
    if(arena.viewer&&!this.echo&&age<this.seconds*.5)this.p.set(arena.viewer.x,0,arena.viewer.z)
    return true
  }
  ready(name,pause){
    if(this.age<this.due[name])return false
    this.due[name]=this.age+pause/Math.max(.25,this.power)
    return true
  }
  fell(){
    const {arena,victims}=this,next=victims[0]
    if(!next||this.age<next.at)return
    // A building that is still falling keeps the machine busy enough.
    if(tumbling(arena)>1){next.at=this.age+.8;return}
    victims.shift()
    const {b,f,way}=next
    if(!b.rows.length||b.failure||f>=b.rows.length)return
    arena.emit('creak',vec(b.x,b.base+(f+.5)*H,b.z).addScaledVector(way,b.w*.5),7,way.clone())
    giveWay(arena,b,f,way)
  }
  some(list,within){
    const n=Math.min(list.length,within)
    return n?list[Math.floor(this.arena.random()**1.6*n)]:null
  }
  // A place on the front that the player can see.
  front(b,out){
    const {arena}=this,way=sideTowards(b,arena.viewer??this.p,out)
    const p=vec(b.x+way.x*b.w*.5,arena.range(5,Math.max(6,Math.min(b.top*.94,70))),b.z+way.z*b.d*.5)
    p[way.x?'z':'x']+=arena.range(-.42,.42)*(way.x?b.d:b.w)
    return p
  }
  glass(){
    if(this.power<.22||!this.ready('glass',.62))return
    const b=this.some(this.near,16)
    if(b?.rows.length&&!b.crushing?.size)breakWindows(this.arena,b,this.front(b,wall),wall,this.arena.range(4,9),7)
  }
  noise(){
    if(this.power<.12||!this.ready('noise',.5))return
    const {arena}=this,b=this.some(this.near,12)
    if(!b?.rows.length)return
    const p=this.front(b,wall)
    if(arena.random()<.62)arena.emit('shatter',p,arena.range(.9,2),wall.clone(),{glazing:.75,brick:!!b.residential})
    else arena.emit('creak',p,arena.range(2,5),wall.clone())
  }
  roofs(){
    if(this.power<.3||!this.ready('roof',.8))return
    const {arena}=this,b=this.some(this.near,14)
    if(!b?.rows.length||b.failure||b.top>170)return
    const chance=arena.random()
    if(chance<.24&&dropTank(arena,b,arena.range(4,6.4)))return
    if(chance>.84&&stripRoof(arena,b,3))return
    dropCornice(arena,b,sideTowards(b,arena.viewer??this.p),arena.range(1.8,3.6))
  }
  street(){
    if(this.power<.2||!this.loose.length||!this.ready('prop',.3))return
    const {arena,loose}=this,i=Math.floor(arena.random()*loose.length),obj=loose[i]
    loose[i]=loose.at(-1)
    loose.pop()
    topple(arena,obj,anyWay(arena),arena.range(1.1,2.6))
  }
  // Everybody on wheels stops, and the alarms of parked cars go off.
  traffic(){
    if(this.power<.1)return
    const {arena,p}=this,{cars,time}=arena
    for(let i=this.lane=((this.lane??0)+1)%6;i<cars.length;i+=6){
      const car=cars[i]
      if(car.active||!car.speed||Math.abs(car.p.x-p.x)>280||Math.abs(car.p.z-p.z)>280)continue
      car.impactStopUntil=Math.max(car.impactStopUntil||0,time+1.4+car.serial%5*.35)
    }
    for(const u of arena.response?.units??[])if(u.hp>0&&u.kind!=='helicopter'&&u.kind!=='fighter')u.holdUntil=Math.max(u.holdUntil||0,time+1.1)
    if(this.power<.25||!this.ready('horn',.55))return
    const car=cars[Math.floor(arena.random()*cars.length)]
    if(car&&!car.speed&&!car.wrecked&&car.p.distanceToSquared(p)<120**2)arena.emit('horn',car.p.clone(),1,null,car)
    else this.due.horn=this.age
  }
  people(){
    const {arena}=this
    if(this.power<.08||!arena.crowd?.nearby||!this.ready('people',.12))return
    arena.crowd.nearby(arena.viewer??this.p,120,this.visit)
  }
  // They run for the middle of the street, crouch when it is worst, and run on.
  frighten(a){
    const {arena,power}=this,{crowd}=arena
    if(a.role!=='civilian'||a.indoor||a.airborne||a.dead||a.down>0||a.injury||a.ragdoll)return
    if(!(a.panic>0)&&!a.act){
      from.set((Math.floor(a.p.x/PITCH)+.5)*PITCH,0,(Math.floor(a.p.z/PITCH)+.5)*PITCH)
      crowd.alarm(a,from)
      return
    }
    if(a.act||a.crossing||a.exit||a.partner||power<.3)return
    const chance=arena.random()
    if(chance<.16*power){
      a.panic=0
      a.v.multiplyScalar(.15)
      begin(a,MOOD.SHELTERING,1.5+arena.random()*2.6,null)
    }else if(chance>1-.03*power)trip(crowd,a,1.4+arena.random())
  }
  ground(){
    const {arena,tears}=this,next=tears[0]
    if(!next||this.age<next.at||!arena.disasters)return
    tears.shift()
    const cracks=arena.disasters.cracks??=new Cracks(arena),{x,z,turn,length,pit}=next
    const crack=onLand(x,z,2)&&cracks.open(x,z,turn,length,arena.range(.2,.42)*(this.echo?.6:1))
    if(!crack)return
    arena.emit('dust',vec(x,.3,z),3.4,UP)
    if(!pit)return
    const [px,pz]=crack.lines[0][Math.floor(crack.lines[0].length*.55)],p=vec(px,0,pz)
    const bowl=arena.craters?.hit(p,arena.range(5.4,7),true)
    if(bowl)arena.excavate(bowl,p)
  }
  // Pipes, steel, bridges and the harbour.
  lifelines(){
    const {arena,p}=this
    if(this.power<.3)return
    if(this.ready('splash',.4)){
      const way=anyWay(arena).multiplyScalar(arena.range(40,240)).add(p).setY(WATER)
      if(!onLand(way.x,way.z)&&inWorld(way.x,way.z))arena.emit('splash',way,arena.range(1.4,3.4))
    }
    if(!this.echo&&this.power>.6&&this.ready('deck',14))this.dropPanel()
    if(this.power>.45&&this.ready('steel',1.7))this.strain()
  }
  // One lane of a bridge loses a plate or two.
  dropPanel(){
    const {arena,p}=this
    let best=null,least=520**2
    for(const bridge of arena.bridges??[])for(const u of bridge.units){
      if(u.role!=='deck'||!u.standing||!u.visible)continue
      const d=u.p.distanceToSquared(p)*(.4+1.2*arena.random())
      if(d<least){least=d;best=u}
    }
    if(!best)return
    const first=Math.floor(arena.random()*best.cells.length)
    for(let i=0;i<2;i++){
      const cell=best.cells[(first+i)%best.cells.length]
      if(cell.alive)bridgeShot(arena,{obj:best,p:cell.at.clone().applyQuaternion(best.q).add(best.p),normal:UP},'cut',DOWN)
    }
  }
  // Cranes, tanks and gantries lose a member that does not carry everything.
  strain(){
    const {arena,p}=this,near=arena.structures?.near?.(p,260)
    if(!near?.length)return
    const s=near[Math.floor(arena.random()*near.length)],high=s.members.filter(m=>m.standing&&m.on.length)
    const m=high[Math.floor(arena.random()*high.length)]
    if(m)arena.structures.strike(m,1e4,m.p.clone(),anyWay(arena))
  }
}
const wall=vec(),from=vec()
