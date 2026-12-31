// Plays every mission twice in the real city, once so that it is won and once so that it is lost. What the player
// would do with tools is done here with blasts at the right places. Each mission gets a city with no more districts than
// it needs. Where losing means that the time runs out, the same city then has to do for winning.
//   node --max-old-space-size=700 tools/sim/missions.mjs [id,id] [--win|--lose] [--state] [--trace] [--areas=docks,fort]
import {performance} from 'node:perf_hooks'
import {Arena} from '../../src/game/arena.js'
import {Physics} from '../../src/game/physics.js'
import {Player} from '../../src/game/player.js'
import {Crowd} from '../../src/game/crowd.js'
import {Response} from '../../src/game/response.js'
import {stockGarage} from '../../src/game/garage.js'
import {createSystems,hearSystems} from '../../src/game/systems.js'
import {board} from '../../src/game/pilot.js'
import {hurt} from '../../src/game/response-fire.js'
import {MISSIONS} from '../../src/game/missions-list.js'
import {MEDALS} from '../../src/game/missions.js'
import {seeded,vec} from '../../src/game/common.js'
import {lay} from '../../test/helpers/charges.js'

const dt=1/60,flags=process.argv.slice(2).filter(a=>a.startsWith('--'))
const ids=process.argv.slice(2).filter(a=>!a.startsWith('--')).join(',').split(',').filter(Boolean)
const flag=name=>flags.find(a=>a==='--'+name||a.startsWith('--'+name+'='))
const areas=flag('areas')?.split('=')[1].split(',').filter(Boolean)
const NEEDS={tanks:['refinery'],train:['rail'],dark:['power'],cooling:['power'],fort:['fort','airport'],wheel:['pier']}

class Game{
  constructor(id){
    Math.random=seeded(4711)
    const player=this.player=new Player()
    this.heard=[]
    const arena=this.arena=new Arena('free',(kind,p,s,dir,obj)=>{
      if(kind==='notice')return void this.heard.push(obj)
      arena.crowd?.event(kind,p,s,dir,obj)
      arena.response?.event(kind,p,s)
      if(arena.listeners)hearSystems(arena,kind,p,s,dir,obj)
    },false,{areas:areas??NEEDS[id]??false})
    arena.crowd=new Crowd(arena)
    arena.response=new Response(arena,player)
    stockGarage(arena)
    createSystems(arena,player)
    this.kept={}
    arena.career={missions:this.kept,points:0,credit(n){this.points+=n},level:()=>0,save(){},finish:(id,medal,best)=>{this.kept[id]={medal,best,done:1}}}
    this.immortal=true
  }
  get missions(){return this.arena.missions}
  get run(){return this.missions.run}
  step(fire=false){
    const {arena,player}=this
    if(this.immortal)arena.response.hp=100
    // Nobody shoots at somebody who has only just arrived, see Player.update().
    player.arrival=Math.max(0,(player.arrival??0)-dt)
    arena.step(dt,{origin:player.eye,dir:player.dir,weapon:player.weapon,fire,rate:1})
    arena.crowd.step(dt,player.eye,player)
  }
  // Goes on until the mission is over. `each` is called every step with the seconds since the start.
  play(each,seconds=900){
    const from=this.arena.time
    let n=0
    while(this.run&&this.arena.time-from<seconds){
      this.step()
      if(this.run)each?.(this.arena.time-from,n)
      if(++n%300===0&&this.run&&flag('trace'))this.tell(this.arena.time-from)
    }
  }
  // One click from `eye` at `at` with the tool in hand.
  click(eye,at){
    const {player}=this
    player.eye.copy(eye)
    player.dir.subVectors(at,eye).normalize()
    this.step(true)
    for(let i=0;i<30;i++)this.step()
    return this.arena.charges.list.at(-1)
  }
  tell(t){
    const {bar,text}=this.missions.hud(),stars=this.arena.response.level
    console.log(`     ${t.toFixed(0).padStart(4)} s  ${stars} stars  ${bar.toFixed(2)}  ${text.replace(/\n/g,' | ')}  ${this.note?.()??''}`)
  }
  every(n,seconds){return n%Math.round(seconds*60)===0}
  blast(p,radius=8){this.arena.blast(vec(p.x,p.y??2,p.z),radius)}
  // Eats into the foot of a building from one side, so that it leans that way.
  cut(b,dx=0,dz=0){
    const row=b.rows.find(r=>r.tiles.some(t=>t.alive))
    if(!row)return
    const out=t=>(t.p.x-b.x)*dx+(t.p.z-b.z)*dz,edge=Math.max(...row.tiles.filter(t=>t.alive).map(out))
    for(const t of row.tiles.filter(t=>t.alive&&out(t)>edge-1).filter((_,i)=>i%2===0))this.blast({x:t.p.x,y:t.p.y,z:t.p.z},8.5)
  }
  timeout(){this.run.until=this.arena.time+1}
}

