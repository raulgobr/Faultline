import test from 'node:test'
import assert from 'node:assert/strict'
import {seeded,vec} from '../src/game/common.js'
import {CELL,heightAt} from '../src/game/terrain.js'
import {PINEWOOD} from '../src/game/world.js'
import {GRASS,NONE,WOOD} from '../src/game/wildfire-land.js'
import {VILLAGES} from '../src/game/wildfire-town.js'
import {createWildfire} from '../src/game/wildfire.js'
import {ignite,kindleRuins} from '../src/game/effects-fire.js'

// What the fire means for the player: points, notices, the card, water and felled trees.
const STEP=1/60
function country({towers=[],eye=null,rain=0}={}){
  const heard=[],reports=[]
  const arena={time:0,random:seeded(99),weather:{wind:vec(3,0,0),rain,storm:0},physics:{steps:0},cars:[],objects:[],city:{towers},
    response:{units:[],report(n){reports.push(n)}},award(p,n,kind){heard.push(['award',n,kind])},emit(kind,p,size,dir,obj){heard.push([kind,obj?.text??size])}}
  const fire=createWildfire(arena,eye&&{eye})
  fire.watch.air.wait=fire.watch.air.rest=Infinity
  const run=seconds=>{for(let i=0;i<Math.round(seconds*60);i++){arena.time+=STEP;arena.physics.steps++;fire.step(STEP)}}
  return {arena,fire,run,heard,reports,light:(x,z,r=8)=>fire.ignite({x,y:heightAt(x,z)+1,z},r)}
}
const even=({fire:{land}})=>{land.open();land.kinds.fill(WOOD);land.ease.fill(1);land.heights=new Float32Array(land.heights.length).fill(20)}
const near=(fire,p,r)=>{let n=0;for(let i=0;i<fire.front.count;i++)if(Math.hypot(fire.land.x(fire.front.k[i])-p.x,fire.land.z(fire.front.k[i])-p.z)<r)n++;return n}

test('a burnt tree that falls leaves the flames beside it alone, a felled one clears the ground',()=>{
  const w=country(),{fire}=w
  even(w)
  w.light(0,-1600,18)
  w.run(8)
  const before=fire.burning
  assert.ok(before>=4)
  fire.event('treeFall',vec(0,20,-1600),3)
  assert.equal(fire.burning,before)
  const p=vec(200,20,-1600)
  fire.event('treeFall',p,3)
  assert.ok(fire.land.kind(fire.land.at(p.x,p.z))!==WOOD,'bare soil where somebody has felled it')
  // The top of a burnt one may come down where nothing has burnt yet.
  const beyond=vec(-200,20,-1600)
  fire.event('treeFall',beyond,3,vec(1,0,0),{burnt:true})
  assert.equal(fire.land.kind(fire.land.at(beyond.x,beyond.z)),WOOD)
})
test('water leaves wet ground that dries again, also when nothing burns any more',()=>{
  const w=country(),{fire}=w
  even(w)
  w.light(0,-1600,18)
  w.run(8)
  const k=fire.land.at(0,-1600),revision=fire.revision
  assert.ok(fire.douse(vec(0,20,-1600),60)>3)
  assert.equal(fire.burning,0)
  assert.equal(fire.wet[k],255)
  w.run(20)
  assert.ok(fire.wet[k]>100&&fire.wet[k]<255&&fire.revision>revision)
  w.run(110)
  assert.equal(fire.wet[k],0)
  assert.equal(fire.front.pools,0)
})
test('burnt hectares pay like burning houses, up to a limit, and only for whoever has lit them',()=>{
  const sum=heard=>heard.filter(a=>a[0]==='award'&&a[2]==='fire').reduce((n,a)=>n+a[1],0)
  const mine=country({eye:vec(0,2,0)})
  for(let i=0;i<9000;i++)mine.fire.watch.burnt(1)
  mine.fire.watch.pay()
  const first=sum(mine.heard)
  assert.ok(first>5000&&first<15000,'points: '+first)
  assert.ok(mine.reports[0]>0&&mine.reports[0]<=400)
  mine.fire.watch.burnt(1)
  mine.fire.watch.pay()
  assert.equal(sum(mine.heard),first)
  const nature=country({eye:vec(0,2,0)})
  nature.fire.ignite(vec(-620,heightAt(-620,-1650),-1650),8,false)
  nature.run(60)
  assert.ok(nature.fire.hectares>0)
  assert.equal(sum(nature.heard),0)
})
test('cars in the flames and crashed aircraft count only for whoever is to blame',()=>{
  for(const paid of [true,false]){
    const w=country({eye:vec(0,2,0)}),{fire,arena}=w,lit=[]
    even(w)
    fire.ignite(vec(0,20,-1600),18,paid)
    w.run(8)
    arena.cars.push({p:vec(0,20,-1600),body:{}})
    arena.ignite=()=>lit.push(!arena.unpaid)
    w.run(40)
    assert.ok(lit.length>0&&lit.every(a=>a===paid),paid+': '+lit)
    // It goes up a second later. While a disaster rages an untouched car counts for nobody.
    assert.equal(arena.cars[0].unpaid,paid?false:undefined)
    fire.watch.air.lost({craft:{unpaid:!paid}})
    assert.equal(w.reports.includes(180),paid)
    w.reports.length=0
    arena.disasters={upsets:!paid}
    fire.watch.air.lost({craft:{}})
    assert.equal(w.reports.includes(180),paid,'one that nobody has touched')
  }
})
test('a ruin that catches fire later burns on the account of whoever brought the house down',()=>{
  const heap=(unpaid,x)=>({p:vec(x,0,0),s:vec(20,3,20),volume:400,latest:{chain:{unpaid}}})
  for(const upsets of [true,false]){
    const ruins=[heap(true,0),heap(false,90),{...heap(false,180),latest:null}]
    for(const last of [true,false]){
      const fx={fires:[],kindled:new Set(),quality:'high',eye:vec(),rng:seeded(5),silt:()=>.3,unpaid:last}
      for(let i=0;i<3;i++)kindleRuins(fx,{ruins,disasters:{upsets}})
      assert.deepEqual(fx.fires.map(f=>f.unpaid),[true,false,upsets],'whatever effect was the last one: '+last)
    }
  }
})

