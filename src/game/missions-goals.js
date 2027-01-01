import {PITCH,clamp,vec} from './common.js'
import {landAt} from './world.js'

// The goals that operations are put together from. A maker returns a record that
// missions.js asks ten times a second:
//   text       a line for the card, it may change
//   progress   0 to 1. A goal is reached at 1 and stays reached
//   keep       true: it has to hold until all the others are reached
//   failed     why the operation is lost, '' as long as it is not
//   look(dt)   looks at the city, dt are the seconds since the last look
//   hear(kind,p,size,dir,obj)  optional: whatever the city emits
//   marks(add) optional: its places, see systems.js
//   targets    optional: what it is about, see missions-targets.js. Attacks on them
//              count for the medal
//   end()      optional: the operation is over, whatever has become of it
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

// The chain in which a building is coming down right now, see beginChain() in score.js.
const fallOf=b=>(b?.front??b?.failure)?.chain

// Targets of missions-targets.js have to come down, `n` of them or all. With `by`, a word
// of PLAN in pay.js, only that tool may begin their fall.
export function destroy(list,text,n=list.length,{by=null}={}){
  let last=-1
  return goal(n>1?tally(text,0,n):text,{
    targets:list,
    look(){
      let down=0,most=0
      for(const t of list){
        const left=t.left(),chain=by&&fallOf(t.obj)
        if(left>0)most=Math.max(most,1-left)
        else down++
        if(chain&&chain.cause!==by)this.failed=chain.unpaid?`The army brought ${t.name} down`:`It has to be ${by}s, nothing else`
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
function more(count,n,text,marks=undefined){
  const from=count(),say=now=>n>1?tally(text,now,n):text
  let last=0
  return goal(say(0),{
    look(){
      const now=count()-from
      this.progress=share(now,n)
      if(now!==last)this.text=say(last=now)
    },marks
  })
}
// Rows of the score, see DESTRUCTION in score.js.
export const kills=(arena,kind,n,text,marks)=>more(()=>arena.score.counts[kind]??0,n,text,marks)
// A line that goes on after other words.
export const inside=text=>text[0].toLowerCase()+text.slice(1)
// One of these is enough.
export function either(...goals){
  const say=()=>goals.map((g,i)=>i?inside(g.text):g.text).join(', or ')
  return goal(say(),{
    look(dt){
      for(const g of goals){
        g.look(dt)
        this.progress=Math.max(this.progress,g.progress)
      }
      this.failed=goals.every(g=>g.failed)?goals[0].failed:''
      this.text=say()
    },
    hear(...heard){for(const g of goals)g.hear?.(...heard)},
    marks(add){for(const g of goals)g.marks?.(add)},
    end(){for(const g of goals)g.end?.()},
    targets:goals.flatMap(g=>g.targets??[])
  })
}
// `ride` tells whether this is the right vehicle, see craftOf().
export const craftOf=(...kinds)=>craft=>!!craft&&(kinds.includes(craft.obj?.kind)||kinds.includes(craft.obj?.craft)||kinds.includes(craft.kind))
// Once every one of them is gone for so many seconds there is nothing left to get into.
const MISSED=5
export function board(player,ride,text,target=null){
  let gone=0
  return goal(text,{
    look(dt=0){
      if(ride(player.craft))this.progress=1
      if(this.progress===1||!target)return
      gone=target.at?0:gone+dt
      if(gone>MISSED)this.failed=`${target.name} is gone`
    },
    marks(add){
      const at=target?.at
      if(at)add(at,target.name,'info')
    }
  })
}
// Get to a place, on foot, in the air or in a certain vehicle. With `landed` a helicopter
// has to stand on the ground there.
export function reach(player,place,text,{radius=26,ride=null,landed=false}={}){
  const at=vec(place.x,place.y??6,place.z),far=()=>Math.hypot(player.eye.x-at.x,player.eye.z-at.z)
  const from=Math.max(1,far()-radius),down=craft=>!landed||craft?.flight?.down!==false
  return goal(text,{
    craft:null,            // what the player has come in, for the medal
    look(){
      const {craft}=player,left=far()-radius,there=left<=0&&(!ride||ride(craft))&&down(craft)
      this.progress=there?1:clamp(1-left/from,0,NEARLY)
      if(there)this.craft=craft
    },
    marks(add){add(at,place.name,'info')}
  })
}
// Most of the blocks on land without electricity. A few have a generator.
const DARK=.8
export function blackout(power,text,marks=null){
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
    marks:marks??(add=>{for(const s of power.sources??[])if(s.alive&&s.kind!=='cabinet')add(s.p,s.kind==='substation'?'Substation':'Power station','warn')})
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
// No more than `n` charges, see charges.js. One that is taken back comes with half the size.
// `set` of them are in their places already.
export function charges(n,set=0){
  let used=Math.min(n,set)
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
