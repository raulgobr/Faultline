// Counts how often the streets react during a rampage on the island.
// Usage: node tools/sim/utilities-rampage.mjs [seconds=300] [seed=1] [pace=1.6]
// Somebody flies from block to block and fires at houses, cars and the street,
// one shot every `pace` seconds. No crowd, no police: only the city itself.
import {performance} from 'node:perf_hooks'
import {Arena} from '../../src/game/arena.js'
import {Physics,stepSize as dt} from '../../src/game/physics.js'
import {PITCH,seeded,vec} from '../../src/game/common.js'
import {createSystems,hearSystems} from '../../src/game/systems.js'

const [seconds=300,seed=1,pace=1.6]=process.argv.slice(2).map(Number)
await Physics.ready()
const rng=seeded(seed*7919+11),counts={},when={gas:[],chain:[]}
const arena=new Arena('free',(kind,p,size,dir,obj)=>{
  const key=kind==='hydrantBurst'&&size>1?'mainBurst':kind==='gasBurst'&&size<2?'coverBurst':kind==='gasJet'&&size===1?'gasLeak':kind
  counts[key]=(counts[key]??0)+1
  if(kind==='gasJet'&&size===1)when.gas.push(Math.round(arena.time))
  if(arena.listeners)hearSystems(arena,kind,p,size,dir,obj)
})
arena.fx=null
createSystems(arena,{eye:vec(0,60,0)})
const {utilities:u}=arena,steps=[],tries=[]
const run=u.step.bind(u),rupture=u.rupture.bind(u)
u.step=dt=>{
  const from=performance.now(),busy=u.water.busy||u.gas.busy
  run(dt)
  if(busy)steps.push(performance.now()-from)
}
// Every blow that might have opened a gas line, for tuning ODDS.
u.rupture=(pipe,odds,runs)=>{
  tries.push([+arena.time.toFixed(1),+odds.toFixed(3)])
  return rupture(pipe,odds,runs)
}

// Rockets most of the time, now and then a meteor or a gravity well.
const pick=(...list)=>{let r=rng();for(const [share,value] of list)if((r-=share)<0)return value;return list.at(-1)[1]}
const eye=vec(3,40,96),aim=vec(),target=vec()
let block=[0,1],next=1,shots=0
function choose(){
  if(rng()<.22)block=[Math.floor(rng()*8)-4,Math.floor(rng()*8)-4]
  const x=(block[0]+.5)*PITCH,z=(block[1]+.5)*PITCH
  // Houses at any height, traffic, and the street in front of them.
  const at=pick([.5,'house'],[.3,'street'],[.2,'car'])
  if(at==='house')target.set(x+(rng()-.5)*20,2+rng()*rng()*40,z+(rng()-.5)*20)
  else if(at==='street')target.set(rng()<.5?x+(rng()<.5?-28:28)+(rng()-.5)*9:x+(rng()-.5)*40,.1,rng()<.5?z+(rng()<.5?-28:28)+(rng()-.5)*9:z+(rng()-.5)*40)
  else{
    const near=arena.cars.filter(c=>Math.abs(c.p.x-x)<70&&Math.abs(c.p.z-z)<70)
    if(near.length)target.copy(near[Math.floor(rng()*near.length)].p)
  }
  eye.set(x+(rng()-.5)*90,14+rng()*34,z+(rng()-.5)*90)
}
const began=performance.now()
let weapon=0,hot=0,peak=0
for(let i=0;i<seconds/dt;i++){
  let fire=false
  if(arena.time>=next&&!hot){choose();weapon=pick([.8,0],[.11,3],[.09,2]);hot=3;shots++;next=arena.time+pace*(.6+.8*rng())}
  if(hot){hot--;fire=true}
  arena.step(dt,{origin:eye,dir:aim.subVectors(target,eye).normalize(),weapon,fire})
  peak=Math.max(peak,u.jets.length)
  if(i%3600===3599)console.log(`${Math.round(arena.time)} s: jets ${u.jets.length}, pools ${u.pools.length}, leaks ${u.leaks.length}, dark blocks ${arena.power.cells.reduce((n,c)=>n+!c,0)}`)
}
const shown=['excavate','hydrantBurst','mainBurst','gasLeak','gasBurst','coverBurst','ignite','transformerBlow','powerDown','powerUp']
console.log(`${shots} shots in ${seconds} s, seed ${seed}, ran ${((performance.now()-began)/1000).toFixed(0)} s`)
console.log(shown.map(k=>`${k} ${counts[k]??0}`).join(', '))
console.log(`gas at ${when.gas.join(', ')||'-'} s, rows of covers ${u.gas.chains}, at most ${peak} jets`)
// The median, because other work on this machine interrupts single steps.
steps.sort((a,b)=>a-b)
const share=f=>(steps[Math.floor(steps.length*f)]??0).toFixed(4)
console.log(`${tries.length} blows to a gas line, ${tries.reduce((n,[,odds])=>n+odds,0).toFixed(1)} leaks without the pauses: ${tries.map(t=>t.join('/')).join(' ')}`)
console.log(`utilities.step while something runs: median ${share(.5)} ms, 95 % below ${share(.95)} ms`)
arena.dispose()
