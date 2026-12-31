import test from 'node:test'
import assert from 'node:assert/strict'
import {EDGE} from '../src/game/common.js'
import {CENTRAL,NORTH,WATER,onLand} from '../src/game/world.js'
import {district} from '../src/game/district.js'
import {along,departure,distantCourse,free,hiddenCourse,openWater} from '../src/game/landing-course.js'
import {berthOf} from '../src/game/landing-deck.js'
import {HALF,HINGE,RAMP} from '../src/game/landing-model.js'
import {harborSlips,quayHeight} from '../src/game/slipway.js'

// Nobody in sight, nothing afloat.
const calm=()=>({landings:[],boats:[]}),any=()=>true
const at={x:0,z:0,fx:0,fz:0}
// Sharpest bend of a course in radians for each metre.
function sharpest(course){
  let most=0,fx=0,fz=0
  for(let s=0;s<=course.length;s+=2){
    along(course,s,at)
    if(s)most=Math.max(most,Math.acos(Math.min(1,fx*at.fx+fz*at.fz))/2)
    fx=at.fx
    fz=at.fz
  }
  return most
}

test('streets on all four shores and on Northbank end in a slip',()=>{
  const main=harborSlips.filter(a=>a.land===CENTRAL),north=harborSlips.filter(a=>a.land===NORTH)
  assert.ok(main.length>=20&&north.length>=4,`${main.length} and ${north.length}`)
  for(const [dx,dz] of [[0,1],[1,0],[0,-1],[-1,0]])assert.ok(main.filter(a=>a.dx===dx&&a.dz===dz).length>=4)
  for(const {x,z,dx,dz,id} of harborSlips){
    assert.ok(onLand(x+dx*2,z+dz*2)&&!onLand(x-dx*2,z-dz*2),'slip '+id+' lies on the edge')
  }
})

test('every slip has a way in over open water, straight at the quay, and a way out',()=>{
  const arena=calm()
  for(const slip of harborSlips){
    const berth=berthOf(slip),name='slip '+slip.id
    for(const course of [hiddenCourse(arena,slip,berth,any),distantCourse(slip,berth,null,any)]){
      assert.ok(course&&course.length>110&&free(course),name+' has a way in')
      assert.ok(sharpest(course)<.09,name+' turns no sharper than a craft can, '+sharpest(course).toFixed(3))
      along(course,course.length,at)
      assert.ok(at.fx*slip.dx+at.fz*slip.dz>.999,name+' is met head on')
      // The bow stops short of the hard standing, the ramp does not.
      const out=(slip.x-at.x)*slip.dx+(slip.z-at.z)*slip.dz-slip.sill
      assert.ok(out>HINGE+1&&out<HINGE+RAMP,name+' berth at '+out.toFixed(2))
    }
    const home=departure(arena,slip,berth,any)
    assert.ok(home&&free(home.back)&&free(home.ahead),name+' has a way home')
    assert.ok(sharpest(home.ahead)<.09,name+' '+sharpest(home.ahead).toFixed(3))
  }
})

test('no course passes under a bridge or cuts a corner of the island',()=>{
  for(const [x,z] of [[56,-300],[-300,56],[300,-56],[0,0],[EDGE+6,EDGE+6],[0,EDGE+HALF[1]]])
    assert.ok(!openWater(x,z),`${x}, ${z}`)
  for(const [x,z] of [[0,EDGE+40],[-320,-120],[320,120],[-60,-340]])assert.ok(openWater(x,z),`${x}, ${z}`)
})

test('nothing of the waterfront stands where a ramp comes down',()=>{
  const {fixed}=district()
  for(const {x,z,dx,dz,id,sill,rise} of harborSlips){
    // A tank is 3.5 m wide and the ramp 7.5 m.
    for(const {p,s} of fixed){
      const d=(p.x-x)*dx+(p.z-z)*dz,side=(p.x-x)*dz-(p.z-z)*dx
      const deep=Math.abs(dx)*s.x*.5+Math.abs(dz)*s.z*.5,wide=Math.abs(dz)*s.x*.5+Math.abs(dx)*s.z*.5
      if(d+deep<-sill||d-deep>5||Math.abs(side)-wide>3.6)continue
      const top=p.y+s.y*.5
      assert.ok(top<rise+.12||p.y-s.y*.5>5,`slip ${id}: something ${top.toFixed(2)} m high`)
    }
    assert.ok(quayHeight(harborSlips[id],20)===0)
  }
  assert.ok(WATER<-3)
})
