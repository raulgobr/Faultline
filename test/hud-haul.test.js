import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openPage} from './helpers/page.js'
import {createUI} from '../src/ui.js'
import {lineOf,pauseLines,titleLine} from '../src/hud-haul.js'
import {TOOLS,vec,rot} from '../src/game/common.js'
import {Score} from '../src/game/score.js'

// What can be lost on the real page: the haul under the stars, why a star came and when
// it is over, the first thing to do, and what the pause page and the title page say.
const FRAME=1/60
function open(t,{mode='free',label,...options}={}){
  const page=openPage(t,options),$=id=>page.getElementById(id),nothing=()=>{}
  const ui=createUI({start:nothing,pause:nothing,resume:nothing,restart:nothing,menu:nothing,change:nothing,sound:nothing,
    size:()=>({width:1879,height:922})})
  const haul={points:0,factor:1,worth:0,safe:0,hunted:false,last:null},firstTarget={active:false,line:''}
  const arena={time:10,systems:[],haul,firstTarget}
  const response={level:0,hp:100,label:'',hit:0,contact:null,lastHurt:-Infinity,incoming:Infinity,
    reason:'',reasonAt:-Infinity,unseen:Infinity,arena}
  const score=new Score(mode)
  const state={view:{eye:vec(0,60,0),q:rot(),fov:72,aspect:2},simTime:10,strikes:[],spread:0,throwState:null,meteor:null,edgeAim:false,fps:60,
    score,weapon:0,cooldowns:TOOLS.map(()=>0),heat:0,overheat:0,flying:true,slow:false,holding:false,tether:false,melee:null,
    targetDistance:Infinity,target:'',cleanView:false,hidden:false,arrival:0,response,hit:0,yaw:0,height:66,speed:0,time:20,
    locked:true,firing:false,craft:null,near:null,mask:false,tip:false,label}
  ui.show('playing',score)
  // `seconds` of frames with the haul as `change` leaves it.
  const play=(change={},seconds=FRAME)=>{
    Object.assign(haul,change)
    for(let i=0;i<Math.round(seconds/FRAME);i++){
      state.time+=FRAME
      arena.time+=FRAME
      ui.update(state)
    }
  }
  const read=id=>$(id).shown?$(id).textContent.replace(/\s+/g,' ').trim():''
  play()
  return {page,$,ui,state,score,arena,haul,firstTarget,response,play,read}
}

test('the haul is on the screen only while there is something to lose',t=>{
  const {$,play,read}=open(t)
  assert.ok(!$('haul').shown)
  play({hunted:true,points:2406,factor:1.75,worth:4210},2)
  assert.equal(read('haul-worth'),'4,210')
  assert.equal(read('haul-factor'),'×1.75')
  assert.match(read('haul'),/^Haul/)
  play({hunted:false,worth:0})
  assert.ok(!$('haul').shown)
})

test('a city without a haul shows none',t=>{
  const {$,arena,state,ui}=open(t)
  delete arena.haul
  ui.update(state)
  assert.ok(!$('haul').shown)
  state.response=null
  ui.update(state)
  assert.ok(!$('haul').shown)
})

test('the number counts up in whole steps, arrives within a second and a half, and then rests',t=>{
  const {$,play,haul}=open(t),seen=[]
  play({hunted:true})
  assert.equal($('haul-worth').textContent,'0')
  haul.worth=12345
  for(let i=0;i<90;i++){
    play()
    seen.push($('haul-worth').textContent)
  }
  const numbers=seen.map(text=>Number(text.replaceAll(',','')))
  assert.ok(numbers.every(Number.isInteger)&&numbers.every((n,i)=>!i||n>=numbers[i-1]))
  assert.ok(numbers[6]>0&&numbers[6]<12345,'it does not jump')
  assert.equal(seen.at(-1),'12,345')
  const before=$('haul').total
  play({},2)
  assert.equal($('haul').total,before,'nothing is written while nothing changes')
})

