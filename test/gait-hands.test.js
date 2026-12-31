import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,quat,UP} from '../src/game/common.js'
import {MOOD} from '../src/game/crowd-mood.js'
import {outfit} from '../src/game/crowd-outfit.js'
import {BodyPool,BONE,LEAN,REST} from '../src/game/crowd-bones.js'
import {Frame} from '../src/game/crowd-rig.js'
import {Library} from '../src/render/people-model.js'
import {peopleBody} from './helpers/people-body.js'
import {dt,person,tick,joints,hands} from './helpers/gait.js'

const f=v=>v.toArray().map(x=>x.toFixed(2)).join(' ')
test('HAND-01 a hanging hand shows its back to the front, and a hand on something lies flat on it',()=>{
  const at={
    hanging:[{},h=>h.palm.x<-.75&&h.palm.z<-.3],
    ground:[{down:.9,fell:8},h=>h.palm.y<-.9&&h.fingers.z>.85&&h.wrist.y<.1&&h.tip.y>-.02],
    head:[{figure:{brace:1,look:0,yaw:0,lift:0}},h=>h.palm.y<-.8],
    mouth:[{jolt:9.68,joltX:0,joltZ:1},h=>h.palm.z>.2]
  }
  for(const [name,[more,flat]] of Object.entries(at))for(const h of hands(person(more))){
    assert.ok(flat(h),`${name}: palm ${f(h.palm)}, fingers ${f(h.fingers)}, wrist ${f(h.wrist)}`)
    assert.ok(h.bend<71,`${name}: a wrist does not bend by ${h.bend.toFixed(0)} degrees`)
  }
})
test('HAND-02 whoever turns the head takes the phone at the ear along',()=>{
  for(const gaze of [-.9,0,.9]){
    const a=person({phone:true,gaze}),{size}=a.style,held=hands(a),{list,g,face}=joints(a)
    const reach=[-1,1].map((s,k)=>{
      // The ear on this side of the skull, and the middle of the palm.
      const x=s*.078,sin=Math.sin(g.gaze),cos=Math.cos(g.gaze),side=x*cos,fore=-x*sin
      const ear=vec(side*face.z+fore*face.x,0,fore*face.z-side*face.x).multiplyScalar(size).add(list[12])
      return held[k].wrist.clone().lerp(held[k].tip,.36).distanceTo(ear)/size
    })
    assert.ok(Math.min(...reach)<.085,`${(Math.min(...reach)*100).toFixed(0)} cm from the ear at ${gaze}`)
  }
})
test('HAND-03 hands turn with the arm and never flip',()=>{
  for(const seed of [2,5,9,20]){
    const a=person({seed}),act=mood=>{a.act=mood;a.wait=3;a.look.set(.6,0,.8)}
    let last=null,before=null,most=0,which=''
    for(let i=0;i<900;i++){
      if(i===60)act(MOOD.TALKING)
      if(i===160)act(MOOD.FILMING)
      if(i===260){a.act=0;a.phone=true}
      if(i===380){a.phone=false;a.panic=60;a.jolt=a.clock.now;a.joltX=.8;a.joltZ=-.4}
      if(i===480)act(MOOD.SHELTERING)
      if(i===580){a.act=0;a.dusted=a.clock.now+2;a.mood=MOOD.COUGHING}
      if(i===680){a.mood=0;a.down=2.4;a.fell=a.clock.now}
      if(a.down>0)a.down=Math.max(0,a.down-dt)
      tick(a,vec(0,0,a.act||a.down>0||i<30?0:a.panic>0&&i<580?4.8:1.2))
      const now=hands(a).flatMap(h=>[h.tip,h.thumb]).map(p=>p.sub(a.p))
      if(before)now.forEach((p,k)=>{
        const jump=p.clone().sub(last[k]).sub(last[k]).add(before[k]).length()
        if(jump>most){most=jump;which=`${['right tip','right thumb','left tip','left thumb'][k]} at ${i}`}
      })
      before=last
      last=now
    }
    assert.ok(most<.1,`${(most*1000).toFixed(0)} mm: ${which}, person ${seed}`)
  }
})
test('HAND-04 the forearm takes half of the roll of its hand, and both joints stay where they are',()=>{
  const {json,data}=peopleBody(),library=new Library(json,data),upright=new Frame(),{joints:rest}=library.models[0]
  const drawn=roll=>{
    const pool=new BodyPool(),a=person(),at=i=>vec(...rest[i])
    a.style.size=1
    pool.begin(library,1)
    pool.group(0,0)
    pool.start(a)
    pool.trunkAt({p:at(BONE.pelvis),q:quat()})
    pool.skullAt({p:vec(...REST[BONE.head]),q:quat()})
    for(const s of [1,-1]){
      const [arm,leg]=s>0?[BONE.upperArmL,BONE.thighL]:[BONE.upperArmR,BONE.thighR]
      pool.leg(upright,at(leg),at(leg+1),at(leg+2),s)
      pool.arm(upright,at(arm),at(arm+1),at(arm+2),s).q.multiply(quat().setFromAxisAngle(UP,s*roll))
      pool.foot(s).p.copy(at(leg+2))
      pool.foot(s).q.identity()
    }
    pool.heading=upright.q
    pool.finish(a,a.style,outfit(a.style,'civilian'),LEAN,a.p)
    return bone=>({p:vec(...pool.rows.slice(bone*8,bone*8+3)),q:quat().fromArray(pool.rows,bone*8+4)})
  }
  const plain=drawn(0),rolled=drawn(100*Math.PI/180),angle=bone=>plain(bone).q.angleTo(rolled(bone).q)*180/Math.PI
  for(const [fore,hand] of [[BONE.foreArmL,BONE.handL],[BONE.foreArmR,BONE.handR]]){
    assert.ok(plain(fore).q.angleTo(quat())<.003,'nothing changes at rest')
    assert.ok(Math.abs(angle(hand)-100)<.1&&Math.abs(angle(fore)-50)<.1,`${angle(hand)} and ${angle(fore)}`)
    for(const bone of [fore,hand])assert.ok(plain(bone).p.distanceTo(rolled(bone).p)<1e-6)
  }
})
