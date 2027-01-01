import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openPage} from './helpers/page.js'
import {CityMap} from '../src/map.js'
import {color,heart,lost} from '../src/map-marks.js'
import {annotate} from '../src/map-names.js'
import {doorstep,fixedPlaces,vehicles} from '../src/map-places.js'
import {CLOSEST,WIDE,views} from '../src/map-view.js'
import {TAU,vec} from '../src/game/common.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {createBridge} from '../src/game/bridge-model.js'
import {crossings,destination} from '../src/game/navigation.js'

await Physics.ready()

// The three rows as game/lifelines.js hands them out, where they are in the real city.
const row=(id,name,x,z,feeds,sub)=>({id,name,p:vec(x,0,z),feeds,sub,dead:false,share:0})
const three=()=>[row('command','Fort Calder',-748,-284,'Radar, dome and mast call tanks and helicopters','No more tanks or helicopters'),
  row('fuel','Cinder Point',-630,375,'Fuels tanks, trucks and jets','Half as many tanks come, and late'),
  row('power','Dynamo Flats',728,-262,'Powers the street cameras','In dark streets they lose you sooner')]
const place=(name,x,z,kind,area)=>({name,x,z,kind,area})
const signs=[place('Search radar',-752,-377,'radar','fort'),place('Radio mast',-745,-212,'mast','fort'),place('Calder headquarters',-716,-252,'headquarters','fort'),
  place('Cinder Point',-672,336,'refinery','refinery'),place('Tank farm',-588,420,'fuel','refinery'),place('Gas works',-728,410,'fuel','refinery'),
  place('Switchyard',728,-262,'place','power'),place('Cooling towers',728,-393,'place','power'),place('Reactors',584,-433,'place','power')]
// What waits for a driver near them.
const parked=[['tank',-680,-252],['tank',-680,-266],['tank',-680,-238],['truck',-680,-280],['truck',-680,-231],['tank',-605,-434],['apc',-572,-434],['truck',-547,-434],
  ['helicopter',-657,-378],['helicopter',-657,-416],['helicopter',-657,-454],['helicopter',-478,-424],['jet',-755,-532],['jet',-755,-519],['patrol',531,-379],['boat',-457,-208]]
const garage=()=>parked.map(([kind,x,z])=>({kind,name:kind,p:vec(x,1,z)}))

function open(t,hearts=three(),more={}){
  const page=openPage(t),physics=new Physics(),player=new Player()
  t.after(()=>physics.dispose())
  physics.expandHarbor()
  const bridges=crossings.map(c=>createBridge(c.k,c.road))
  const city={towers:[],parks:[],props:[],landmarks:[],fixed:[],structures:[],places:signs,bridges}
  const arena={physics,bridges,city,score:{mode:'free',left:0},ruins:[],cars:[],falling:[],revision:0,ruinRevision:0,emit(){},
    garage:garage(),response:{units:[],missiles:[],lines:{hearts}},...more}
  Object.assign(page.getElementById('island'),{width:1200,height:1200,clientWidth:740})
  Object.assign(page.getElementById('radar'),{width:360,height:360})
  player.eye.set(3,66,96)
  return {page,arena,player,map:new CityMap({close(){},jump(){}}),text:id=>page.getElementById(id).textContent}
}
// Notes every call with the colours of that moment.
function pen(size=600){
  const list=[],own={canvas:{width:size},fillStyle:'',strokeStyle:'',font:'',measureText:text=>({width:text.length*Number(/ ([\d.]+)px/.exec(own.font)?.[1]??12)*.5})}
  const c=new Proxy(own,{get:(to,name)=>to[name]??((...a)=>{list.push({name,a,fill:to.fillStyle,line:to.strokeStyle})})})
  return {c,list,of:name=>list.filter(e=>e.name===name)}
}
const isMark=m=>m.place?.heart&&m.w===m.h
// The box of a marker is two or three pixels wider than what is drawn.
const apart=(a,b)=>Math.abs(a.x-b.x)>=(a.w+b.w)*.5-4.5||Math.abs(a.y-b.y)>=(a.h+b.h)*.5-4.5
const labelOf=m=>m.place?.name??m.region??m.bridge??'a goal'

