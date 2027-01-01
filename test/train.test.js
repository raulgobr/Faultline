import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createTrain} from '../src/game/train.js'
import {rot,vec} from '../src/game/common.js'
import {LENGTH,RAIL,SPANS,STATIONS,ahead,along,onLoop,spanAt} from '../src/game/viaduct-route.js'
import {BOGIE,LONG,MIDDLE,SPACING} from '../src/game/train-model.js'
import {BEND,TOP,haltAt,limitAt} from '../src/game/train-run.js'
import {loseSpan} from '../src/game/train-track.js'
import {shake} from '../src/game/train-riders.js'
import {Score} from '../src/game/score.js'

// How the trains drive, without a city around them.
const dt=1/60
function railway({player=null}={}){
  const events=[],body={setNextKinematicTranslation(){},setNextKinematicRotation(){}}
  const arena={city:{rail:{}},time:0,physics:{attach(car){car.body=body}},
    emit:(kind,p,size,dir,obj)=>events.push({kind,p:p.clone(),size,obj,at:arena.time})}
  const line=createTrain(arena,player)
  const run=(seconds,until=()=>false)=>{
    for(let i=0;i<seconds/dt;i++){
      arena.time+=dt
      line.step(dt)
      if(until())return true
    }
    return false
  }
  return {arena,line,run,events,rake:line.rakes[0],count:(kind,size)=>events.filter(e=>e.kind===kind&&(size==null||e.size===size)).length}
}
const rearOf=rake=>onLoop(rake.s-3*SPACING-LONG/2)

test('two trains of four cars stand on the rails, coupled to each other',()=>{
  const {line}=railway()
  assert.equal(line.trains.length,2)
  assert.deepEqual([line.broken,line.derailed],[false,0])
  for(const {cars} of line.trains){
    assert.equal(cars.length,4)
    cars.forEach((car,i)=>{
      assert.ok(Math.abs(car.p.y-RAIL-MIDDLE)<1e-9)
      if(i)assert.ok(Math.abs(car.p.distanceTo(cars[i-1].p)-SPACING)<.5)
      assert.ok(car.aboard>5,'nobody rides in it')
    })
  }
})

test('a train goes round, calls at every station and keeps to its speeds',()=>{
  const {line,run,rake}=railway(),calls=[]
  let fastest=0,distance=0,last=rake.s,open=0
  const waited=run(330,()=>{
    fastest=Math.max(fastest,rake.v)
    assert.ok(rake.v<=limitAt(rake.s)+.3,`${rake.v} m/s at ${rake.s}`)
    distance+=ahead(last,rake.s)
    last=rake.s
    open=Math.max(open,rake.doors)
    if(rake.wait>0&&calls.at(-1)!==rake.next)calls.push(rake.next)
    if(rake.wait>0){
      assert.equal(rake.v,0)
      const stop=STATIONS[(rake.next+3)%4],middle=onLoop(rake.s-1.5*SPACING)
      assert.ok(Math.min(ahead(middle,stop.s),ahead(stop.s,middle))<.2,'it stopped beside its platform')
    }else assert.ok(rake.v===0||rake.doors===0,'it runs with open doors')
    return calls.length>5
  })
  assert.ok(waited,`only ${calls.length} calls`)
  for(let i=1;i<calls.length;i++)assert.equal(calls[i],(calls[i-1]+1)%4)
  assert.ok(distance>LENGTH,`${distance} m`)
  assert.ok(fastest>BEND+3&&fastest<=TOP,`${fastest} m/s`)
  assert.equal(open,1)
  assert.equal(line.derailed,0)
})

test('both bogies of every car stay on the rails and no car runs into the next',()=>{
  const {line,run}=railway(),place={},axle=vec()
  let steps=0
  run(75,()=>{
    if(steps++%7)return false
    for(const rake of line.rakes)rake.cars.forEach((car,k)=>{
      for(const end of [-1,1]){
        along(rake.s-k*SPACING-end*BOGIE,place)
        axle.set(0,0,end*BOGIE).applyQuaternion(car.q).add(car.p)
        assert.ok(Math.hypot(axle.x-place.x,axle.z-place.z)<.12)
      }
      if(!k)return
      // The buffers of both cars, seen from the coupling between them.
      const a=vec(0,0,LONG/2).applyQuaternion(rake.cars[k-1].q).add(rake.cars[k-1].p),b=vec(0,0,-LONG/2).applyQuaternion(car.q).add(car.p)
      const gap=a.distanceTo(b)
      assert.ok(gap>.35&&gap<1.05,`${gap} m between two cars`)
    })
    return false
  })
})

test('a horn sounds before each of the four corners',()=>{
  const {run,events,line}=railway(),train=line.trains[0],start=line.rakes[0].s
  let far=0,last=start
  run(260,()=>{far+=ahead(last,line.rakes[0].s);last=line.rakes[0].s;return far>=LENGTH})
  const horns=events.filter(e=>e.kind==='trainHorn'&&e.obj.cars[0].train===train)
  assert.equal(horns.length,4)
  const place={}
  for(const {p} of horns){
    let best=Infinity,at=0
    for(let s=0;s<LENGTH;s+=.5){along(s,place);const d=Math.hypot(place.x-p.x,place.z-p.z);if(d<best){best=d;at=s}}
    along(at,place)
    assert.ok(!place.curve,'it was in the corner already')
    along(at+60,place)
    assert.ok(place.curve,'there was no corner ahead')
  }
})

