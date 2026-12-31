import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BANKS,SurfaceHistory} from '../src/game/history-map.js'
import {floodEffects} from '../src/game/effects-flood.js'

const {size}=new SurfaceHistory(),bankSize=size*size*4
// Powder on the ground at a place, as the shader would find it.
function powderAt(history,x,z){
  const n=BANKS.findIndex(b=>x>=b.left&&x<b.right&&z>=b.top&&z<b.bottom),b=BANKS[n]
  return history.data[n*bankSize+4*(x-b.x+size/2+(z-b.z+size/2)*size)+1]
}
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
    const history=drainAround(x,z),home=BANKS.findIndex(b=>x>=b.left&&x<b.right&&z>=b.top&&z<b.bottom)
    let covered=0
    for(let dx=-50;dx<=50;dx+=5)if(powderAt(history,x+dx,z+7)>10)covered++
    assert.ok(covered>12,`${covered} of 21 places around ${x}, ${z} are muddy`)
    assert.ok(history.versions[home]>0,'the bank is sent to the card')
    assert.ok(powderAt(history,x+80,z)===0,'no mud where no water stood')
  }
})

test('mud goes over the line between two banks without a gap, and other banks are not sent again',()=>{
  // Two banks meet at x=0 in the south.
  const history=drainAround(0,620),used=[...history.versions].map((n,i)=>n?i:-1).filter(i=>i>=0)
  assert.deepEqual(used.map(i=>BANKS[i].x),[-150,150])
  for(const x of [-4,-1,0,3])assert.ok(powderAt(history,x,612)+powderAt(history,x,618)>0,`mud at ${x}`)
})
