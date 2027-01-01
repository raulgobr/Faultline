// The parts of the tour that need no browser: command line, picture measures,
// limits, steering, the way through a building and the leash of a chapter.
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {districts} from './tour-districts.mjs'
import {amount,clock,facts,goal,marked,prey,strike} from './tour-haul.mjs'
import {clarity,share,bloody} from './tour-image.mjs'
import {Hands,mapOf} from './tour-hands.mjs'
import {readTourOptions} from './tour-options.mjs'
import {stains,target} from './tour-people.mjs'
import {chapters,groups,limits,onward} from './tour-plan.mjs'
import {openPlan,wayAround,wayIn,wayOut,flight} from './tour-route.mjs'
import {cityClock,slack} from './tour-slack.mjs'
import {leash} from './tour-stage.mjs'
import {craftAt,nearestCraft} from './tour-war.mjs'
import {bearing} from './tour-wheel.mjs'
import {vec} from '../../src/game/common.js'
import {LANDS} from '../../src/game/world.js'
import {parse} from '../../test/helpers/page.js'
import {views} from '../../src/map-view.js'

const picture=(width,height,color)=>{
  const data=new Uint8Array(width*height*3)
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)data.set(color(x,y),(y*width+x)*3)
  return {width,height,channels:3,data}
}