test('a factor that has grown is pointed out for a moment, the first one is not',t=>{
  const {$,play}=open(t),raised=()=>$('haul').classList.contains('raised')
  play({hunted:true,worth:100})
  assert.ok(!raised())
  play({factor:1.25})
  assert.ok(raised())
  play({},.5)
  assert.ok(!raised())
  // The next hunt begins at one again, which is no reason to look.
  play({hunted:false})
  play({hunted:true,factor:1})
  assert.ok(!raised())
})

test('the number stays for a moment after the hunt and tells how it ended',t=>{
  for(const [kind,points,tone] of [['safe',4210,'good'],['half',2105,'bad']]){
    const {$,play,arena,read}=open(t)
    play({hunted:true,worth:4210,factor:1.75},2)
    assert.ok(!$('haul').dataset.tone)
    play({hunted:false,worth:0,factor:1,last:{kind,points,at:arena.time}},1.5)
    assert.equal(read('haul-worth'),points===4210?'4,210':'2,105')
    assert.equal(read('haul-factor'),'×1.75')
    assert.equal($('haul').dataset.tone,tone)
    play({},3)
    assert.ok(!$('haul').shown)
    // Long ago, and the next hunt is an ordinary one again.
    play({hunted:true,worth:20},1)
    assert.equal(read('haul-worth'),'20')
    assert.ok(!$('haul').dataset.tone)
  }
})

test('a hunt that begins while the last one is still told about counts from nothing',t=>{
  const {$,play,arena,read}=open(t),number=()=>Number($('haul-worth').textContent.replaceAll(',',''))
  play({hunted:true,worth:4210,factor:1.75},2)
  play({hunted:false,worth:0,factor:1,last:{kind:'safe',points:4210,at:arena.time}},1)
  assert.equal(number(),4210)
  play({hunted:true,worth:0})
  assert.equal(read('haul-worth'),'0')
  assert.equal(read('haul-factor'),'×1.00')
  assert.ok(!$('haul').dataset.tone&&!$('haul').classList.contains('raised'))
  play({worth:120})
  assert.ok(number()<=120)
  play({},1)
  assert.equal(number(),120)
})

test('another city begins without the number of the last one',t=>{
  const {$,play,arena,state}=open(t)
  play({hunted:true,worth:9000},2)
  state.time=0
  arena.time=0
  play({hunted:true,worth:0,factor:1,last:null})
  assert.equal($('haul-worth').textContent,'0')
})

test('one line under the haul: a new star says for seven seconds why it came, then what the city sends',t=>{
  const {$,play,read,response,arena}=open(t),line=()=>read('dispatch'),told=()=>$('dispatch').classList.contains('told')
  assert.equal(line(),'')
  Object.assign(response,{level:2,label:'Police backup',reason:'Two buildings down',reasonAt:arena.time})
  play()
  assert.deepEqual([line(),told()],['Two buildings down',true])
  play({},6)
  assert.equal(line(),'Two buildings down')
  play({},1.5)
  assert.deepEqual([line(),told()],['Police backup',false])
  Object.assign(response,{level:3,reason:'Bridge lost',reasonAt:arena.time})
  play()
  assert.equal(line(),'Bridge lost')
  Object.assign(response,{incoming:3,label:'Missile incoming'})
  play()
  assert.deepEqual([line(),told(),$('dispatch').classList.contains('alarm')],['Missile incoming',false,true])
})

