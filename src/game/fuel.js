// What burns at Cinder Point is missing elsewhere. With most of its tanks gone the army
// drives on rations for the rest of the run, and after two minutes the petrol stations
// are dry: they still burn, but nothing is left that could blow up.
export const SHARE=.6           // of the tanks
export const DRY=120            // seconds
const RATIONED=1/1.3            // pace of army vehicles on their way, for 30 % more time
const ARMY={tank:true,apc:true,truck:true}
const LOOK=1

export class Fuel{
  constructor(arena){
    this.arena=arena
    this.short=this.dry=false
    this.dryAt=Infinity
    this.look=0
  }
  step(){
    const {arena}=this,{time,refinery}=arena
    if(time<this.look||this.dry)return
    this.look=time+LOOK
    if(!this.short&&refinery?.vessels?.length&&refinery.gone>=refinery.vessels.length*SHARE){
      this.short=true
      this.dryAt=time+DRY
      this.tell('Fuel runs short','The army drives on rations now')
    }
    if(time<this.dryAt)return
    this.dry=true
    // One that leaks already has petrol left for its own end.
    for(const station of arena.petrol??[])if(station.alive&&station.due===Infinity)station.dry=true
    if(arena.petrol?.some(a=>a.dry))this.tell('Petrol stations are dry','They burn, but they do not blow up any more')
  }
  tell(text,sub){this.arena.emit('notice',this.arena.response.player.eye.clone(),1,null,{text,sub})}
  pace(kind){return this.short&&ARMY[kind]?RATIONED:1}
}