test('every chapter plays in exactly one group, and none waits for an unknown one',()=>{
  assert.deepEqual(groups.flat().sort(),Object.keys(chapters).sort())
  for(const name of [...onward,...Object.keys(limits)])assert.ok(chapters[name],name)
})
// The probe runs in the page and cannot import anything.
const probed=(name,file='tour-probe.js')=>{
  const text=readFileSync(new URL(file,import.meta.url),'utf8')
  return JSON.parse(text.match(new RegExp('const '+name+'=(\\[[\\s\\S]*?\\])\\n(?! *\\[)'))[1])
}
test('the probe knows the islands and the wanted levels of the game',()=>{
  assert.deepEqual(probed('lands'),LANDS.map(({left,right,top,bottom})=>[left,right,top,bottom]))
  const levels=readFileSync(new URL('../../src/game/response.js',import.meta.url),'utf8').match(/const ratings=(\[.*?\])/)[1]
  assert.deepEqual(probed('ratings'),JSON.parse(levels))
})
// The probe with a city of our own, and after its first look at it.
async function probing(arena){
  const window={addEventListener(){},requestAnimationFrame(work){window.next=work}},promise={all:async list=>list}
  new Function('window','Promise','console',readFileSync(new URL('tour-probe.js',import.meta.url),'utf8'))(window,promise,{})
  const run={live:true,player:{eye:vec()},arena:{physics:{},emit(){},time:40,...arena}}
  run.arena.response.arena=run.arena
  await promise.all([run])
  window.next()
  return {tour:window.__tour,run}
}
test('the probe listens to reports and passes on all that they say',async()=>{
  const heard=[],response={points:0,units:[],report(...what){heard.push(what);this.points=1}}
  const {run,tour}=await probing({response})
  run.arena.response.report(125,'tower',1)
  assert.deepEqual(heard,[[125,'tower',1]],'a star is explained by what was reported')
  assert.equal(tour.alarm.amount,125)
})
test('stars that the probe sets have just come, as real ones',async()=>{
  const response={points:0,level:0,units:[],remember(){},schedule(){this.planned=[this.level,this.starAt]},report(){}},{tour}=await probing({response})
  tour.stars(3)
  assert.deepEqual([response.level,response.points,response.starAt,response.coolAt],[3,430,40,940])
  assert.deepEqual(response.planned,[3,40],'the next one waits as long as after a real star')
})
test('only cars still driving count as moving traffic after a flood',()=>{
  const car=more=>({vehicle:true,body:{},speed:9,p:vec(),...more})
  const cars=[car(),car(),car({active:true}),car({abandoned:true}),car({wrecked:true}),car({speed:0}),car({body:null})]
  const walker={p:vec()},arena={cars,crowd:{people:[walker]}},tour={run:()=>({arena,player:{eye:vec()}})}
  const probe=readFileSync(new URL('tour-probe-city.js',import.meta.url),'utf8')
  new Function('window','navigator',probe)({__tour:tour},{})
  tour.mark(160)
  for(const o of [...cars.slice(1),walker])o.p.x+=3
  assert.deepEqual(tour.moved(),{cars:7,driving:1,people:1,walking:1})
})
test('some map shows every place on land, the closest one that does',()=>{
  for(const {left,right,top,bottom} of LANDS)for(const u of [.1,.5,.9])for(const v of [.1,.5,.9])
    assert.ok(mapOf(left+(right-left)*u,top+(bottom-top)*v),'no map for '+[left,top,u,v])
  assert.equal(mapOf(0,0)[0],'central')
  assert.equal(mapOf(-640,-280)[0],'fort')
  for(const name of Object.keys(districts))assert.ok(views[name],name)
})
test('the command line takes known chapters only',()=>{
  const known=['tank','boat']
  assert.deepEqual(readTourOptions(['a.html','--only=boat,boat,tank'],known).only,['boat','tank'])
  assert.equal(readTourOptions(['a.html','--strict','--browser=chrome'],known).strict,true)
  for(const bad of [[],['a.html','--only=plane'],['a.html','b.html'],['a.html','--browser=opera'],['a.html','--w=12']])
    assert.throws(()=>readTourOptions(bad,known))
})
test('haze lowers contrast and detail',()=>{
  const checks=(x,y)=>(x>>2)+(y>>2)&1?210:30,clear=picture(120,80,(x,y)=>Array(3).fill(checks(x,y)))
  const haze=picture(120,80,(x,y)=>Array(3).fill(.15*checks(x,y)+.85*170))
  const a=clarity(clear,[0,0,1,1]),b=clarity(haze,[0,0,1,1])
  assert.ok(b.detail<a.detail*.2&&b.contrast<a.contrast*.2,'haze '+JSON.stringify([a,b]))
  assert.ok(b.mean>a.mean)
})
test('blood is told from brick, skin and asphalt',()=>{
  for(const c of [[120,12,10],[70,14,12],[150,30,24],[30,0,1]])assert.ok(bloody(...c),c+' is blood')
  for(const c of [[148,90,70],[207,168,146],[60,60,64],[220,60,50],[20,8,8],[30,14,10]])assert.ok(!bloody(...c),c+' is none')
  assert.equal(share(picture(10,10,(x,y)=>y<5?[120,12,10]:[90,90,90]),bloody),.5)
})
test('limits stretch with the load, up to four times',()=>{
  assert.equal(slack(3,12),1)
  assert.equal(slack(30,12),3)
  assert.equal(slack(400,12),4)
})
test('a wait counts seconds of the city, not of the clock',()=>{
  const over=cityClock(20,5)
  assert.equal(over(24.9),false)
  assert.equal(over(25),true)
})
test('a chapter ends when its city is older than the limit',async()=>{
  let time=59
  const hands=new Hands({evaluate:async()=>({time})})
  hands.limit=60
  assert.equal((await hands.state()).time,59)
  time=60.1
  await assert.rejects(hands.state(),/longer than 60 s of the city/)
})
test('something straight below can be looked at',async()=>{
  const hands=new Hands({}),view={eye:[0,72,0],yaw:0,pitch:0},stop=1.546
  hands.state=async()=>({...view})
  hands.frame=async()=>{}
  hands.turn=async(yaw,pitch)=>{view.yaw+=yaw;view.pitch=Math.max(-stop,Math.min(stop,view.pitch+pitch))}
  assert.equal((await hands.aim([.4,0,.3])).pitch,-stop)
  hands.turn=async()=>{}
  await assert.rejects(hands.aim([0,72,-9]),/did not turn/)
})
// What the tour asks inside the page, asked of a small city of our own.
const inPage=(arena,ask,{eye=vec(0,1.8,0),clear=()=>true}={})=>{
  globalThis.__tour={run:()=>({arena,player:{eye}}),clear}
  try{return ask()}finally{delete globalThis.__tour}
}
// --- the haul ---
test('a line of the screen gives its first number and its time',()=>{
  assert.equal(amount('Haul safe: 4,210 points at ×1.25'),4210)
  assert.equal(amount('This run: 1,012,400 points are safe'),1012400)
  assert.equal(amount('This run: no points are safe yet'),0)
  assert.equal(clock('Lost in the dust · safe in 0:47'),47)
  assert.equal(clock('Unseen · safe in 1:04'),64)
  assert.ok(Number.isNaN(clock('Patrol dispatched')))
})
test('the screen is read where it shows something, and nowhere else',()=>{
  const page=parse(`<div id="response"><div id="haul"><span>Haul</span> <strong id="haul-worth">4,210</strong><b id="haul-factor">×1.25</b></div>
    <span id="dispatch">Unseen · safe in 0:47</span></div>
    <div id="banner"><strong>Haul safe</strong><span>12 points</span></div><div id="hints" hidden><kbd>Click</kbd> <span>Two shots</span></div>
    <section hidden><p id="run-safe">This run: 9 points are safe</p></section>`)
  Object.getPrototypeOf(page).getClientRects=function(){return this.shown?[{}]:[]}
  const document={getElementById:id=>page.querySelector('#'+id),querySelectorAll:()=>[]},tour={},read=()=>tour.screen()
  new Function('window','navigator','document',readFileSync(new URL('tour-probe-city.js',import.meta.url),'utf8'))({__tour:tour},{},document)
  assert.deepEqual(read().haul,{worth:'4,210',factor:'×1.25'})
  assert.equal(read().answer,'Unseen · safe in 0:47')
  assert.equal(read().banner,'Haul safe: 12 points')
  page.querySelector('#banner').children[1].textContent=''
  assert.equal(read().banner,'Haul safe')
  assert.deepEqual([read().first,read().paused.safe,read().paused.open,read().last],['','','',''])
  page.querySelector('#haul').hidden=true
  page.querySelector('#hints').hidden=false
  assert.deepEqual([read().haul,read().answer,read().first],[null,'Unseen · safe in 0:47','Click Two shots'])
})
test('the chapter shoots where the game puts its mark, and asks a city without one',()=>{
  const wall={p:vec(25,37,40)},house=(index,x,z,floors=12)=>({index,x,z,w:20,d:20,base:0,top:48,rows:Array(floors).fill({})})
  const a=house(3,25,31),b=house(4,90,31),city={towers:[b,a]},screen=()=>({first:'Click Two shots'})
  const ask=(arena,question,arg,at=vec(3,66,96))=>inPage({time:2,city,...arena},()=>{
    Object.assign(globalThis.__tour,{screen,eye:vec})
    return question(arg)
  },{eye:at})
  const firstTarget={active:true,line:'Two shots',marks:add=>add(vec(25,37,40),'Target','warn')}
  assert.deepEqual(ask({firstTarget},goal),{time:2,active:true,line:'Two shots',says:'Click Two shots',marks:[[25,37,40]]})
  assert.deepEqual(ask({firstTarget:{...firstTarget,active:false}},goal).marks,[])
  assert.deepEqual(ask({},goal).active,false)
  // The mark itself, unless it stands on the roof or something is in the way.
  const sees=obj=>({physics:{ray:()=>obj&&{obj,p:wall.p}}})
  assert.deepEqual(ask(sees(a),marked,[25,37,40]),{index:3,floors:12,p:[25,37,40]})
  assert.deepEqual(ask(sees(b),marked,[25,60,40]).p,[25,24,31])
  // The next house is the slimmest one that a bolt reaches, and never the same twice.
  const broad={...house(5,40,60),d:31},low=house(6,10,40,8),all={towers:[low,broad,b,a]},reaches=(...list)=>{
    const open=[...list]
    return {city:all,physics:{ray:()=>({obj:open.shift()})}}
  }
  assert.equal(ask(reaches(a),prey,[]).index,3)
  assert.deepEqual(ask(reaches(null,null,null,b),prey,[]),{index:4,p:[90,48*.35,31]},'something stands in front of the first one')
  assert.equal(ask(reaches(broad),prey,[3,4]).index,5)
  assert.equal(ask(reaches(),prey,[3,4,5]),null,'the low one is not worth a bolt')
})
test('the chapter knows what a broken armor has cost, and waits until the player can be hit',()=>{
  let safe=100
  const response={level:3,reason:'Bridge lost',hp:80,disabled:-Infinity,hurt(){
    if(!this.open)return
    this.disabled=7;this.level=0;safe+=2105
    haul.last={kind:'half',points:2105,at:7};haul.worth=0
  }},haul={worth:4210,best:3,last:null,get safe(){return safe}},arena={time:7,haul,response}
  const ask=question=>inPage(arena,()=>{globalThis.__tour.screen=()=>'screen';return question()})
  assert.deepEqual(ask(facts),{time:7,level:3,reason:'Bridge lost',worth:4210,safe:100,best:3,last:null,screen:'screen'})
  // A hit that does not count leaves the armor as it was, or the next soldier would break it.
  assert.equal(ask(strike),null)
  assert.equal(response.hp,80)
  response.open=true
  assert.deepEqual(ask(strike),{worth:4210,level:0,kept:2105,last:{kind:'half',points:2105,at:7}})
})
test('the aim goes down with somebody who falls, and not through a tree',()=>{
  const a={id:7,p:vec(0,0,-10),v:vec(2,0,0)}
  let height=1.7
  const crowd={people:[a],personRay:(from,{x,y,z})=>from.y+y/Math.hypot(x,z)*10<height?{person:a}:null}
  assert.deepEqual(inPage({crowd},()=>target(7)),[.2,1.12,-10])
  height=.4
  assert.deepEqual(inPage({crowd},()=>target(7)),[.2,.2,-10])
  assert.equal(inPage({crowd},()=>target(7),{clear:()=>false}),null)
  assert.equal(inPage({crowd},()=>target(8)),null)
})
test('blood is looked for on the whole way from the blow to the body',()=>{
  const mark=(x,z,w=.2)=>({p:vec(x,0,z),w,l:.2}),way=[[0,0,0],[8,0,0]]
  // A drop alone, three close together, one far off and one that was swept away.
  const crowd={blood:{marks:[mark(0,1),mark(5,0),mark(5.2,.3),mark(5.1,.1),mark(4,9),mark(5,.2,0)]}}
  const {count,most}=inPage({crowd},()=>stains(way))
  assert.equal(count,4)
  assert.equal(Math.round(most[0]),5)
  // The same place, with the body on it: then the drop beside it.
  assert.deepEqual(inPage({crowd},()=>stains([[0,0,0],[5.1,0,.1]])).most,[0,0,1])
  assert.deepEqual(inPage({crowd},()=>stains(way),{clear:()=>false}),{count:4,most:null})
})
test('one landing craft is sunk, without turning to the next',()=>{
  const landings=[90,30].map((z,turn)=>({turn,hp:9,afloat:true,p:vec(0,0,z),v:vec()}))
  assert.equal(inPage({landings},nearestCraft).turn,1)
  assert.ok(inPage({landings},()=>craftAt(1)))
  landings[1]={...landings[1],afloat:false}
  assert.equal(inPage({landings},()=>craftAt(1)),null)
  assert.equal(inPage({landings},nearestCraft).turn,0)
})
test('bearing tells right from left and ahead from behind',()=>{
  // Heading towards -z, so +x lies to the right.
  const craft={p:[0,0,0],forward:[0,-1]}
  assert.ok(bearing(craft,[5,0,-5]).side>.5&&bearing(craft,[5,0,-5]).ahead>.5)
  assert.ok(bearing(craft,[-5,0,0]).side<-.9)
  assert.ok(bearing(craft,[0,0,9]).ahead<-.9)
})
test('a chapter that is over can send nothing more and holds no key',async()=>{
  const sent=[],driver={version:'x',keyDown:async c=>{sent.push('down '+c)},keyUp:async c=>{sent.push('up '+c)},mouseUp:async()=>{},evaluate:async()=>1}
  const own=leash(driver)
  assert.equal(own.version,'x')
  await own.keyDown('KeyW')
  await own.release()
  assert.deepEqual(sent,['down KeyW','up KeyW'])
  await assert.rejects(own.evaluate(),/over/)
})