test('each heart has a form of its own, its ring empties, and a dead one is grey and crossed out',()=>{
  const draw=state=>{const p=pen();heart(p.c,{share:0,dead:false,...state},0,0,8);return p}
  const forms=['command','fuel','power'].map(id=>JSON.stringify(draw({id}).list.map(e=>[e.name,e.a])))
  assert.equal(new Set(forms).size,3)
  // What is left of the ring, as a share of the whole turn.
  const left=p=>p.of('arc').filter(e=>e.a[3]===-TAU/4).map(e=>(e.a[4]-e.a[3])/TAU)
  for(const share of [0,.25,.9]){
    const [ring,...more]=left(draw({id:'fuel',share}))
    assert.ok(!more.length&&Math.abs(ring-1+share)<1e-9,share+' gone, '+ring+' left')
  }
  const dead=draw({id:'fuel',share:1,dead:true}),tints=p=>new Set(p.of('fill').map(e=>e.fill))
  assert.ok(tints(draw({id:'fuel'})).has(color.enemy)&&!tints(dead).has(color.enemy)&&tints(dead).has(lost))
  assert.equal(left(dead).length,0)
  assert.ok(dead.of('lineTo').length>=2)
})

test('no mark of a heart covers a name or another mark, in any window and at any zoom',t=>{
  const {arena,player}=open(t,three(),{systems:[{marks(add){add(vec(-750,0,-290),'Magazines','bad')}}]})
  const places=[...fixedPlaces(arena),...vehicles(arena)],{lines}=arena.response
  let seen=0
  for(const size of [286,454,599,600,710,868])for(const dead of [false,true]){
    for(const h of lines.hearts)h.dead=dead
    for(const h of lines.hearts)for(let r=views.overview.r;r>=CLOSEST;r*=.8){
      const whole=r===views.overview.r,view=whole?views.overview:{x:h.p.x+20,z:h.p.z-10,r}
      const chart={places,markers:[],region:whole?'overview':'free',selected:null,target:null}
      annotate(pen(size).c,chart,{arena,player},view,size,true)
      const marks=chart.markers.filter(isMark),where=`${size} px, ${Math.round(r)} m, ${h.name}`
      assert.ok(marks.some(m=>m.place.heart===h),where+' is missing')
      for(const a of marks)for(const b of chart.markers)if(a!==b){
        seen++
        assert.ok(apart(a,b),`${where}: ${a.place.name} and ${labelOf(b)}`)
      }
    }
  }
  assert.ok(seen>1000,seen+' pairs')
})

test('from nearby each heart has its name and its words beside it, also while the map is dragged',t=>{
  const {arena,player}=open(t),places=[...fixedPlaces(arena),...vehicles(arena)],{hearts}=arena.response.lines
  const named=(h,size,view,target)=>{
    const chart={places,markers:[],region:'free',selected:null,target}
    annotate(pen(size).c,chart,{arena,player},view,size,true)
    return chart.markers.some(m=>m.place?.heart===h&&m.w>m.h)
  }
  for(const size of [710,868])for(const h of hearts)for(let r=WIDE-5;r>90;r*=.93)for(const [dx,dz] of [[0,0],[.3,0],[-.3,0],[0,.3],[0,-.3]])
    assert.ok(named(h,size,{x:h.p.x+dx*r,z:h.p.z+dz*r,r}),`${size} px, ${Math.round(r)} m, ${h.name}`)
  // The button of a district puts the ring of the landing next to it.
  for(const [i,region] of ['fort','refinery','power'].entries())for(let size=640;size<=900;size+=10)
    assert.ok(named(hearts[i],size,views[region],{p:doorstep(region)}),`${size} px, the button of ${hearts[i].name}`)
})

test('on the overview no vehicle covers a name, and a full yard is a few marks that come apart nearby',t=>{
  const {arena,player,map,page}=open(t),canvas=page.getElementById('island'),vehicle=m=>!!m.place?.ride
  for(const size of [454,599,600,710,868]){
    canvas.clientWidth=size
    map.show(arena,player)
    const rides=map.markers.filter(vehicle),names=map.markers.filter(m=>m.region)
    assert.ok(rides.length>4&&rides.length<parked.length,size+' px: '+rides.length)
    for(const [i,a] of rides.entries())for(const b of [...rides.slice(i+1),...names])assert.ok(apart(a,b),`${size} px: ${labelOf(a)} and ${labelOf(b)}`)
  }
  map.frame('fort')
  map.draw(arena,player,true)
  assert.equal(new Set(map.markers.filter(vehicle).map(m=>m.place)).size,parked.filter(([kind])=>kind!=='patrol').length)
  // One that the player has chosen from the list is never left out.
  const last=map.places.filter(p=>p.ride).find(p=>p.ride===arena.garage[4])
  map.frame('overview')
  map.selected=last
  map.draw(arena,player,true)
  assert.ok(map.markers.some(m=>m.place===last))
})

