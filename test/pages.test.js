import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {openPage} from './helpers/page.js'
import {createUI} from '../src/ui.js'
import {offerStarts,pauseLines,startOf,titleLine} from '../src/pages.js'
import {conclude} from '../src/result.js'
import {DISTRICTS} from '../src/game/districts-list.js'
import * as gifts from '../src/game/gifts.js'
import {prefsKey} from '../src/game/settings.js'

// The real pages around a run: title, pause, settings and the page after the end. `asked`
// is what their buttons want from main.js.
function open(t){
  const page=openPage(t),$=id=>page.getElementById(id),asked=[]
  const actions=Object.fromEntries(['start','pause','resume','restart','next','menu','page'].map(name=>[name,(...a)=>{asked.push([name,...a].join(' '))}]))
  const ui=createUI({...actions,change(){},sound(){},size:()=>({width:1879,height:922})})
  const read=id=>$(id).shown?$(id).textContent.replace(/\s+/g,' ').trim():''
  const buttons=id=>[...$(id).querySelectorAll('button')]
  // Presses all of them, one after the other, and tells what came of it.
  const press=id=>{
    asked.length=0
    for(const button of buttons(id)){
      button.click()
      if($('panel').open)asked.push('panel '+$('panel-title').textContent),$('panel').close()
    }
    return asked.splice(0)
  }
  return {page,$,ui,read,press,buttons}
}
// A city in which Goliath has just fallen on Dynamo Flats.
function ended(result={}){
  const list=DISTRICTS.map((d,i)=>({...d,down:i<3,at:3-i})),written=[]
  const arena={districts:{list,near:()=>list.find(d=>d.id==='power')},boss:{p:{x:0,y:4,z:0}},
    ending:{result:{how:'goliath',factor:2,points:52300,districts:3,buildings:40,floors:610,chain:5,bridges:1,army:22,out:310,best:9000,seconds:1440,city:1,...result}}}
  const career={records:{districts:2,buildings:50,chain:5,best:0},record(result){written.push(result);Object.assign(this.records,result)}}
  return {arena,career,written}
}

test('the title page leads into a run or the free sandbox, and one line says what to take next',t=>{
  const {ui,read,press}=open(t),[first,second,third]=DISTRICTS,fresh='One tower is marked. Two shots bring it down.'
  ui.show('menu')
  assert.equal(read('last-run'),fresh)
  assert.deepEqual(press('main-list'),['start free','start sandbox','page career','panel Settings','panel Controls'])
  ui.show('menu',undefined,{career:{last:{points:52300,stars:4,buildings:31,districts:4},fallen:{[first.id]:2,[second.id]:1}}})
  assert.equal(read('last-run'),'Last run: 4 districts, 52,300 points. Next: '+third.name)
  // A record of an older version knows buildings only.
  assert.equal(titleLine({last:{points:1,stars:1,buildings:1}}),'Last run: 1 building, 1 point. Next: '+first.name)
  assert.equal(titleLine(),fresh)
})

test('where a run begins can be chosen as soon as there is a choice, and only what was earned counts',t=>{
  const {$,ui}=open(t),career={fallen:{[DISTRICTS[1].id]:1}},offered=gifts.startsOf?.(career)??[],there=offered.at(-1)?.id
  ui.show('menu',undefined,{career:{}})
  assert.ok(!$('start-row').shown)
  offerStarts($('start-row'),$('start-at'),career,{start:there})
  assert.equal($('start-row').shown,offered.length>1)
  assert.equal($('start-at').options.length,offered.length)
  assert.equal(startOf(career,{start:there}),offered.length>1?there:'')
  assert.equal(startOf(career,{start:'nowhere'}),'')
  $('start-at').onchange({target:{value:'north'}})
  assert.equal(JSON.parse(localStorage.getItem(prefsKey)).start,'north')
})

test('the pause page says what is safe and what is not, and offers everything once',t=>{
  const {$,ui,read,press,buttons}=open(t),run={mode:'free'},haul={safe:12400,hunted:true,worth:4210}
  ui.show('pause',run,{haul,tour:1})
  assert.equal(read('pause-mode'),'Breakwater City')
  assert.equal(read('run-safe'),'This run: 12,400 points are safe.')
  assert.equal(read('run-haul'),'Haul: 4,210 points, not safe yet. Leave now and half of it is lost.')
  // A page of the window can change that, and the player comes back from it.
  Object.assign(haul,{safe:16610,hunted:false,worth:0})
  $('console').send('close')
  assert.ok(read('run-safe').includes('16,610')&&!$('run-haul').shown)
  assert.deepEqual(press('pause-list'),['resume','page map','panel Settings','panel Controls','restart','menu'])
  assert.equal(new Set(buttons('pause-list').map(b=>b.textContent.trim())).size,6)
  assert.deepEqual(pauseLines(run,{safe:0,hunted:true,worth:0},3),['City 3 pays ×1.5','This run: no points are safe yet.',''])
  ui.show('pause',{mode:'sandbox'},{haul})
  assert.deepEqual([read('pause-mode'),read('run-safe'),read('run-haul')],['Free sandbox','Everything is open and nothing counts.',''])
  assert.equal(press('pause-list')[1],'page sandbox')
})