// The routes come from the floor plans of this version of the game.
const tower={index:26,x:-28,z:84,w:26,d:26,nx:5,nz:5,base:.22,levels:8,floorsAtStart:8}
test('the way in ends in the stairwell, and every flight joins the next',async t=>{
  const plan=await openPlan(tower)
  if(!plan)return t.skip('this version has no floor plans')
  const {core}=plan.plan,near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
  const [x,,z]=wayIn(plan).at(-1)
  assert.ok(Math.abs(x-core.x)<core.w/2&&Math.abs(z-core.z)<core.d/2,'the last point lies in the stairwell')
  const [indoors,outside]=wayAround(plan,3)
  assert.ok(Math.abs(indoors[0]-core.x)<core.w/2&&Math.abs(indoors[2]-core.z)<core.d/2,'starts on the landing')
  assert.ok(Math.abs(outside[0]-core.x)>core.w/2||Math.abs(outside[2]-core.z)>core.d/2,'ends in the corridor')
  for(let f=0;f<7;f++)assert.ok(near(flight(plan,f).at(-1),flight(plan,f+1)[0])<2,'flight '+f)
  assert.ok(Math.abs(flight(plan,7).at(-1)[1]-(tower.base+32))<1e-6)
  assert.ok(near(flight(plan,7).at(-1),wayOut(plan)[0])<2)
})
