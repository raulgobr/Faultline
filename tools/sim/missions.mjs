// Plays every operation twice in the real city, once so that it is won and once so that it is lost. The player goes to
// its place, waits for the offer and takes it. What tools would do is done here with blasts at the right places. Each
// one gets a city with no more districts than it needs. Where losing means that the player goes away, the same city then
// has to do for winning.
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
import {placesOf} from '../../src/game/missions-offers.js'
import {seeded,vec} from '../../src/game/common.js'
import {lay} from '../../test/helpers/charges.js'

const dt=1/60,flags=process.argv.slice(2).filter(a=>a.startsWith('--'))
const ids=process.argv.slice(2).filter(a=>!a.startsWith('--')).join(',').split(',').filter(Boolean)
const flag=name=>flags.find(a=>a==='--'+name||a.startsWith('--'+name+'='))
const areas=flag('areas')?.split('=')[1].split(',').filter(Boolean)
const NEEDS={tanks:['refinery'],dark:['power'],fort:['fort','airport'],wheel:['pier'],convoy:['docks'],island:['docks']}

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
  // Goes on until the operation is over. `each` is called every step with the seconds since the start.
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
  // A hit from above, so that it counts as an attack, see missions-medals.js.
  blast(p,radius=8){this.arena.blast(vec(p.x,p.y??2,p.z),radius,vec(0,-1))}
  // To the first place of an operation, and a moment there for the offer.
  visit(mission){
    const [p]=placesOf(mission,this.found,this.arena),{eye}=this.player
    eye.set(p.x+25,Math.max(p.y,12)+14,p.z+25)
    for(let i=0;i<240&&!this.missions.offer?.text.startsWith(mission.title);i++)this.step()
    return this.missions.offer
  }
  // Eats into the foot of a building from one side, so that it leans that way.
  cut(b,dx=0,dz=0){
    const row=b.rows.find(r=>r.tiles.some(t=>t.alive))
    if(!row)return
    const out=t=>(t.p.x-b.x)*dx+(t.p.z-b.z)*dz,edge=Math.max(...row.tiles.filter(t=>t.alive).map(out))
    for(const t of row.tiles.filter(t=>t.alive&&out(t)>edge-1).filter((_,i)=>i%2===0))this.blast({x:t.p.x,y:t.p.y,z:t.p.z},8.5)
  }
}

const aims=g=>g.run.goals.filter(a=>!a.keep)
const towerOf=(g,name)=>g.arena.city.towers.find(b=>b.name===name)
// A minute far away, and it is over without a word.
const leave=g=>{g.player.eye.set(0,90,-1500);g.play(null,90)}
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
  clean:{
    win:g=>{
      const {arena}=g,b=g.found.target,{charges}=arena,n=b.nx-1,m=b.nz-1
      g.note=()=>`${b.rows.length} storeys, ${arena.falling.length} falling`
      g.player.weapon=9
      lay({charges,click:(eye,at)=>g.click(eye,at)},b,[[1,1],[n-1,m-1],[1,m-1],[n-1,1],[2,2],[n-2,m-2]])
      charges.fire()
      g.play()
    },
    lose:g=>g.play((t,n)=>{if(n%20===0)g.arena.emit('chargeSet',g.player.eye.clone(),1)})
  },
  tanks:{win:g=>{
    g.note=()=>`${g.arena.refinery.gone} gone, ${g.arena.refinery.alight.length} alight`
    g.play((t,n)=>{if(n===60){const {p}=g.found.list[0].obj;g.blast({x:p.x,y:4,z:p.z},12)}})
  },lose:leave},
  // Three of the four transformers in the switchyard.
  dark:{win:g=>{
    const tanks=[0,1,2,3].map(i=>g.arena.plant.bank.ids.get('tank#'+i))
    g.note=()=>`${tanks.filter(m=>m.standing).length} transformers`
    g.play((t,n)=>{const m=tanks.find(m=>m.standing);if(m&&g.every(n,1))g.blast(m.p,9)})
  },other:g=>rupture(g,g.found.towers),lose:leave},
  fort:{
    win:g=>{
      const {obj}=g.found.target
      g.player.eye.set(obj.p.x+3,obj.p.y+1.2,obj.p.z)
      if(!board(g.arena,g.player))return g.play(null,1)
      travel(g,[vec(obj.p.x,70,obj.p.z),vec(-100,70,642),vec(-100,6,642)],60)
    },
    lose:leave
  },
  wheel:{win:g=>{
    const legs=g.arena.structures.list.find(s=>s.name==='Wheel frames').members.filter(m=>m.id.startsWith('leg'))
    g.play((t,n)=>{const m=legs.find(m=>m.standing);if(m&&g.every(n,1))g.blast({x:m.p.x,y:3,z:m.p.z},9)})
  },lose:leave},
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
  },other:g=>{
    const ship=g.arena.boats.find(b=>b.craft==='freighter')
    for(const b of g.arena.bridges)b.roadOpen=false
    g.play((t,n)=>{if(g.every(n,.6)&&ship.afloat)g.blast({x:ship.p.x+20*Math.sin(n),y:1,z:ship.p.z-9},9)})
  },lose:leave}
}
// Blasts at the feet of structures, for `dark` and `island`, until the operation is over.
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
  if(!g.visit(mission))return {line:'was not offered',bad:true}
  if(!g.missions.offer.act())return {line:'did not start',bad:true}
  const from=performance.now(),begun=arena.time,{run}=g
  plays[mission.id][way](g)
  const {result}=missions,seconds=arena.time-begun
  if(g.run)return {line:`still running after ${seconds.toFixed(0)} s: ${missions.hud().text.replace(/\n/g,' | ')}`,bad:true}
  const won=result.medal>0,line=won?`${MEDALS[result.medal]}, ${result.seconds.toFixed(1)} s, ${result.points} points, ${run.causes} attacks, ${run.escaped} out, ${run.died} died. ${result.why}`:result.why
  return {line:`${line}  (${((performance.now()-from)/1000).toFixed(1)} s to compute)`,bad:won===(way==='lose')}
}

await Physics.ready()
const ways=['win','lose','other'].filter(flag),all=['lose','win','other']
let bad=0
for(const mission of MISSIONS.filter(m=>!ids.length||ids.includes(m.id))){
  let g=null
  const play=plays[mission.id]??{},wanted=(ways.length?ways:all).filter(way=>play[way])
  if(!play.win)console.log(`   ${mission.id.padEnd(10)} has no script`)
  for(const way of wanted){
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
    if(way==='lose'&&play.lose===leave&&way!==wanted.at(-1))continue
    g?.arena.dispose()
    g=null
    globalThis.gc?.()
  }
}
console.log(bad?`${bad} went wrong`:'all as they should')
process.exitCode=bad?1:0
