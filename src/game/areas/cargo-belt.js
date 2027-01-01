import {MAT as M,part,rot,vec} from '../common.js'
import {FLOOR} from './airport-parts.js'
import {HALL,HALLS} from './cargo-plan.js'
import {LINE} from './cargo-stock.js'

// Parcels ride along the high line of the air mail hall and go down one of its slides.
// The belt stops without power, and when somebody breaks a length of it, whatever lay
// there falls to the floor.
const SPEED=1.5,GAP=3.1,RUN=5.4  // metres a second, between two parcels, down a slide
const SEEN=110,LOOK=.3           // metres from which one can see them, seconds between two looks
const BROWN=[0xb08c5c,0x9a7a4c,0xc4a36e,0xa98a5a,0xd9d2c2,0x2c6386,0xb23a24]
const mail=HALLS.find(h=>h.id==='mail')??HALLS[1],LONG=mail.bays*HALL.bay
const level=rot(),slope=[-1,1].map(s=>rot(s*.5))
// Where the slides leave the line, like sorting() in cargo-stock.js.
const SLIDES=Array.from({length:mail.bays},(_,i)=>[-1,1].flatMap(s=>[-3.75,3.75].filter(o=>(i+(o>0))%5!==4).map(o=>({at:(i+.5)*HALL.bay+o,s})))).flat()

export class Belt{
  constructor(arena,sorter){
    this.arena=arena
    this.lines=sorter.members.filter(m=>m.id.startsWith('line'))
    this.whole=this.lines.map(()=>true)
    this.p=vec(mail.x0+LONG/2,LINE.y,LINE.z)
    this.way=0
    this.speed=SPEED
    this.goal=SPEED
    this.look=0
    const n=Math.floor((LONG+RUN)/GAP)
    this.parcels=Array.from({length:n},(_,i)=>{
      const k=i*.618%1,s=[.5+k*.4,.25+(k*7%1)*.3,.4+(k*3%1)*.25]
      return {i,s,exit:SLIDES[i*7%SLIDES.length],part:part(0,0,0,...s,BROWN[i%BROWN.length],M.PLAIN),shown:false,turn:0}
    })
    this.shown=[]                // parts for one picture
    this.place()
  }
  step(dt){
    const {arena}=this
    if(arena.time>=this.look){
      this.look=arena.time+LOOK
      this.check()
    }
    this.speed+=(this.goal-this.speed)*Math.min(1,dt*2.5)
    if(this.speed>.01)this.way+=this.speed*dt
  }
  check(){
    const {lines,whole,arena}=this
    let stands=true
    for(let i=0;i<lines.length;i++){
      if(!lines[i].standing&&whole[i]){
        this.place()
        whole[i]=false
        this.spill(i)
      }
      stands&&=whole[i]
    }
    this.goal=stands&&arena.power?.lit(this.p.x,this.p.z)!==false?SPEED:0
  }
  // Puts every parcel where the belt has carried it by now.
  place(){
    const round=LONG+RUN
    for(const a of this.parcels){
      const way=this.way+a.i*GAP,at=way%round,turn=Math.floor(way/round),{p,q}=a.part
      if(turn!==a.turn){
        a.turn=turn
        a.exit=SLIDES[(a.i*7+turn*5)%SLIDES.length]
      }
      const {exit}=a,down=at-exit.at,high=a.s[1]*.5
      a.shown=at>.9&&down<RUN&&this.whole[Math.min(this.whole.length-1,Math.floor(Math.min(at,exit.at)/HALL.bay))]
      if(!a.shown)continue
      if(down<=0){
        p.set(mail.x0+at,FLOOR+LINE.y+high,LINE.z)
        q.copy(level)
      }else{
        // The curve of the slide, as tools/models/cargo-goods.mjs bends it.
        const t=down/RUN,bend=t*t*(3-2*t)
        p.set(mail.x0+exit.at,FLOOR+3.34-2.5*(t*.55+bend*.45)+high,LINE.z+exit.s*(.8+4.5*t))
        q.copy(slope[exit.s>0?1:0])
      }
    }
  }
  spill(n){
    const {arena}=this
    for(const a of this.parcels){
      const {p,q}=a.part,x=p.x-mail.x0
      if(!a.shown||Math.floor(x/HALL.bay)!==n)continue
      a.shown=false
      arena.addRubble?.({kind:'rubble',active:true,rubble:true,crushed:true,p:p.clone(),q:q.clone(),s:a.part.s.clone(),mass:.02,
        parts:[{...a.part,p:vec(),q:rot()}],breakUntil:arena.time+.3},arena.scatter(1.4))
    }
  }
  draw(scene){
    const {eye}=scene,{p,shown}=this
    if(Math.abs(p.x-eye.x)>SEEN+LONG/2||Math.abs(p.z-eye.z)>SEEN||!scene.visible(p.x-eye.x,p.y-eye.y,p.z-eye.z,LONG/2))return
    this.place()
    shown.length=0
    for(const a of this.parcels)if(a.shown)shown.push(a.part)
    scene.moving.close.parts(shown)
  }
}
