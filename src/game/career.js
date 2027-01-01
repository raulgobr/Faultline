// What the player keeps from one run to the next, in a record of its own beside
// the preferences: points to spend, upgrades and the results of the missions.
// Several tabs may be open with one storage. So every change is made to what the
// storage holds at that moment, never to what this tab remembers of it.
export const careerKey='faultline.career.v1'
const LIMIT=1e9,HIGHEST=20,STARS=7
const count=v=>Number.isFinite(v)?Math.min(LIMIT,Math.max(0,Math.floor(v))):0
// Reading the property alone throws where the browser blocks it.
function browserStore(){try{return globalThis.localStorage??null}catch{return null}}
// Names that would reach into the object itself instead of adding an entry.
const safe=id=>id!=='__proto__'

// A damaged or foreign record must never keep the game from starting.
export function readCareer(saved){
  const out={points:0,earned:0,owned:{},off:{},missions:{}}
  if(!saved||typeof saved!=='object')return out
  out.points=count(saved.points)
  out.earned=Math.max(out.points,count(saved.earned))
  // Upgrades that this version does not know may belong to a newer one.
  for(const [id,level] of Object.entries(saved.owned??{}))if(safe(id)&&count(level))out.owned[id]=Math.min(HIGHEST,count(level))
  for(const [id,off] of Object.entries(saved.off??{}))if(safe(id)&&off&&out.owned[id])out.off[id]=1
  for(const [id,m] of Object.entries(saved.missions??{})){
    if(safe(id)&&m&&typeof m==='object')out.missions[id]={medal:Math.min(3,count(m.medal)),best:count(m.best),done:count(m.done)}
  }
  // Which aircraft the player has flown, and how often the way to one was shown.
  const {led,helicopter,jet}=saved.flights??{}
  if(led||helicopter||jet)out.flights={led:count(led),helicopter:count(helicopter),jet:count(jet)}
  // How the last run went, for the title page.
  const last=saved.last??{},points=count(last.points),buildings=count(last.buildings),districts=count(last.districts)
  if(points||buildings)out.last={points,stars:Math.min(STARS,count(last.stars)),buildings,...districts&&{districts}}
  return out
}

export class Career{
  constructor(store=browserStore()){
    this.store=store
    this.pending=0            // points of this tab that are not in the storage yet
    this.detached=!store      // there is no storage, or it refuses to be written
    this.watchers=new Set()
    Object.assign(this,readCareer(null))
    Object.assign(this,this.stored())
    // Another tab has bought something, or earned.
    globalThis.addEventListener?.('storage',event=>{
      if(event.key===careerKey)this.refresh()
    })
  }
  // The record in the storage. Whatever cannot be read leaves what is known here.
  stored(){
    if(!this.detached)try{
      const text=this.store.getItem(careerKey)
      if(text)return readCareer(JSON.parse(text))
    }catch{/* damaged or blocked */}
    const {points,earned,owned,off,missions,flights,last}=this
    return readCareer({points:points-this.pending,earned:earned-this.pending,owned,off,missions,flights,last})
  }
  // Applies `work` to the newest record, together with the points of this tab.
  // It returns false to change nothing else.
  change(work){
    const record=this.stored()
    record.points=count(record.points+this.pending)
    record.earned=count(record.earned+this.pending)
    this.pending=0
    const done=work?.(record)
    Object.assign(this,record)
    this.write(record)
    this.tell()
    return done
  }
  write(record){
    if(!this.store)return
    try{
      this.store.setItem(careerKey,JSON.stringify(record))
      this.detached=false
    }catch{
      // A private window or a full disk. From now on this tab remembers for itself.
      this.detached=true
    }
  }
  // A page that draws itself again stops watching and starts anew while this runs.
  // Without the copy the loop would find it again each time and never end.
  tell(){for(const heard of [...this.watchers])heard(this)}
  // `heard` is called after every change but not for points as they come in.
  // Returns how to stop that.
  watch(heard){
    this.watchers.add(heard)
    return ()=>this.watchers.delete(heard)
  }
  refresh(){
    const record=this.stored(),{pending}=this
    Object.assign(this,record,{points:count(record.points+pending),earned:count(record.earned+pending)})
    this.tell()
  }
  save(){if(this.pending||this.detached&&this.store)this.change()}
  // Points for destruction and for missions. They are saved by whoever calls.
  credit(n){
    const sum=count(n)
    this.pending+=sum
    this.points=count(this.points+sum)
    this.earned=count(this.earned+sum)
  }
  level(id){return this.owned[id]??0}
  // The level that counts: 0 while the upgrade is switched off.
  active(id){return this.off[id]?0:this.level(id)}
  // `from` is the level that the price belongs to. When another tab has bought the
  // same one in the meantime nobody pays twice.
  buy(id,price,from=this.level(id)){
    return !!this.change(record=>{
      const level=record.owned[id]??0
      if(level!==from||level>=HIGHEST||!(price>=0)||record.points<price)return false
      record.points-=price
      record.owned[id]=level+1
      delete record.off[id]
      return true
    })
  }
  toggle(id,on){
    this.change(record=>{
      if(on)delete record.off[id]
      else if(record.owned[id])record.off[id]=1
    })
  }
  finish(id,medal,score){
    this.change(record=>{
      const old=record.missions[id]??{medal:0,best:0,done:0}
      record.missions[id]={medal:Math.max(old.medal,medal),best:Math.max(old.best,count(score)),done:old.done+1}
    })
  }
  note(last){this.change(record=>{record.last=last})}
  // Points, upgrades and medals. The tally of all runs is not part of it.
  reset(){this.change(record=>{Object.assign(record,readCareer(null))})}
}
