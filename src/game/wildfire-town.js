import {UP,clamp,vec} from './common.js'
import {blame} from './score.js'
import {GOLDFIELD,HIGHMOOR,HILLS,PINEWOOD,QUARRY,flatAt} from './world.js'
import {buildingAt} from './blaze-causes.js'

// Where the open country ends and houses begin. Flames at the edge take hold of
// what stands within their reach, and sparks fly farther in. From then on a house
// burns like any other, see blaze.js.
export const VILLAGES=[{land:PINEWOOD,name:'Pinewood'},{land:HIGHMOOR,name:'Highmoor'},{land:GOLDFIELD,name:'Goldfield'},
  {land:QUARRY,name:'Greyrock Quarry'},{land:HILLS,name:'Fernhill'}]
const REACH=9,TAKES=.2      // metres beyond the length of the flames, chance per second
const EMBER=8,HOLDS=.4      // metres around a spark that comes down, and its chance
const WARN=140,CALM=230     // metres from which a village is in danger, and out of it again
const SMALL=.42             // of what burns there is a tree, a fence or a stack of timber
const THINGS=5              // of them that burn at the same time
const WOODEN=/tree|timber|log|crate|bench|picnic|hay|bale|fence|shed|hut|pole|pallet/
const at=vec()

export const awayFrom=(a,x,z)=>Math.hypot(Math.max(a.left-x,0,x-a.right),Math.max(a.top-z,0,z-a.bottom))

export class Town{
  constructor(fire){
    this.fire=fire
    this.quiet=0
    this.villages=null
    this.threat=null        // the village that is nearest to the flames
    this.things=null
    this.alight=[]          // {o,paid}
  }
  // Flames of square k lick over the edge.
  reach(k,m,n){
    const {fire}=this,{arena,front,land}=fire
    if(arena.time<this.quiet||fire.random()>TAKES)return
    this.quiet=arena.time+.4
    land.place(k,at)
    at.y=Math.max(at.y,0)+1.5
    const far=REACH+front.high[n]*.6
    if(fire.random()<SMALL&&this.thing(at,far,front.paid[n]))return
    const b=arena.blaze&&buildingAt(arena,at,far)
    if(b)this.kindle(b,at,.9,front.paid[n])
    else this.cabin(at,far,front.paid[n])
  }
  // Cabins and sheds have no storeys, timber-fire.js burns them beam by beam.
  cabin(p,far,paid){
    const {arena}=this.fire,{timber}=arena,m=timber?.nearest(p,far)
    if(!m)return false
    const before=arena.unpaid,first=!timber.list.some(f=>f.m.structure===m.structure)
    arena.unpaid=before||!paid
    try{
      if(!timber.light(m,p))return false
      const v=first&&this.villageAt(p.x,p.z)
      if(v)v.lost++
      return true
    }finally{arena.unpaid=before}
  }
  ember(p,paid){
    const {fire}=this,{arena}=fire
    if(fire.random()>HOLDS)return
    at.set(p.x,clamp(p.y,1,9),p.z)
    const b=arena.blaze&&buildingAt(arena,at,EMBER)
    if(b)this.kindle(b,at,.7,paid)
    else if(!this.cabin(at,EMBER*.6,paid))this.thing(at,EMBER,paid)
  }
  kindle(b,p,heat,paid){
    const {arena}=this.fire,before=arena.unpaid
    arena.unpaid=before||!paid
    try{
      const known=arena.blaze.of(b),lit=arena.blaze.ignite(b,p,heat)
      if(lit&&!known){
        const v=this.villageAt(b.x,b.z)
        if(v)v.lost++
      }
    }finally{arena.unpaid=before}
  }
  // Something of wood that stands there and does not burn yet. Whatever has never been
  // touched has a collider and no body.
  thing(p,far,paid){
    const {arena}=this.fire
    if(this.alight.length>=THINGS)return false
    this.things??=arena.objects.filter(o=>WOODEN.test(o.kind)&&o.p.z<-560)
    let best=null,least=far*far
    for(const o of this.things){
      const d=(o.p.x-p.x)**2+(o.p.z-p.z)**2
      if(d<least&&(o.body||o.collider)&&!(o.fireUntil>0)){least=d;best=o}
    }
    if(!best)return false
    best.fireUntil=arena.time+80
    this.alight.push({o:best,paid})
    blame(arena,!paid,()=>arena.emit('fire',best.p.clone(),clamp(best.s.y*.3,1.2,2.6),UP,best))
    return true
  }
  // What has burnt through falls over.
  spent(){
    const {alight}=this,{arena}=this.fire
    for(let i=alight.length-1;i>=0;i--){
      const {o,paid}=alight[i]
      if(arena.time<o.fireUntil)continue
      alight.splice(i,1)
      if(o.collider&&!o.body)blame(arena,!paid,()=>arena.activate(o))
    }
  }
  villageAt(x,z){
    const land=flatAt(x,z)
    return this.villages?.find(v=>v.land===land)??null
  }
  // How far the flames are from each village, and whether one has been saved.
  look(seconds){
    const {fire}=this,{arena}=fire
    this.villages??=VILLAGES.filter(v=>arena.city?.towers?.some(b=>flatAt(b.x,b.z)===v.land)||arena.structures?.list.some(s=>flatAt(s.p.x,s.p.z)===v.land))
      .map(v=>({...v,away:Infinity,danger:false,thanked:false,lost:0,helped:0,own:0}))
    this.threat=null
    if(this.alight.length)this.spent()
    for(const v of this.villages){
      let away=Infinity
      for(const b of fire.plumes.list)away=Math.min(away,awayFrom(v.land,b.p.x,b.p.z)-b.wide)
      v.away=Math.max(0,away)
      if(!v.danger&&v.away<WARN){
        v.danger=true
        v.helped=fire.saved
        v.own=fire.own
        v.lost=0
        fire.watch.alarm(v)
      }else if(v.danger&&(v.away>CALM||!fire.burning)){
        v.danger=false
        fire.watch.clear(v,fire.saved-v.helped,fire.own-v.own)
      }
      if(v.danger&&(!this.threat||v.away<this.threat.away))this.threat=v
    }
  }
}
