import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {Score} from '../src/game/score.js'
import {createBridge} from '../src/game/bridge-model.js'
import {roads} from '../src/game/harbor.js'
import {TOOLS,vec,seeded} from '../src/game/common.js'

await Physics.ready()

// The four bridges of the centre without a city around them.
function crossings(t){
  const bridges=[0,1,2,3].filter(k=>roads[k]!==null).map(k=>createBridge(k,roads[k])),news=[]
  const a=Object.assign(Object.create(Arena.prototype),{
    physics:new Physics(),score:new Score(),city:{expanded:true,towers:[],props:[],fixed:[]},bridges,
    lamps:[],cars:[],trafficGrid:{update(){}},objects:[],active:new Set(),rubble:new Set(),
    changed:new Set(),ruins:[],ruinOwners:new Set(),settling:new Set(),falling:[],revision:0,ruinRevision:0,
    projectiles:[],salvos:0,strikes:[],wells:[],meteors:[],cooldowns:TOOLS.map(()=>0),
    cutDelay:0,heat:0,overheat:0,held:null,random:seeded(0x24ad7),time:0,
    emit(kind,p,size,dir,obj){if(kind==='notice')news.push(obj)}
  })
  t.after(()=>a.dispose())
  a.setupColliders()
  // The arc cutter across all four lanes beside the first pylon.
  const cut=b=>{
    const d=b.pylons[0].deck
    for(let i=0;i<60&&b.roadOpen;i++){
      const cell=d.cells[2*Math.min(3,Math.floor(i/6))]
      a.step(stepSize,{origin:cell.p.clone().setY(3),dir:vec(0,-1),weapon:1,fire:i<=18&&i%6===0})
    }
  }
  return {a,bridges,news,cut}
}

test('whoever cuts a bridge reads its name and which way police and army take now, once',t=>{
  const {a,bridges,news,cut}=crossings(t)
  assert.equal(bridges.length,4)
  cut(bridges[0])
  assert.ok(!bridges[0].roadOpen)
  assert.deepEqual(news,[{text:'Northbank Bridge is cut',sub:'Police and army use the other 3',tone:'info'}])
  const rest=()=>{for(let i=0;i<30;i++)a.step(stepSize,{origin:vec(0,60,0),dir:vec(0,1)})}
  rest()
  assert.equal(news.length,1)
  bridges[1].roadOpen=false
  cut(bridges[2])
  assert.equal(news.at(-1).sub,'One bridge is left for police and army')
  rest()
  cut(bridges[3])
  assert.deepEqual(news.at(-1),{text:'East Harbor Bridge is cut',sub:'No bridge is left: the army lands by boat',tone:'info'})
})
