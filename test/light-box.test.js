import {test} from 'node:test'
import assert from 'node:assert/strict'
import {lightBox} from '../src/game/boroughs.js'
import {businesses} from '../src/game/labels.js'
import {district} from '../src/game/district.js'
import {MAT as M,vec} from '../src/game/common.js'

test('a light box shows mark and name of the shop on both sides',()=>{
  for(let shop=0;shop<businesses.length;shop++){
    const parts=lightBox(2,.4,.85,shop),[frame,box]=parts,names=parts.filter(a=>a.mat===M.SIGN)
    assert.ok(frame.mat===M.METAL&&box.mat===M.GLOW&&frame.s.x<box.s.x,'the lit box stands proud of its frame')
    assert.deepEqual(names.map(a=>a.param),[shop,shop])
    const out=names.map(a=>vec(0,0,1).applyQuaternion(a.q).x)
    assert.ok(Math.abs(out[0]+1)<1e-6&&Math.abs(out[1]-1)<1e-6,'letters read from outside')
    names.forEach((a,i)=>assert.ok((a.p.x-box.p.x)*out[i]>box.s.x*.5,'letters lie on the glass'))
    // Mark and letters stay inside the lit area.
    for(const a of parts.slice(2)){
      const tall=a.mat===M.SIGN?a.s.y:.56,wide=a.mat===M.SIGN?a.s.x:.56
      assert.ok(Math.abs(a.p.y-box.p.y)+tall*.5<box.s.y*.5&&Math.abs(a.p.z-box.p.z)+wide*.5<box.s.z*.5)
    }
  }
})

test('no light box in the city is left blank',()=>{
  let boxes=0
  for(const tower of district().towers)for(const tile of tower.rows[0].tiles){
    const lit=tile.parts.filter(a=>a.mat===M.GLOW&&Math.abs(a.s.y-1.32)<.01)
    boxes+=lit.length
    for(const box of lit){
      const signs=tile.parts.filter(a=>a.mat===M.SIGN),own=signs.filter(a=>a.p.distanceTo(box.p)<.6)
      assert.equal(own.length,2)
      assert.ok(signs.every(a=>a.param===own[0].param),'the box and the front of a shop carry one name')
    }
  }
  assert.ok(boxes>100)
})
