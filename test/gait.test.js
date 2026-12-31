import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,TAU} from '../src/game/common.js'
import {strideLength,cadence,grounded} from '../src/game/crowd-gait.js'
import {manner} from '../src/game/crowd-manner.js'
import {displayWalk} from '../src/game/crowd-motion.js'
import {outfit} from '../src/game/crowd-outfit.js'
import {MOOD} from '../src/game/crowd-mood.js'
import {fright} from '../src/game/crowd-fright.js'
import {dt,person,tick,fly,joints,angles,contact,edge,NAMES} from './helpers/gait.js'

const north=(v,x=0)=>vec(x,0,v)
const still=vec()
// Follows both feet of somebody and returns the farthest that a foot with
// weight on it moves over the ground between two pictures.
function slide(a,script,field=null){
  let most=0,last=null,steps=0
  for(let i=0;script(i);i++){
    const now=joints(a,field)
    if(last)for(const k of [0,1]){
      if(!now.planted[k]||!last.planted[k])continue
      const pivot=edge(now.feet[k].pitch)||edge(last.feet[k].pitch)
      most=Math.max(most,contact(now,k,a.style.size,pivot).distanceTo(contact(last,k,a.style.size,pivot)))
      steps++
    }
    last=now
  }
  assert.ok(steps>40,'feet carried weight')
  return most
}

