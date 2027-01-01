import test from 'node:test'
import assert from 'node:assert/strict'
import {StreetProps} from '../src/game/street-props.js'

// A city of things that have only what the lists look at.
let serial=0
const thing=(kind,more={})=>({id:serial++,kind,p:{x:serial%50,y:0,z:serial%70},s:{x:1,y:1,z:1},parts:[],...more})
const car=()=>thing('car',{vehicle:true,roadParts:[]})
const slab=()=>thing('floor',{rubble:true,active:true})
function town(){
  const objects=[]
  for(let i=0;i<60;i++)objects.push(i%3?thing('bin'):car())
  return {objects,active:new Set()}
}
// remove() in arena.js
function remove(arena,o){
  arena.active.delete(o)
  arena.objects.splice(arena.objects.indexOf(o),1)
  o.removed=true
}
const ids=list=>list.map(m=>m.body.id).sort((a,b)=>a-b)
function check(props,{objects}){
  const free=objects.filter(o=>!props.still.has(o))
  assert.deepEqual(ids(props.cars),free.filter(o=>o.roadParts).map(o=>o.id).sort((a,b)=>a-b))
  assert.deepEqual(ids(props.others),free.filter(o=>!o.roadParts).map(o=>o.id).sort((a,b)=>a-b))
  assert.equal(props.records.size+props.still.size,objects.length)
}

test('what comes and goes in a collapse is followed without reading the whole list',()=>{
  const arena=town(),props=new StreetProps(arena)
  props.track(arena)
  check(props,arena)
  let sorted=0
  const sort=props.sort.bind(props)
  props.sort=objects=>{sorted++;sort(objects)}
  let seed=7
  const dice=n=>(seed=seed*16807%2147483647)%n
  for(let i=0;i<300;i++){
    for(let k=dice(4);k>0;k--){const o=slab();arena.objects.push(o);arena.active.add(o)}
    const loose=arena.objects.filter(o=>o.rubble)
    if(dice(2)&&loose.length)remove(arena,loose[dice(loose.length)])
    if(!dice(9)){const parked=arena.objects.filter(o=>o.kind==='bin'&&!o.active);if(parked.length){const o=parked[dice(parked.length)];o.active=true;arena.active.add(o)}}
    props.track(arena)
    check(props,arena)
  }
  assert.equal(sorted,0)
})

test('the same object keeps its mover, and one that comes back is drawn again',()=>{
  const arena=town(),props=new StreetProps(arena)
  props.track(arena)
  const unit=thing('tank',{military:true})
  arena.objects.push(unit)
  props.track(arena)
  const mover=props.records.get(unit)
  arena.objects.push(slab())
  props.track(arena)
  assert.ok(props.records.get(unit)===mover)
  remove(arena,unit)
  props.track(arena)
  check(props,arena)
  arena.objects.push(unit)
  props.track(arena)
  check(props,arena)
  assert.equal(unit.removed,false)
})

test('whoever takes something out of the list directly is noticed as well',()=>{
  const arena=town(),props=new StreetProps(arena)
  props.track(arena)
  arena.objects.splice(10,1)
  arena.objects.splice(30,2)
  props.track(arena)
  check(props,arena)
  // One that stood still and one that could move, in the same picture as a new one.
  remove(arena,arena.objects.find(o=>o.kind==='bin'))
  remove(arena,arena.objects.find(o=>o.roadParts))
  arena.objects.push(slab())
  props.track(arena)
  check(props,arena)
})
