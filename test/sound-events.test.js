import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {recipes} from '../src/game/audio-recipes.js'
import {CAP} from '../src/game/audio-voices.js'
import {loops,oneShots} from '../src/game/audio-textures.js'
import {stage} from './helpers/sound-stage.js'

const near=vec(3,1,-9)

test('every event of the contract makes a sound of its own',t=>{
  const {audio,run}=stage(t),silent=[]
  for(const [kind,size=1,obj=null] of [['shotgun'],['pump'],['shellDrop'],['rifle'],['maskOn'],['maskOff'],['board',1,{kind:'tank'}],
    ['alight',1,{kind:'car'}],['tankShot',5],['horn',1,{kind:'boat',s:vec(40,9,8)}],['rampDown'],['petrolBurn',6],['petrolBlast',22],
    ['glassDoor'],['bodyFall',7],['groan'],['stretcher']]){
    audio.play(kind,near.clone(),size,obj)
    if(!run(1/30).length)silent.push(kind)
    run(6)
  }
  assert.deepEqual(silent,[])
})

test('a bullet cracks past the ear before the shot that sent it is heard',t=>{
  const {audio,ctx,run}=stage(t),muzzle=vec(0,1.7,-120)
  audio.play('rifle',muzzle,1,null,vec(.01,0,1))
  const heard=run(1),now=ctx.currentTime-1,crack=heard.find(a=>a.kind==='bulletPass'),shot=heard.find(a=>a.kind==='rifle')
  assert.ok(Math.abs(shot.at-now-120/343)<.03)
  assert.ok(crack&&crack.at<shot.at-.12&&crack.at>now+120/900)
  // One that flies down another street does not, nor one from the own vehicle.
  audio.play('rifle',muzzle,1,null,vec(1,0,.2))
  audio.play('rifle',vec(1,1.7,-1),1.4,null,vec(0,0,-1))
  assert.ok(!run(1).some(a=>a.kind==='bulletPass'))
})

test('bursts of a whole platoon stay within a few voices',t=>{
  const {audio,frame}=stage(t)
  let most=0
  for(let i=0;i<90;i++){
    if(i%5<1)for(let k=0;k<12;k++)audio.play('rifle',vec(k*5-30,1.5,-24-k*3),1,null,vec(30-k*5,.2,24+k*3))
    frame()
    const live=[...audio.voices.live]
    most=Math.max(most,live.filter(v=>v.kind==='rifle').length)
    assert.ok(live.filter(v=>v.kind==='bulletPass').length<=3&&audio.voices.sources<=CAP[2])
  }
  assert.ok(most>=2&&most<=5)
})

test('the blast of a petrol station comes late from afar and swallows the plain one beside it',t=>{
  const {audio,ctx,run,names}=stage(t),p=vec(0,1.4,-171.5),now=ctx.currentTime
  audio.play('petrolBlast',p,22)
  audio.play('blast',p.clone(),13)
  const heard=run(1),[blast]=heard
  assert.deepEqual(heard.map(a=>a.kind),['petrolBlast'])
  assert.ok(blast.at-now>.44&&blast.at-now<.56)
  assert.ok(['crack','inferno','thump','roll','scrap'].every(name=>names(blast.parts).includes(name)))
  assert.ok(recipes.petrolBlast.loud(22)*recipes.petrolBlast.weight>recipes.blast.loud(20)*recipes.blast.weight*1.3)
})

test('a ship has a deep horn and a car keeps its own',t=>{
  const {audio,ctx,run}=stage(t),pitch=obj=>{
    audio.play('horn',near.clone(),1,obj)
    const [{parts}]=run(.1),hertz=parts.filter(p=>p.node.kind==='oscillator').map(p=>p.node.frequency.at(ctx.currentTime+.4))
    run(5)
    return Math.min(...hertz)
  }
  const freighter=pitch({kind:'boat',s:vec(85,12,14)}),launch=pitch({kind:'boat',s:vec(8,3,3)}),car=pitch({kind:'car',s:vec(2,1.5,4.6)})
  assert.ok(freighter<110&&launch>freighter*1.8&&car>300)
})

test('a heavier fall sounds deeper and louder than a stumble',t=>{
  const {audio,run}=stage(t),fall=speed=>{
    audio.play('bodyFall',near.clone(),speed)
    const [a]=run(.1)
    run(2)
    return {level:a.level,rate:Math.min(...a.parts.map(p=>p.base))}
  }
  const light=fall(2),hard=fall(14)
  assert.ok(hard.level>light.level*2&&hard.rate<light.rate)
})

test('a gun on a deck is deeper than a rifle, and who grows weak groans more softly',t=>{
  const {audio,run}=stage(t),heard=(kind,size)=>{
    audio.play(kind,near.clone(),size)
    const [a]=run(.1)
    run(4)
    return {level:a.level,rate:Math.min(...a.parts.map(p=>p.base)),sources:a.parts.length}
  }
  const rifle=heard('rifle',1),deck=heard('rifle',3),strong=heard('groan',1),weak=heard('groan',.5)
  assert.ok(deck.level>rifle.level*1.5&&deck.rate<rifle.rate*.75&&rifle.sources===1)
  assert.ok(weak.level<strong.level*.6&&weak.rate<strong.rate)
})

test('the injured are not heard more often than every few seconds',t=>{
  const {audio,run}=stage(t)
  let heard=0
  for(let i=0;i<60;i++){
    audio.play('groan',vec(i%7-3,1,-5),1)
    heard+=run(.2).filter(a=>a.kind==='groan').length
  }
  assert.ok(heard>=3&&heard<=5)
})

test('all recordings together stay small enough to be painted while the game loads',()=>{
  const samples=list=>Object.values(list).reduce((sum,a)=>sum+a.seconds*a.rate*(a.count||1),0)
  assert.ok(oneShots.shotgun&&loops.diesel&&samples(loops)+samples(oneShots)<5e6)
})
