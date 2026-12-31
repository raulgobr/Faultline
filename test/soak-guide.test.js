import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {vec} from '../src/game/common.js'
import {Guide} from '../src/guide.js'

// main.js needs a page and a graphics card. This one function of it is run on its own,
// with a real guide and with stand-ins for all the others that let go of a run.
const [releaseRun]=readFileSync(new URL('../src/main.js',import.meta.url),'utf8').match(/function releaseRun\(\)\{[^]*?\n\}/)
const others=['motion','capture','targets','map','audio','graphics']

test('the guide does not keep a finished city in memory while the next one is made',()=>{
  const car={name:'Taxi',dist:2},guide=new Guide(()=>car)
  const player={eye:vec(0,1.7,0),craft:null},arena={disposed:0,dispose(){this.disposed++}}
  guide.look(arena,player,0)
  assert.ok(guide.arena===arena&&guide.near===car)
  const released=[],idle=name=>new Proxy({},{get:()=>()=>released.push(name)})
  new Function('guide','arena',...others,`let run,player,device,fx;${releaseRun};releaseRun()`)(guide,arena,...others.map(idle))
  assert.deepEqual(released.sort(),[...others].sort())
  assert.equal(arena.disposed,1)
  assert.ok(guide.arena===null,'the city')
  assert.ok(guide.near===null,'the car that stood beside the player')
})
