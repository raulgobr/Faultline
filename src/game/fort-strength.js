import {areaAt} from './world.js'

// What the army can send depends on what stands at Fort Calder. Whoever blows up its
// tanks, trucks, helicopters or jets there meets fewer of them for five minutes. Only
// ever fewer: the limits of the difficulty stay what they are.
//
// The most that a wave is short of, once all of a kind are gone.
const POINTS={tank:3,truck:3,helicopter:4,fighter:2}
const PLURAL={tank:'tanks',truck:'trucks',helicopter:'helicopters',fighter:'jets'}
const SHORT=300                 // seconds
const COLLECT=3                 // seconds in which the rest of an attack joins the same news

const parkedAs=kind=>kind==='jet'?'fighter':kind
const list=words=>words.length>1?words.slice(0,-1).join(', ')+' and '+words.at(-1):words[0]

export class FortStrength{
  constructor(arena){
    this.arena=arena
    this.stands={}
    for(const a of arena.city?.parked??[])if(a.area==='fort'){
      const kind=parkedAs(a.kind)
      if(POINTS[kind])this.stands[kind]=(this.stands[kind]??0)+1
    }
    this.losses=[]              // {kind,until}
    this.told={}                // until when a kind has been in the news
    this.newsAt=Infinity
  }
  // Somebody has destroyed a parked vehicle, see damage() in response-losses.js.
  lose({kind,p}){
    if(!this.stands[kind]||areaAt(p.x,p.z)?.id!=='fort')return
    const {time}=this.arena
    this.losses.push({kind,until:time+SHORT})
    if(!(this.told[kind]>time))this.newsAt=Math.min(this.newsAt,time+COLLECT)
  }
  step(){
    const {arena,losses}=this,{time}=arena
    while(losses.length&&losses[0].until<=time)losses.shift()
    if(time<this.newsAt)return
    this.newsAt=Infinity
    const kinds=Object.keys(POINTS).filter(kind=>this.short(kind)&&!(this.told[kind]>time))
    if(!kinds.length)return
    for(const kind of kinds)this.told[kind]=time+SHORT
    arena.emit('notice',arena.response.player.eye.clone(),1,null,{text:'Fort Calder weakened',sub:`Fewer ${list(kinds.map(kind=>PLURAL[kind]))} for 5 minutes`,tone:'good'})
  }
  // How many of a kind are missing in every wave.
  short(kind){
    const stands=this.stands[kind]
    if(!stands||!this.losses.length)return 0
    let gone=0
    for(const a of this.losses)if(a.kind===kind)gone++
    return Math.min(POINTS[kind],Math.ceil(gone*POINTS[kind]/stands))
  }
}
