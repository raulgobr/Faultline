import test from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {DISTRICTS} from '../src/game/districts-list.js'
import {MISSIONS,missionOf} from '../src/game/missions-list.js'
import {CLOSED,READY} from '../src/game/missions.js'
import {destroy} from '../src/game/missions-goals.js'
import {absent,towerTarget} from '../src/game/missions-targets.js'
import {missionsTab} from '../src/console-missions.js'
import {openPage} from './helpers/page.js'
import {cityOf,missionWith,tower} from './helpers/mission-city.js'

const EIGHT=['clean','neighbor','fort','convoy','tanks','dark','wheel','island']
// A city that has the targets of these eight, as stand-ins with no more than is read of them.
function fullCity(){
  const at=(kind,x,z)=>({kind,name:kind,p:vec(x,2,z),obj:{body:{}}}),steel={standing:true,mass:10}
  const city=cityOf({
    towers:[tower(196,-532,9,{name:'FERRY HOUSE'}),tower(196,-588,9,{name:'UNION HOSPITAL'}),tower(20,20,15),tower(46,20,15)],
    bridges:[0,1,2,3].map(k=>({k,road:k%2?-56:56,roadOpen:true,deck:[{start:236,end:462}]})),
    boats:[{craft:'freighter',hp:100,maxHp:100,afloat:true,p:vec(-60,0,240),make:{tall:12}}],
    structures:{list:[{name:'Cooling tower 1',area:'power',p:vec(728,0,-460),height:75,mass:10,members:[steel]}]},
    refinery:{vessels:Array.from({length:9},(_,i)=>({p:vec(-600,0,300+20*i),r:8,top:12,state:0}))},
    power:{revision:0,cells:new Uint8Array(4096).fill(1),sources:[{kind:'station',alive:true,p:vec(728,6,-262)}]},
    response:{level:3,points:0,units:[],deploy:()=>null},charges:{list:[]},hangar:{},garage:[at('helicopter',-657,-378)],
    rides:{wheel:{loose:false,p:vec(560,30,382)}}
  })
  city.arena.city.parked=[{kind:'helicopter',x:-657,z:-378,area:'fort'}]
  return city
}
const pair=()=>[tower(196,-532,8,{name:'FERRY HOUSE'}),tower(196,-588,6,{name:'UNION HOSPITAL'})]
const plain=(more={})=>({text:'Do it',progress:0,keep:false,failed:'',look(){},...more})

test('every operation belongs to its district and says in one line what there is to do',()=>{
  assert.equal(new Set(MISSIONS.map(m=>m.id)).size,MISSIONS.length)
  for(const {id,district,title,brief,reward} of MISSIONS){
    assert.ok(district===null||DISTRICTS.find(d=>d.id===district)?.operation===id,id)
    assert.ok(title.length<24&&brief.length<60&&/^[A-Z].*[^.]$/.test(brief)&&reward>0,id)
  }
  for(const id of EIGHT){
    const {arena,player}=fullCity(),mission=missionOf(id),found=mission.find(arena),marks=[]
    assert.ok(!absent(found),id)
    for(const goal of mission.goals(found,arena,player)){
      goal.look(.1)
      goal.marks?.((p,text)=>marks.push(Number.isFinite(p.x+p.y+p.z)&&!!text))
      assert.ok(goal.text.length>3&&!goal.failed&&(goal.keep||goal.progress<1),id)
    }
    assert.ok(marks.length&&marks.every(Boolean),id)
  }
})

test('each of them offers itself at its place, and only there',()=>{
  const {arena,player,missions,pass}=fullCity()
  for(const [id,x,z] of [['clean',50,50],['neighbor',170,-500],['fort',-640,-350],['convoy',-470,80],['tanks',-620,280],['dark',700,-250],
    ['dark',700,-430],['wheel',540,340],['island',60,-220],['island',220,-30]]){
    player.eye.set(x,30,z)
    pass(4)
    assert.ok(missions.offer?.text.startsWith(missionOf(id).title+': '),`${id} at ${x},${z}: ${missions.offer?.text}`)
  }
  player.eye.set(0,30,-700)
  pass(4)
  assert.ok(missions.offer===null)
  player.eye.set(196,30,-420)
  pass(4)
  const marks=[]
  missions.marks((p,text,tone)=>marks.push(text+' '+tone))
  assert.ok(marks.includes('Good neighbor info')&&missions.offer===null,'its name from far, the key only when close')
  arena.score.mode='sandbox'
  player.eye.set(196,30,-500)
  pass(4)
  assert.ok(missions.offer===null,'the free sandbox has none')
})

test('it begins in the middle of the hunt, pays into the haul, and is over for this run',()=>{
  const towers=pair(),haul={paid:0,add(n){this.paid+=n;return n*2}},response={level:3}
  const {arena,player,missions,emitted,notices,pass}=cityOf({towers,haul,response})
  player.eye.set(196,30,-500)
  player.weapon=4
  pass(1)
  assert.equal(missions.offer.text,'Good neighbor: bring down the Ferry House and spare the hospital')
  assert.ok(missions.offer.act())
  assert.ok(player.eye.x===196&&player.eye.z===-500&&player.weapon===4&&response.level===3&&!notices.length)
  assert.ok(missions.offer===null&&missions.hud().title==='Good neighbor')
  arena.missions.event('blast',vec(196,2,-532),9.6,vec(0,-1))
  towers[0].rows.length=1
  pass(3)
  assert.deepEqual([emitted.includes('missionWon'),haul.paid,arena.career.points,arena.career.missions.neighbor.medal],[true,3000,0,3])
  assert.deepEqual([notices[0].text,notices[0].sub],['Good neighbor','Gold, 6,000 points'],'the haul knows what it comes to')
  towers[0].rows=[1,2,3,4,5,6,7,8]
  pass(4)
  assert.ok(missions.offer===null&&missions.stateOf(missionOf('neighbor'))===CLOSED)
})

