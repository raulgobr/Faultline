import {test} from 'node:test'
import assert from 'node:assert/strict'
import {drawWind} from '../src/map-wind.js'

// Notes what is drawn, with the corners of each shape.
function pen(){
  const shapes=[],c={save(){},restore(){},scale(){},translate(...a){c.at=a},rotate(a){c.turn=a},arc(){},closePath(){},stroke(){}}
  c.beginPath=()=>{c.now=[]}
  c.moveTo=c.lineTo=(...p)=>{c.now.push(p)}
  c.fill=()=>{if(c.now.length)shapes.push(c.now)}
  return {c,shapes}
}
const city=(...gifts)=>({gifts:{has:id=>gifts.includes(id)},weather:{wind:{x:0,z:-5}},
  crowd:{smoke:{plumes:[{x:10,z:20,r:8}]}},wildfire:{plumes:{list:[{p:{x:-300,y:0,z:-700}}]}}})
const view={x:0,z:0,r:1000}

test('the map shows the wind and the way of the smoke only to somebody who has earned them',()=>{
  const none=pen()
  drawWind(none.c,city(),view,2)
  assert.equal(none.shapes.length,0)

  const arrow=pen()
  drawWind(arrow.c,city('pinewood'),view,2)
  assert.equal(arrow.shapes.length,1)
  assert.ok(Math.abs(arrow.c.turn+Math.PI/2)<1e-9,'north is up')

  // The smoke of both fires goes north, with the wind.
  const smoke=pen()
  drawWind(smoke.c,city('goldfield'),view,2)
  assert.equal(smoke.shapes.length,4)
  assert.ok(smoke.shapes.every(([a,b])=>b[1]<a[1]-50))
  drawWind(smoke.c,{...city('goldfield','pinewood'),weather:{wind:{x:0,z:0}}},view,2)
  assert.equal(smoke.shapes.length,4)
})
