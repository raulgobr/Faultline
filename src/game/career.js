// What the player keeps from one run to the next, in a record of its own beside
// the preferences: points to spend, upgrades and the results of the missions.
export const careerKey='faultline.career.v1'
const LIMIT=1e9
const count=v=>Number.isFinite(v)?Math.min(LIMIT,Math.max(0,Math.floor(v))):0

// A damaged or foreign record must never keep the game from starting.
export function readCareer(saved){
  const out={points:0,earned:0,owned:{},missions:{}}
  if(!saved||typeof saved!=='object')return out
  out.points=count(saved.points)
  out.earned=Math.max(out.points,count(saved.earned))
  for(const [id,level] of Object.entries(saved.owned??{}))if(count(level))out.owned[id]=Math.min(20,count(level))
  for(const [id,m] of Object.entries(saved.missions??{})){
    if(m&&typeof m==='object')out.missions[id]={medal:Math.min(3,count(m.medal)),best:count(m.best),done:count(m.done)}
  }
  return out
}

export class Career{
  constructor(store=globalThis.localStorage){
    this.store=store
    let saved=null
    try{saved=JSON.parse(store?.getItem(careerKey)??'null')}catch{/* starts afresh */}
    Object.assign(this,readCareer(saved))
  }
  save(){
    const {points,earned,owned,missions}=this
    try{this.store?.setItem(careerKey,JSON.stringify({points,earned,owned,missions}))}catch{/* private window */}
  }
  // Points for destruction and for missions. They are saved by whoever calls.
  credit(n){
    this.points=count(this.points+n)
    this.earned=count(this.earned+n)
  }
  level(id){return this.owned[id]??0}
  buy(id,price){
    if(this.points<price)return false
    this.points-=price
    this.owned[id]=this.level(id)+1
    this.save()
    return true
  }
  finish(id,medal,score){
    const old=this.missions[id]??{medal:0,best:0,done:0}
    this.missions[id]={medal:Math.max(old.medal,medal),best:Math.max(old.best,count(score)),done:old.done+1}
    this.save()
  }
}
