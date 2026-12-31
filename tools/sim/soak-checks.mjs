// What soak.mjs looks at after each step: numbers that are none, speeds that nothing
// in this city has, lists that only grow, and what the time went into.
import {Physics} from '../../src/game/physics.js'
import {Arena} from '../../src/game/arena.js'
import {Response} from '../../src/game/response.js'
import {Crowd} from '../../src/game/crowd.js'
import {Effects} from '../../src/game/effects.js'
import {TrafficGrid} from '../../src/game/traffic.js'
import {SceneBatches} from '../../src/game/render-scene.js'
import {Player} from '../../src/game/player.js'
import {Targets} from '../../src/game/targets.js'
import {CityMap} from '../../src/map.js'
import {AudioFX} from '../../src/game/audio.js'
import {Mounting} from '../../src/game/mounting.js'
import {Game} from './soak-city.mjs'

const FASTEST=700,FARTHEST=6000,LARGEST=600     // metres a second, metres, metres
const cpu=()=>{const {user,system}=process.threadCpuUsage();return (user+system)/1000}

// --- Numbers ---------------------------------------------------------------
const none=[]
function* bodies({arena,player,fx}){
  yield ['object',arena.objects]
  yield ['active',arena.active]
  yield ['unit',arena.response.units]
  yield ['parked',arena.response.parked]
  yield ['shot',arena.response.shots]
  yield ['missile',arena.response.missiles]
  yield ['wreck',arena.response.wrecks]
  yield ['person',arena.crowd.people]
  yield ['boat',arena.boats??none]
  yield ['hulk',arena.hulks??none]
  yield ['flotsam',arena.flotsam??none]
  yield ['landing',arena.landings??none]
  yield ['falling',arena.falling]
  yield ['ruin',arena.ruins]
  yield ['projectile',arena.projectiles]
  yield ['well',arena.wells]
  yield ['charge',arena.charges?.list??none]
  yield ['steel',arena.structures?.wrecks??none]
  yield ['train',arena.train?.trains.flatMap(t=>t.cars)??none]
  yield ['boss',arena.boss?.model?.bodies??none]
  yield ['flight',[...arena.hangar?.shots??none,...arena.hangar?.flares??none]]
  yield ['bridge',arena.bridges.flatMap(b=>b.units)]
  yield ['member',arena.structures?.list.flatMap(s=>s.members)??none]
  yield ['chip',fx.chips??none]
  yield ['player',[{p:player.eye,q:player.q,v:player.velocity,speed:player.yaw+player.pitch}]]
  if(player.craft)yield ['craft',[{p:player.craft.eye,v:player.craft.v,speed:player.craft.speed,s:player.craft.boom}]]
}
const length=v=>typeof v==='number'?Math.abs(v):v&&typeof v.x==='number'?Math.hypot(v.x,v.y??0,v.z??0):0
function flaw(o){
  if(o.p&&!Number.isFinite(o.p.x+o.p.y+o.p.z))return 'p is no number'
  if(o.q&&!Number.isFinite(o.q.x+o.q.y+o.q.z+o.q.w))return 'q is no number'
  if(o.s&&typeof o.s.x==='number'&&!Number.isFinite(o.s.x+o.s.y+o.s.z))return 's is no number'
  for(const key of ['v','velocity','speed'])if(o[key]!=null&&typeof o[key]!=='boolean'&&!(length(o[key])<=FASTEST))return key+' is '+length(o[key]).toPrecision(4)
  if(o.p&&length(o.p)>FARTHEST)return 'p is '+length(o.p).toPrecision(4)+' m away'
  if(o.s&&typeof o.s.x==='number'&&length(o.s)>LARGEST&&o.kind!=='ground')return 's is '+length(o.s).toPrecision(4)
  return null
}
// Broken numbers of this moment as lines, each sort once.
export function broken(game,all){
  const found=[]
  for(const [name,list] of bodies(game)){
    if(!all&&name!=='active'&&name!=='player'&&name!=='craft'&&name!=='unit')continue
    for(const o of list){
      const what=o&&flaw(o)
      if(!what)continue
      found.push(`${name} ${o.kind??o.role??o.craft??''}: ${what}, at ${[o.p?.x,o.p?.y,o.p?.z].map(n=>n?.toFixed?.(1))}, active ${!!o.active}, body ${!!o.body}`)
      break
    }
  }
  return found
}
// Matrices of what moves in the picture.
export function crooked({renderer}){
  for(const [shape,list] of renderer.scene?.moving?.shapes??none)
    for(let i=0,n=list.count*16;i<n;i++)if(!Number.isFinite(list.array[i]))return `picture: ${shape} number ${i>>4} of ${list.count}`
  return null
}

