import {limit,finite,random,afar} from './audio-space.js'
import {AREAS,areaAt,landAt} from './world.js'
import {PITCH} from './common.js'
import {lighting} from './looks.js'

// The districts on the shores when nothing happens. Each has a few beds, which
// are loops, and calls, which are single sounds now and then. They swell while
// the listener comes nearer and fade behind him, so one district passes into
// the next. Machines stop when their block has no power or when they lie in
// pieces, insects and birds after a bang, and a market without people is quiet.

const LOOK=.25                    // seconds between two looks at the surroundings
const COUNT=.7                    // seconds between two counts of the people
const REACH=85                    // metres outside a district at which half is left
const SHORE=24                    // metres from the water at which it is heard
const EARSHOT=300                 // metres to a bang that upsets everybody
const CALM=38                     // seconds until birds and insects have forgotten it
const ease=(from,to,dt,time)=>to+(from-to)*Math.exp(-dt/time)

// `spot` names the structure, building or place that makes the sound. Without
// one it comes from everywhere. `mains` says that it needs electricity, `backup`
// that it runs once there is none, and `when` how much of it there is, from the
// state in Ambience.look().
const BEDS=[
  {name:'crickets',area:'hills',texture:'crickets',hz:4300,q:.25,level:.07,when:s=>s.night*s.quiet*s.dry},
  {name:'market',area:'oldtown',texture:'babble',hz:800,q:.12,level:.2,when:s=>s.people*s.quiet*(1-.55*s.night)},
  {name:'hoists',area:'docks',texture:'motor',hz:240,q:.3,level:.16,pitch:.74,mains:true,spot:/crane|gantry/i,radius:14,when:s=>.55+.45*Math.sin(s.t*.31)*Math.sin(s.t*.083)},
  {name:'generator',area:'fort',texture:'diesel',hz:170,q:.2,level:.05,pitch:1.1,mains:true,when:()=>1},
  {name:'works',area:'refinery',texture:'grid',hz:260,q:.2,level:.06,pitch:.5,mains:true,when:()=>1},
  {name:'flare',area:'refinery',texture:'roar',hz:240,q:.14,level:.75,pitch:1.25,spot:/flare/i,radius:6,when:s=>s.flare*(.8+.2*Math.sin(s.t*2.1+Math.sin(s.t*.7)))},
  {name:'cooling',area:'power',texture:'gush',hz:1500,q:.12,level:.42,pitch:1.2,spot:/cooling tower/i,radius:22,mains:true,when:()=>1},
  {name:'reactors',area:'power',texture:'motor',hz:110,q:.3,level:.3,pitch:.42,mains:true,spot:/^reactor/i,radius:24,when:()=>1},
  {name:'diesels',area:'power',texture:'diesel',hz:150,q:.2,level:.5,pitch:.86,backup:true,spot:/^diesel/i,radius:9,when:()=>1},
  {name:'turbines',area:'power',texture:'grid',hz:200,q:.2,level:.07,pitch:1,mains:true,when:()=>1},
  {name:'visitors',area:'pier',texture:'babble',hz:900,q:.12,level:.17,pitch:1.05,when:s=>s.people*s.quiet},
  {name:'apron',area:'airport',texture:'whine',hz:1100,q:.5,level:.05,pitch:.52,when:s=>s.quiet},
  {name:'airfield',area:'airport',texture:'air',hz:700,q:.4,level:.02,when:()=>1},
  {name:'hall',area:'concourse',texture:'babble',hz:720,q:.12,level:.15,pitch:.95,when:s=>s.people*s.quiet},
  {name:'village',area:'highmoor',texture:'babble',hz:850,q:.12,level:.09,when:s=>s.people*s.quiet*(1-.6*s.night)},
  {name:'sawmill',area:'pinewood',texture:'millsaw',hz:1200,q:.1,level:.55,mains:true,spot:/sawmill/i,radius:9,when:s=>1-s.night},
  {name:'crusher',area:'quarry',texture:'crusher',hz:560,q:.1,level:.7,mains:true,spot:/crusher/i,radius:9,when:s=>1-s.night}
]
// Where people are counted, because they can be heard.
const CROWDED=['oldtown','pier','concourse','highmoor']
// Single sounds: seconds between two of them, and where they come from around
// the listener, in metres [near, far, low, high].
const CALLS=[
  {kind:'gull',area:'docks',every:[2.5,8],from:[20,75,9,30],when:s=>(1-s.night)*s.quiet*s.dry},
  {kind:'gull',area:'pier',every:[5,14],from:[25,80,10,30],when:s=>(1-s.night)*s.quiet*s.dry},
  {kind:'container',area:'docks',every:[9,24],from:[70,150,3,14],mains:true,when:s=>s.quiet},
  {kind:'steam',area:'refinery',every:[5,15],from:[25,90,3,18],when:()=>1},
  {kind:'boarding',area:'airport',every:[26,55],from:[30,70,4,8],mains:true,when:s=>s.quiet}
]
const middle=a=>({x:(a.left+a.right)*.5*PITCH,z:(a.top+a.bottom)*.5*PITCH})
const spot=()=>({level:1,high:1,pan:0,rate:1,distance:0,cut:20000})
const outside=(a,x,z)=>Math.hypot(Math.max(0,a.left*PITCH-x,x-a.right*PITCH),Math.max(0,a.top*PITCH-z,z-a.bottom*PITCH))
// Machines work as long as most of their frame stands. A building has rows.
const stands=o=>!o.down&&!(o.share<.6)&&o.rows?.length!==0