test('GAIT-01 a foot that carries weight stays where it is, from the first step to a halt, round corners and at any speed',()=>{
  for(const seed of [3,8,21]){
    const a=person({seed})
    const most=slide(a,i=>{
      const v=i<40?0:i<200?1.4:i<300?.6:i<420?1.9:i<470?0:1.2
      tick(a,i>540?vec(v,0,0):north(v))
      return i<700
    })
    assert.ok(most<.006,`walker ${seed}: ${(most*1000).toFixed(1)} mm`)
  }
  const b=person({panic:30})
  const most=slide(b,i=>{tick(b,i<160?north(4.6):vec(-4.6,0,0));return i<320})
  assert.ok(most<.012,`runner: ${(most*1000).toFixed(1)} mm`)
})
test('GAIT-02 feet stay put on slopes and on the curb, and neither sink in nor float',()=>{
  // A slope of one in six, and the curb of a side street.
  const slope={heightAt:(x,z)=>z*.17+.4}
  const a=person({y:.4}),most=slide(a,i=>{tick(a,north(1.3));a.p.y=slope.heightAt(a.p.x,a.p.z);return i<300},slope)
  assert.ok(most<.006,`slope: ${(most*1000).toFixed(1)} mm`)
  const b=person({x:20,z:2}),curb=slide(b,i=>{tick(b,north(1.3));return i<500})
  assert.ok(curb<.006,`curb: ${(curb*1000).toFixed(1)} mm`)
  for(let i=0;i<120;i++){
    tick(a,north(1.3))
    a.p.y=slope.heightAt(a.p.x,a.p.z)
    const now=joints(a,slope)
    for(const k of [0,1]){
      const p=contact(now,k,a.style.size),gap=p.y-slope.heightAt(p.x,p.z)
      assert.ok(gap>-.03,`${(gap*1000).toFixed(0)} mm below the slope`)
      if(now.planted[k])assert.ok(gap<.03,`${(gap*1000).toFixed(0)} mm above the slope`)
    }
  }
})
test('GAIT-03 knees and elbows only bend the natural way, and every joint stays within its range',()=>{
  for(let seed=1;seed<9;seed++)for(const speed of [0,.4,.9,1.4,2,3,4.6,6]){
    const a=person({seed,speed,panic:speed>2?5:0})
    // Both hands free.
    manner(a.style).habit=.6
    a.style.bag=0
    for(let i=0;i<48;i++){
      a.phase=i/48*TAU
      const now=joints(a)
      for(const k of [0,1]){
        const {hip,knee,ankle}=angles(now,k),where=`${speed} m/s, phase ${(i/48).toFixed(2)}: hip ${hip.toFixed(0)}, knee ${knee.toFixed(0)}, ankle ${ankle.toFixed(0)}`
        assert.ok(knee>-.5&&knee<128,where)
        assert.ok(hip>-50&&hip<95&&ankle>-52&&ankle<48,where)
        const [upper,lower]=[now.list[k*6].distanceTo(now.list[k*6+1]),now.list[k*6+1].distanceTo(now.list[k*6+2])]
        assert.ok(Math.abs(upper/a.style.size-.437)<.002&&Math.abs(lower/a.style.size-.437)<.002,'bones keep their length')
        const [s,e,w]=now.list.slice(k*6+3,k*6+6),fore=vec().subVectors(w,e).dot(now.face),up=vec().subVectors(e,s).dot(now.face)
        assert.ok(Math.atan2(fore,e.y-w.y)>Math.atan2(up,s.y-e.y)-.03,'elbow at '+where)
      }
    }
  }
})
test('GAIT-04 a walk at 1.36 m/s has the joint curves of measured gait',()=>{
  // From touchdown to touchdown of one foot: a nearly straight leg, a first
  // give under the weight, a straight one again, and the bend of the swing.
  const share=grounded(1.36),curve=[0,.14,.42,.62,.73,.95].map(()=>({hip:0,knee:0,ankle:0}))
  let n=0
  for(let seed=1;seed<21;seed++){
    const a=person({seed,speed:1.36})
    if(manner(a.style).old||a.style.long)continue
    n++;
    [0,.14,.42,.62,.73,.95].forEach((t,i)=>{
      a.phase=TAU*(1-share)+t*TAU
      const now=angles(joints(a),0)
      for(const key in now)curve[i][key]+=now[key]
    })
  }
  const [touch,give,over,off,swing,late]=curve.map(c=>({hip:c.hip/n,knee:c.knee/n,ankle:c.ankle/n})),says=JSON.stringify([touch,give,over,off,swing,late],(k,v)=>typeof v==='number'?Math.round(v):v)
  assert.ok(touch.knee<12&&late.knee<14,says)
  assert.ok(give.knee>12&&give.knee<26,says)
  assert.ok(over.knee<12&&over.hip<0,says)
  assert.ok(off.knee>25&&off.knee<50&&off.ankle<-6,says)
  assert.ok(swing.knee>48&&swing.knee<72,says)
  assert.ok(touch.hip>18&&touch.hip<34&&touch.hip-over.hip>25,says)
})
test('GAIT-05 stride and beat follow from speed and leg length',()=>{
  for(const [v,length,beat] of [[.7,.86,49],[1.36,1.43,57],[1.8,1.73,62],[4.6,3.05,90]]){
    assert.ok(Math.abs(strideLength(v)-length)<.12,`${v} m/s: ${strideLength(v)}`)
    assert.ok(Math.abs(cadence(v,1,1)*60-beat)<6,`${v} m/s: ${cadence(v,1,1)*60}`)
  }
  for(let v=.2;v<6;v+=.2){
    assert.ok(strideLength(v+.1)>strideLength(v)&&cadence(v+.1,1,1)>=cadence(v,1,1)-1e-9,'at '+v)
    assert.ok(Math.abs(strideLength(v,1.1,.95)*cadence(v,1.1,.95)-v)<1e-6,'stride times beat is the speed')
  }
  assert.ok(strideLength(1.4,1.1)>strideLength(1.4,.92)&&cadence(1.4,1.1,1)<cadence(1.4,.92,1),'long legs, slow beat')
  assert.ok(grounded(1.4)>=.58&&grounded(4.6)<.4)
})
test('GAIT-06 nobody changes speed or heading at once',()=>{
  const a=person()
  let last=vec(),face=a.face.clone(),faster=0,turned=0
  for(let i=0;i<420;i++){
    tick(a,i<120?north(1.4):i<260?north(-1.4):i<340?still:vec(1.4,0,0))
    faster=Math.max(faster,a.v.distanceTo(last)/dt)
    turned=Math.max(turned,face.angleTo(a.face)/dt)
    last=a.v.clone()
    face=a.face.clone()
  }
  assert.ok(faster<4.6,`pushes off with ${faster.toFixed(1)} m/s2`)
  assert.ok(turned<3.4,`turns by ${turned.toFixed(1)} rad/s`)
  assert.ok(a.face.x>.99&&a.v.x>1.35,'and gets there')
  a.panic=9
  for(let i=0;i<40;i++)tick(a,vec(0,0,5))
  assert.ok(a.speed>4.2,'fear is quicker')
})
test('GAIT-07 whoever stops ends with both feet on the ground, side by side, and stays so',()=>{
  for(let k=0;k<12;k++){
    const a=person({seed:k+2})
    for(let i=0;i<130+k*7;i++)tick(a,north(1.3))
    for(let i=0;i<75;i++)tick(a,still)
    const now=joints(a),phase=a.phase,[r,l]=[now.list[2],now.list[8]]
    assert.ok(now.planted.every(p=>p),'both feet down')
    assert.ok(Math.abs(r.z-l.z)<.16,`one foot ${Math.abs(r.z-l.z).toFixed(2)} m ahead`)
    assert.ok(Math.abs(l.x-r.x)>.1,'feet apart')
    for(let i=0;i<60;i++)tick(a,still)
    assert.ok(a.phase===phase,'no marching on the spot')
  }
})
test('GAIT-08 the head turns first, then the chest, then the hips, and the feet step after them',()=>{
  const a=person(),half={}
  for(let i=0;i<30;i++)tick(a,still,vec(0,0,1))
  const want=1.9,to=vec(Math.sin(want),0,Math.cos(want))
  for(let i=0;i<110;i++){
    tick(a,still,to)
    const now=joints(a),hips=Math.atan2(now.face.x,now.face.z),feet=now.feet.map(f=>f.turn+hips)
    for(const [name,yaw] of [['head',hips+now.g.gaze],['chest',hips+now.g.twist],['hips',hips],['feet',(feet[0]+feet[1])/2]])if(yaw>want/2)half[name]??=i
  }
  assert.ok(half.head<half.chest&&half.chest<half.hips&&half.hips<half.feet,JSON.stringify(half))
})
test('GAIT-09 no two neighbours move alike',()=>{
  const at=seed=>{
    const a=person({seed,speed:1.36})
    manner(a.style)
    Object.assign(a.style,{size:1,width:.4})
    return Array.from({length:8},(_,i)=>{a.phase=i/8*TAU;return joints(a).list}).flat()
  }
  const people=Array.from({length:16},(_,i)=>at(i*3+1))
  let least=9
  for(let i=1;i<people.length;i++){
    const off=people[i].reduce((sum,p,k)=>sum+p.distanceTo(people[i-1][k]),0)/people[i].length
    least=Math.min(least,off)
  }
  assert.ok(least>.008,`two people differ by ${(least*1000).toFixed(1)} mm a joint`)
})

