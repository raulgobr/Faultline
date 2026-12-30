// Rotate the Northbank three-shot replay into the other bridges' local frames.
// One fresh physics world at a time. Observe the normal Arena.step pipeline.
// No contacts or impulses are replaced.
import {Arena} from '../../../src/game/arena.js'
import {Physics,stepSize,halfExtent} from '../../../src/game/physics.js'
import {Score} from '../../../src/game/score.js'
import {createBridge} from '../../../src/game/bridge-model.js'
import {roads,tower} from '../../../src/game/harbor.js'
import {TOOLS,UP,vec,seeded} from '../../../src/game/common.js'
import {WATER} from '../../../src/game/world.js'

await Physics.ready()
const down=vec(0,-1),round=n=>+n.toFixed(4)
const cuts={cap:[49.6,49.6],recut:[22,22,20.7,20.7],footing:[-1.42,-1.42,-1.42,-1.42]}
const labels=['Northbank','West Harbor',null,'East Harbor']
function trial(k,action){
  const b=createBridge(k,roads[k])
  const a=Object.assign(Object.create(Arena.prototype),{
    physics:new Physics(),score:new Score(),city:{expanded:true,towers:[],props:[],fixed:[]},bridges:[b],
    lamps:[],cars:[],trafficGrid:{update(){}},objects:[],active:new Set(),rubble:new Set(),
    changed:new Set(),ruins:[],ruinOwners:new Set(),settling:new Set(),falling:[],revision:0,ruinRevision:0,
    projectiles:[],salvos:0,strikes:[],wells:[],meteors:[],cooldowns:TOOLS.map(()=>0),
    cutDelay:0,heat:0,overheat:0,held:null,random:seeded(0x24ad7),time:0,emit(){}
  })
  try{
    a.setupColliders()
    const impulse=action==='impulse'||action==='mirrored',side=action==='mirrored'?-1:1
    const pose=(x,y,z)=>vec(roads[k]+x,y,-z).applyQuaternion(b.q)
    const origin=pose(44*side,21,344),dir=pose(8*side,12,292).sub(origin).normalize()
    const across=vec(-1).applyQuaternion(b.q),road=b.deck[12]
    const results={bridge:labels[k],action,firstHinge:null,firstRelease:null,firstPierPieces:0,
      shortestPierM:null,allDynamic:true,maxHingeGapM:0,maxRiseM:0,peakDrops:0,
      wetBodies:0,lateSplashes:0,removedAboveWater:0,nonfinite:0}
    const tracked=new Map()
    let tick
    const step=a.physics.step.bind(a.physics)
    a.physics.step=()=>{
      for(const u of b.drops)if(!tracked.has(u)){
        tracked.set(u,{minY:u.p.y,wet:false})
        results.allDynamic&&=u.body.isDynamic()
        if(u.role==='pier'){
          results.firstRelease??=tick
          if(tick===results.firstRelease){
            results.firstPierPieces++
            results.shortestPierM=Math.min(results.shortestPierM??Infinity,round(u.s.y))
          }
        }
      }
      for(const s of b.tip){
        results.firstHinge??=tick
        const base=s.p.y-halfExtent(s.s,s.q,UP)
        results.maxHingeGapM=Math.max(results.maxHingeGapM,round(Math.abs(base-s.pivot.y)))
      }
      return step()
    }
    for(tick=-15;tick<=(impulse?420:190);tick++){
      let c={origin,dir,weapon:0,fire:impulse&&tick>=1&&tick<=74}
      if(action==='road'&&tick>0){
        const cell=road.cells[2*Math.min(3,Math.floor((tick-1)/6))]
        c={origin:cell.p.clone().setY(3),dir:down,weapon:1,fire:tick<=19&&(tick-1)%6===0}
      }else if(cuts[action]&&tick>0&&(tick-1)%8===0){
        const y=cuts[action][(tick-1)/8]
        if(y!==undefined)c={origin:pose(17,y,292),dir:across,weapon:1,fire:true}
      }
      a.step(stepSize,c)
      results.peakDrops=Math.max(results.peakDrops,b.drops.size)
      for(const [u,o] of tracked){
        let low=Infinity,high=-Infinity
        for(const h of u.hulls){
          const center=h.p.clone().applyQuaternion(u.q).y+u.p.y
          const half=halfExtent(h.s,u.q.clone().multiply(h.q),UP)
          low=Math.min(low,center-half)
          high=Math.max(high,center+half)
        }
        if(!u.visible){
          if(high>WATER+.01)results.removedAboveWater++
          tracked.delete(u)
          continue
        }
        if(!o.wet&&low<WATER-.00001){
          results.wetBodies++
          o.wet=true
          if(!u.splashed)results.lateSplashes++
        }
        const v=u.body.linvel()
        if(!Number.isFinite(u.p.x+u.p.y+u.p.z+v.x+v.y+v.z))results.nonfinite++
        if(u.role==='pier'||u.role==='brace'){
          o.minY=Math.min(o.minY,u.p.y)
          results.maxRiseM=Math.max(results.maxRiseM,round(u.p.y-o.minY))
        }
      }
    }
    results.bridgeCount=a.score.counts.bridge
    return results
  }finally{a.dispose()}
}

const rows=[]
for(const action of ['impulse','mirrored','cap','recut','footing','road']){
  for(const k of [0,1,3])rows.push(trial(k,action))
}
console.log(JSON.stringify({
  scope:'18 isolated 60 Hz trials, one bridge at a time. Shots target the first pylon or a nearby span. Traffic, buildings, crowds, graphics and effects are omitted. Later contacts may vary with orientation and the experiment ends before all debris settles.',
  method:'After 16 quiet steps, fire Impulse for 74 ticks at the right leg or its mirror and observe 420 ticks. The other cases use Arc cutter taps at 49.6 m, 22 then 20.7 m, the footing, or a full row of panel 12. Observe 190 ticks.',
  measures:'Hinge and release times count ticks from the first shot. The shortest pier is the collision height at first release. Rise measures the largest rebound of a pier or brace center from its earlier low. Water data cover all detached bridge bodies, excluding chips and loose cables.',
  shortPieceThresholdM:tower[0],rows
},null,2))