test('a fire on the ground lights the grass on the account of whoever lit it',()=>{
  for(const unpaid of [true,false]){
    const w=country({eye:vec(0,2,0)}),{fire,arena}=w,fx={fires:[],quality:'high',eye:vec(),rng:seeded(5),unpaid}
    even(w)
    ignite(fx,vec(0,heightAt(0,-1600)+1,-1600),3,null,false,90)
    arena.fx=fx
    w.run(12)
    assert.ok(fire.burning>0,'the grass burns')
    const mine=[...fire.front.paid.slice(0,fire.front.count)].filter(Boolean).length
    assert.equal(mine>0,!unpaid,(unpaid?'nobody':'the player')+' lit it, squares for the player: '+mine)
  }
})
test('the card shows a fire that is near or threatens a village, and no other',()=>{
  const far=country({eye:vec(600,2,400)})
  far.light(-620,-1650)
  far.run(20)
  assert.ok(far.fire.burning>0)
  assert.equal(far.fire.hud(),null)
  const close=country({eye:vec(-560,heightAt(-560,-1560)+2,-1560)})
  close.light(-620,-1650)
  close.run(20)
  const card=close.fire.hud()
  assert.equal(card.title,'Forest fire')
  assert.match(card.text,/ha burnt · wind . east/)
})
// Flames just outside of Pinewood that a bolt of lightning has lit.
function danger(){
  const {left,bottom}=PINEWOOD,house={x:left+30,z:bottom-30,w:10,d:10,height:6,active:false}
  const w=country({towers:[house],eye:vec(0,2,0)}),{fire}=w,p=vec(left-4*CELL,heightAt(left-4*CELL,bottom-30),bottom-30)
  // One small wood and bare rock all around it, so that the blasts reach every flame.
  fire.land.open()
  fire.land.kinds.fill(NONE)
  const light=()=>{
    for(let j=-4;j<=4;j++)for(let i=-3;i<=2;i++){
      const k=fire.land.at(p.x+i*CELL,p.z+j*CELL)
      fire.land.kinds[k]=WOOD
      fire.land.ease[k]=1
      fire.cells[k]=0
      if(fire.front.wetUntil)fire.front.wetUntil[k]=0
    }
    fire.ignite(p,26,false)
    w.run(14)
    assert.ok(near(fire,p,60)>6)
    assert.match(fire.hud().title,/in danger/)
  }
  const said=text=>w.heard.filter(a=>a[0]==='notice'&&text.test(a[1])).length,paid=()=>w.heard.filter(a=>a[0]==='award'&&a[2]==='rescue').length
  return {...w,p,light,said,paid}
}
test('whoever blows out the flames in front of a village has saved it, and is paid once',()=>{
  const {fire,p,light,said,paid,run}=danger()
  light()
  assert.equal(said(/^Fire heads for Pinewood$/),1)
  assert.equal(said(/Forest fire/),0,'the same flames are told of twice')
  fire.event('blast',p,40)
  run(8)
  assert.equal(fire.burning,0)
  assert.equal(said(/is saved/),1)
  assert.equal(paid(),1)
  light()
  fire.event('blast',p,40)
  run(8)
  assert.equal(said(/is saved/),2)
  assert.equal(paid(),1)
})
// The watch alone, with villages that come into danger and out of it on command.
function warned(...names){
  const {arena,fire}=country(),{watch}=fire,news=[]
  arena.emit=(kind,p,size,dir,obj)=>{if(kind==='notice')news.push([obj.text,obj.sub])}
  const wait=seconds=>{for(let i=0;i<seconds*2;i++){arena.time+=.5;watch.look(.5)}}
  return {arena,watch,news,wait,villages:names.map(name=>({...VILLAGES.find(v=>v.name===name),danger:true,lost:0}))}
}
test('villages that come into danger one after the other are named in one message, and so are those that are saved',()=>{
  const {watch,news,wait,villages:[goldfield,quarry]}=warned('Goldfield','Greyrock Quarry')
  watch.alarm(goldfield)
  wait(2)
  watch.alarm(quarry)
  wait(2)
  assert.equal(news.length,0,'another one may still follow')
  wait(1)
  assert.deepEqual(news.splice(0),[['Fire heads for Goldfield and the quarry','Houses burn next if nobody puts it out']])
  goldfield.lost=1
  for(const v of [goldfield,quarry])watch.clear(v,9,0)
  wait(20)
  assert.deepEqual(news,[['Goldfield and the quarry are saved','Only 1 house burned']])
})
test('after the explosion of a reactor one message names every village that is still in danger',()=>{
  const {arena,watch,news,wait,villages}=warned('Greyrock Quarry','Goldfield','Fernhill','Highmoor')
  arena.reactor={blinds:true}
  for(const v of villages){watch.alarm(v);wait(.5)}
  wait(5)
  assert.equal(news.length,0,'nobody reads anything in that light')
  villages[3].danger=false
  arena.reactor.blinds=false
  wait(20)
  assert.deepEqual(news,[['Fire heads for 3 places','The quarry, Goldfield and Fernhill']])
})
test('a village that the brigade has saved earns the player nothing',()=>{
  const {fire,p,light,said,paid,run}=danger()
  light()
  fire.douse(p,120)
  run(8)
  assert.equal(said(/is saved/),1)
  assert.equal(paid(),0)
})
test('what stands in a village without a body of its own burns as well, and falls over afterwards',()=>{
  const w=danger(),{arena,fire,run}=w,fallen=[]
  const fence={kind:'fence',p:vec(w.p.x+20,2,w.p.z),s:vec(4,1.6,.2),collider:{},body:null},gone={kind:'tree',p:vec(w.p.x+19,2,w.p.z),s:vec(1,6,1),collider:null,body:null}
  arena.objects.push(gone,fence)
  arena.activate=o=>fallen.push([o,arena.unpaid])
  w.light()
  assert.ok(fire.town.thing(w.p,40,0))
  assert.ok(fence.fireUntil>arena.time&&!gone.fireUntil)
  assert.ok(w.heard.some(a=>a[0]==='fire'))
  run(90)
  assert.equal(fallen.length,1)
  assert.ok(fallen[0][0]===fence&&fallen[0][1]===true)
})
test('a fence that a short grass fire has lit falls over although the grass has long gone out',()=>{
  const {arena,fire,p,run}=danger(),fallen=[]
  const fence={kind:'fence',p:vec(p.x+20,2,p.z),s:vec(4,1.6,.2),collider:{},body:null}
  arena.objects.push(fence)
  arena.activate=o=>fallen.push(o)
  for(let i=-1;i<=1;i++)fire.land.kinds[fire.land.at(p.x+i*CELL,p.z)]=GRASS
  assert.ok(fire.ignite(p,12,false)>0)
  assert.ok(fire.town.thing(p,40,0))
  run(76)
  assert.ok(!fire.active&&!fire.plumes.list.length,'the fire is out before the fence has burnt through')
  assert.equal(fallen.length,0)
  run(8)
  assert.ok(fallen.length===1&&fallen[0]===fence)
})
