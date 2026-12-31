// CPU cost of the simulation, split by system, with no browser and no drawing.
//   node --max-old-space-size=512 tools/sim/bench.mjs [scene,scene] [--areas] [--json]
// Scenes are deterministic for one build of the solver on one machine.
import {performance} from 'node:perf_hooks'
import {Arena} from '../../src/game/arena.js'
import {Physics} from '../../src/game/physics.js'
import {Player} from '../../src/game/player.js'
import {Crowd} from '../../src/game/crowd.js'
import {Effects} from '../../src/game/effects.js'
import {Response} from '../../src/game/response.js'
import {vec,seeded} from '../../src/game/common.js'

const dt=1/60
const names=process.argv.slice(2).filter(a=>!a.startsWith('--')).join(',').split(',').filter(Boolean)
const json=process.argv.includes('--json'),areas=process.argv.includes('--areas')

// Exclusive time per wrapped method: a nested timer is paid by the inner one.
const spent=new Map(),stack=[]
function timed(proto,name,label=name){
  const inner=proto[name]
  if(typeof inner!=='function')return
  proto[name]=function(...args){
    const now=performance.now()
    if(stack.length)spent.set(stack.at(-1)[0],(spent.get(stack.at(-1)[0])??0)+now-stack.at(-1)[1])
    stack.push([label,now])
    try{return inner.apply(this,args)}
    finally{
      const end=performance.now(),[own,from]=stack.pop()
      spent.set(own,(spent.get(own)??0)+end-from)
      if(stack.length)stack.at(-1)[1]=end
    }
  }
}
timed(Physics.prototype,'step','physics step')
timed(Physics.prototype,'sync','query rebuild')
for(const name of ['ray','responseRay','launchBlocked','move'])timed(Physics.prototype,name,'rays')
timed(Physics.prototype,'attach','body creation')
timed(Physics.prototype,'read','pose copy')
timed(Arena.prototype,'rebuild','tower remesh')
timed(Arena.prototype,'advanceFalls','falling spans')
timed(Arena.prototype,'resolve','contact response')
timed(Arena.prototype,'step','arena other')
timed(Response.prototype,'step','responders')
timed(Crowd.prototype,'step','crowd')
timed(Effects.prototype,'step','particles')

function start(){
  Math.random=seeded(10987)
  const player=new Player(),fx=new Effects()
  const arena=new Arena('free',(kind,p,s,dir,obj)=>{
    if(kind==='excavate')fx.craters=arena.craters
    if(kind==='slabLand')return
    fx.emit(kind,p,s,player.eye,dir,obj)
    arena.crowd?.event(kind,p,s,dir,obj)
    arena.response?.event(kind,p,s)
  },false,{areas})
  arena.fx=fx
  arena.detail=2
  arena.crowd=new Crowd(arena)
  arena.response=new Response(arena,player)
  return {arena,player,fx}
}
function aim(player,eye,target){
  player.eye.set(...eye)
  const d=vec(...target).sub(player.eye).normalize()
  player.yaw=Math.atan2(-d.x,-d.z)
  player.pitch=Math.asin(d.y)
  player.orient()
}
// Each scene: [tick, eye, target, weapon, hold]
const scenes={
  idle:{ticks:300,shots:[]},
  tower:{ticks:600,shots:[[10,[3,66,96],[25.5,37.5,31.4],0,36]]},
  barrage:{ticks:900,shots:[
    [10,[3,66,96],[25.5,37.5,31.4],0,36],
    [150,[3,90,96],[-31,30,31],0,36],
    [300,[3,90,96],[31,24,-31],3,4],
    [450,[-3,90,-20],[-31,24,-85],3,4],
    [600,[3,90,-20],[31,30,-85],0,36],
  ]},
  // One pump of the station on the south quay. The tanks follow by themselves.
  petrol:{ticks:900,shots:[[10,[-70,2,166],[-83,1.3,187.6],0,3]]},
}
await Physics.ready()
const report=[]
for(const name of names.length?names:Object.keys(scenes)){
  const {ticks,shots}=scenes[name],run=start(),{arena,player,fx}=run
  // Warm the compiler on quiet ticks before anything is measured.
  const step=(fire=false,weapon=0)=>{
    arena.step(dt,{origin:player.eye,dir:player.dir,weapon,fire})
    arena.crowd.step(dt,player.eye,player)
    fx.step(dt,arena)
    arena.score.tick(dt)
  }
  aim(player,[3,66,96],[25.5,37.5,31.4])
  for(let i=0;i<120;i++)step()
  spent.clear()
  const times=[]
  let shot=null,peak={rubble:0,active:0,falling:0}
  for(let i=0;i<ticks;i++){
    const next=shots.find(s=>s[0]===i)
    if(next){shot=next;aim(player,next[1],next[2])}
    const from=performance.now()
    step(!!shot&&i<shot[0]+shot[4],shot?.[3]??0)
    times.push(performance.now()-from)
    peak={rubble:Math.max(peak.rubble,arena.rubble.size??arena.rubble.length),
      active:Math.max(peak.active,arena.active.size??arena.active.length),falling:Math.max(peak.falling,arena.falling.length)}
  }
  const sorted=times.slice().sort((a,b)=>a-b),at=q=>+sorted[Math.min(ticks-1,Math.floor(q*ticks))].toFixed(2)
  const parts=Object.fromEntries([...spent].sort((a,b)=>b[1]-a[1]).map(([k,v])=>[k,+(v/ticks).toFixed(3)]))
  const out={scene:name,mean:+(times.reduce((a,b)=>a+b)/ticks).toFixed(2),median:at(.5),p95:at(.95),p99:at(.99),worst:at(1),
    over8:times.filter(t=>t>8).length,over16:times.filter(t=>t>16.7).length,...peak,
    floors:arena.score.floors,towers:arena.score.collapses,ruins:arena.ruins.length,score:arena.score.total,parts}
  report.push(out)
  if(!json){
    const {parts:p,...rest}=out
    console.log(JSON.stringify(rest))
    console.log('  '+Object.entries(p).map(([k,v])=>k+' '+v).join(' | '))
  }
  arena.dispose()
}
if(json)console.log(JSON.stringify(report))
