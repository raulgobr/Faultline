import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {vec,quat} from '../src/game/common.js'
import {Crowd} from '../src/game/crowd.js'
import {Effects} from '../src/game/effects.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {Response} from '../src/game/response.js'
import {createSystems} from '../src/game/systems.js'

await Physics.ready()

// Places with something of its own to draw: city, airport, farm, forest, dam, reactors.
const places=[[0,40,96],[420,30,900],[760,20,-1000],[-520,40,-1010],[505,60,-1250],[560,30,-380]]

test('every effect of the whole world can be drawn from everywhere, by day and by night',()=>{
  const fx=new Effects(),player=new Player()
  const arena=new Arena('free',(kind,p,size,dir,obj)=>fx.emit(kind,p,size,player.eye,dir,obj),false,{areas:true})
  arena.fx=fx
  arena.crowd=new Crowd(arena)
  arena.response=new Response(arena,player)
  createSystems(arena,player)
  arena.wildfire?.ignite?.(vec(-520,0,-1010),6)
  for(const [x,y,z] of places)for(const look of ['day','night']){
    player.eye.set(x,y,z)
    for(let i=0;i<3;i++){
      arena.step(stepSize,{origin:player.eye,dir:player.dir})
      arena.crowd.step(stepSize,player.eye)
      fx.step(stepSize,arena,player.eye)
    }
    const view={eye:player.eye.clone(),q:quat(),quality:'high',fov:72,aspect:16/9,look}
    arena.crowd.build(view)
    assert.equal(fx.build(arena,view,player),fx,`${look} at ${x}, ${z}`)
  }
  arena.dispose()
})
