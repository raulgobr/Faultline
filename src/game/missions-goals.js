import {PITCH,clamp,vec} from './common.js'
import {landAt} from './world.js'

// The goals that missions are put together from. A maker returns a record that
// missions.js asks ten times a second:
//   text       a line for the card, it may change
//   progress   0 to 1. A goal is reached at 1 and stays reached
//   keep       true: it has to hold until all the others are reached
//   failed     why the mission is lost, '' as long as it is not
//   look(dt)   looks at the city, dt are the seconds since the last look
//   hear(kind,p,size,dir,obj)  optional: whatever the city emits
//   marks(add) optional: its places, see systems.js
//   left()     optional: seconds that are still to go, for the clock on the card
//   end()      optional: the mission is over, whatever has become of it
//   draw(scene)  optional, see systems.js
//   slow       true: the debris of the last blow may still break it
//
// Counters of the score leave out what the city's own forces destroy. Of a
// target with a name it does not matter why it falls.
const share=(now,all)=>all>0?clamp(now/all,0,1):1
const NEARLY=.99
const MARKED=5             // of a long list, the rest is found without a marker
const goal=(text,more)=>Object.assign({text,progress:0,keep:false,failed:'',look(){}},more)
const tally=(text,now,n)=>`${text}  ${Math.min(now,n)} / ${n}`

// --- what has to be reached --------------------------------------------------------------

// Targets of missions-targets.js have to come down, `n` of them or all.
export function destroy(list,text,n=list.length){
  let last=-1
  return goal(n>1?tally(text,0,n):text,{
    look(){
      let down=0,most=0
      for(const t of list){
        const left=t.left()
        if(left>0)most=Math.max(most,1-left)
        else down++
      }
      this.progress=down>=n?1:Math.min(NEARLY,(down+most)/n)
      if(n>1&&down!==last)this.text=tally(text,last=down,n)
    },
    marks(add){
      let shown=0
      for(const t of list)if(shown<MARKED&&t.left()>0&&t.at){add(t.at,t.name,'warn');shown++}
    }
  })
}
// `n` more of something that only ever counts up.
export function more(count,n,text,marks=undefined){
  const from=count()
  let last=0
  return goal(tally(text,0,n),{
    look(){
      const now=count()-from
      this.progress=share(now,n)
      if(now!==last)this.text=tally(text,last=now,n)
    },marks
  })
}
// Rows of the score, see DESTRUCTION in score.js.
export const kills=(arena,kind,n,text,marks)=>more(()=>arena.score.counts[kind]??0,n,text,marks)
// `n` buildings in one chain reaction that begins after the start.
export function chain({score},n,text){
  const first=score.sequence
  let best=0
  return goal(tally(text,0,n),{
    look(){
      const {chain}=score,now=chain&&chain.id>first?chain.buildings:0
      if(now<=best)return
      best=now
      this.progress=share(best,n)
      this.text=tally(text,best,n)
    }
  })
}
// Something that is told by an event. `share` is how far it has come until then, 0 to 1,
// `of` whether the thing that it is told about counts.
export function happens(event,text,{share:near=()=>0,of=()=>true,marks}={}){
  return goal(text,{
    hear(kind,p,size,dir,obj){if(kind===event&&of(obj))this.progress=1},
    look(){if(this.progress<1)this.progress=clamp(near(),0,NEARLY)},
    marks
  })
}
// The walker of the seventh star, see boss.js. It is called at once, and again when it
// has gone home because it could not find anybody.
const AGAIN=3
export function hunt(arena,boss){
  let due=0
  return goal(`Bring down ${boss.title}`,{
    hear(kind){if(kind==='bossFall')this.progress=1},
    look(){
      if(this.progress===1)return
      if(boss.state==='away'&&arena.time>=due){
        due=arena.time+AGAIN
        boss.summon()
      }
      this.progress=boss.hp>0?clamp(1-boss.hp/boss.maxHp,0,NEARLY):0
    }
  })
}
// Time that has to pass. For somebody who hides the clock waits.
export function last(player,seconds,text){
  let held=0
  return goal(text,{
    look(dt){
      if(!player.vanished)held+=dt
      this.text=player.vanished?'Nobody counts the time you hide':text
      this.progress=share(held,seconds)
    },
    left:()=>Math.max(0,seconds-held)
  })
}
// At least so many stars, for so many seconds on end.
export function stars(response,n,seconds,text){
  let held=0
  return goal(text,{
    look(dt){
      held=response.level>=n?held+dt:0
      this.progress=held>=seconds?1:Math.min(NEARLY,.8*share(response.level,n)+.2*share(held,seconds))
      this.text=held?`Hold ${n} stars for ${Math.ceil(seconds-held)} s`:tally(text,response.level,n)
    }
  })
}
// `ride` tells whether this is the right vehicle, see craftOf().
export const craftOf=(...kinds)=>craft=>!!craft&&(kinds.includes(craft.obj?.kind)||kinds.includes(craft.obj?.craft)||kinds.includes(craft.kind))
export function board(player,ride,text,target=null){
  return goal(text,{
    look(){if(ride(player.craft))this.progress=1},
    marks(add){
      const at=target?.at
      if(at)add(at,target.name,'info')
    }
  })
}
// Get to a place, on foot, in the air or in a certain vehicle.
export function reach(player,place,text,{radius=26,ride=null}={}){
  const at=vec(place.x,place.y??6,place.z),far=()=>Math.hypot(player.eye.x-at.x,player.eye.z-at.z)
  const from=Math.max(1,far()-radius)
  return goal(text,{
    look(){
      const left=far()-radius,there=left<=0&&(!ride||ride(player.craft))
      this.progress=there?1:clamp(1-left/from,0,NEARLY)
    },
    marks(add){add(at,place.name,'info')}
  })
}
// Most of the blocks on land without electricity. A few have a generator.
const DARK=.8
export function blackout(power,text){
  const half=32,lands=[]
  power.cells.forEach((on,cell)=>{
    if(on&&landAt((Math.floor(cell/64)-half+.5)*PITCH,(cell%64-half+.5)*PITCH))lands.push(cell)
  })
  let seen=-1
  return goal(text,{
    look(){
      if(power.revision===seen)return
      seen=power.revision
      const dark=lands.reduce((n,cell)=>n+(power.cells[cell]?0:1),0)
      this.progress=share(dark,lands.length*DARK)
      this.text=`${text}  ${Math.min(100,Math.round(100*dark/lands.length))} %`
    },
    marks(add){for(const s of power.sources??[])if(s.alive&&s.kind!=='cabinet')add(s.p,s.kind==='substation'?'Substation':'Power station','warn')}
  })
}

