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
// What the storage holds of the upgrades, without the mark that the old ones are paid back.
const owned=disk=>{const {seven,...rest}=saved(disk).owned;assert.equal(seven,1);return rest}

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
  assert.deepEqual(owned(disk),{impulse:1})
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
  assert.equal(second.buy('armor',null),false)
  assert.ok(second.buy('armor',12000))
  assert.deepEqual([saved(disk).owned.armor,saved(disk).points],[2,0])
})

test('damaged, foreign and older records start a career instead of an error',()=>{
  const empty={points:0,earned:0,owned:{},missions:{},deeds:{},fallen:{}}
  for(const text of ['{"points":12','null','17','"points"','[4,5]','[]','{"points":"many","owned":"axe","missions":[1,null],"deeds":3,"fallen":"x"}',
    '{"points":-5,"earned":null,"owned":{"impulse":-1,"blades":"x"},"missions":{"a":7}}']){
    const career=new Career(drive(text))
    const {points,earned,owned,missions,deeds,fallen}=career
    assert.deepEqual({points,earned,owned,missions,deeds,fallen},empty,text)
    career.credit(3)
    career.save()
    assert.equal(saved(career.store).points,3)
  }
  const wild=readCareer(JSON.parse('{"points":1e300,"owned":{"seven":1,"impulse":1e99,"from2029":3},"missions":{"__proto__":{"medal":3}},"records":{"floors":2.9,"out":-1}}'))
  assert.equal(wild.points,1e9)
  assert.deepEqual(wild.owned,{impulse:20,from2029:3},'an upgrade of a newer version is kept')
  assert.equal(wild.missions.medal,undefined)
  assert.deepEqual([wild.records.floors,wild.records.out,wild.records.best],[2,0,0])
})

test('without storage everything works until the page is closed',t=>{
  const career=new Career(null)
  career.credit(9000)
  assert.ok(career.buy('impulse',8000))
  career.save()
  assert.deepEqual([career.points,career.level('impulse')],[1000,1])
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
  assert.ok(career.buy('well',3000))
  career.credit(500)
  career.save()
  assert.ok(career.buy('flight',3000))
  assert.deepEqual([career.points,career.level('well'),career.level('flight')],[3500,1,1])
  assert.equal(saved(disk).points,9000)
  disk.broken=false
  career.save()
  assert.deepEqual([saved(disk).points,owned(disk)],[3500,{well:1,flight:1}])
})

test('districts are counted, and of every run only the best is kept',()=>{
  const disk=drive(),career=new Career(disk)
  career.fell('docks')
  career.fell('docks')
  assert.deepEqual(career.record({districts:4,floors:90,chain:2,out:12,how:'goliath'}),['districts','floors','chain','out'])
  assert.deepEqual(career.record({districts:3,floors:91,chain:2}),['floors'])
  const {fallen,records}=new Career(disk)
  assert.deepEqual([fallen,records],[{docks:2},{districts:4,buildings:0,floors:91,chain:2,bridges:0,army:0,out:12,best:0}])
})

test('a reset deletes points, upgrades, deeds and medals in every tab',t=>{
  const heard={},disk=drive(JSON.stringify({points:700,owned:{seven:1,armor:2},deeds:{armor:1},missions:{pier:{medal:3,best:1,done:1}}}))
  globalThis.addEventListener=(kind,fn)=>{(heard[kind]??=[]).push(fn)}
  t.after(()=>{delete globalThis.addEventListener})
  const first=new Career(disk),second=new Career(disk),told=[]
  second.watch(career=>told.push(career.level('armor')))
  second.credit(40)
  first.reset()
  assert.deepEqual([first.points,first.owned,first.deeds,first.missions],[0,{},{},{}])
  // The browser tells the other tab.
  for(const fn of heard.storage)fn({key:careerKey})
  assert.deepEqual(told,[0])
  assert.deepEqual([second.points,second.level('armor')],[40,0],'what it has earned since then stays')
  second.save()
  assert.deepEqual([saved(disk).points,owned(disk)],[40,{}])
})
