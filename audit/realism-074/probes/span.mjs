// Northbank bridge only, normal Arena.step, no traffic, buildings or crowds.
// An Arc cutter sweep is a sequence of taps at fixed cell centres.
import {Arena} from '../../../src/game/arena.js'
import {Physics,stepSize as dt,halfExtent} from '../../../src/game/physics.js'
import {Score} from '../../../src/game/score.js'
import {createBridge} from '../../../src/game/bridge-model.js'
import {roads} from '../../../src/game/harbor.js'
import {TOOLS,UP,vec,seeded} from '../../../src/game/common.js'
import {WATER} from '../../../src/game/world.js'
await Physics.ready()
const down=vec(0,-1),round=n=>Math.round(n*1000)/1000
function fixture(run){
  const b=createBridge(0,roads[0]),physics=new Physics(),events=[]
  const a=Object.assign(Object.create(Arena.prototype),{
    physics,score:new Score(),city:{expanded:true,towers:[],props:[],fixed:[]},bridges:[b],
    lamps:[],cars:[],trafficGrid:{update(){}},objects:[],active:new Set(),rubble:new Set(),
    changed:new Set(),ruins:[],ruinOwners:new Set(),settling:new Set(),falling:[],revision:0,ruinRevision:0,
    projectiles:[],salvos:0,strikes:[],wells:[],meteors:[],cooldowns:TOOLS.map(()=>0),
    cutDelay:0,heat:0,overheat:0,held:null,random:seeded(0x24ad7),time:0,
    emit(kind,p,size){if(kind==='splash')events.push({t:round(this.time),y:p.y,size:round(size)})}
  })
  try{a.setupColliders();return run(a,b,events)}finally{a.dispose()}
}
// Project all compound colliders, including curb and girder, onto world up.
function limits(u){
  let low=Infinity,high=-Infinity
  for(const h of u.hulls){
    const y=h.p.clone().applyQuaternion(u.q).y+u.p.y
    const radius=halfExtent(h.s,u.q.clone().multiply(h.q),UP)
    low=Math.min(low,y-radius);high=Math.max(high,y+radius)
  }
  return {low,high}
}
function deck(index,impulse=false,control=false){
  return fixture((a,b,events)=>{
    const u=b.deck[index],start=b.units.length,stats=new Map(),origins=[0,2,4,6].map(i=>u.cells[i].p.clone().setY(3))
    const out={index,attack:impulse?'single Impulse':control?'one Arc cut':'four Arc cuts across one row',duration:3,
      firstSag:null,release:null,peakDrops:0}
    let prevCells=8
    for(let i=0;i<180;i++){
      const origin=impulse?u.rest.clone().setY(9):origins[Math.min(3,Math.floor(i/6))]
      const fire=impulse||control?i===0:i<=18&&i%6===0
      const oldCount=b.units.length,oldChips=new Set(a.rubble)
      a.step(dt,{origin,dir:down,weapon:impulse?0:1,fire})
      const now=round(a.time)
      const live=u.cells.filter(c=>c.alive).length
      if(live!==prevCells)out.lastCellLoss={time:now,remaining:live}
      prevCells=live
      if(!out.firstSag&&u.sag>.03)out.firstSag=now
      if(u.pylon&&u.standing&&u.cells[3].alive){
        // The second lane has no edge rail or pier leg over it.
        const c=u.cells[3],top=c.p.y+u.normal.y*.7
        out.lastStanding={time:now,laneTop:round(top),footingTop:round(limits(u.pylon.footing).high),
          firstBelowRay:a.physics.ray(c.p.clone().setY(2),down,6)?.obj?.role??'other'}
      }
      if(!u.standing&&!out.release){
        const fresh=b.units.slice(oldCount).filter(o=>o.fragment)
        const pieces=[...a.rubble].filter(o=>!oldChips.has(o))
        out.release={time:now,sag:round(u.sag),liveCells:live,remainingRoadM2:round(live*u.cells[0].s.x*u.cells[0].s.z),
          fragments:fresh.length,massT:round(fresh.reduce((v,o)=>v+o.mass,0)),newLoosePieces:pieces.length,
          chipMassT:round(pieces.reduce((v,o)=>v+o.mass,0)),
          footingIntact:u.pylon?.footing.standing??false}
      }
      out.peakDrops=Math.max(out.peakDrops,b.drops.size)
      for(let j=start;j<b.units.length;j++){
        const o=b.units[j]
        if(!o.fragment||o.role!=='deck')continue
        if(!stats.has(o))stats.set(o,{massT:round(o.mass),releaseTime:now,dynamic:!!o.body?.isDynamic()})
        const r=stats.get(o)
        if(r.gone)continue
        const {low,high}=limits(o)
        if(low<WATER&&!r.firstHullWet)r.firstHullWet=now
        if(!o.splashed&&low<WATER)r.maxUnsplashedDepth=round(Math.max(r.maxUnsplashedDepth??0,WATER-low))
        if(o.splashed&&!r.firstSplash){
          r.firstSplash=now
          r.lagSteps=Math.round((now-r.firstHullWet)/dt)
        }
        if(!o.visible){
          r.gone=now
          r.topVsWaterAtRemoval=round(high-WATER)
          r.colliderGone=!o.collider
        }
      }
    }
    out.roadOpen=b.roadOpen;out.scored=a.score.counts.bridge
    out.eventsAtWater=events.filter(e=>e.y===WATER).length
    out.liveDrops=b.drops.size
    out.deckFragments=[...stats.values()].slice(0,8)
    out.survivingPanels=b.deck.filter(d=>d.standing).length
    return out
  })
}
function wire(side){
  return fixture((a,b,events)=>{
    const d=b.deck[14],wire=d.stays[side],dir=vec(side?-1:1)
    const origin=wire.p.clone().addScaledVector(dir,-4)
    const out={side,hitCorrect:a.physics.ray(origin,dir,6)?.obj===wire,initialLength:round(wire.s.y),stepsInsideDeck:0,
      deepestM:0,firstPenetration:null,lastPenetration:null}
    for(let i=0;i<421;i++){
      a.step(dt,{origin,dir,weapon:1,fire:i===0})
      const now=round(a.time)
      if(!wire.visible){out.gone=now;break}
      if(!wire.tails)continue
      let inside=false
      for(const tail of wire.tails)for(const p of tail.points){
        for(const panel of b.deck){
          if(!panel.standing||Math.abs(panel.p.z-p.z)>panel.s.z*.5+.5)continue
          const local=p.clone().sub(panel.p).applyQuaternion(panel.q.clone().invert())
          for(const h of panel.hulls){
            if(h.s.y!==1.4)continue // road slab only, no rail/sockets
            const penetration=Math.min(...['x','y','z'].map(k=>h.s[k]*.5-Math.abs(local[k]-h.p[k])))
            if(penetration<=.05)continue
            inside=true
            if(!out.firstPenetration)out.firstPenetration=now
            out.lastPenetration=now
            if(penetration>out.deepestM){
              out.deepestM=round(penetration)
              out.deepestAt=now
              out.panelIndex=panel.index
              out.point=[p.x,p.y,p.z].map(round)
            }
          }
        }
      }
      if(inside)out.stepsInsideDeck++
    }
    out.roadOpen=b.roadOpen;out.splashes=events.length
    return out
  })
}
console.log(JSON.stringify({version:'0.7.4',scope:'Northbank without traffic or city. 60 Hz. Metres and seconds.',waterY:WATER,
  control:deck(12,false,true),midpoint:deck(14,true),overWater:deck(12),aboveFooting:deck(7),cables:[wire(0),wire(1)]},null,2))
