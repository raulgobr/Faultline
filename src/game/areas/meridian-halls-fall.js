import {TAU,UP,clamp,vec} from '../common.js'
import {blame} from '../score.js'
import {letGo,giveWay} from '../steelwork-fall.js'
import {tell} from '../steelwork-damage.js'
import {BARE} from './meridian-halls-models.js'
import {distant} from './meridian-halls-afar.js'

// What the public halls of Meridian do beyond every other structure (steelwork.js): the
// dome of the arena springs open when its ring breaks, and panes rain out of whatever
// comes loose or is hit by a blast. A system of systems.js: arena.halls.
const GROAN=.4,ROUND=1.5     // seconds until the next joint goes, and until all have
const LAST=9                 // seconds until the last piece counts as landed
const NEAR=2.6               // times its own radius within which a blast takes the glass
const PANES=5                // members that may lose their glass in one step
const speed=vec(),turn=vec(),at=vec()
const angleOf=m=>Math.atan2(m.c.x,m.c.z)

// The arena. Its ring holds the dome together like a hoop holds a barrel.
export class Dome{
  constructor(s){
    this.s=s
    this.revision=s.revision
    this.hoop=[]
    this.shell=[]
    for(const def of s.def.members){
      if(def.ring!==undefined)this.hoop[def.ring]=def.id
      if(def.shell)this.shell.push({id:def.id,tier:def.shell})
    }
    this.queue=null
    this.done=false
  }
  // Costs one comparison while nothing happens.
  step(arena,halls){
    if(this.queue)return this.unzip(arena,halls)
    if(this.done||this.s.revision===this.revision)return
    this.revision=this.s.revision
    const gap=this.hoop.findIndex(id=>!this.s.ids.get(id).standing)
    if(gap>=0)this.spring(arena,gap,halls)
  }
  // The joints let go one after the other, both ways round from the gap.
  spring(arena,gap,halls){
    const n=this.hoop.length,half=n/2
    this.queue=[]
    for(let d=1;d<=half;d++)for(const way of d<half?[1,-1]:[1])
      this.queue.push({id:this.hoop[(gap+way*d+n)%n],at:arena.time+GROAN+ROUND*(d-1)/half+arena.random()*.04})
    this.queue.sort((a,b)=>a.at-b.at)
    this.done=true
    this.until=arena.time+LAST
    this.landing=0
    const m=this.s.ids.get(this.hoop[gap]),p=m.p.clone()
    arena.emit('creak',p,9,null)
    arena.emit('steelGroan',p.clone(),10,null,m)
    this.loosen(arena,halls)
  }
  unzip(arena,halls){
    const {s,queue}=this
    let gone=null
    while(queue.length&&queue[0].at<=arena.time){
      const m=s.ids.get(queue.shift().id)
      if(!m.standing)continue
      m.on=[]
      m.footed=false
      gone=m
    }
    if(gone){
      blame(arena,s.unpaid,()=>{
        giveWay(arena.structures,s,{})
        tell(arena.structures,s)
      })
      if(queue.length%4===0)arena.emit('steelBreak',gone.p.clone(),4,null,gone)
    }
    if(s.revision!==this.revision)this.loosen(arena,halls)
    this.land(arena)
    if(arena.time>this.until)this.queue=null
  }
  // What has just come loose gets its way: the ring springs outwards, the shell folds in,
  // the higher the quicker, with the inner edge of every piece going down first.
  loosen(arena,halls){
    this.revision=this.s.revision
    for(const id of this.hoop)this.push(arena,id,m=>{
      const a=angleOf(m)
      speed.set(Math.sin(a)*3.4,.9,Math.cos(a)*3.4)
      turn.set(-Math.cos(a)*.5,(arena.random()-.5)*.5,Math.sin(a)*.5)
    })
    for(const {id,tier} of this.shell)this.push(arena,id,m=>{
      const a=angleOf(m),lead=tier===3?0:.75+arena.random()*.5
      speed.set(-Math.sin(a)*1.5*lead,-1.2-.5*tier,-Math.cos(a)*1.5*lead)
      turn.set(-Math.cos(a)*.42*lead,0,Math.sin(a)*.42*lead)
    })
    for(const {id,tier} of this.shell){
      const m=this.s.ids.get(id)
      if(m.standing||m.bare)continue
      halls.shatter(arena,m,null)
      if(tier===3)this.hub=m
    }
  }
  push(arena,id,aim){
    const m=this.s.ids.get(id),w=m.wreck
    if(m.standing||m.sprung||!w?.body)return
    m.sprung=true
    if(w.sprung)return
    w.sprung=true
    letGo(w)
    aim(m)
    w.body.setLinvel(speed,true)
    w.body.setAngvel(turn,true)
  }
  // The middle strikes the court with the board under it. Dust runs up the tiers.
  land(arena){
    const w=this.hub?.wreck
    if(!this.hub||this.landing||w?.body&&w.p.y-this.s.p.y>8&&arena.time<this.until-LAST*.5)return
    this.landing=1
    for(let i=0;i<4;i++){
      const a=i/4*TAU
      arena.emit('crushFront',at.set(this.s.p.x+Math.sin(a)*9,this.s.p.y+1,this.s.p.z+Math.cos(a)*9).clone(),11,vec(Math.sin(a),0,Math.cos(a)),{width:22,depth:22,storeys:1,volume:900,speed:14})
    }
    arena.emit('slabLand',vec(this.s.p.x,this.s.p.y+1,this.s.p.z),2600)
  }
}

