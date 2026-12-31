import test from 'node:test'
import assert from 'node:assert/strict'
import {Physics,stepSize} from '../src/game/physics.js'
import {Crowd} from '../src/game/crowd.js'
import {seeded,vec} from '../src/game/common.js'
import {harborRun} from './helpers/harbor-run.js'
import {atTheWheel,launch,town} from './helpers/wheels.js'

await Physics.ready()

// Everything that people meet on their way down, as [kind, metres a second, seconds].
function listen(arena){
  const heard=[],{emit}=arena,from=arena.time
  arena.emit=(kind,p,size,dir,obj)=>{
    if(kind==='bodyFall'||kind==='bonnet')heard.push({kind,force:size,at:arena.time-from,obj})
    return emit?.call(arena,kind,p,size,dir,obj)
  }
  return heard
}

test('each blow of a fall is heard once and by its force, not every joint',t=>{
  const {arena,player}=harborRun(t,{eye:[2,1.67,150]}),{eye}=player,crowd=arena.crowd=new Crowd(arena)
  arena.random=seeded(11)
  while(crowd.people.length)crowd.remove(crowd.people.length-1)
  crowd.step(stepSize,eye,player)
  const heard=listen(arena),fall=(y,act)=>{
    const a=crowd.add(vec(2,y,140)),before=heard.length
    a.face.set(0,0,1);a.v.set(0,0,0);a.speed=0
    act(a)
    for(let i=0;i<4/stepSize;i++){
      arena.step(stepSize,{origin:eye,dir:player.dir})
      crowd.step(stepSize,eye,player)
    }
    crowd.remove(crowd.people.indexOf(a))
    return heard.slice(before)
  }
  const shot=a=>({weapon:'rifle',bodyPart:'torso',point:a.p.clone().add(vec(0,1.2,0)),variant:null})
  const street=fall(.16,a=>crowd.kill(a,vec(0,0,-1),3.8,shot(a)))
  const roof=fall(9,a=>{a.airborne=true;crowd.kill(a,vec(0,0,-1),0,null)})
  for(const list of [street,roof])assert.ok(list.length>=1&&list.length<=4&&list.every(b=>b.kind==='bodyFall'&&b.force>1))
  const hardest=list=>Math.max(...list.map(b=>b.force))
  assert.ok(hardest(street)<8&&hardest(roof)>10&&hardest(roof)<16)
})

test('somebody hit by a car meets the bumper, the bonnet and then the street',t=>{
  const world=town(t,{crowd:true}),{arena,run}=world
  arena.random=seeded(5)
  const car=atTheWheel(world,'car',{x:3,z:200})
  run(.3)
  const a=arena.crowd.add(vec(.3,0,-11).applyQuaternion(car.q).add(car.p).setY(.02))
  a.trait=0
  a.wait=a.recover=9
  const heard=listen(arena)
  launch(car,15)
  run(3)
  const [bumper,bonnet]=heard,street=heard.find(b=>b.kind==='bodyFall')
  assert.ok(a.dead&&bumper.kind==='bonnet'&&bumper.force>13&&bumper.force<16&&bumper.obj===car)
  assert.ok(bonnet.kind==='bonnet'&&bonnet.at>bumper.at&&bonnet.at<bumper.at+.3&&bonnet.force<bumper.force)
  assert.ok(street&&street.at>bonnet.at&&heard.length<=7)
})