test('while nobody sees the player the line counts down to safety, rounded up, whatever the reason was',()=>{
  const at=(unseen,more)=>lineOf({label:'Searching',incoming:Infinity,unseen,reason:'Bridge lost',reasonAt:9,arena:{time:10},...more})[0]
  assert.equal(at(16.2),'Unseen · safe in 0:17')
  assert.equal(at(17),'Unseen · safe in 0:17')
  assert.equal(at(64),'Unseen · safe in 1:04')
  assert.equal(at(.01),'Unseen · safe in 0:01')
  assert.equal(at(17,{label:'Lost in the dust'}),'Lost in the dust · safe in 0:17')
  assert.equal(at(Infinity),'Bridge lost')
  assert.equal(at(Infinity,{reasonAt:3}),'Searching')
  assert.equal(at(Infinity,{reason:''}),'Searching')
  // A city from before there were reasons, and none at all.
  assert.deepEqual(lineOf({level:0,arena:{time:10}}),['',''])
  assert.deepEqual(lineOf(null),['',''])
})

test('the next star is not announced any more',t=>{
  const {page,play,response}=open(t)
  Object.assign(response,{level:2,label:'Police backup',pending:2,advance:21})
  play()
  assert.ok(!/next star|pending/i.test(page.getElementById('response').textContent))
})

test('the first target is one sentence with the key to fire, for as long as it stands',t=>{
  const {$,play,read,firstTarget}=open(t)
  assert.equal(read('hints'),'')
  Object.assign(firstTarget,{active:true,line:'Two shots bring down the marked tower'})
  play()
  assert.equal(read('hints'),'Click Two shots bring down the marked tower')
  play({},60)
  assert.ok($('hints').shown,'it waits for the player')
  firstTarget.active=false
  play()
  assert.ok(!$('hints').shown)
})

test('the sentence names the button of a gamepad and the finger of a touch screen',t=>{
  const pad=open(t,{label:code=>({Fire:'RT'})[code]??code})
  Object.assign(pad.firstTarget,{active:true,line:'Two shots'})
  pad.play()
  assert.equal(pad.read('hints'),'RT Two shots')
  const hand=open(t,{coarse:true,width:844,height:390})
  Object.assign(hand.firstTarget,{active:true,line:'Two shots'})
  hand.play()
  assert.equal(hand.read('hints'),'Tap Fire Two shots')
})

test('the sentence makes room for a chain and for a message, and comes back',t=>{
  const {$,ui,play,score,firstTarget}=open(t)
  Object.assign(firstTarget,{active:true,line:'Two shots'})
  score.chain={buildings:2,floors:20}
  score.chainTime=4
  play()
  assert.ok(!$('hints').shown&&$('collapse-note').shown)
  score.chainTime=0
  play()
  assert.ok($('hints').shown)
  ui.notify('Clear daylight',Infinity)
  play()
  assert.ok(!$('hints').shown)
})

test('a run without a first target has no sentence, and no list of keys either',t=>{
  const {$,play,arena,state,ui}=open(t)
  delete arena.firstTarget
  state.time=1
  ui.update(state)
  assert.ok(!$('hints').shown)
  play({},3)
  assert.ok(!$('hints').shown)
})

test('a chain says what its next building pays, in a time attack how many floors it took',t=>{
  const note=(mode,buildings)=>{
    const {play,read,score}=open(t,{mode})
    score.chain={buildings,floors:41}
    score.chainTime=4
    play()
    return read('collapse-note')
  }
  assert.equal(note('free',2),'Chain of 2 buildings · double pay')
  assert.equal(note('free',3),'Chain of 3 buildings · triple pay')
  assert.equal(note('free',5),'Chain of 5 buildings · triple pay')
  assert.equal(note('rush',3),'Chain of 3 buildings · 41 floors')
})

test('the sandbox has no damage number, only a series while there is one',t=>{
  const {$,play,read,score}=open(t)
  score.total=48250
  play()
  assert.ok(!$('damage').shown&&!$('series').shown)
  assert.ok($('fps').shown&&$('tally-btn').shown)
  Object.assign(score,{multiplier:3,comboTime:1.75})
  play()
  assert.equal(read('series'),'Series ×3')
  assert.equal($('series').lastElementChild.style.transform,'scaleX(0.5)')
  score.multiplier=1
  play()
  assert.ok(!$('series').shown)
})