test('a heart stands on its place, stronger than the marks around it, and as large at every zoom',t=>{
  const {arena,player,map}=open(t),{hearts}=arena.response.lines
  map.show(arena,player)
  const sizes=[]
  for(const region of ['overview','refinery']){
    map.frame(region)
    map.draw(arena,player,true)
    const mark=map.markers.find(m=>isMark(m)&&m.place.heart===hearts[1]),others=map.markers.filter(m=>m.place&&!m.place.heart&&m.w===m.h)
    const px=map.size/(2*map.view.r),off=Math.hypot(mark.x-map.size/2-(hearts[1].p.x-map.view.x)*px,mark.y-map.size/2-(hearts[1].p.z-map.view.z)*px)
    assert.ok(off<1,region+': '+off.toFixed(1)+' px beside its place')
    assert.ok(others.length&&others.every(m=>mark.w>m.w*1.3),region)
    sizes.push(mark.w)
  }
  assert.ok(sizes[1]<sizes[0]*1.7&&sizes[1]<45)
})

test('the map tells what a chosen heart gives the hunt, and after its end what is missing',t=>{
  const {arena,player,map,page,text}=open(t),[,fuel]=arena.response.lines.hearts
  // Something stands in the way of whoever wants to arrive there.
  arena.physics.solid(vec(fuel.p.x,3,fuel.p.z+24),vec(9,6,9),{})
  assert.ok(destination(arena,fuel.p.x,fuel.p.z+24,'street').adjusted)
  map.show(arena,player)
  const mark=map.markers.find(m=>isMark(m)&&m.place.heart===fuel)
  map.pick(mark.x/map.size,mark.y/map.size)
  assert.equal(map.region,'refinery')
  assert.equal(text('map-zone'),'Cinder Point')
  assert.equal(text('adjusted'),'Fuels tanks, trucks and jets')
  // One arrives in front of it and looks at it.
  const {p,yaw}=map.target,away=Math.hypot(p.x-fuel.p.x,p.z-fuel.p.z)
  assert.ok(away>12&&away<50&&-Math.sin(yaw)*(fuel.p.x-p.x)-Math.cos(yaw)*(fuel.p.z-p.z)>away*.95)
  // The list knows it under its name, and the sign of the refinery is no second one.
  const menu=page.getElementById('map-place'),named=menu.options.filter(o=>/Cinder Point/.test(o.textContent)&&!/Gas|Tank/.test(o.textContent))
  assert.deepEqual(named.map(o=>o.textContent),['Cinder Point · Fuel'])
  assert.equal(menu.value,named[0].value)
  fuel.share=1;fuel.dead=true
  map.draw(arena,player,true)
  assert.equal(text('map-zone'),'Cinder Point · Dead for this run')
  assert.equal(text('adjusted'),'Half as many tanks come, and late')
  // The same words stand on the map itself, beside the mark.
  const said=()=>map.full.texts.splice(0).map(a=>a.text).join(' ')
  said()
  map.draw(arena,player,true)
  assert.ok(said().includes('Half as many tanks come, and late'))
  map.frame('overview')
  map.draw(arena,player,true)
  const words=said()
  for(const line of ['Radar, dome and mast call tanks and helicopters','Half as many tanks come, and late','Powers the street cameras'])assert.ok(words.includes(line),line)
})

test('the legend names the hearts while one of them lives and is in the picture',t=>{
  const {arena,player,map,page}=open(t),entry=page.querySelector('[data-when="heart"]'),{hearts}=arena.response.lines
  const shown=region=>{map.frame(region);map.draw(arena,player,true);return !entry.hidden}
  map.show(arena,player)
  assert.equal(entry.textContent.trim(),'Feeds the hunt')
  assert.deepEqual(['overview','fort','power','central'].map(shown),[true,true,true,false])
  hearts[0].dead=true
  assert.deepEqual(['overview','fort'].map(shown),[true,false])
  for(const h of hearts)h.dead=true
  assert.equal(shown('overview'),false)
})

test('a city without hearts has the map it always had, and the radar does no more than before',t=>{
  const {arena,player,map}=open(t,[])
  map.show(arena,player)
  assert.ok(!map.markers.some(m=>m.place?.heart)&&map.places.some(p=>p.name==='Cinder Point'))
  map.hide()
  const work=()=>{
    let calls=0
    const c=map.mini,names=['fill','stroke','fillText','measureText'],before=names.map(n=>c[n])
    names.forEach((n,i)=>{c[n]=(...a)=>{calls++;return before[i]?.apply?.(c,a)??{width:0}}})
    map.draw(arena,player,true)
    names.forEach((n,i)=>{c[n]=before[i]})
    return calls
  }
  const without=work()
  arena.response.lines.hearts=three()
  assert.equal(work(),without)
})
