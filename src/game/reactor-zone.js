import {ID,MAT as M,clamp,part,rot,seeded,vec} from './common.js'
import {DEPTH,RADIUS} from './reactor-bowl.js'

// What is left of Dynamo Flats: a glowing pit, and ground on which nobody stays. It
// lasts for the rest of the run. The armor of the player does not recover there, and
// police, engines and ambulances stay outside.
export const WIDE=260            // metres of the zone
const CORE=70                    // metres around the pit with the full dose
const RATE=46                    // millisieverts a second there
const COOLS=420                  // seconds until the pit has lost most of its glow
const LAKE=RADIUS*.36,LEVEL=DEPTH*.68   // metres of the molten floor, and how far down it lies
const PLATES=120,SEEN=1300       // pieces of its crust, and from where they are seen
const NEAR=520                   // metres from which the zone has a mark
const TICK=.25                   // seconds between two words to the counter that crackles
const spot=vec()

// A lake of molten ground on the floor of the pit, and plates of dark crust that swim on
// it. What glows between them is brightest in the middle.
function slag(){
  const random=seeded(8086),parts=[]
  for(const [r,color] of [[LAKE,0x9c3a04],[LAKE*.7,0xcf6408],[LAKE*.34,0xf0a02c]])
    parts.push(part(0,(LAKE-r)*.008,0,2*r,.1,2*r,color,M.GLOW,rot(0,r),'drum'))
  // Small and large ones by turns, pushed over each other. Only cracks stay open.
  for(let i=0;i<PLATES;i++){
    const r=LAKE*1.05*Math.sqrt((i+random())/PLATES),a=i*2.39996+.7*(random()-.5),wide=(i%3?2.1+2.6*random():5+4.6*random())*(.55+.45*r/LAKE)
    parts.push(part(Math.cos(a)*r,.16+.24*random(),Math.sin(a)*r,wide,.34+.3*random(),wide*(.45+.5*random()),[0x0e0c0b,0x15110f,0x0a0909,0x1b1512][i%4],M.PLAIN,
      rot((random()-.5)*.24,random()*6.28,(random()-.5)*.24),'rock'))
  }
  return parts
}
let floor=null

export class Zone{
  constructor(reactor){
    this.reactor=reactor
    this.arena=reactor.arena
    this.p=reactor.p.clone()
    this.dose=0
    this.age=0
    this.cap=Infinity
    this.inside=false
    this.at=vec(this.p.x,0,this.p.z)
    this.seat()
    this.warned=false
    this.tick=0
  }
  // The floor of the pit, which other blasts may still change.
  seat(){this.at.y=Math.max(-LEVEL,this.arena.craters?.heightAt(this.p.x,this.p.z)??0)}
  holds(p){return Math.hypot(p.x-this.p.x,p.z-this.p.z)<WIDE}
  level(p){return clamp((WIDE-Math.hypot(p.x-this.p.x,p.z-this.p.z))/(WIDE-CORE),0,1)}

  step(dt){
    const {reactor,arena}=this,{player}=reactor,eye=player?.eye
    this.age+=dt
    if(!eye)return
    const level=reactor.radiation=this.level(eye)*(eye.y>140?0:1)
    if(!level){
      this.inside=false
      this.cap=Infinity
      return
    }
    if(!this.inside){
      this.inside=true
      if(!this.warned){
        this.warned=true
        reactor.tell('Radiation','Your armor does not recover, only aircraft come','bad')
      }
    }
    if((this.tick-=dt)<=0){
      this.tick=TICK
      arena.emit('reactorDose',eye,level)
    }
    // Behind the armor of a tank only a tenth of it arrives.
    this.dose+=RATE*level*level*dt*(player.craft?.obj?.kind==='tank'?.1:1)
    const {response}=arena
    if(!response||arena.rules?.invulnerable)return
    if(response.hp>this.cap)response.hp=this.cap
    else this.cap=response.hp
  }
  event(){}
  hud(){
    if(!this.inside)return null
    const {radiation}=this.reactor,dose=this.dose<1000?Math.round(this.dose)+' mSv':(this.dose/1000).toFixed(1)+' Sv'
    return {id:'reactor',title:'RADIATION',text:`Dose ${dose}. Armor does not recover here`,bar:radiation,tone:radiation>.6?'bad':'warn'}
  }
  marks(add){
    const eye=this.reactor.player?.eye
    if(eye&&!this.inside&&Math.hypot(eye.x-this.p.x,eye.z-this.p.z)<NEAR)add(spot.copy(this.p).setY(14),'Radiation zone','warn')
  }
  draw(scene){
    const {at,age}=this,{eye}=scene
    if(!eye||at.distanceToSquared(eye)>SEEN*SEEN||!scene.visible(at.x-eye.x,at.y-eye.y,at.z-eye.z,RADIUS))return
    floor??=slag()
    // It sinks as it cools.
    spot.copy(at)
    spot.y-=.5*clamp(age/COOLS,0,1)
    scene.moving.place(scene.model(floor),spot,ID,0)
  }
  dispose(){
    this.reactor=this.arena=null
  }
}