// --- Lists -----------------------------------------------------------------
// The size of every list, map and set that hangs on the city, by its path.
export function census(game){
  const sizes=new Map(),seen=new Set(),queue=[]
  for(const name of ['arena','player','fx','device','targets','guide','motion','map'])queue.push([game[name],name,0])
  queue.push([game.sound.audio,'audio',0],[game.renderer,'renderer',0])
  while(queue.length){
    const [o,path,depth]=queue.shift()
    if(!o||typeof o!=='object'||seen.has(o)||ArrayBuffer.isView(o))continue
    seen.add(o)
    if(Array.isArray(o)||o instanceof Map||o instanceof Set){
      sizes.set(path,o.length??o.size)
      // The lists inside a short list, like those of the systems.
      if((o.length??o.size)<40&&depth<5){let i=0;for(const a of o.values())queue.push([a,path+'['+(a?.name??a?.kind??i++)+']',depth+1])}
      continue
    }
    if(depth>=5||/WebAssembly|Buffer|Context|Node$/.test(o.constructor?.name??''))continue
    for(const key of Object.keys(o)){
      const d=Object.getOwnPropertyDescriptor(o,key)
      if(d&&'value' in d&&d.value&&typeof d.value==='object')queue.push([d.value,path+'.'+key,depth+1])
    }
  }
  return sizes
}
// By which way the game still gets to a city that is over.
export function holder(game,arena){
  const seen=new Set(),queue=[[game,'game']]
  while(queue.length){
    const [o,path]=queue.shift()
    if(o===arena||o.arena===arena)return path
    if(seen.has(o)||ArrayBuffer.isView(o)||path.length>200)continue
    seen.add(o)
    const next=o instanceof Map?[...o.entries()].flat():o instanceof Set?[...o]:Reflect.ownKeys(o).map(k=>Object.getOwnPropertyDescriptor(o,k)?.value)
    const keys=o instanceof Map||o instanceof Set?next.map((_,i)=>'#'+i):Reflect.ownKeys(o)
    next.forEach((a,i)=>{if(a&&typeof a==='object')queue.push([a,path+'.'+String(keys[i])])})
  }
  return 'something outside of what main.js knows: a variable of a module'
}
// Those that have never stopped growing: `history` holds one census after the other.
export function growing(history,least=400){
  const last=history.at(-1),out=[]
  if(history.length<4)return out
  for(const [path,size] of last){
    if(size<least)continue
    const line=history.map(m=>m.get(path)??0),ups=line.slice(1).filter((n,i)=>n>line[i]).length
    if(ups>=line.length-2&&size>line[1]*1.5)out.push(path+' '+line.join(' '))
  }
  return out
}

// --- Time ------------------------------------------------------------------
// Time of this thread without that of the functions called inside, by name.
const spent=new Map(),stack=[]
const pay=(name,ms)=>spent.set(name,(spent.get(name)??0)+ms)
function timed(proto,names,prefix=''){
  for(const name of names){
    const inner=proto[name]
    if(typeof inner!=='function')throw Error('nothing to time: '+prefix+name)
    proto[name]=function(...args){
      const now=cpu()
      if(stack.length)pay(stack.at(-1)[0],now-stack.at(-1)[1])
      stack.push([prefix+name,now])
      try{return inner.apply(this,args)}
      finally{
        const end=cpu(),[own,from]=stack.pop()
        pay(own,end-from)
        if(stack.length)stack.at(-1)[1]=end
      }
    }
  }
}
export function timeEverything(){
  timed(Physics.prototype,['step','sync','rebuild','attach'],'physics.')
  timed(Arena.prototype,['step','trigger','advanceShots','advanceWells','advanceFalls','rebuild','blast','shock','wound','collapse'],'arena.')
  timed(Response.prototype,['step','deploy','fly','search'],'response.')
  timed(Crowd.prototype,['step','build','impact'],'crowd.')
  timed(TrafficGrid.prototype,['update'],'traffic.')
  timed(Effects.prototype,['step','build'],'effects.')
  timed(SceneBatches.prototype,['update'],'scene.')
  timed(Player.prototype,['move'],'player.')
  timed(Targets.prototype,['draw','focus'],'targets.')
  timed(CityMap.prototype,['draw','show'],'map.')
  timed(AudioFX.prototype,['update'],'audio.')
  timed(Mounting.prototype,['step','reach'],'mounting.')
  timed(Game.prototype,['paint'],'')
}
export function timeSystems(arena){
  for(const system of arena.systems)timed(system,['step','event','draw','hud','marks'].filter(n=>typeof system[n]==='function'),system.name+'.')
}
// What a piece of work cost, and what in it cost most.
export function weigh(work){
  spent.clear()
  stack.length=0
  const from=cpu()
  // The card that draws nothing keeps books about it, which is no work of the game.
  try{work()}
  finally{weigh.ms=cpu()-from-(spent.get('paint')??0)}
  return weigh.ms
}
export const causes=(n=5)=>[...spent].filter(([k])=>k!=='paint').sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k,v])=>k+' '+v.toFixed(0)).join(', ')
