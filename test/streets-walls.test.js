import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {createStructures} from '../src/game/steelwork.js'
import {PITCH,vec} from '../src/game/common.js'
import {AREAS} from '../src/game/world.js'
import {DECK,FIELD_WAY,stretches} from '../src/game/street-net.js'

await Physics.ready()
// Metres from the middle of the road where somebody drives: both lanes of the
// traffic, the track of the sirens between them, and the lanes beside the kerb where
// cars pull over for a siren.
const TRACKS=[-6,-4.2,-1.82,0,1.82,4.2,6],HIGH=1.15
// A lamp or a bin may be knocked over, and a car drives away.
const LOOSE=new Set(['car','prop','lamp','tree','bin','bench','hydrant'])

test('nothing that stands in the finished world is in the way on any road',t=>{
  const arena=new Arena('free',()=>{},false,{areas:true})
  t.after(()=>arena.dispose())
  for(const car of [...arena.cars])arena.remove(car)
  arena.structures=createStructures(arena)
  arena.step(1/60,{origin:vec(0,2,60),dir:vec(0,0,-1)})
  const from=vec(),dir=vec(),found=[]
  for(const s of stretches){
    if(s.kind===DECK)continue
    for(const side of s.kind===FIELD_WAY?[-1.5,0,1.5]:TRACKS){
      const at=s.axis?vec(s.low+.5,HIGH,s.line*PITCH+side):vec(s.line*PITCH+side,HIGH,s.low+.5)
      dir.set(s.axis?1:0,0,s.axis?0:1)
      const hit=arena.physics.ray(from.copy(at),dir,s.high-s.low-1,null)
      if(!hit||hit.obj&&LOOSE.has(hit.obj.kind))continue
      const {p}=hit
      found.push(`${AREAS[s.area]?.id??'k'+s.k} ${s.axis?'z':'x'}=${s.line*PITCH}${side<0?'':'+'}${side}: ${hit.obj?.kind??'ground'} ${hit.obj?.name??''} at ${p.x.toFixed(0)},${p.z.toFixed(0)}`)
    }
  }
  assert.deepEqual(found,[])
})
