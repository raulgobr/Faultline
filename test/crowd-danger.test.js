import test from 'node:test'
import assert from 'node:assert/strict'
import {vec,UP} from '../src/game/common.js'
import {Crowd} from '../src/game/crowd.js'
import {MOOD} from '../src/game/crowd-mood.js'

const dt=1/60
const eye=vec(0,2,0)
const block=(x,z,floors=9)=>({kind:'tower',x,z,w:26,d:26,base:.22,top:.22+floors*4,nx:5,nz:5,dx:5.2,dz:5.2,
  rows:Array.from({length:floors},(_,f)=>({f}))})
function city(towers=[]){
  const arena={city:{towers,props:[]},cars:[],ruins:[],falling:[],physics:{ray:()=>null},
    response:{units:[],hidden:true},fx:{fires:[]}}
  const c=arena.crowd=new Crowd(arena)
  return {arena,c}
}
const run=(c,seconds)=>{for(let i=0;i<Math.round(seconds/dt);i++)c.step(dt,eye)}
const falls=(c,b)=>{
  const section={kind:'falling',tower:b,materialVolume:1900,s:vec(26,30,26),dir:vec(1,0,0),p:vec(b.x,20,b.z)}
  c.event('collapse',vec(b.x,b.top,b.z),14,vec(1,0,0),section)
  c.event('impact',vec(b.x+18,.5,b.z),16,UP,section)
}
const within=(c,x,z,r)=>c.people.filter(a=>Math.hypot(a.p.x-x,a.p.z-z)<r).length

test('DANGER-01 the streets around a ruin empty and stay empty for minutes',()=>{
  const b=block(28,28),{c}=city([b])
  const before=within(c,28,28,34)
  assert.ok(before>12)
  falls(c,b)
  run(c,40)
  const early=within(c,28,28,34)
  run(c,60)
  const later=within(c,28,28,34)
  assert.ok(early<before*.45&&later<before*.3,`${before} people, then ${early} and ${later}`)
  const zone=c.danger.zones[0]
  assert.ok(zone.closedUntil>c.time+60)
  // Walkers choose another way without being afraid.
  assert.ok(c.people.filter(a=>a.panic>0).length<c.people.length*.1)
})

test('DANGER-02 a crowd gathers behind the cordon, looks at the ruin and stays out of the road',()=>{
  const b=block(28,28),{arena,c}=city([b])
  falls(c,b)
  run(c,30)
  assert.equal(c.people.filter(a=>a.mood===MOOD.WATCHING).length,0,'nobody lingers before the responders arrive')
  arena.response.units.push({p:vec(1.9,1,66),kind:'engine',stopped:true,hp:95,q:{x:0,y:0,z:0,w:1},s:vec(2.5,3,8)})
  // From every open street the cloud drove people away. Once it is gone the
  // curious come back.
  run(c,125)
  const watching=c.people.filter(a=>a.mood===MOOD.WATCHING),zone=c.danger.zones[0]
  assert.ok(watching.length>=5&&watching.length<=30,watching.length+' watchers')
  // Passers-by jostle one of them now and then. Within three seconds everyone
  // stands still and looks at the ruin.
  const still=new Set()
  for(let i=0;i<180;i++){
    c.step(dt,eye)
    for(const a of watching){
      const x=zone.p.x-a.p.x,z=zone.p.z-a.p.z
      if(a.mood!==MOOD.WATCHING||a.speed<.25&&(a.face.x*x+a.face.z*z)/Math.hypot(x,z)>.7)still.add(a)
    }
  }
  assert.ok(still.size===watching.length,still.size+' of '+watching.length+' stand and look')
  for(const a of watching){
    if(a.mood!==MOOD.WATCHING)continue
    const x=zone.p.x-a.p.x,z=zone.p.z-a.p.z,d=Math.hypot(x,z)
    assert.ok(d>zone.radius*.9&&d<zone.radius+48,'stands '+d+' m away')
    const curb=Math.min(Math.abs(a.p.x-56*Math.round(a.p.x/56)),Math.abs(a.p.z-56*Math.round(a.p.z/56)))
    assert.ok(curb>7,'stands on the pavement')
  }
})

test('DANGER-03 a hanging section keeps its strip closed, and a finished fall releases it',()=>{
  const b=block(28,28),{arena,c}=city([b])
  const section={kind:'falling',tower:b,materialVolume:1500,s:vec(26,24,26),dir:vec(0,0,1),p:vec(28,30,32),hanging:{}}
  arena.falling.push(section)
  c.event('collapse',vec(28,36,28),14,section.dir,section)
  run(c,25)
  assert.ok(c.danger.strip(28,60))
  arena.falling.length=0
  run(c,2)
  assert.ok(!c.danger.strip(28,60))
})

test('DANGER-04 zones are reused, so a night of demolition never grows the list',()=>{
  const towers=[]
  for(let i=0;i<9;i++)towers.push(block(-196+56*(i%8),-196+56*Math.floor(i/8)))
  const {c}=city(towers)
  for(const b of towers){falls(c,b);run(c,.3)}
  assert.ok(c.danger.zones.length<=6)
  assert.ok(c.danger.zones.some(z=>z.tower===towers.at(-1)))
})

test('DANGER-05 a repeated session makes exactly the same decisions',()=>{
  const session=()=>{
    const b=block(28,28),{c}=city([b])
    falls(c,b)
    run(c,6)
    return c.people.map(a=>a.mood+':'+a.p.x.toFixed(4)+':'+a.p.z.toFixed(4)).join()
  }
  assert.ok(session()===session())
})

test('DANGER-06 for more than a minute nobody strolls beside fresh rubble',()=>{
  const b=block(28,28),{arena,c}=city([b])
  falls(c,b)
  const heap=(x,z,w,d)=>({p:vec(x,0,z),s:vec(w,2,d),steps:[]})
  arena.ruins.push(heap(28,50,12,9),heap(50,28,9,12))
  const gap=p=>Math.min(...arena.ruins.map(r=>Math.max(Math.abs(p.x-r.p.x)-r.s.x*.5,Math.abs(p.z-r.p.z)-r.s.z*.5)))
  const strolling=()=>c.people.filter(a=>a.role==='civilian'&&!a.indoor&&!a.act&&!a.panic&&a.down<=0&&
    a.speed>.4&&gap(a.p)<28).length
  run(c,20)
  let worst=0
  for(let s=0;s<50;s+=2){
    run(c,2)
    worst=Math.max(worst,strolling())
  }
  assert.ok(worst<=1,worst+' people strolled past')
  // Someone who arrives on foot turns round at the edge.
  const a=c.add(vec(10.7,.22,88)),steps=n=>n.p.distanceToSquared(a.p)
  a.from=c.nodes.filter(n=>gap(n.p)>34).sort((m,n)=>steps(m)-steps(n))[0]
  a.dest=c.nearest(vec(10.7,0,66))
  run(c,5)
  assert.ok(gap(a.p)>24&&a.panic>0)
  run(c,20)
  assert.equal(c.danger.heaps.length,0,'the rubble is no longer new')
})
