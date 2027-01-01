import {vec,quat,part,link,ID,MAT as M} from '../common.js'
import {blame} from '../score.js'
import {HUT,SHOTS,TONGUE} from './quarry-plan.js'

// The quarry blasts for itself: a siren, a countdown, and then a row of charges runs
// along the tongue of rock in the pit, whose face slides down. Later rows are cut from
// the great face. It costs the player nothing, and whoever sets the charges off early,
// or shoots the store of explosives, has the blast at once.
//   state  'wait' until `at`, 'warn' until the charges go, 'fire', 'clear'
const FIRST=55,PAUSE=[170,230]       // seconds until the first one, and between two
const WARN=21                    // seconds of siren
const GAP=.17,CLEAR=11           // seconds between two slabs, and until the all-clear
const HORNS=[21,20.2,19.4,10,9.2,3.2,2.2,1.2]   // seconds before it, at which the horn sounds
const NEAR=520                       // metres, farther away nobody would notice
const PUSH=6.5                       // m/s that the charges give the rock
const TOUCH=5                        // metres at which another explosion sets them off
const SPLIT=7                        // slabs of the great face that one blast takes
const STORE=[[0,0,24],[.16,7,15],[.34,-8,16],[.55,3,13],[.8,-4,18]]   // seconds, metres aside, size
const SLIDES=1.9                     // seconds until the hillside above the road follows
const ZERO=quat(),PINK=0xd8643a,CORD=0xe3b13a

export class Blasting{
  constructor(arena,rocks,falls,middle){
    Object.assign(this,{arena,falls,middle,rocks,state:'wait',at:FIRST,left:0,horn:0,row:null,charges:[],shots:0,store:null,busy:false})
    const all=rocks.flatMap(s=>s.members)
    // Its own rows first, then lengths of the lowest bench.
    this.rows=SHOTS.map(key=>all.filter(m=>m.id.startsWith(key+'#')))
    const low=all.filter(m=>m.id.startsWith('n0#')).reverse()
    for(let i=4;i+SPLIT<low.length;i+=SPLIT)this.rows.push(low.slice(i,i+SPLIT))
    this.choose()
  }
  choose(){
    while(this.rows.length&&this.rows[0].filter(m=>m.standing).length<2)this.rows.shift()
    this.row=this.rows[0]??null
    this.charges=this.row?this.row.filter(m=>m.standing).map(m=>({m,p:top(m),parts:null})):[]
  }
  get armed(){return this.state==='warn'}
  step(dt,near){
    if(this.state==='wait'){
      if(!near||!this.row)return
      this.at-=dt
      if(this.at<=0)this.warn()
      return
    }
    this.left-=dt
    if(this.state==='warn'){
      while(this.horn<HORNS.length&&this.left<=HORNS[this.horn]){
        this.arena.emit('quarryHorn',vec(HUT.x,7,HUT.z),HORNS[this.horn]<5?2:1,null,this)
        this.horn++
      }
      if(this.left<=0)this.fire()
    }else if(this.state==='fire')this.run()
    else if(this.left<=0)this.rest()
  }
  warn(){
    this.state='warn'
    this.left=WARN
    this.horn=0
  }
  centre(){return this.charges.length?this.charges[this.charges.length>>1].p.clone():vec(TONGUE.x0,10,(TONGUE.z0+TONGUE.z1)/2)}
  // `paid` if the player has set it off.
  fire(paid=false){
    if(this.state==='fire'||!this.charges.length)return
    this.state='fire'
    this.left=0
    this.next=0
    this.paid=paid
    this.arena.emit('quarryBlast',this.centre(),30,null,this)
  }
  run(){
    while(this.left<=0&&this.next<this.charges.length){
      this.set(this.charges[this.next++])
      this.left+=GAP
    }
    if(this.next<this.charges.length)return
    this.shots++
    this.state='clear'
    this.left=CLEAR
  }
  set({m,p}){
    const {arena}=this
    if(!m.standing)return
    m.push=PUSH
    this.busy=true
    blame(arena,!this.paid,()=>{
      // Whatever is near feels it, the dam as well: these are ordinary explosions.
      arena.blast(p.clone().setY(p.y-3.4),5.2,null,null,null,null)
      if(m.standing)arena.structures.strike(m,1e5,p.clone())
    })
    this.busy=false
    arena.emit('quarryCharge',p.clone(),6,null,m)
  }
  rest(){
    const {arena}=this
    this.state='wait'
    this.at=arena.range(...PAUSE)
    this.choose()
    arena.emit('quarryHorn',vec(HUT.x,7,HUT.z),3,null,this)
  }
  // Somebody else's explosion right at the charges, or at the store.
  event(kind,p,size,obj){
    if(kind==='blast'&&!this.busy&&this.state!=='fire'&&this.charges.length){
      const reach=TOUCH+size*.25
      for(const c of this.charges)if(c.m.standing&&c.p.distanceToSquared(p)<reach*reach)return this.fire(!this.arena.unpaid)
    }
    if(kind==='steelBreak'&&obj?.id==='store'&&obj.structure?.def?.role==='store')this.burst(p,obj.structure)
  }
  // The whole store: one explosion after the other, and the rock around it comes down.
  burst(p,s){
    if(this.store)return
    this.store={p:p.clone(),at:this.arena.time,next:0,unpaid:!!this.arena.unpaid,s,slid:false}
    this.paid=!this.arena.unpaid
    this.arena.emit('quarryBlast',p.clone(),60,null,this)
  }
  chain(){
    const {arena,store}=this
    while(store.next<STORE.length&&arena.time-store.at>=STORE[store.next][0]){
      const [,aside,size]=STORE[store.next++],a=store.next*2.4
      blame(arena,store.unpaid,()=>arena.blast(vec(store.p.x+Math.cos(a)*aside,1.6,store.p.z+Math.sin(a)*aside),size,null,null,null,null))
    }
    if(store.slid||arena.time-store.at<SLIDES)return
    store.slid=true
    blame(arena,store.unpaid,()=>this.falls.slide(store.s))
  }
  // Holes with their caps and the cord from one to the next, on the row that is loaded.
  draw(scene){
    const {eye,moving}=scene
    if(!this.charges.length||this.charges[0].p.distanceToSquared(eye)>150*150)return
    for(let i=0;i<this.charges.length;i++){
      const c=this.charges[i],last=this.charges[i-1]
      if(!c.m.standing)continue
      c.parts??=[part(0,.16,0,.13,.42,.13,PINK,M.PLAIN,ID,'drum'),part(0,.02,0,.5,.1,.5,0x5a554d,M.WALL,ID,'rock'),
        ...last?[link(vec(0,.3),last.p.clone().sub(c.p).add(vec(0,.3)),.03,CORD,M.PLAIN,'rod')]:[]]
      moving.place(scene.model(c.parts),c.p,c.q??=ZERO)
    }
  }
}
// The mouth of the hole: on the slab, a little behind its edge.
function top(m){
  const {p,s,q}=m.shapes[0]
  return vec(0,s.y*.5+.1,s.z*.5-1.7).applyQuaternion(q).add(p).add(m.structure.p)
}