const aims=g=>g.run.goals.filter(a=>!a.keep)
const towerOf=(g,name)=>g.arena.city.towers.find(b=>b.name===name)
const outOfTime=g=>{g.timeout();g.play()}
const near=(a,b,reach)=>Math.hypot(a.x-b.x,a.z-b.z)<reach
// Flies the player along a line at a speed that a fast helicopter has.
function travel(g,points,speed=45){
  let i=0
  g.play(()=>{
    const {eye}=g.player,p=points[i]
    if(!p)return
    const to=vec(p.x-eye.x,p.y-eye.y,p.z-eye.z),step=speed*dt
    if(to.length()<=step){eye.copy(p);i++}
    else eye.addScaledVector(to.normalize(),step)
    if(g.player.craft)g.player.craft.obj.p.copy(eye)
  })
}
const noteTrucks=(g,goal)=>{g.note=()=>goal.units.map(u=>`${u.kind} ${u.p.x.toFixed(0)},${u.p.z.toFixed(0)} hp ${u.hp?.toFixed(0)}${u.leaving?' leaving':''}`).join('; ')}
const plays={
  neighbor:{
    win:g=>{const b=towerOf(g,'FERRY HOUSE');g.note=()=>`${b.rows.length} storeys, ${g.arena.falling.length} falling`;g.play((t,n)=>{if(g.every(n,3)&&b.rows.length>2)g.cut(b,0,1)})},
    lose:g=>{const b=towerOf(g,'UNION HOSPITAL');g.play((t,n)=>{if(g.every(n,2))g.cut(b,0,-1)})}
  },
  convoy:{
    win:g=>{const [goal]=aims(g);noteTrucks(g,goal);g.play((t,n)=>{
      if(!g.every(n,.5))return
      for(const u of goal.units)if(u.hp>0&&u.body&&Math.max(Math.abs(u.p.x),Math.abs(u.p.z))<430)g.blast({x:u.p.x,y:u.p.y,z:u.p.z},7)
    })},
    lose:g=>{noteTrucks(g,aims(g)[0]);g.play()}
  },
  siege:{
    // Half a minute of it is enough to see.
    win:g=>g.play((t,n)=>{if(n===900)aims(g)[0].look(270)}),
    lose:g=>{g.immortal=false;g.play((t,n)=>{
      // Somebody who stands still in the street and lets them.
      if(t>8&&g.every(n,.25))hurt(g.arena.response,{p:g.player.eye.clone(),v:vec(1),power:30,heavy:true})
    })}
  },
  clean:{
    win:g=>{
      const {arena}=g,b=g.found.target,{charges}=arena,n=b.nx-1,m=b.nz-1
      g.note=()=>`${b.rows.length} storeys, ${arena.falling.length} falling`
      lay({charges,click:(eye,at)=>g.click(eye,at)},b,[[1,1],[n-1,m-1],[1,m-1],[n-1,1],[2,2],[n-2,m-2]])
      charges.fire()
      g.play()
    },
    lose:g=>g.play((t,n)=>{if(n%20===0)g.arena.emit('chargeSet',g.player.eye.clone(),1)})
  },
  tanks:{win:g=>{
    g.note=()=>`${g.arena.refinery.gone} gone, ${g.arena.refinery.alight.length} alight`
    g.play((t,n)=>{if(n===60){const {p}=g.found.list[0].obj;g.blast({x:p.x,y:4,z:p.z},12)}})
  },lose:outOfTime},
  freighter:{
    win:g=>{const {obj}=g.found.target;g.play((t,n)=>{if(g.every(n,.6)&&obj.afloat)g.blast({x:obj.p.x+20*Math.sin(n),y:1,z:obj.p.z-9},9)})},
    lose:outOfTime
  },
  train:{win:g=>g.play((t,n)=>{
    const train=g.arena.train.trains[0],car=train.cars?.[0]??train
    if(g.every(n,.7))g.blast({x:car.p.x,y:car.p.y-2,z:car.p.z},9)
  }),lose:outOfTime},
  // Three of the four transformers in the switchyard.
  dark:{win:g=>{
    const tanks=[0,1,2,3].map(i=>g.arena.plant.bank.ids.get('tank#'+i))
    g.note=()=>`${tanks.filter(m=>m.standing).length} transformers`
    g.play((t,n)=>{const m=tanks.find(m=>m.standing);if(m&&g.every(n,1))g.blast(m.p,9)})
  },lose:outOfTime},
  fort:{
    win:g=>{
      const {obj}=g.found.target
      g.player.eye.set(obj.p.x+3,obj.p.y+1.2,obj.p.z)
      if(!board(g.arena,g.player))return g.play(null,1)
      const over=vec(obj.p.x,70,obj.p.z)
      travel(g,[over,vec(0,70,600)],60)
    },
    lose:outOfTime
  },
  aces:{win:g=>g.play((t,n)=>{
    if(g.every(n,1))for(const u of g.arena.response.units)if(u.kind==='fighter'&&u.hp>0)g.arena.response.damage(u,u.p.clone(),400,vec(1))
  }),lose:outOfTime},
  wheel:{win:g=>{
    const legs=g.arena.structures.list.find(s=>s.name==='Wheel frames').members.filter(m=>m.id.startsWith('leg'))
    g.play((t,n)=>{const m=legs.find(m=>m.standing);if(m&&g.every(n,1))g.blast({x:m.p.x,y:3,z:m.p.z},9)})
  },lose:outOfTime},
  // One knee after the other, then the hull.
  walker:{win:g=>{
    const {boss}=g.arena
    g.note=()=>`${boss.state}, ${boss.hp.toFixed(0)} of ${boss.maxHp}, ${boss.broken??0} knees`
    g.play((t,n)=>{
      if(!boss.alive||boss.state==='rising'||!g.every(n,.4))return
      g.blast(boss.model.legs.find(leg=>!leg.broken)?.knee??boss.p,9.6)
    })
  },lose:outOfTime},
  cooling:{win:g=>rupture(g,[g.found.target]),lose:outOfTime},
  island:{win:g=>{
    const list=g.arena.bridges
    g.play((t,n)=>{
      const b=list.find(b=>b.roadOpen)
      if(b&&g.every(n,.5)){
        const {x,z}=g.found.list.find(t=>t.obj===b).at,out=1+.12*Math.sin(n)
        g.blast({x:Math.abs(x)>Math.abs(z)?x*out:x,y:8,z:Math.abs(x)>Math.abs(z)?z:z*out},10)
      }
      if(!b&&g.every(n,.7))for(const o of g.arena.landings??[])if(o.afloat)g.blast({x:o.p.x,y:1,z:o.p.z},9)
    })
  },lose:outOfTime},
  rings:{win:g=>travel(g,course(g,0)),lose:outOfTime},
  slalom:{win:g=>{
    const {obj}=g.found.target
    g.player.eye.copy(obj.p).setY(obj.p.y+2.4)
    if(!board(g.arena,g.player))return g.play(null,1)
    travel(g,course(g,1),18)
  },lose:outOfTime},
  // Six charges in a row on the side of the nearest building.
  domino:{win:g=>{
    const {arena}=g,b=g.found.target,{charges}=arena
    const next=arena.city.towers.filter(o=>o!==b&&o.rows.length>3).sort((p,q)=>Math.hypot(p.x-b.x,p.z-b.z)-Math.hypot(q.x-b.x,q.z-b.z))[0]
    const onX=Math.abs(next.x-b.x)>Math.abs(next.z-b.z),out=onX?next.x-b.x:next.z-b.z,edge=out>0?(onX?b.nx:b.nz)-1:0,wide=(onX?b.nz:b.nx)-1
    const bays=[0,1,2,3,4,5].map(i=>Math.round(i*wide/5)).map(k=>onX?[edge,k]:[k,edge])
    g.note=()=>`${b.rows.length} and ${next.rows.length} storeys`
    g.player.weapon=9
    // A car that passes can be in the way of a click.
    const put=bay=>{try{lay({charges,click:(eye,at)=>g.click(eye,at)},b,[bay]);return true}catch{return false}}
    for(let left=bays,i=0;left.length&&i<4;i++)left=left.filter(bay=>!put(bay))
    charges.fire()
    g.play()
  },lose:outOfTime},
  blades:{
    // Goes to the nearest car and gives it the last blow, one in three seconds.
    win:g=>{
      const {response,score}=g.arena,{eye}=g.player,from=score.fatalities.civilian
      const cars=()=>response.units.filter(u=>u.kind==='patrol'&&u.hp>0&&Math.max(Math.abs(u.p.x),Math.abs(u.p.z))<190)
      g.note=()=>`${cars().length} cars in the city, ${score.fatalities.civilian-from} civilians died`
      g.play((t,n)=>{
        if(!g.every(n,3))return
        const [u]=cars().sort((a,b)=>a.p.distanceTo(eye)-b.p.distanceTo(eye))
        if(!u)return
        eye.set(u.p.x+2.6,u.p.y+1.2,u.p.z)
        response.damage(u,u.p.clone(),400,vec(-1))
      })
    },
    lose:g=>g.play((t,n)=>{if(n%30===0)g.arena.emit('bladeHit',g.player.eye.clone(),2,null,{kind:'axe',person:{role:'civilian'}})})
  },
  fame:{win:g=>g.play((t,n)=>{if(g.every(n,1))g.arena.response.report(120)}),lose:outOfTime}
}
function course(g,at){
  const goal=aims(g)[at]
  return goal.course.flatMap(({p,normal})=>[p.clone().addScaledVector(normal,-5),p.clone().addScaledVector(normal,5)])
}
// Blasts at the feet of structures until the mission is over.
function rupture(g,targets){
  g.play((t,n)=>{
    const target=targets.find(t=>t.left()>0)
    if(!target||!g.every(n,.4))return
    const {members=[],p}=target.obj,m=members.filter(m=>!m.broken)[n%Math.max(1,members.length)]??members[0]
    const at=m?.p??p??target.at
    g.blast({x:at.x,y:Math.max(2,at.y??2),z:at.z},9)
  })
}

