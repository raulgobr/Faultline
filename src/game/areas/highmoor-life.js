import {clamp,vec} from '../common.js'
import {blame} from '../score.js'
import {buildingAt} from '../blaze-causes.js'
import {Bell} from './highmoor-bell.js'
import {Gathering} from './highmoor-crowd.js'

// Highmoor while it is alive. This is the system `arena.highmoor`.
//
//   .alight     what burns of its chalets, see timber-fire.js
//   .bell       the bell of the chapel, see highmoor-bell.js
//   .flues      chimneys with smoke: {s,p,stands()}, s the chalet or the house
//   .alarm      the village is in danger: the bell tolls, a horn calls, people gather
//
// A burning forest lights the chalets, and these each other. Here the fire goes on to
// the houses at the square, and from a house that burns to the chalets beside it.
const LOOK=.5,CALL=.2             // seconds between two looks around, and between two calls for people
const LEAP=10                     // metres from a chalet to a house, and back
const MANY=3                      // members that burn before the village calls it a fire
const AFTER=7                     // seconds that the bell goes on when all is over
const HORN=13                     // seconds between two calls of the horn
const NEWS=150                    // seconds between two messages
const at=vec(),mark=vec()

export function createHighmoor(arena){
  if(!arena.structures?.list||!arena.city.areas?.some(a=>a.id==='highmoor'))return null
  return new Highmoor(arena)
}

export class Highmoor{
  constructor(arena){
    this.name='highmoor'
    this.arena=arena
    const own=arena.structures.list.filter(s=>s.area==='highmoor')
    this.homes=own.filter(s=>s.def.flue&&s.name==='Chalet')
    this.alight=[]
    this.lit=new Set()                // chalets that have caught fire
    const chapel=own.find(s=>s.def.bell)
    this.bell=chapel?new Bell(chapel,chapel.def.bell):null
    const {towers}=arena.city
    this.flues=[...own.filter(s=>s.def.flue).map(s=>{
      const {id,at}=s.def.flue,m=s.ids.get(id)
      return {s,p:at.clone().applyQuaternion(s.q).add(s.p),next:0,stands:()=>m.standing}
    }),...towers.filter(b=>b.flue).map(b=>({s:b,p:b.flue,next:0,stands:()=>b.rows.length===b.levels&&!arena.blaze?.of(b)}))]
    this.rescue=towers.find(b=>b.name==='MOUNTAIN RESCUE')
    this.gathering=new Gathering(arena)
    this.alarm=false
    this.danger=vec()                 // where it burns
    this.until=this.look=this.call=this.horn=this.news=0
    this.scan=0
  }
  step(dt){
    const {arena,bell}=this,now=arena.time
    bell?.step(dt,arena)
    if(this.alarm&&now>=this.call){
      this.call=now+CALL
      this.gathering.call(this.danger)
    }
    if(now<this.look)return
    this.look=now+LOOK
    this.around()
    this.watch(now)
  }
  // What burns in the village, and what stands beside it: one of them at a look.
  around(){
    const {arena,homes,alight}=this,{blaze,timber}=arena,s=homes[this.scan++%homes.length]
    alight.length=0
    if(timber)for(const f of timber.list)if(f.m.structure.area==='highmoor')alight.push(f)
    if(!blaze)return
    if(s&&timber)for(const {b,count,unpaid} of blaze.fires){
      const x=clamp(s.p.x,b.x-b.w/2,b.x+b.w/2),z=clamp(s.p.z,b.z-b.d/2,b.z+b.d/2)
      if(count>2&&Math.hypot(s.p.x-x,s.p.z-z)<s.radius+LEAP&&arena.random()<.25)blame(arena,unpaid,()=>timber.ignite(at.set(x,5,z),s.radius+LEAP))
    }
    if(!alight.length)return
    for(const f of alight)if(!this.lit.has(f.m.structure))this.caught(f.m.structure)
    const f=alight[this.scan%alight.length],b=f.heat>.7&&arena.random()<.3&&buildingAt(arena,f.p,LEAP)
    if(b&&!blaze.of(b))blame(arena,f.unpaid,()=>blaze.ignite(b,f.p,.8))
  }
  caught(s){
    this.lit.add(s)
    const v=this.arena.wildfire?.town?.villages?.find(v=>v.name==='Highmoor')
    if(v)v.lost++
  }
  // Whether the village is in danger, and from where.
  watch(now){
    const {arena,bell}=this,from=this.source()
    if(from){
      this.danger.copy(from)
      this.until=now+AFTER
      if(!this.alarm&&this.alight.length>=MANY&&now>=this.news){
        this.news=now+NEWS
        arena.emit('notice',from.clone(),1,null,{text:'Highmoor burns',sub:'The bell calls everybody to the square',tone:'warn'})
      }
    }
    const before=this.alarm
    this.alarm=now<this.until
    if(bell)bell.rope=this.alarm&&bell.hangs
    if(!this.alarm)return
    if(!before)this.horn=now+1.5
    if(now<this.horn||!(this.rescue?.rows.length>1))return
    this.horn=now+HORN
    arena.emit('alphorn',mark.set(this.rescue.x-6.5,this.rescue.top+4.4,this.rescue.z+2.9).clone(),1)
  }
  source(){
    const {wildfire,blaze,cableway}=this.arena,{alight}=this
    // The avalanche from the summit ends at the first chalets.
    if(cableway?.snow?.front>=0)return cableway.snow.at(cableway.snow.front)
    if(alight.length>=MANY)return alight[0].p
    if(blaze)for(const f of blaze.fires)if(f.b.neighborhood==='Highmoor'&&f.count>1)return f.eye
    if(wildfire?.town?.threat?.name!=='Highmoor')return null
    let best=null,least=Infinity
    for(const b of wildfire.plumes.list){
      const d=Math.hypot(b.p.x-98,b.p.z+1416)
      if(d<least){least=d;best=b.p}
    }
    return best
  }
  event(kind,p,size){
    if(!p||!(size>0))return
    if(kind==='explosion'||kind==='blast'||kind==='planeCrash')this.bell?.push(this.arena,p,size)
  }
  draw(scene,view,castShadows){this.bell?.draw(scene,castShadows)}
  marks(add){
    const {alight}=this
    if(alight.length>4)add(mark.copy(alight[0].p).setY(alight[0].p.y+10),'Chalets on fire','bad')
  }
  dispose(){this.arena=null}
}