test('a time attack keeps its number with the multiplier beside it, its clock and no haul',t=>{
  const {$,play,read,score}=open(t,{mode:'rush'})
  score.total=48250
  Object.assign(score,{multiplier:3,comboTime:1.75})
  play()
  assert.equal(read('damage'),'48,250')
  assert.equal(read('combo'),'×3')
  assert.equal($('chain').style.transform,'scaleX(0.5)')
  assert.ok($('timer').shown&&!$('series').shown&&!$('haul').shown)
})

test('the number of a time attack is gone again in the next sandbox',t=>{
  const {$,ui,state}=open(t,{mode:'rush'})
  assert.ok($('damage').shown)
  state.score=new Score('free')
  ui.show('playing',state.score)
  ui.update(state)
  assert.ok(!$('damage').shown&&!$('timer').shown)
})

test('the pause page says what is safe and what is not',t=>{
  const {$,ui,score,read,haul}=open(t)
  Object.assign(haul,{safe:12400})
  ui.show('pause',score,{haul})
  assert.equal(read('run-safe'),'This run: 12,400 points are safe')
  assert.ok(!$('run-haul').shown)
  Object.assign(haul,{hunted:true,worth:4210})
  ui.show('pause',score,{haul})
  assert.equal(read('run-haul'),'Haul: 4,210 points, not safe yet. Restart, leave or start a mission, and half of it is lost.')
  // The sandbox page has called the hunt off, and the player comes back from it.
  Object.assign(haul,{safe:14505,hunted:false,worth:0})
  $('console').send('close')
  assert.equal(read('run-safe'),'This run: 14,505 points are safe')
  assert.ok(!$('run-haul').shown)
  // A page that was not told about a haul does not repeat an old one.
  ui.show('pause',score)
  assert.ok(!$('run-safe').shown&&!$('run-haul').shown)
})

test('the lines of the pause page count right, and a time attack has only its number',()=>{
  const free={mode:'free',total:9e5}
  assert.deepEqual(pauseLines(free,{safe:1,hunted:true,worth:1}),
    ['This run: 1 point is safe','Haul: 1 point, not safe yet. Restart, leave or start a mission, and half of it is lost.'])
  assert.deepEqual(pauseLines(free,{safe:0,hunted:true,worth:0}),['This run: no points are safe yet',''])
  assert.deepEqual(pauseLines(free,undefined),['',''])
  assert.deepEqual(pauseLines({mode:'rush',total:48250},{safe:7,hunted:true,worth:9}),['This run: 48,250 damage',''])
})

test('the title page tells the last run, or what to do for somebody new',t=>{
  const {ui,read}=open(t),fresh='One tower is marked. Two shots bring it down.'
  ui.show('menu')
  assert.equal(read('last-run'),fresh)
  ui.show('menu',undefined,{last:{points:12400,stars:4,buildings:9}})
  assert.equal(read('last-run'),'Last run: 12,400 points, 4 stars, 9 buildings')
  // An error shows the title page too, and knows nothing about the run.
  ui.show('menu')
  assert.equal(read('last-run'),'Last run: 12,400 points, 4 stars, 9 buildings')
  assert.equal(titleLine(undefined),fresh)
  assert.equal(titleLine({points:1,stars:1,buildings:1}),'Last run: 1 point, 1 star, 1 building')
  assert.equal(titleLine({points:0,stars:0,buildings:0}),'Last run: no points, no stars, no buildings')
})

test('the haul has a name for screen readers and does not talk all the time',t=>{
  const {$}=open(t)
  assert.ok($('haul').getAttribute('aria-label')&&$('haul').getAttribute('role')==='group')
  for(let node=$('haul');node?.getAttribute;node=node.parentNode)
    assert.ok(!node.getAttribute('aria-live')&&!['status','alert','log'].includes(node.getAttribute('role')))
})
