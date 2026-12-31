import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Career,careerKey,readCareer} from '../src/game/career.js'

// A storage that several tabs share. `broken` refuses to be written.
function drive(text=null){
  const disk={text,broken:false,writes:0,getItem:key=>key===careerKey?disk.text:null,setItem(key,value){
    if(disk.broken)throw new Error('QuotaExceededError')
    assert.equal(key,careerKey)
    disk.writes++
    disk.text=value
  }}
  return disk
}
const saved=disk=>JSON.parse(disk.text)

test('two tabs add up their points and neither erases what the other bought',()=>{
  const disk=drive(),first=new Career(disk),second=new Career(disk)
  first.credit(10000)
  first.save()
  second.credit(500)
  assert.equal(second.points,500,'it has not heard of the other tab yet')
  second.save()
  assert.equal(second.points,10500)
  assert.ok(first.buy('impulse',8000))
  second.credit(100)
  second.save()
  assert.deepEqual(saved(disk).owned,{impulse:1})
  assert.equal(second.points,2600)
  assert.equal(second.level('impulse'),1)
  assert.equal(saved(disk).earned,10600,'what was earned is never spent')
  // The first tab brings its mission without undoing the points of the second.
  first.finish('bridge',2,300)
  assert.equal(saved(disk).points,2600)
})

test('a level that another tab has bought meanwhile is not paid twice',()=>{
  const disk=drive(JSON.stringify({points:20000})),first=new Career(disk),second=new Career(disk)
  assert.ok(first.buy('armor',8000))
  assert.equal(second.buy('armor',8000),false)
  assert.deepEqual([second.level('armor'),second.points],[1,12000],'but it knows now')
  assert.equal(second.buy('armor',20000),false,'too expensive')
  assert.equal(second.buy('armor',Number.NaN),false)
  assert.ok(second.buy('armor',12000))
  assert.deepEqual([saved(disk).owned.armor,saved(disk).points],[2,0])
})

test('damaged, foreign and older records start a career instead of an error',()=>{
  const empty={points:0,earned:0,owned:{},off:{},missions:{}}
  for(const text of ['{"points":12','null','17','"points"','[4,5]','[]','{"points":"many","owned":"axe","missions":[1,null],"off":3}',
    '{"points":-5,"earned":null,"owned":{"impulse":-1,"blades":"x"},"missions":{"a":7}}']){
    const career=new Career(drive(text))
    const {points,earned,owned,off,missions}=career
    assert.deepEqual({points,earned,owned,off,missions},empty,text)
    career.credit(3)
    career.save()
    assert.equal(saved(career.store).points,3)
  }
  const wild=readCareer(JSON.parse('{"points":1e300,"owned":{"impulse":1e99,"from2027":3,"__proto__":{"x":1}},"off":{"impulse":true,"unknown":1},"missions":{"__proto__":{"medal":3}}}'))
  assert.equal(wild.points,1e9)
  assert.deepEqual(wild.owned,{impulse:20,from2027:3},'an upgrade of a newer version is kept')
  assert.deepEqual(wild.off,{impulse:1})
  assert.equal(wild.missions.medal,undefined)
  // The first version knew no switches.
  const older=new Career(drive('{"points":50,"earned":60,"owned":{"well":2},"missions":{"pier":{"medal":2,"best":10,"done":1}}}'))
  assert.deepEqual([older.points,older.earned,older.active('well'),older.missions.pier.medal],[50,60,2,2])
})

test('without storage everything works until the page is closed',t=>{
  const career=new Career(null)
  career.credit(9000)
  assert.ok(career.buy('impulse',8000))
  career.toggle('impulse',false)
  career.save()
  assert.deepEqual([career.points,career.level('impulse'),career.active('impulse')],[1000,1,0])
  // Some browsers throw as soon as somebody asks for the storage.
  const before=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw new Error('SecurityError')}})
  t.after(()=>{if(before)Object.defineProperty(globalThis,'localStorage',before);else delete globalThis.localStorage})
  const blocked=new Career()
  blocked.credit(5)
  blocked.save()
  assert.equal(blocked.points,5)
})

test('a storage that refuses to be written loses nothing in this tab, and gets all of it later',()=>{
  const disk=drive(JSON.stringify({points:9000})),career=new Career(disk)
  disk.broken=true
  assert.ok(career.buy('blades',3000))
  career.credit(500)
  career.save()
  assert.ok(career.buy('grapple',3000))
  assert.deepEqual([career.points,career.level('blades'),career.level('grapple')],[3500,1,1])
  assert.equal(saved(disk).points,9000)
  disk.broken=false
  career.save()
  assert.deepEqual([saved(disk).points,saved(disk).owned],[3500,{blades:1,grapple:1}])
})

test('an upgrade can be switched off without selling it',()=>{
  const disk=drive(JSON.stringify({points:0,owned:{well:3}})),career=new Career(disk)
  career.toggle('well',false)
  assert.deepEqual([career.level('well'),career.active('well'),new Career(disk).active('well')],[3,0,0])
  career.toggle('well',true)
  career.toggle('impulse',false)
  assert.equal(new Career(disk).active('well'),3)
  assert.deepEqual(saved(disk).off,{},'what nobody owns cannot be off')
})

test('a reset deletes points, upgrades and medals in every tab',t=>{
  const heard={},disk=drive(JSON.stringify({points:700,owned:{armor:4},missions:{pier:{medal:3,best:1,done:1}}}))
  globalThis.addEventListener=(kind,fn)=>{(heard[kind]??=[]).push(fn)}
  t.after(()=>{delete globalThis.addEventListener})
  const first=new Career(disk),second=new Career(disk),told=[]
  second.watch(career=>told.push(career.active('armor')))
  second.credit(40)
  first.reset()
  assert.deepEqual([first.points,first.owned,first.missions],[0,{},{}])
  // The browser tells the other tab.
  for(const fn of heard.storage)fn({key:careerKey})
  assert.deepEqual(told,[0])
  assert.deepEqual([second.points,second.level('armor')],[40,0],'what it has earned since then stays')
  second.save()
  assert.deepEqual([saved(disk).points,saved(disk).owned],[40,{}])
})