export class Halls{
  constructor(arena,list){
    this.name='halls'
    this.arena=arena
    this.domes=list.filter(s=>s.def.role==='arena').map(s=>new Dome(s))
    // Members with panes, by structure: id to square metres of glass.
    this.glass=new Map(list.map(s=>[s,new Map(s.def.members.filter(a=>a.glass).map(a=>[a.id,a.glass]))]))
    this.waiting=[]
    this.swept=new Set()
  }
  step(){
    const {arena,domes,waiting}=this
    for(let i=0;i<domes.length;i++)domes[i].step(arena,this)
    if(arena.reactor?.state==='blast')this.sweep(arena.reactor)
    for(let n=0;waiting.length&&n<PANES;n++){
      const {m,dir}=waiting.shift()
      this.shatter(arena,m,dir)
    }
  }
  event(kind,p,size,dir,obj){
    if(kind==='steelBreak'){
      if(obj?.kind==='structure'&&this.glass.has(obj.structure))this.shatter(this.arena,obj,dir)
    }else if(kind==='blast')this.gust(p,size*NEAR)
  }
  // The shock wave of the reactor runs over the town, and every hall loses its glass when
  // it arrives.
  sweep({p,front}){
    for(const s of this.glass.keys()){
      if(this.swept.has(s)||Math.hypot(s.p.x-p.x,s.p.z-p.z)>front)continue
      this.swept.add(s)
      this.gust(s.p,s.radius*2)
    }
  }
  // The panes within r metres of a blast wait for their turn, the nearest ones first.
  gust(p,r){
    for(const [s,glass] of this.glass){
      if(!glass.size||(s.p.x-p.x)**2+(s.p.z-p.z)**2>(r+s.radius)**2)continue
      const hit=[]
      for(const id of glass.keys()){
        const m=s.ids.get(id),d=m.p.distanceTo(p)-m.s.length()*.35
        if(m.standing&&!m.bare&&d<r)hit.push({m,d,dir:m.p.clone().sub(p).normalize()})
      }
      hit.sort((a,b)=>a.d-b.d)
      this.waiting.push(...hit)
    }
  }
  // Takes the panes out of a member, wherever it is by now. The frame stays.
  shatter(arena,m,dir){
    const area=this.glass.get(m.structure)?.get(m.id.replaceAll('~',''))
    if(!area||m.bare)return false
    m.bare=true
    const swap=a=>BARE[a.shape]?{...a,shape:BARE[a.shape]}:a,w=m.wreck
    m.parts=m.parts.map(swap)
    if(w)for(const a of w.parts)a.shape=BARE[a.shape]??a.shape
    else m.structure.revision++
    const p=(w?at.copy(m.c).sub(w.com).applyQuaternion(w.q).add(w.p):m.p).clone()
    arena.emit('glassRain',p,clamp(Math.sqrt(area),2,9),dir,{s:m.s,q:m.box.q.clone().premultiply(m.structure.q),area})
    arena.emit('shatter',p.clone(),clamp(Math.sqrt(area)*.6,1.5,5),dir??UP,{glazing:1})
    return true
  }
  dispose(){
    this.glass.clear()
    this.waiting.length=this.domes.length=0
    this.arena=null
  }
}

const ROOFS=/^(vault|shell|crown|hub)/    // members that are glass more than anything else
export function createHalls(arena){
  const list=(arena.structures?.list??[]).filter(s=>s.def.halls)
  for(const s of list)for(const m of s.members)m.distant=distant(m,ROOFS.test(m.id))
  return list.length?new Halls(arena,list):null
}
