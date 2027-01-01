import {EDGE,vec} from './common.js'

// The convoy: an armored carrier in front, trucks with a squad each, another
// carrier behind. They are ordinary units of the response that take the ordinary
// way into the city, see arrivals.js, only that they have an errand: they drive
// to their place whoever shoots at them, and turn back when no road is left.
// It is a goal like those in missions-goals.js.
const ORDER=['apc','truck','truck','truck','apc'],CARGO='truck'
const PACE=13             // metres per second, no hurry
const SPACING=1.15        // seconds between two of them
const AGAIN=.5            // seconds until another try when the road out is taken
const ARRIVED=8           // metres behind the edge of the island
const INSIDE=1.5*56       // metres from there to the place they want
const LONG=4              // metres from the middle of a truck to its bumper
const PATIENCE=240        // seconds. A truck that is still stuck somewhere by then has been stopped

// Where they want to: straight on behind the bridge.
export function depotOf({at}){
  const deep=EDGE-INSIDE
  return Math.abs(at.x)>Math.abs(at.z)?vec(Math.sign(at.x)*deep,0,at.z):vec(at.x,0,Math.sign(at.z)*deep)
}
const ashore=({p})=>Math.max(Math.abs(p.x),Math.abs(p.z))<EDGE-ARRIVED
// Out of the game: destroyed, thrown off the road, on the way home or given up.
const beaten=(u,units)=>!(u.hp>0)||!u.body||!!u.dislodged||!!u.leaving||!units.includes(u)

export function convoy(arena,bridge,text){
  const {response}=arena,target=depotOf(bridge)
  const all=ORDER.filter(kind=>kind===CARGO).length,units=[],lost=new Set()
  const begun=arena.time
  let called=0,due=0
  // An attack on any of them counts for the medal, and so does one on the bridge.
  const column={near:(p,r)=>units.some(u=>Math.hypot(p.x-u.p.x,p.z-u.p.z)<r+LONG)}
  return {
    text:`${text}  0 / ${all}`,progress:0,keep:false,failed:'',units,targets:[column,bridge],
    call(){
      const kind=ORDER[called]
      // The rest hears of it when the bridge is gone, and turns round out of town.
      if(bridge.left()===0){
        if(kind===CARGO)lost.add(called)
        called++
        return
      }
      const u=response.deploy(kind,target)
      due=arena.time+(u?SPACING:AGAIN)
      if(!u)return
      // On top of whatever comes with the stars.
      u.errand=u.escort=true
      units.push(u)
      called++
    },
    look(){
      if(called<ORDER.length&&arena.time>=due)this.call()
      for(const u of units){
        const {route}=u
        if(route&&!route.out&&u.errand)route.haste=PACE
        if(u.kind!==CARGO||lost.has(u))continue
        if(beaten(u,response.units))lost.add(u)
        else if(ashore(u))this.failed='A truck got through'
      }
      this.progress=arena.time-begun>PATIENCE?1:lost.size/all
      this.text=`${text}  ${lost.size} / ${all}`
    },
    marks(add){
      for(const u of units)if(u.kind===CARGO&&!lost.has(u))add(u.p,'Army truck','warn')
      if(!units.length)add(bridge.at,bridge.name,'info')
    },
    // Those that are left go after the player like everybody else.
    end(){for(const u of units)u.errand=u.escort=false}
  }
}