function one(g,mission,way){
  const {missions,arena}=g,state=missions.stateOf(mission)
  if(state!=='ready'||flag('state'))return {line:state}
  g.found=mission.find(arena)
  g.note=null
  if(!missions.start(mission.id))return {line:'did not start',bad:true}
  const from=performance.now(),begun=arena.time
  plays[mission.id][way](g)
  const {result}=missions,seconds=arena.time-begun
  if(g.run)return {line:`still running after ${seconds.toFixed(0)} s: ${missions.hud().text.replace(/\n/g,' | ')}`,bad:true}
  const won=result.medal>0,line=won?`${MEDALS[result.medal]}, ${result.seconds.toFixed(1)} s, ${result.points} points`:result.why
  return {line:`${line}  (${((performance.now()-from)/1000).toFixed(1)} s to compute)`,bad:won!==(way==='win')}
}

await Physics.ready()
const ways=flag('win')?['win']:flag('lose')?['lose']:['lose','win']
let bad=0
for(const mission of MISSIONS.filter(m=>!ids.length||ids.includes(m.id))){
  let g=null
  for(const way of ways){
    let out
    try{
      if(!g){
        g=new Game(mission.id)
        // The city comes to rest first, as it does behind the menu.
        for(let i=0;i<20;i++)g.step()
      }
      out=one(g,mission,way)
    }catch(error){out={line:String(error.stack??error).split('\n').slice(0,4).join(' '),bad:true}}
    if(out.bad)bad++
    console.log(`${out.bad?'!!':'  '} ${mission.id.padEnd(10)} ${way.padEnd(5)} ${out.line}`)
    if(plays[mission.id].lose===outOfTime&&way!==ways.at(-1))continue
    g?.arena.dispose()
    g=null
    globalThis.gc?.()
  }
}
console.log(bad?`${bad} went wrong`:'all as they should')
process.exitCode=bad?1:0
