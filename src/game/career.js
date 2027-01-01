import {payBack} from './refund.js'

// What the player keeps from one run to the next, in a record of its own beside
// the preferences: points to spend, upgrades, the results of the missions, deeds, the
// districts that have fallen and the best of all runs.
// Several tabs may be open with one storage. So every change is made to what the
// storage holds at that moment, never to what this tab remembers of it.
export const careerKey='faultline.career.v1'
// So many steps of an upgrade can be had for points alone. The next one asks for its deed
// as well, see deeds.js.
export const FREE_STEPS=2
// The best of all runs, by the names that the result of a run has, see ending.js.
export const RECORDS=['districts','buildings','floors','chain','bridges','army','out','best']
const LIMIT=1e9,HIGHEST=20,STARS=7
// A tab with 0.16.0 may still be open and write as well. It drops what it does not know,
// but it carries along every number in `owned`. So that is where the mark lies that the old
// upgrades have been paid back, and a second copy of the deeds and the districts.
const MARK='seven',COPIES={deeds:'deed ',fallen:'down '}

const count=v=>Number.isFinite(v)?Math.min(LIMIT,Math.max(0,Math.floor(v))):0
// Reading the property alone throws where the browser blocks it.
function browserStore(){try{return globalThis.localStorage??null}catch{return null}}
// Names that would reach into the object itself instead of adding an entry.
const safe=id=>id!=='__proto__'
// Names with a whole number each, and nothing else.
function numbers(saved,most=LIMIT){
  const out={}
  for(const [id,n] of Object.entries(saved??{}))if(safe(id)&&count(n))out[id]=Math.min(most,count(n))
  return out
}
function pack(record){
  const owned={...record.owned,[MARK]:1}
  for(const [field,word] of Object.entries(COPIES))for(const id in record[field])owned[word+id]=record[field][id]
  return {...record,owned}
}
// `list` is what lay in `owned`. Upgrades that this version does not know may belong to a
// newer one.
function unpack(out,list){
  for(const [name,n] of Object.entries(list)){
    const field=Object.keys(COPIES).find(f=>name.startsWith(COPIES[f]))
    if(field)out[field][name.slice(COPIES[field].length)]??=n
    else if(name!==MARK)out.owned[name]=n
  }
}

// A damaged or foreign record must never keep the game from starting.
export function readCareer(saved){
  const out={points:0,earned:0,back:0,owned:{},missions:{},deeds:{},fallen:{},records:Object.fromEntries(RECORDS.map(id=>[id,0]))}
  if(!saved||typeof saved!=='object')return out
  const owned=numbers(saved.owned,HIGHEST),{back,left}=payBack(owned,!!owned[MARK])
  out.back=count(saved.back)+back
  out.points=count(count(saved.points)+back)
  out.earned=Math.max(out.points,count(saved.earned))
  out.deeds=numbers(saved.deeds,1)
  out.fallen=numbers(saved.fallen)
  unpack(out,left)
  for(const id of RECORDS)out.records[id]=count(saved.records?.[id])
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
    const {saved}=this,record=this.stored()
    Object.assign(this,record)
    // Old upgrades have just been paid back. The storage has to know it before anybody spends
    // something, or another tab would pay them once more.
    if(saved&&record.back!==count(saved.back))this.change()
    // Another tab has bought something, or earned.
    globalThis.addEventListener?.('storage',event=>{
      if(event.key===careerKey)this.refresh()
    })
  }
  // What the storage holds, or null if it cannot be read.
  get saved(){
    if(!this.detached)try{
      const saved=JSON.parse(this.store.getItem(careerKey)||'null')
      return typeof saved==='object'?saved:null
    }catch{/* damaged or blocked */}
    return null
  }
  // The same as a record. Without one it is what is known here.
  stored(){
    const {saved,points,earned,pending,back,owned,missions,deeds,fallen,records,flights,last}=this
    return readCareer(saved??pack({points:points-pending,earned:earned-pending,back,owned,missions,deeds,fallen,records,flights,last}))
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
      this.store.setItem(careerKey,JSON.stringify(pack(record)))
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
  // `from` is the step that the price belongs to. When another tab has bought the
  // same one in the meantime nobody pays twice.
  buy(id,price,from=this.level(id)){
    return !!this.change(record=>{
      const level=record.owned[id]??0
      if(level!==from||level>=HIGHEST||!Number.isFinite(price)||price<0||record.points<price)return false
      if(level>=FREE_STEPS&&!record.deeds[id])return false
      record.points-=price
      record.owned[id]=level+1
      return true
    })
  }
  // The deed for the upgrade of that name. True if it is a new one.
  deed(id){
    if(this.deeds[id])return false
    return !!this.change(record=>{
      const fresh=!record.deeds[id]
      record.deeds[id]=1
      return fresh
    })
  }
  // A district has gone down.
  fell(id){this.change(record=>{record.fallen[id]=count((record.fallen[id]??0)+1)})}
  // Keeps the best of every run. Returns the names of what was better in this one.
  record(result){
    return this.change(record=>RECORDS.filter(id=>{
      const n=count(result?.[id]),better=n>record.records[id]
      if(better)record.records[id]=n
      return better
    }))
  }
  finish(id,medal,score){
    this.change(record=>{
      const old=record.missions[id]??{medal:0,best:0,done:0}
      record.missions[id]={medal:Math.max(old.medal,medal),best:Math.max(old.best,count(score)),done:old.done+1}
    })
  }
  note(last){this.change(record=>{record.last=last})}
  // Everything but the flights and the line about the last run.
  reset(){this.change(record=>{Object.assign(record,readCareer(null))})}
}
