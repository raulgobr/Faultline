import {vec} from './common.js'
import {streetTarget} from './dispatch.js'
import {createLamps} from './district-lamps.js'
import {DistrictExodus} from './district-exodus.js'
import {DryCars} from './dry-cars.js'
import {CUT} from './districts.js'
import {Job} from './repairs-crew.js'

// The vans that repair a cut line, `arena.repairs`:
//   .vans        on their way or at work, each {p,district,line,state}
// A van of Breakwater Works sets out for every line that is 'cut' in a district that still
// stands, some four minutes later. It drives there in the street, two workers mend the
// line, and it drives home. Without the van the line stays cut, and the next one comes four
// minutes after that. What one van does is in repairs-crew.js. The other signs of the lines
// in the street are parts of this system as well: the lamps at the entries of the districts,
// the people who leave a fallen one, and the cars without fuel.
const PAUSE=240           // seconds from the cut, or from the last van, to the next one
const MOST=2              // vans at once
const LOOK=.5,AGAIN=12    // seconds between two looks, and until the next one where no road is free
const OFF=130             // metres from the nearest street at which they can still mend something
const SHOWN=150,TOLD=400  // metres for the mark on a van, and for what is said about one
// How far away the workers take notice of these. In metres. Those of a shot carry the
// place of the muzzle, `pierce` and `spark` the place that was hit.
const SCARE={blast:45,collapse:60,impact:30,shoot:20,auto:22,shotgun:24,pierce:9,spark:5,enemyShot:8,rifle:8,
  meteor:48,crushFront:58,tankShot:36,petrolBlast:70}
const BACK={power:'Stop it, or the power comes back',water:'Stop it, or the water comes back',
  fuel:'Stop it, or the fuel comes back',roads:'Stop it, or the road opens again',command:'Stop it, or the radio comes back'}
const STAYS={power:'stays without power',water:'stays without water',fuel:'stays without fuel',roads:'stays cut off',
  command:'stays off the radio'}

export class Repairs{
  constructor(arena,player){
    Object.assign(this,{name:'repairs',arena,player,vans:[],later:new Map(),next:0})
    this.lamps=createLamps(arena)
    this.exodus=new DistrictExodus(arena)
    this.dryCars=new DryCars(arena,player)
  }
  step(dt){
    const {arena,vans}=this,t=arena.time
    this.lamps?.step()
    this.exodus.step()
    this.dryCars.step(t)
    for(let i=vans.length-1;i>=0;i--){
      const job=vans[i],known=job.result
      job.step(dt,t)
      if(job.result&&!known)this.close(job,t)
      if(job.done)vans.splice(i,1)
    }
    if(t<this.next)return
    this.next=t+LOOK
    this.look(t)
  }
  // The line that waits longest enough and is nearest to the player.
  look(t){
    const {arena,vans,later,player}=this,{districts,response}=arena
    // One search for a way in a step is enough, and nobody drives into a flooded city.
    if(!districts||!response||vans.length>=MOST||response.searched||arena.flood?.active)return
    let district=null,line=null,at=null,least=Infinity
    for(const d of districts.list)if(!d.down)for(const l of d.lines){
      if(l.state!==CUT||t<l.since+PAUSE||t<later.get(l)||vans.some(v=>v.line===l))continue
      const p=l.p??districts.middle(d),far=player?.eye?Math.hypot(p.x-player.eye.x,p.z-player.eye.z):0
      if(far<least){least=far;district=d;line=l;at=p}
    }
    if(line)this.send(district,line,at,t)
  }
  send(district,line,at,t){
    const {arena,later}=this,street=streetTarget(at,arena.areas)
    const far=Math.hypot(street.x-at.x,street.z-at.z)>OFF
    const u=far?null:arena.response.deploy('works',vec(street.x,0,street.z))
    if(u)this.vans.push(new Job(arena,u,district,line,at))
    else later.set(line,t+(far?PAUSE:AGAIN))
  }
  // It is known how it went. Only what the player has stopped is worth a word.
  close({result,line,district,u},t){
    if(result==='mended')return
    this.later.set(line,t+PAUSE)
    if(result==='stopped'&&this.heard(u.p))this.say(u.p,'Repair van stopped',`${district.name} ${STAYS[line.id]}`,'good')
  }
  heard(p){return !!this.player?.eye&&p.distanceToSquared(this.player.eye)<TOLD*TOLD}
  say(p,text,sub,tone){this.arena.emit('notice',p.clone(),1,null,{text,sub,tone})}

  event(kind,p,size=1,dir=null,obj=null){
    if(kind==='repairStart'){
      if(obj?.line&&this.heard(p))this.say(p,`Repair van at ${obj.district.name}`,BACK[obj.line.id],'warn')
      return
    }
    if(kind==='districtDown'&&obj?.box)this.exodus.leave(obj)
    const reach=this.vans.length&&p?SCARE[kind]:0
    // Cars that bump into each other are no reason to run.
    if(reach)for(const job of this.vans)job.scare(p,kind==='impact'?reach*Math.min(1,size/5):reach)
  }
  marks(add){
    const eye=this.player?.eye
    if(eye)for(const {p,state} of this.vans)if(state!=='leaving'&&p.distanceToSquared(eye)<SHOWN*SHOWN)add(p,'Repair van','warn')
  }
  dispose(){
    this.vans.length=0
    this.later.clear()
    this.exodus.dispose()
    this.dryCars.dispose()
    this.arena=this.player=this.lamps=null
  }
}
export function createRepairs(arena,player){
  return new Repairs(arena,player)
}
