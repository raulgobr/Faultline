// Northbank Bridge, production cut and motion paths. As in test/bridge.test.js,
// limit the physics world to one crossing without traffic, weapons or crowds.
import {Arena} from '../../../src/game/arena.js'
import {Physics,stepSize} from '../../../src/game/physics.js'
import {Score} from '../../../src/game/score.js'
import {vec,seeded} from '../../../src/game/common.js'
import {roads} from '../../../src/game/harbor.js'
import {createBridge} from '../../../src/game/bridge-model.js'
import {advanceBridges,settleBridges} from '../../../src/game/bridge-collapse.js'
import {crossingState} from '../../../src/map.js'

await Physics.ready()
const down=vec(0,-1),left=vec(-1)
const round=n=>+n.toFixed(4)
const coords=v=>v.toArray().map(round)

function fixture(scenario){
  const b=createBridge(0,roads[0]),physics=new Physics()
  const a=Object.assign(Object.create(Arena.prototype),{
    city:{expanded:true,towers:[]},physics,score:new Score(),objects:[],active:new Set(),rubble:new Set(),
    changed:new Set(),ruins:[],ruinOwners:new Set(),settling:new Set(),falling:[],revision:0,ruinRevision:0,
    emit(){},random:seeded(10),time:1,bridges:[b],strikes:[]
  })
  let steps=0
  function run(n){
    for(let i=0;i<n;i++){
      steps++
      a.time+=stepSize
      advanceBridges(a,stepSize)
      for(const o of a.active){
        o.beforeV=o.body.linvel()
        o.beforeW=o.body.angvel()
      }
      const contacts=physics.step()
      settleBridges(a,stepSize)
      for(const o of a.active){
        physics.read(o)
        if(o.p.y<-14)a.remove(o)
      }
      for(const c of contacts)a.resolve(...c)
    }
  }
  const cuts=[]
  function cut(u,eye,dir){
    const hit=physics.ray(eye,dir,12)
    if(hit?.obj!==u)throw Error('Expected '+u.role+' found '+hit?.obj?.role+' at '+coords(eye))
    cuts.push(coords(hit.p))
    a.cut(hit,dir)
  }
  function cells(ids){
    for(const [panel,index] of ids){
      const u=b.deck[panel],c=u.cells[index]
      cut(u,c.p.clone().setY(4),down)
      if(c.alive)throw Error('Wrong half lane')
      run(12)
    }
  }
  const state=()=>({
    tick:steps,standingPanels:b.deck.filter(u=>u.standing).length,failedPending:b.deck.filter(u=>u.standing&&u.failure).length,
    snapped:b.stays.filter(u=>!u.standing).length,roadOpen:b.roadOpen,map:crossingState(b),bridgesLost:a.score.counts.bridge
  })
  try{
    physics.expandHarbor()
    for(const u of b.units)physics.mountBridge(u)
    return {hitsXYZ:cuts,...scenario({b,physics,cut,cells,run,state})}
  }finally{physics.dispose()}
}

// Remove both longitudinal neighbors and both inner neighbors of one
// shoulder. Test a genuine supporting cable first and then sever it.
function island({b,physics,cut,cells,run,state}){
  const u=b.deck[12],stay=u.stays[0]
  const surrounding=[[11,1],[12,2],[12,3],[13,0]]
  const sample=()=>{
    const probe=u.cells.slice(0,2).map(c=>{
      const origin=c.p.clone().setY(3)
      return {point:coords(c.p),collides:physics.ray(origin,down,7)?.obj===u,surfaceY:b.surfaceAt(origin,.8)}
    })
    return {...state(),supportedByCable:stay.standing,liveNeighbors:surrounding.filter(([i,j])=>b.deck[i].cells[j].alive),
      panelMoving:b.moving.has(u),failureQueued:!!u.failure,sag:round(u.sag),probe}
  }
  cells(surrounding)
  run(120)
  const cableOn=sample()
  cut(stay,stay.p.clone().add(vec(-4)),vec(1))
  run(480)
  return {cableOn,cableOffAfter8s:sample(),shoulderSizeXZ:[u.cells[0].s.x,u.s.z]}
}

// Exact half-row topology permits side moves on live concrete.
// Crossing a longitudinal seam requires material on BOTH sides.
function seam(open){
  return fixture(({b,cells,run,state})=>{
    const ids=[[12,1],[12,3],[13,6],[13,open?2:4]]
    cells(ids)
    run(240)
    const laneMasks=[]
    for(const u of b.deck)for(let row=0;row<2;row++){
      let m=0
      for(let lane=0;lane<4;lane++)if(u.standing&&u.cells[2*lane+row].alive)m|=1<<lane
      laneMasks.push(m)
    }
    const a=laneMasks[25],d=laneMasks[26]
    // Independently scan both sides of the damaged joint for the same
    // supported 1.6 m footprint. No assumption about traffic AI.
    let samples=0,common=0
    const z=-b.deck[12].end
    for(let i=-135;i<=135;i++){
      samples++
      const valid=dz=>b.surfaceAt(vec(56+i*.05,1,z+dz),.8)!==null
      if(valid(1.3)&&valid(-1.3))common++
    }
    return {cuts:ids,...state(),jointZ:z,integerLaneMasks:[a,d],commonLaneMask:a&d,
      sampledCenters:samples,commonCenters:common}
  })
}

function pier(y){
  return fixture(({b,cut,physics,run,state})=>{
    const leg=b.pylons[0].legs[1],eye=leg.p.clone().add(vec(8)).setY(y)
    cut(leg,eye,left)
    run(12)
    const first={...state(),condition:round(leg.condition),top:leg.top}
    cut(leg,eye,left)
    const shaft=[...b.tip][0]
    const second={...state(),stumpTop:leg.top,shaftBase:shaft.pivot.y,shaftHeight:shaft.s.y,
      gap:round(shaft.pivot.y-leg.top),braces:b.pylons[0].braces.map(u=>u.standing)}
    run(30)
    const minY=shaft.p.y-.5*(Math.cos(shaft.angle)*shaft.s.y+Math.sin(shaft.angle)*shaft.s.x)
    const middle=eye.clone().setY((leg.top+shaft.pivot.y)/2)
    const gapHit=physics.ray(middle,left,11)
    const halfSecond={...state(),stillTipping:b.tip.has(shaft),angle:round(shaft.angle),
      minimumShaftY:round(minY),clearAboveStump:round(minY-leg.top),midGapRay:gapHit?.obj?.role??null}
    let k=30
    while(b.tip.has(shaft)&&k<90){run(1);k++}
    run(240-k)
    return {first,second,halfSecond,hingeDuration:round(k*stepSize),after4s:state()}
  })
}

function fan({b,cut,run,state}){
  const history=[state()]
  for(const i of [12,11,13,10]){
    const s=b.deck[i].stays[0]
    cut(s,s.p.clone().add(vec(-4)),vec(1))
    run(15)
    history.push({...state(),sags:b.deck.slice(10,14).map(u=>round(u.sag))})
  }
  run(210)
  history.push(state())
  return {history}
}

const result={fixture:'Northbank Bridge only. Actual physics rays, Arena.cut, support, collision, map and scoring paths. No traffic or adjacent city.',stepSeconds:stepSize,
  isolatedShoulder:fixture(island),connected:seam(true),diagonal:seam(false),
  pierLow:pier(9.25),pierHigh:pier(15.75),pierNext:pier(16.25),fan:fixture(fan)}
console.log(JSON.stringify(result,null,2))