// The largest change of pace of any joint, seen from the hips, in one picture.
// Legs and arms of a runner are quick, but they never leap.
function jerk(a,frames,each){
  let most=0,which='',a1=null,a2=null
  for(let i=0;i<frames;i++){
    each(i)
    const now=joints(a),rel=now.list.map(p=>p.clone().sub(a.p))
    if(a1&&a2)rel.forEach((p,k)=>{
      const d=p.clone().sub(a1[k]).sub(a1[k]).add(a2[k]).length()
      assert.ok(d>=0,`${NAMES[k]} is somewhere in frame ${i}`)
      if(d>most){most=d;which=`${NAMES[k]} in frame ${i}`}
    })
    a2=a1;a1=rel
  }
  return {most,which}
}
const act=(a,mood,seconds,look)=>{a.act=mood;a.wait=seconds;a.nod=0;if(look)a.look.copy(look)}
test('GAIT-10 no joint leaps through all changes of state',()=>{
  for(const seed of [2,5,9,14]){
    const a=person({seed}),bang=()=>{a.jolt=a.clock.now;a.joltX=.8;a.joltZ=-.4}
    let limping=null
    const {most,which}=jerk(a,1500,i=>{
      if(i===90)act(a,MOOD.TALKING,3)
      if(i===200)act(a,MOOD.POINTING,3)
      if(i===260){a.act=0;a.panic=60;bang()}
      if(i===420)a.panic=60,bang()
      if(i===600)act(a,MOOD.FILMING,3)
      if(i===700)act(a,MOOD.SHELTERING,3)
      if(i===800){a.act=0;a.dusted=a.clock.now+2;a.mood=MOOD.COUGHING}
      if(i===900){a.mood=0;a.down=2.4;a.fell=a.clock.now}
      if(a.down>0){a.down=Math.max(0,a.down-dt);a.recover=a.down>0?.48:a.recover}
      a.recover=Math.max(0,a.recover-dt)
      if(i===1080){a.limp=.5;a.panic=0}
      if(i===1300){a.limp=0;act(a,MOOD.HELPING,2)}
      if(i===1400)a.act=0
      const v=a.act||a.down>0?0:i<40?0:a.panic>0?i<800?4.8:1.2:a.limp?.8:1.4
      tick(a,north(v),a.act?vec(.6,0,.8):null)
      limping=a
    })
    assert.ok(limping&&most<.075,`${(most*1000).toFixed(0)} mm: ${which}, person ${seed}`)
  }
})
test('GAIT-11 people shrink from a bang, away from where it was, and hold up the arm on that side',()=>{
  for(const side of [1,-1]){
    const a=person(),calm=joints(a)
    a.jolt=a.clock.now-.3
    a.joltX=side
    a.joltZ=0
    const now=joints(a),drop=calm.list[12].y-now.list[12].y,aside=(now.list[12].x-calm.list[12].x)*side
    assert.ok(drop>.08&&drop<.35,'ducks by '+drop.toFixed(2))
    assert.ok(aside<-.03,'the head goes the other way: '+aside.toFixed(2))
    const near=now.list[side>0?11:5],far=now.list[side>0?5:11]
    assert.ok(near.y>calm.list[11].y+.3&&near.y>far.y,'the near hand is higher')
    a.jolt=a.clock.now-1
    assert.ok(joints(a).list.every((p,k)=>p.distanceTo(calm.list[k])<.02),'over in a second')
  }
})
test('GAIT-12 whoever trips lands on the hands, comes up on all fours and stands again',()=>{
  const a=person({down:2.4,panic:4})
  a.fell=a.clock.now
  const at=down=>{a.down=down;a.clock.now=a.fell+2.4-down;return joints(a)}
  const lying=at(1.7),kneeling=at(.8),up=at(.001),height=k=>k.list[12].y
  assert.ok(height(lying)<.75&&lying.list[5].y<.15&&lying.list[11].y<.15,'hands on the ground')
  assert.ok(height(kneeling)>height(lying)+.08&&kneeling.list[5].y<.16&&Math.min(kneeling.list[1].y,kneeling.list[7].y)<.2,'all fours')
  assert.ok(height(up)>1.45)
})
test('GAIT-13 somebody far away is drawn from their own state, also as the very first person',async()=>{
  // A copy of the module in which nobody has been drawn yet.
  const pose=await import('../src/game/crowd-pose.js?first'),{stance,headTurn,leg,arm}=pose
  const latest={alpha:1},draw=(a,far)=>{
    const look=outfit(a.style,a.role),shown=displayWalk(a,latest,dt,far?2:0),g=stance(a,shown,look,far),list=[]
    const {gaze,nod,cant}=headTurn(a,look)
    for(const s of [-1,1]){
      leg(s,shown,1)
      arm(s,a,shown.face,a.p,1,a.style.width)
      for(const name of ['hipJoint','knee','ankle','shoulder','elbow','wrist'])list.push(...pose[name].toArray())
      list.push(pose.sole.pitch,pose.sole.turn)
    }
    return [g,[gaze,nod,cant,g.hip,g.shift,g.headX,g.headY,g.headZ,...list]]
  }
  const walker=person({speed:1.4,phase:1.1}),fallen=person({seed:9,down:2.4,panic:20,nod:.8,jolt:9.8,joltX:1,joltZ:0,turn:1,speed:3,phase:2.9})
  fallen.fell=fallen.clock.now-.3
  const [,first]=draw(walker,true)
  assert.ok(first.every(Number.isFinite))
  // Whatever the last one has left behind would show in every sum.
  const [g]=draw(fallen,false),calm={...fright}
  for(const o of [g,fright])for(const k in o)if(typeof o[k]==='number')o[k]=NaN
  const [,again]=draw(walker,true)
  Object.assign(fright,calm)
  assert.deepEqual(again,first,'nothing is left of the one who was drawn before')
})
test('GAIT-14 a run ends in the air and starts again on the ground, without a jump of the body or the feet',()=>{
  for(const [seed,speed] of [[2,1.4],[5,4.8],[9,4.8],[14,1.4]])for(const start of [140,150,160,170]){
    const a=person({seed})
    let flights=0
    const {most,which}=jerk(a,260,i=>{
      if(i===start)Object.assign(a,{airborne:true,v:vec(0,3.2,2)})
      a.recover=Math.max(0,a.recover-dt)
      if(a.airborne){flights++;fly(a)}else tick(a,north(speed))
    })
    assert.ok(flights>30&&!a.airborne)
    // Whoever is blown off the feet in a sprint throws up the arms.
    assert.ok(most<(which.startsWith('wrist')?.13:.1),`${(most*1000).toFixed(0)} mm: ${which}, person ${seed}`)
  }
})