test('the settings say what a difficulty pays and keep every switch, and the light of a run is not theirs',t=>{
  const {$,ui}=open(t),panel=$('panel'),saved=()=>JSON.parse(localStorage.getItem(prefsKey))
  ui.show('menu')
  $('main-list').querySelector('[data-command="settings"]').click()
  assert.deepEqual(panel.querySelector('[name="difficulty"]').options.map(o=>o.textContent),['Easy, pays ×1','Medium, pays ×1.5','Hard, pays ×2'])
  const turn=(name,checked)=>panel.send('input',{target:{name,type:'checkbox',checked}})
  assert.ok(ui.settings.mask&&!ui.settings.times)
  turn('mask',false)
  turn('times',true)
  panel.send('input',{target:{name:'difficulty',type:'select-one',value:'hard'}})
  assert.ok(!saved().mask&&saved().times&&saved().difficulty==='hard')
  assert.ok(!panel.querySelector('[name="look"]'))
  panel.send('click',{target:$('defaults')})
  assert.ok(saved().mask&&!saved().times&&saved().difficulty==='easy')
  // G turns the light in the free sandbox and nowhere else.
  const {look}=ui.settings
  ui.show('playing',{mode:'free'})
  ui.cycleLighting()
  assert.equal(ui.settings.look,look)
  ui.show('playing',{mode:'sandbox'})
  ui.cycleLighting()
  assert.notEqual(ui.settings.look,look)
})

test('the last page tells how it went, marks what beats an earlier run, and leads into the next city',t=>{
  const {$,ui,read,press}=open(t),{arena,career,written}=ended(),[a,b,c]=DISTRICTS
  const result=conclude(arena,career)
  assert.ok(written.length===1&&written[0]===arena.ending.result)
  ui.show('end',{mode:'free'},{result,tour:1,career})
  assert.equal(read('end-city'),'City 1 in 24 minutes')
  assert.equal(read('end-title'),'Goliath is down')
  assert.equal(read('end-story'),`${c.name} fell first, and 2 more districts followed. Goliath fell on Dynamo Flats.`)
  assert.ok(a.name!==b.name&&read('end-points')==='52,300'&&read('end-factor')==='×2 for Goliath')
  assert.equal(read('end-next'),'City 2 pays ×1.25 and sends one more of them with every star.')
  const rows=[...$('end-rows').children]
  assert.deepEqual(rows.map(row=>row.querySelector('dd').textContent),['3','40','610','5','1','22','310','9,000'])
  // Nothing is a record that equals the old one, or that nobody has ever done before.
  assert.deepEqual(rows.filter(row=>row.querySelector('em')).map(row=>row.dataset.row),['districts'])
  assert.deepEqual(press('end-list'),['next','menu'])
  const both=conclude(ended({how:'both',factor:3,city:4}).arena,career)
  assert.match(both.story,/Goliath fell on Dynamo Flats\. The reactor went up with him\.$/)
  ui.show('end',{mode:'free'},{result:both})
  assert.equal(read('end-next'),'City 5 pays ×2.')
})

// main.js needs a page and a graphics card, so these are cut out of it.
const source=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
const cut=name=>source.match(new RegExp(`\\n(?:async )?function ${name}\\([^]*?\\n\\}`))[0]
const silent=new Proxy({},{get:()=>()=>{}})
test('Play begins a tour, the last page goes on with it, and the free sandbox has no career',async()=>{
  const made=[],finish=async()=>{
    const arena={score:{},perks:{refresh(){made.push([arena.score.mode,arena.tour,arena.difficulty,!!arena.career])}}}
    return {arena}
  }
  const names={next:{ready:true,finish},graphics:{ready:true},audio:silent,input:silent,faults:silent,stats:silent,document:{body:{dataset:{}}},
    ui:{settings:{difficulty:'hard',start:''}},career:{},startOf,changeScreen(){},releaseRun(){},failed(error){throw error}}
  const code=`let run,arena,player,fx,device,mode,tour,elapsed,finale,screen='menu';${cut('start')}${cut('begin')};return [start,()=>tour]`
  const [start,tour]=new Function(...Object.keys(names),code)(...Object.values(names))
  await start('free')
  await start('free',tour()+1)
  await start('sandbox')
  assert.deepEqual(made,[['free',1,'hard',true],['free',2,'hard',true],['sandbox',1,'hard',false]])
})
test('the last picture stands for three seconds, and the career knows the end from the first of them on',()=>{
  const seconds=Number(source.match(/const FINALE=(\d+)/)[1]),seen=[]
  const names={FINALE:seconds,arena:{},career:{},audio:{play(){}},background(){},document:{body:{classList:{add:name=>seen.push(name)}}},
    conclude:()=>{seen.push('written');return 'page'},changeScreen:(...a)=>seen.push(a.join(' '))}
  const finish=new Function(...Object.keys(names),'let finale=null;'+cut('finish')+';return finish')(...Object.values(names))
  finish(.1)
  assert.deepEqual(seen,['written','finale'])
  for(let s=.1;s<2.9;s+=.1)finish(.1)
  assert.ok(!seen.includes('end page'))
  finish(.2)
  assert.equal(seen.at(-1),'end page')
  assert.equal(seen.filter(what=>what==='written').length,1)
})