test('silver takes few attacks, gold also that most people got out, and the news says what was missing',()=>{
  const play=(hits,out=0,dead=0)=>{
    const b=tower(0,0,8),{arena,missions,notices,pass}=cityOf({towers:[b]})
    missions.begin(missionWith(()=>[destroy([towerTarget(b)],'Fell it')]))
    for(const [n,pause,set={},dir=vec(1)] of hits)for(let i=0;i<n;i++){
      Object.assign(arena,{unpaid:false,deed:null},set)
      missions.event('blast',vec(12,2,0),9.6,dir)
      pass(pause)
    }
    b.rows.length=0
    arena.score.evacuated+=out
    // One far away and the rest at the foot of it.
    for(const [n,x] of [[9,500],[dead,14]]){
      arena.score.fatalities.civilian+=n
      missions.event('casualty',vec(x,0,0),1)
    }
    pass(3)
    return `${missions.result.medal} ${notices[0].sub}`
  }
  assert.equal(play([[3,.5]]),'3 Gold, 2,000 points')
  assert.equal(play([[3,.5]],9,8),'3 Gold, 2,000 points')
  assert.equal(play([[3,.5]],8,9),'2 Silver, 1,500 points. Gold: let most people out first')
  assert.equal(play([[4,.5]],9),'1 Bronze, 1,000 points. Silver: three attacks at most')
  const rocks={deed:{cause:'meteor'}}
  assert.match(play([[6,.25,rocks],[1,1],[6,.25,rocks]]),/^3/,'a salvo is one attack')
  assert.match(play([[9,.5,{unpaid:true}],[9,.5,{},null]]),/^3/,'neither the army counts nor what blows up by itself')
})

test('what had to stay whole is watched until the dust has settled, and a failed one is offered again',()=>{
  const {arena,player,missions,emitted,notices,pass}=fullCity(),[,,b,neighbor]=arena.city.towers
  player.eye.set(50,30,50)
  pass(1)
  missions.offer.act()
  b.failure={chain:{cause:'charge'}}
  b.rows.length=1
  arena.falling.push({hanging:false})
  pass(4)
  assert.match(missions.hud().text,/dust/)
  neighbor.rows.length=14
  pass(.3)
  assert.deepEqual([missions.run,notices[0].text,notices[0].sub],[null,'Clean cut failed','Another building was hit'])
  for(const o of [b,neighbor])Object.assign(o,{failure:null,rows:Array(15).fill(0)})
  pass(4)
  assert.ok(missions.offer.act())
  b.failure={chain:{cause:'meteor'}}
  pass(.3)
  assert.equal(notices[1].sub,'It has to be charges, nothing else')
  assert.equal(emitted.filter(e=>e==='missionLost').length,2)
})

test('whoever stays away for a minute has other plans, unless he gets on with it',()=>{
  const {player,missions,notices,pass}=cityOf(),goal=plain({marks:add=>add(vec(),'Here')}),mission=missionWith(()=>[goal])
  const wait=each=>{
    player.eye.set(0,20,0)
    missions.begin(mission)
    player.eye.x=900
    pass(90,each)
    return !!missions.run
  }
  assert.ok(wait(()=>{goal.progress+=1e-4}))
  missions.giveUp()
  goal.progress=0
  assert.ok(!wait()&&!notices.length)
  assert.equal(missions.stateOf(mission),READY)
})

test('the helicopter of the fort has to land, and its armor makes the medal',()=>{
  const medals=[1,.6,.2].map(share=>{
    const {player,missions,pass}=fullCity(),flight={down:false}
    player.eye.set(-640,20,-378)
    assert.ok(missions.start('fort'))
    player.craft={obj:{kind:'helicopter'},hp:100*share,maxHp:100,flight}
    pass(1)
    player.eye.set(-90,30,640)
    pass(1)
    assert.ok(missions.run)
    flight.down=true
    pass(1)
    return missions.result.medal
  })
  assert.deepEqual(medals,[3,2,1])
})

test('the Career page lists them by district with their medals, and has nothing to press',t=>{
  const root=openPage(t).createElement('div')
  missionsTab.render(root,{arena:null,career:{missions:{neighbor:{medal:3,best:35600,done:2},siege:{medal:2,best:9,done:1}}}})
  const cards=root.querySelectorAll('.tab-card'),card=id=>cards.find(c=>c.dataset.operation===id)
  assert.equal(cards.length,MISSIONS.length)
  assert.equal(root.querySelectorAll('button').length,0)
  assert.match(card('neighbor').textContent,/Good neighbor.*Northbank: bring down/)
  assert.deepEqual(['neighbor','clean'].map(id=>card(id).querySelector('.medal').dataset.medal),['gold','none'])
  assert.equal(cards.at(-1).dataset.operation,'island')
})
