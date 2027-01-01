import {inside} from './missions-goals.js'
import {MISSIONS} from './missions-list.js'
import {absent} from './missions-targets.js'

// Where the operations wait for the player. The name of one stands over its place from a
// distance, and close to it E starts it, see prompt.js. Each step looks at one of them: at
// those around the player twice a second, at the rest of the map seldom.
const NEAR=60,SHOWN=200    // metres for the key and for the name
const AROUND=420           // metres, more than anybody flies between two seldom looks
const OFTEN=.5,SELDOM=3    // seconds between two looks
const HIGH=70              // metres above the place, from higher up nobody means it

const apart=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
// The places of an operation: its own, else that of the first target that has one, else
// whatever its goals mark. They may move, so these are the points themselves.
export function placesOf(mission,found,arena,player){
  const own=mission.spot?.(found,arena)
  if(own)return [own].flat()
  const first=Object.values(found).flat().find(target=>Number.isFinite(target?.at?.x))
  if(first)return [first.at]
  const places=[]
  for(const goal of mission.goals(found,arena,player))if(!goal.keep)goal.marks?.(p=>places.push(p))
  return places
}

export class Offers{
  constructor(missions){
    this.missions=missions
    this.entries=MISSIONS.map(mission=>({mission,place:null,due:0}))
    this.turn=0
    this.nearest=null
    this.offer=null
  }
  step(){
    const {entries,missions}=this,entry=entries[this.turn]
    this.turn=(this.turn+1)%entries.length
    if(!missions.player||missions.arena.time<entry.due)return
    this.survey(entry)
    this.choose()
  }
  // Is it still to be had, and which of its places is the closest?
  survey(entry){
    const {arena,done,player}=this.missions,{mission}=entry,{eye}=player
    const found=done.has(mission.id)?null:mission.find(arena)
    let least=Infinity
    entry.place=null
    if(found&&!absent(found))for(const p of placesOf(mission,found,arena,player)){
      const away=apart(p,eye)
      if(away<least){least=away;entry.place=p}
    }
    entry.due=arena.time+(least<AROUND?OFTEN:SELDOM)
  }
  choose(){
    const {missions}=this,{eye}=missions.player
    let best=null,least=NEAR
    for(const entry of this.entries){
      const {place}=entry
      if(!place||eye.y-place.y>HIGH)continue
      const away=apart(place,eye)
      if(away<least){least=away;best=entry}
    }
    if(best===this.nearest)return
    this.nearest=best
    if(!best)return void (this.offer=null)
    // "Clean cut: fell the marked tower with six charges"
    const {id,title,brief}=best.mission
    this.offer={text:`${title}: ${inside(brief)}`,act:()=>missions.start(id)}
  }
  // None for now. The next step looks again.
  clear(){
    if(!this.nearest&&!this.entries.some(entry=>entry.place))return
    this.nearest=this.offer=null
    for(const entry of this.entries){
      entry.place=null
      entry.due=0
    }
  }
  marks(add){
    const {eye}=this.missions.player
    for(const {mission,place} of this.entries)if(place&&apart(place,eye)<SHOWN)add(place,mission.title,'info')
  }
}
