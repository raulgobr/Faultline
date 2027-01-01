import {test} from 'node:test'
import assert from 'node:assert/strict'
import {SurfaceHistory} from '../src/game/history-map.js'
import {floodEffects} from '../src/game/effects-flood.js'

// Powder on the ground at a place, as the shader would find it.
const powderAt=(history,x,z)=>history.data[history.indexAt(x,z)+1]??0
const bankAt=(history,x,z)=>Math.floor(history.indexAt(x,z)/(4*history.size**2))
// The end of a flood around a place, without the city.
function drainAround(x,z){
  const history=new SurfaceHistory(),eye={x,y:2,z},fx={history,eye,quality:2}
  const flood={active:true,phase:'draining',mud:.6,front:-900,field:{ashore:px=>px<x+60?1:0}}
  floodEffects.cues.floodWarning(fx)
  for(let i=0;i<60;i++)floodEffects.step(fx,1/60,{flood,viewer:eye})
  return history
}

test('the water leaves mud around the player, in the bank of the map that is drawn there',()=>{
  for(const [x,z] of [[0,40],[-640,20],[-20,-600]]){
    const history=drainAround(x,z),home=bankAt(history,x,z)
    let covered=0
    for(let dx=-50;dx<=50;dx+=5)if(powderAt(history,x+dx,z+7)>10)covered++
    assert.ok(covered>12,`${covered} of 21 places around ${x}, ${z} are muddy`)
    assert.ok(history.versions[home]>0,'the bank is sent to the card')
    assert.ok(powderAt(history,x+80,z)===0,'no mud where no water stood')
  }
})

test('mud goes over the line between two banks without a gap, and other banks are not sent again',()=>{
  // Two squares of the map meet at x=240, in the sea beside the airport and on its land.
  const history=drainAround(240,520),used=[...history.versions].map((n,i)=>n?i:-1).filter(i=>i>=0)
  assert.deepEqual(used.map(i=>history.banks[i].x).sort((a,b)=>a-b),[0,480])
  for(const x of [236,239,240,243])assert.ok(powderAt(history,x,512)+powderAt(history,x,518)>0,`mud at ${x}`)
})
