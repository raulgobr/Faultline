import {vec,part,rot,seeded,MAT} from '../src/game/common.js'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Score} from '../src/game/score.js'
import {Craters} from '../src/game/craters.js'
import {TrafficGrid} from '../src/game/traffic.js'
import {createStructures} from '../src/game/steelwork.js'

// An empty piece of ground with structures on it, driven by the real Arena.
export async function yard(t,defs=[],{seed=7,towers=[]}={}){
  await Physics.ready()
  const events=[]
  const city={props:[],towers,fixed:[],parks:[],bridges:[],expanded:false,structures:defs}
  const a=Object.assign(Object.create(Arena.prototype),{physics:new Physics(),city,cars:[],objects:[],score:new Score(),
    emit(kind,p,size,dir,obj){
      events.push({kind,at:a.time,p:p?.clone?.(),size,dir,obj})
      a.structures?.event?.(kind,p,size,dir,obj)
    },time:0,random:seeded(seed),
    trafficGrid:new TrafficGrid(car=>a.activate(car)),active:new Set(),rubble:new Set(),changed:new Set(),ruinOwners:new Set(),
    settling:new Set(),strikes:[],projectiles:[],wells:[],meteors:[],bridges:[],lamps:[],ruins:[],falling:[],
    cooldowns:Array(12).fill(0),heat:0,overheat:0,cutDelay:0,unitImpacts:new WeakMap(),revision:0,ruinRevision:0,salvos:0,
    held:null,beam:null})
  a.craters=new Craters(a)
  a.setupColliders()
  a.structures=createStructures(a)
  a.systems=[a.structures]
  t.after(()=>a.dispose())
  const run=(seconds,{origin=vec(0,60,200),dir=vec(0,1,0),weapon=0,fire=false}={})=>{
    for(let i=0;i<Math.round(seconds*60);i++)a.step(1/60,{origin,dir,weapon,fire})
  }
  return {a,s:a.structures,events,run,of:kind=>events.filter(e=>e.kind===kind)}
}

// A concrete stack of rings, each on the one below.
export const stack=(x,z,rings=6,h=8,r=3)=>({name:'Stack',category:'structure',x,z,members:Array.from({length:rings},(_,i)=>({
  id:'ring'+i,on:i?['ring'+(i-1)]:[],mass:70,
  parts:[part(0,h*(i+.5),0,r*2,h,r*2,0xb0a79b,MAT.CONCRETE,rot(),'barrel')],hulls:[{p:vec(0,h*(i+.5),0),s:vec(r*1.8,h,r*1.8),q:rot(),round:true}]
}))})
// A tank of water on four legs. It needs three of them.
export const waterTower=(x,z,extra={})=>({name:'Water tower',category:'structure',x,z,...extra,members:[
  ...[[-1,-1],[1,-1],[-1,1],[1,1]].map(([i,j],n)=>({id:'leg'+n,mass:3,
    parts:[part(i*4,7,j*4,.6,14,.6,0x77787a,MAT.METAL)]})),
  {id:'tank',on:['leg0','leg1','leg2','leg3'],needs:3,mass:90,parts:[part(0,17,0,9.5,6,9.5,0x8a9296,MAT.METAL,rot(),'barrel')]}
]})
export {vec,part,rot,MAT}
