// The 0.16.0 novice from the Lifelines measurements. Preserve the two random
// streams and the order of the draws so one three-minute run stays comparable.
import {Game,dt} from './soak-city.mjs'
import {seeded} from '../../src/game/common.js'
import {hearSystems} from '../../src/game/systems.js'

const seconds=180,seed=1
function* play(game){
  const {arena,keys,player}=game
  const random=seeded(seed*31+7)
  const range=(a,b)=>a+random()*(b-a)
  const pick=list=>list[Math.floor(random()*list.length)]
  function* wait(time){
    keys.hold()
    for(let ticks=time*60;ticks>0;ticks--)yield
  }
  yield* wait(8)
  for(;;){
    const {eye}=player
    const nearby=arena.city.towers.filter(b=>b.rows.length>=3)
      .map(b=>({b,d:Math.hypot(b.x-eye.x,b.z-eye.z)}))
      .filter(t=>t.d<150).sort((a,b)=>a.d-b.d)
    const target=pick(nearby.slice(0,5))
    if(!target){
      for(let i=0;i<120;i++){keys.hold('KeyW');yield}
      continue
    }
    yield* wait(range(.8,2.4))
    game.press('Digit'+pick([1,1,1,1,2,3,4,5,6]))
    const shots=range(1,7)
    for(let i=0;i<shots;i++){
      const {rows}=target.b
      if(!rows.length)break
      const row=rows[Math.floor(rows.length*range(.2,.9))]
      const [tile]=row.tiles.filter(t=>t.alive!==false)
        .sort((a,b)=>a.p.distanceToSquared(eye)-b.p.distanceToSquared(eye))
      if(tile){
        const d=tile.p.clone().sub(eye),length=d.length()
        if(length>=.05){
          player.yaw=Math.atan2(-d.x,-d.z)+range(-.03,.03)
          player.pitch=Math.max(-1.54,Math.min(1.54,Math.asin(d.y/length)+range(-.03,.03)))
          player.orient()
        }
      }
      for(let j=0;j<(player.weapon===1||player.weapon===4?50:3);j++){keys.hold('Fire');yield}
      yield* wait(range(.6,1.4))
    }
    yield* wait(range(2,6))
    const go=pick(['KeyW','KeyA','KeyD','Space'])
    // The historical player drew a new stopping time on every tick.
    for(let i=0;i<60*range(.5,2.5);i++){keys.hold(go);yield}
  }
}

// No outer districts, sound, renderer or HUD. Keep the simulation events.
class Trial extends Game{
  emit(arena,kind,p,size,dir,obj){
    if(kind==='notice')return
    arena?.dust?.event(kind,p,size,dir,obj)
    arena?.crowd?.event(kind,p,size,dir,obj)
    arena?.response?.event(kind,p,size)
    if(arena?.listeners)hearSystems(arena,kind,p,size,dir,obj)
  }
  step(){
    const {arena,keys,player}=this
    arena.daytime.follow('auto')
    arena.charges.held=false
    player.look(dt,keys,this.settings)
    player.move(dt,keys,arena)
    arena.step(dt,{origin:player.eye,dir:player.dir,weapon:player.weapon,fire:keys.consumeFire(),rate:player.rate})
    arena.crowd.step(dt,player.eye,player)
    if(++this.steps%2===0)arena.dust.step(dt*2,arena)
    arena.score.tick(dt)
  }
}

export async function novice(){
  await Game.ready()
  const game=new Trial(),random=Math.random
  try{
    Math.random=seeded(seed*7919+13)
    game.open(false)
    const {arena,player,career}=game
    arena.difficulty='easy'
    arena.step(dt,{origin:player.eye,dir:player.dir,weapon:0,fire:false})
    const start=arena.time,before=career.earned,plan=play(game),stars=[]
    let level=0
    // Include the same last tick and the same settlement as leaving a run.
    while(arena.time-start<seconds){
      plan.next()
      game.step()
      if(arena.response.level!==level){
        level=arena.response.level
        stars.push([+arena.time.toFixed(1),level])
      }
    }
    arena.haul.leave()
    arena.perks.settle()
    const earned=career.earned-before,list=arena.districts?.list??[]
    return {who:'novice',seed,seconds,stars,earned,perMinute:Math.round(earned*60/seconds),
      districts:list.filter(d=>d.down).length,cuts:list.flatMap(d=>d.lines).filter(l=>l.state!=='on').length}
  }finally{
    Math.random=random
    if(game.arena)game.close()
  }
}
