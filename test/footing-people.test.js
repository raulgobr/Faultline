import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Crowd} from '../src/game/crowd.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {vec,seeded} from '../src/game/common.js'
import {hike} from '../src/game/footing-walk.js'
import {heightAt} from '../src/game/terrain.js'
import {above,inCountry} from '../src/game/terrain-contact.js'
import {slope,steepness} from './helpers/hills.js'

await Physics.ready()
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)

test('people on foot go around cliffs and get to the other side of a hill',()=>{
  const rnd=seeded(7)
  let arrived=0,steep=0,steps=0
  for(let n=0;n<40;){
    const p=vec(-1100+rnd()*2200,0,-2100+rnd()*1200),a=rnd()*Math.PI*2,goal=vec(p.x+Math.cos(a)*90,0,p.z+Math.sin(a)*90)
    if([p,goal].some(q=>!inCountry(q.x,q.z)||heightAt(q.x,q.z)<1||steepness(q.x,q.z)>35))continue
    n++
    for(let i=0;i<3600&&flat(p,goal)>3;i++){
      const wish=goal.clone().sub(p).setLength(3.4)
      hike(p,wish,n&1)
      p.addScaledVector(wish,1/60)
      steps++
      if(steepness(p.x,p.z)>50)steep++
    }
    if(flat(p,goal)<=3)arrived++
  }
  assert.ok(arrived>=34,arrived+' of 40 arrived')
  assert.ok(steep<steps*.02,(steep/steps*100).toFixed(1)+' % of the way in a cliff')
})

test('uphill they are slower, in the street nothing changes',()=>{
  const s=slope(20,28,{low:20,up:8}),up=vec(s.way.x,0,s.way.z).setLength(3),down=up.clone().negate(),street=vec(0,0,3)
  hike(vec(s.x,s.y,s.z),up,0)
  hike(vec(s.x,s.y,s.z),down,0)
  hike(vec(0,0,40),street,0)
  assert.ok(up.length()<2.4&&up.length()>1,'uphill '+up.length().toFixed(1))
  assert.ok(down.length()>2.6,'downhill '+down.length().toFixed(1))
  assert.equal(street.z,3)
})

test('walkers in the country keep their feet on the slope',t=>{
  const arena=new Arena('free',()=>{},false,{areas:['pinewood']}),player=new Player(),crowd=arena.crowd=new Crowd(arena)
  t.after(()=>arena.dispose())
  const s=slope(12,24,{low:15,high:60,up:30,down:10}),a=crowd.people.find(a=>!a.soldier&&!a.indoor&&!a.unit)
  assert.ok(a,'nobody to send into the hills')
  player.eye.set(s.x+6,s.y+4,s.z+6)
  a.p.set(s.x,s.y,s.z)
  a.act=0
  a.wait=0
  a.dest={p:vec(s.x+s.way.x*26,0,s.z+s.way.z*26),links:[]}
  let most=0
  for(let i=0;i<600;i++){
    crowd.step(1/60,player.eye,player)
    if(!a.dead)most=Math.max(most,Math.abs(above(a.p)))
  }
  assert.ok(!a.dead&&most<.3,most.toFixed(2)+' m off the ground')
})

test('whoever falls on a steep slope rolls down and lies still on it, never in it',t=>{
  const arena=new Arena('free',()=>{},false,{areas:['pinewood']}),player=new Player(),crowd=arena.crowd=new Crowd(arena)
  t.after(()=>arena.dispose())
  const steep=slope(34,40,{low:20,high:90,up:6,down:22}),gentle=slope(5,10,{low:10,high:90,up:10,down:10})
  const [a,b]=[steep,gentle].map(s=>crowd.add(vec(s.x,s.y,s.z)))
  player.eye.set(steep.x+5,steep.y+3,steep.z+5)
  // Only whoever is seen falls as a body.
  crowd.step(1/60,player.eye,player)
  const way={}
  for(const [who,s] of [[a,steep],[b,gentle]]){
    crowd.kill(who,vec(-s.way.x*3,1,-s.way.z*3),3,{weapon:'blast',variant:null,bodyPart:null,point:null})
    way[who.id]=who.p.clone()
  }
  assert.ok(a.ragdoll,'no body that could roll')
  let deep=0
  for(let i=0;i<900;i++){
    crowd.step(1/60,player.eye,player)
    const {p}=a.ragdoll?.body??{}
    if(p)for(let j=0;j<p.length;j+=3)deep=Math.max(deep,heightAt(p[j],p[j+2])-p[j+1])
  }
  assert.ok(deep<.25,'it sank '+deep.toFixed(2)+' m into the hill')
  assert.ok(flat(a.p,way[a.id])>flat(b.p,way[b.id])+1,'steep '+flat(a.p,way[a.id]).toFixed(1)+' m, gentle '+flat(b.p,way[b.id]).toFixed(1)+' m')
  assert.ok(Math.abs(above(a.p))<.6&&Math.abs(above(b.p))<.6)
})