test('the second train waits behind one that does not leave its platform',()=>{
  const {line,run}=railway(),[first,second]=line.rakes
  assert.ok(run(60,()=>first.wait>0))
  let least=Infinity
  run(170,()=>{
    first.wait=Math.max(first.wait,5)
    least=Math.min(least,ahead(second.s+LONG/2,rearOf(first)))
    return false
  })
  assert.equal(second.v,0)
  assert.ok(least>15&&least<60,`${least} m between the trains`)
  // It goes on as soon as the way is free.
  run(40)
  assert.ok(ahead(second.s,second.s)===0&&(second.v>0||second.wait>0))
})

test('trains brake in time for a gap that is far enough away, all of them',()=>{
  const {line,run,rake,events}=railway()
  assert.ok(run(60,()=>rake.v>11))
  const gap=spanAt(rake.s+75),others=line.rakes[1]
  loseSpan(line,gap.i)
  const v=rake.v
  assert.ok(run(12,()=>rake.v===0&&others.v===0),'they did not stop')
  assert.ok(events.some(e=>e.kind==='trainBrake'&&e.size===2),`no emergency stop from ${v} m/s`)
  assert.equal(line.derailed,0)
  assert.ok(ahead(rake.s+LONG/2,gap.from)<75,'it has passed the gap')
  const {s}=rake
  run(5)
  assert.equal(rake.s,s,'it went on without a track')
  assert.ok(!events.some(e=>e.kind==='notice'),'everybody sees it')
})

test('trains stand without current and go on when it is back',()=>{
  const {arena,line,run,rake}=railway()
  run(4)
  arena.power={lit:()=>false}
  run(20)
  const {s}=rake
  assert.deepEqual([rake.v,line.rakes[1].v],[0,0])
  run(3)
  assert.equal(rake.s,s)
  arena.power={lit:()=>true}
  run(4)
  assert.ok(rake.v>2)
})

test('a roof carries whoever stands on it, round the corners too',()=>{
  const player={eye:vec(),yaw:.7,grounded:true,flying:false,craft:null,turns:0,orient(){this.turns++}}
  const {run,rake}=railway({player}),car=rake.cars[2],seat=vec(.6,MIDDLE+1.67,-2)
  player.eye.copy(seat).applyQuaternion(car.q).add(car.p)
  const turn=q=>2*Math.atan2(q.y,q.w),before=turn(car.q)
  run(45,()=>rake.s>310)
  const now=player.eye.clone().sub(car.p).applyQuaternion(car.q.clone().conjugate())
  assert.ok(Math.hypot(now.x-seat.x,now.z-seat.z)<.05,`he slid to ${now.x}, ${now.z}`)
  const turned=turn(car.q)-before,own=player.yaw-.7
  assert.ok(Math.abs(turned)>.5&&Math.abs(Math.sin(turned-own))<.02,`${own} instead of ${turned}`)
  // Whoever flies past is left alone.
  player.flying=true;player.grounded=false
  const at=player.eye.clone()
  run(1)
  assert.ok(player.eye.equals(at))
})

test('a train pushes somebody on the track aside and does not run through him',t=>{
  const place={},player={eye:vec(),yaw:0,grounded:true,flying:false,craft:null,orient(){}},{arena,run,rake}=railway({player})
  let blows=0
  arena.response={hurt:({power})=>{blows++;assert.ok(power>0&&power<30)}}
  assert.ok(run(60,()=>rake.v>7))
  along(rake.s+26,place)
  player.eye.set(place.x+.2,RAIL+1.64,place.z)
  let inside=0
  run(6,()=>{
    for(const car of rake.cars){
      const at=player.eye.clone().sub(car.p).applyQuaternion(car.q.clone().conjugate())
      if(Math.abs(at.x)<1.2&&Math.abs(at.y)<1.8&&Math.abs(at.z)<LONG/2-2.6)inside++
    }
    return false
  })
  assert.equal(inside,0,'he was inside of a car')
  assert.equal(blows,1)
  assert.ok(ahead(player.eye.z,rake.cars[0].p.z)>LONG||rake.v<1,'the train has not passed him')
})

test('a hard landing costs lives, a jolt does not, and everybody is counted',()=>{
  const {arena,line,rake}=railway(),[car]=rake.cars,score=arena.score=new Score('free'),{aboard}=car
  arena.random=()=>.5
  shake(line,car,3.5,car.p)
  assert.equal(car.aboard,aboard)
  shake(line,car,10,car.p)
  assert.ok(car.lost>0&&car.lost<aboard*.6,`${car.lost} of ${aboard}`)
  assert.equal(car.aboard+car.lost,aboard)
  assert.equal(score.fatalities.civilian,car.lost)
})