// --- what has to hold ---------------------------------------------------------------------
const rule=(text,more)=>goal(text,{keep:true,progress:1,...more})
// Not one storey or member of these may be lost through the player.
export function spare(list,text,why=null){
  return rule(text,{
    slow:true,
    look(){for(const t of list)if(t.hurt())this.failed||=why??`${t.name} was hit`},
    marks(add){if(list.length<4)for(const t of list)add(t.at,t.name,'good')}
  })
}
export const unbroken=()=>rule('Your armor must hold',{
  hear(kind){if(kind==='disabled')this.failed='Your armor broke'}
})
// Civilians who get under the player's own blade. What a wreck does to bystanders is
// not in his hands and does not count.
export function harmless(most,text='Civilians cut'){
  const met=new Set(),say=()=>`${text}: ${met.size}, at most ${most}`
  return rule(say(),{
    hear(kind,p,size,dir,obj){
      const who=kind==='bladeHit'&&obj?.person
      if(!who||(who.occupation??who.role)!=='civilian'||met.has(who))return
      met.add(who)
      this.text=say()
      if(met.size>most)this.failed=`You cut ${met.size} civilians`
    }
  })
}
// No more than `n` charges, see charges.js. One that is taken back comes with half the size.
export function charges(n){
  let used=0
  const left=()=>`Charges left: ${Math.max(0,n-used)}`
  return rule(left(),{
    hear(kind,p,size){
      if(kind!=='chargeSet')return
      used+=size<1?-1:1
      this.text=left()
      if(used>n)this.failed=`You set more than ${n} charges`
    }
  })
}