export class Ambience{
  constructor(){
    this.beds=BEDS.map(bed=>({...bed,from:spot(),share:0,power:bed.backup?0:1,at:null,obj:null}))
    this.calls=CALLS.map(call=>({...call,due:0}))
    this.state={t:0,night:0,dry:1,quiet:1,people:0,flare:1}
    this.near=new Map(AREAS.map(a=>[a.id,0]))
    this.centres=new Map(AREAS.map(a=>[a.id,middle(a)]))
    this.waves=spot()
    this.reset()
    this.arena=this.structures=null
  }
  reset(){
    this.time=null
    this.next=this.counted=0
    this.shore=0
    this.alarm=-Infinity
    for(const bed of this.beds)bed.share=0
  }
  // Bangs scare whatever lives there. Gulls go up crying first.
  notice(ear,kind,p,loud,t){
    if(loud<.7||Math.hypot(p.x-ear.eye.x,p.z-ear.eye.z)>EARSHOT)return
    if(t-this.alarm>CALM*.5)for(const call of this.calls)if(call.kind==='gull'&&call.due>t+1.4)call.due=t+random(.3,1.4)
    this.alarm=t
  }
  // What makes the sounds of a district. Builders name their structures.
  locate(arena){
    this.arena=arena
    this.structures=arena.structures
    const named=[...arena.structures?.list??[],...arena.city.places??[]]
    for(const bed of this.beds){
      if(!bed.spot)continue
      const o=named.find(o=>o.area===bed.area&&bed.spot.test(o.name+' '+o.category)&&stands(o))
      const p=o?.p??o
      bed.obj=o??null
      bed.at=o&&Number.isFinite(p?.x)?{x:p.x,y:finite(p.y)+Math.min(finite(o.height,6),30),z:p.z}:null
    }
  }
  look(ear,arena,t){
    this.next=t+LOOK
    const {eye}=ear,{state,near}=this,look=lighting(arena.look),here=areaAt(eye.x,eye.z),high=1/(1+(Math.max(0,eye.y-8)/70)**2)
    for(const a of AREAS){
      const share=a===here?1:1/(1+(outside(a,eye.x,eye.z)/REACH)**2)
      near.set(a.id,share<.04?0:share*high)
    }
    state.night=finite(look.night)
    state.dry=1-limit(2.4*finite(arena.weather?.rain),0,1)
    // It goes out with its mast, or when no more gas reaches it.
    state.flare=arena.refinery?.flare?.burning===false?0:1
    this.sea=eye.y<16&&!arena.flood?.active&&!landAt(eye.x,eye.z,SHORE)?1:0
    if(t<this.counted)return
    this.counted=t+COUNT
    let people=0
    if(CROWDED.some(id=>near.get(id)))for(const a of arena.crowd?.people??[]){
      if(a.p&&!(a.panic>0)&&a.hp!==0&&(a.p.x-eye.x)**2+(a.p.z-eye.z)**2<48*48)people++
    }
    state.people=limit(people/14,0,1)
    for(const bed of this.beds)if(bed.obj&&!stands(bed.obj))return this.locate(arena)
  }
  step(ear,loops,arena,player,t){
    if(!arena?.city)return
    if(arena!==this.arena||arena.structures!==this.structures)this.locate(arena)
    if(t>=this.next)this.look(ear,arena,t)
    const dt=limit(t-(this.time??t),0,.25),{state,near}=this
    this.time=t
    state.t=t
    state.quiet=limit((t-this.alarm-4)/CALM,0,1)
    // An engine beside the ear drowns all of it, and so do closed windows.
    const own=player?.craft?.obj?.32:1,cut=ear.home?800:player?.craft?.obj?1600:20000,walls=ear.home?.4:own
    for(const bed of this.beds)this.lay(ear,loops,arena,bed,near.get(bed.area),walls,cut,dt)
    this.shore=ease(this.shore,this.sea??0,dt,1)
    if(this.shore>.01||loops.live.has('waves'))loops.set('waves',{texture:'wash',hz:620,q:.3,
      level:.062*this.shore*walls*(.55+.45*Math.sin(t*.9+1.6*Math.sin(t*.31))),pitch:.62,smooth:.35,cut})
    for(const call of this.calls)this.call(ear,arena,call,near.get(call.area),t)
  }
  powered(arena,area,at){
    if(!arena.power?.lit)return true
    const {x,z}=at??this.centres.get(area)
    return arena.power.lit(x,z)
  }
  lay(ear,loops,arena,bed,near,walls,cut,dt){
    if(bed.spot&&!bed.at){
      // What made the sound has come down, or was never built.
      bed.share=0
      if(loops.live.has(bed.name))loops.hush([bed.name])
      return
    }
    const wanted=near?limit(bed.when(this.state),0,1):0
    if(!wanted&&bed.share<.004&&!loops.live.has(bed.name)){bed.share=0;return}
    bed.share=ease(bed.share,wanted*(bed.at?1:near),dt,.9)
    // Machines run down when the current fails, and their pitch goes with them.
    if(bed.mains||bed.backup)bed.power=ease(bed.power,this.powered(arena,bed.area,bed.at)===!bed.backup?1:0,dt,1.1)
    const level=bed.level*bed.share*walls*bed.power,pitch=(bed.pitch??1)*(.3+.7*bed.power)
    if(!bed.at)return loops.set(bed.name,{texture:bed.texture,hz:bed.hz,q:bed.q,level,pitch,smooth:.3,cut})
    const {from}=bed
    afar(ear,bed.at,bed.radius,from)
    from.cut=Math.min(from.cut,cut)
    loops.set(bed.name,{texture:bed.texture,hz:bed.hz,q:bed.q,level:level*(.35+.65*from.high),pitch,smooth:.3,from})
  }
  call(ear,arena,call,near,t){
    if(near<.35){call.due=Math.max(call.due,t+.5);return}
    if(!call.due||t<call.due){call.due||=t+random(.5,call.every[0]);return}
    call.due=t+random(...call.every)
    // The first cries after a bang come although nobody is calm.
    const upset=call.kind==='gull'&&t-this.alarm<2.5?1-this.state.night:0
    if(Math.random()>Math.max(upset,call.when(this.state))||call.mains&&!this.powered(arena,call.area))return
    const [inner,outer,low,high]=call.from,a=random(0,Math.PI*2),d=random(inner,outer)
    ear.play(call.kind,{x:ear.eye.x+Math.cos(a)*d,y:random(low,high),z:ear.eye.z+Math.sin(a)*d},near)
  }
}
