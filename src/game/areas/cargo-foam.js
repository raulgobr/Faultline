import {vec} from '../common.js'
import {gravity} from '../gravity.js'

// The foam cannons at the corners of the fuel farm. While their red plant stands and has
// power they cover whatever burns next to them: it takes longer to boil over, and the
// tanks around it stay cool. That buys half a minute, no more. Whoever wants the chain at
// full speed shoots the plant first.
const SUPPLY=30                  // seconds of foam in the plant
const REACH=50,BEAT=.15          // metres, seconds between two doses
const FLIGHT=31                  // metres a second
const HOLDS=.55                  // of the time that passes, a covered tank does not feel
export const COOLER=.5           // of the heat still gets through

export class Foam{
  constructor(arena,works){
    this.arena=arena
    this.works=works
    this.plant=arena.objects?.find(o=>o.foam)??null
    this.at=this.plant?.p.clone()
    this.cannons=(arena.objects??[]).filter(o=>o.kind==='monitor'&&works.holds(o.p)).map(o=>({o,home:o.p.clone(),nozzle:o.p.clone().setY(o.p.y+.9),
      jet:{end:vec(),rise:0,foam:true}}))
    this.jets=[]                 // as drawJet of effects-water.js wants them
    this.left=SUPPLY
    this.next=0
  }
  // Does anything come out of the cannons now?
  get flows(){return this.jets.length>0}
  ready(){
    const {arena,plant}=this
    if(this.left<=0||!plant||!this.cannons.length)return false
    if(plant.p.distanceToSquared(this.at)>1||!arena.objects.includes(plant))this.left=0
    return this.left>0&&arena.power?.lit(this.at.x,this.at.z)!==false
  }
  step(now){
    if(now<this.next)return
    this.next=now+BEAT
    const {jets,works}=this
    jets.length=0
    if(!works.alight.length||!this.ready())return
    for(const c of this.cannons){
      if(c.o.p.distanceToSquared(c.home)>.6)continue
      const v=this.nearest(c.home)
      if(v)this.cover(c,v)
    }
    if(jets.length)this.left-=BEAT
  }
  nearest(p){
    let best=null,least=REACH*REACH
    for(const v of this.works.alight){
      const d=(v.fire.x-p.x)**2+(v.fire.z-p.z)**2
      if(d<least){least=d;best=v}
    }
    return best
  }
  cover(c,v){
    const {arena,jets}=this,{jet,nozzle}=c,wide=v.r*.7
    jet.end.copy(v.fire)
    jet.end.x+=(Math.random()-.5)*wide
    jet.end.z+=(Math.random()-.5)*wide
    const flight=nozzle.distanceTo(jet.end)/FLIGHT
    jet.rise=.5*gravity*flight*flight
    v.due+=BEAT*HOLDS
    jets.push(c)
    if(arena.viewer&&nozzle.distanceToSquared(arena.viewer)<300*300)arena.fx?.mist?.(nozzle,jet.end,jet.rise)
  }
}
