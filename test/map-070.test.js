import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,seeded} from '../src/game/common.js'
import {Physics} from '../src/game/physics.js'
import {Craters} from '../src/game/craters.js'
import {makeTower} from '../src/game/district.js'
import {createBridge,buildDeck} from '../src/game/bridge-model.js'
import {Player} from '../src/game/player.js'
import {roads} from '../src/game/harbor.js'
import {destination,relocate,crossings,crossingAt,blockName,canStand,clearAerial} from '../src/game/navigation.js'
import {CENTRAL,onNorthbank,inWorld} from '../src/game/world.js'
import {CityMap,crossingState} from '../src/map.js'

await Physics.ready()

function scene(t,ids=[]){
  const physics=new Physics()
  t.after(()=>physics.dispose())
  physics.expandHarbor()
  const bridges=ids.map(k=>createBridge(k,roads[k]))
  for(const b of bridges)for(const d of b.deck)physics.mountBridge(d)
  const city={towers:[],parks:[],props:[],landmarks:[],bridges}
  return {physics,bridges,city,score:{mode:'free'},ruins:[],cars:[],falling:[],emit(){}}
}
function hospital(a){
  const b=makeTower(28,-532,6,6,7,1,seeded(142),70,true)
  b.kind='tower'
  a.physics.rebuild(b)
  a.city.towers.push(b)
  const place={name:'Northbank General',kind:'hospital',x:b.x,z:b.z,tower:b}
  a.city.landmarks.push(place)
  return place
}

test('Harbor destinations use local blocks, real landings, Northbank roofs and streets',t=>{
  const a=scene(t),p=new Player(),site=hospital(a)
  assert.ok(blockName(site.x,site.z).block==='N-C4')
  assert.ok(blockName(-84,-700).block==='N-A1')
  assert.ok(blockName(131,-479).zone==='Northbank Quay')
  for(const [x,z] of [[-470,56],[470,-56],[56,-483],[220,-729],[-117,-732],[0,0]]){
    const target=destination(a,x,z,'street')
    assert.ok(target.mode==='street'&&!target.deck&&relocate(a,p,target))
    assert.ok(!p.flying&&p.grounded&&Math.abs(p.eye.z-z)<.1&&Math.abs(p.eye.x-x)<.1)
  }
  const front=destination(a,site.x,site.z,'street')
  assert.ok(front.adjusted&&front.mode==='street'&&relocate(a,p,front))
  assert.ok(p.dir.dot(vec(site.x-p.eye.x,0,site.z-p.eye.z).normalize())>.99)
  const roof=destination(a,site.x,site.z,'roof')
  assert.ok(roof.mode==='roof'&&relocate(a,p,roof)&&p.eye.y>site.tower.top+1.6)
  assert.ok(destination(a,site.x,site.z-56,'roof').mode==='air')
  const air=destination(a,-900,-1200,'air',42)
  assert.ok(inWorld(air.p.x,air.p.z,1.5)&&air.p.y===42)
  const reset=clearAerial(a,vec(725,83,400))
  assert.ok(inWorld(reset.x,reset.z,1.5)&&reset.y===83)
})

test('A grapple releases only when its own bridge patch disappears',t=>{
  const a=scene(t,[0]),p=new Player(),d=a.bridges[0].deck[9]
  p.eye.copy(d.cells[2].p).setY(12)
  p.dir.set(0,-1,0)
  p.action('KeyQ',a,{notify(){}},{play(){}})
  assert.ok(p.anchor?.obj===d)
  for(const i of [4,2]){
    d.cells[i].alive=false
    buildDeck(d)
    a.physics.mountBridge(d)
    p.followAnchor()
    assert.ok(!!p.tether===(i===4))
  }
})

test('All three spans support arrivals and distinguish a damaged cell from a closed deck',t=>{
  const a=scene(t,[0,1,3]),player=new Player()
  for(const b of a.bridges){
    const mid=crossings.find(p=>p.k===b.k)
    assert.ok(crossingAt(mid.x,mid.z)===mid&&blockName(mid.x,mid.z).zone===mid.name)
    const center=destination(a,mid.x,mid.z,'street')
    assert.ok(crossingState(b)==='Open'&&center.deck&&relocate(a,player,center))
    assert.ok(Math.abs(center.p.y-1.855)<.03)
    const d=b.deck[12],hole=d.cells[2],safe=d.cells[4]
    const before=destination(a,hole.p.x,hole.p.z,'street')
    assert.ok(before.deck)
    hole.alive=false
    buildDeck(d)
    a.physics.mountBridge(d)
    assert.ok(crossingState(b)==='Damaged'&&!relocate(a,player,before))
    const after=destination(a,hole.p.x,hole.p.z,'street')
    assert.ok(after.mode==='air'&&after.reason==='Deck unavailable'&&relocate(a,player,after))
    const beside=destination(a,safe.p.x,safe.p.z,'street')
    assert.ok(beside.deck&&relocate(a,player,beside))
    d.standing=false
    assert.ok(crossingState(b)==='Closed'&&!relocate(a,player,beside))
    assert.ok(destination(a,safe.p.x,safe.p.z,'street').mode==='air')
  }
})

test('Falling from a vanished panel restores stable flight once, despite held descent',t=>{
  const a=scene(t,[0]),p=new Player(),b=a.bridges[0]
  const panel=b.deck[10],point=panel.cells[3].p
  assert.ok(relocate(a,p,destination(a,point.x,point.z,'street')))
  for(let i=0;i<30;i++)p.move(1/60,{held:()=>false,stickX:0,stickY:0},a)
  assert.ok(p.grounded&&!p.waterRescue)
  panel.standing=false
  a.physics.remove(panel)
  const held={held:k=>k==='KeyC',stickX:0,stickY:0}
  let runs=0
  for(let i=0;i<120;i++){
    const last=p.waterRescue
    p.move(1/60,held,a)
    if(p.waterRescue>last)runs++
    assert.ok(p.eye.y>=.15)
  }
  assert.ok(runs===1&&p.flying&&!p.grounded&&p.waterGuard&&p.eye.y>2.5&&canStand(a,p.eye))
  p.move(1/60,{...held,held:()=>false},a)
  assert.ok(!p.waterGuard)
  const water=destination(a,89,-331,'street')
  assert.ok(water.mode==='air'&&water.reason==='Open water'&&relocate(a,p,water))
  assert.ok(p.eye.y===14&&p.flying&&p.waterRescue===0)
})

// Exercise the same chart projections and input handlers used on desktop
// and phone. Render operations are no-ops, with text measured in CSS px.
function browser(t){
  const nodes={},controls=[1,0,3].map(mapBridge=>({mapBridge:String(mapBridge)}))
  const element=()=>({
    children:[],style:{setProperty(){}},classList:{toggle(){}},setAttribute(){},focus(){},
    append(node){this.children.push(node)},querySelector(){return this.children[0]??=element()},
    getContext(){
      return new Proxy({canvas:this,createRadialGradient:()=>({addColorStop(){}}),
        arcs:[],arc(x,z,r){this.arcs.push({x,z,r})},drawImage(src){this.lastPlate=src},
        measureText:name=>({width:name.length*6})},{get:(obj,key)=>obj[key]??(()=>{})})
    }
  })
  const links=controls.map(dataset=>Object.assign(element(),{dataset}))
  const doc={getElementById:id=>nodes[id]??=element(),createElement:element,
    querySelectorAll:s=>s==='[data-map-bridge]'?links:[]}
  Object.assign(doc.getElementById('map-place'),{options:[element()],replaceChildren(...nodes){this.children=nodes}})
  const keys={}
  for(const [id,value] of Object.entries({document:doc,window:{addEventListener:(k,fn)=>{keys[k]=fn}}})){
    const old=Object.getOwnPropertyDescriptor(globalThis,id)
    Object.defineProperty(globalThis,id,{configurable:true,value})
    t.after(()=>{if(old)Object.defineProperty(globalThis,id,old);else delete globalThis[id]})
  }
  Object.assign(doc.getElementById('island'),{width:1200,clientWidth:320})
  doc.getElementById('radar').width=360
  return {nodes,links,keys}
}

test('Double-click uses the original preview, even when a landmark moves the chart after click one',t=>{
  const {nodes}=browser(t)
  const a=scene(t,[0,1,3]),player=new Player(),site=hospital(a),jumps=[]
  const chart=new CityMap({jump:where=>jumps.push(where),close(){}})
  chart.show(a,player)
  const c=nodes.island
  c.getBoundingClientRect=()=>({left:35,top:21,width:360,height:360})
  const point=chart.markers.find(m=>m.place===site)
  const press={button:0,currentTarget:c,clientX:35+360*point.x/chart.size,
    clientY:21+360*point.y/chart.size,preventDefault(){}}
  c.onclick({...press,detail:1})
  const preview=chart.target.p.clone()
  assert.ok(chart.region==='north'&&jumps.length===0)
  chart.draw(a,player,true)
  c.onclick({...press,detail:2})
  c.ondblclick(press)
  assert.ok(jumps.length===1&&jumps[0].p.distanceToSquared(preview)<.0001)
  c.ondblclick({...press,button:2})
  chart.hide()
  c.ondblclick(press)
  assert.equal(jumps.length,1)
})

test('Chart selects a northern landmark, tracks partial bridge damage and reconfirms a lost landing',t=>{
  const {nodes,links,keys}=browser(t)
  const a=scene(t,[0,1,3]),p=new Player(),site=hospital(a)
  const chart=new CityMap({jump:where=>relocate(a,p,where),close(){}})
  chart.draw(a,p,true)
  chart.show(a,p)
  const pin=chart.markers.find(m=>m.place===site)
  assert.ok(pin&&pin.y<chart.size*.5)
  chart.pick(pin.x/chart.size,pin.y/chart.size)
  assert.ok(chart.region==='north'&&chart.target.mode==='street'&&onNorthbank(chart.target.p.x,chart.target.p.z))
  chart.go()
  assert.ok(onNorthbank(p.eye.x,p.eye.z)&&p.eye.z>site.z+site.tower.d*.5&&p.dir.z<-.99)
  nodes.island.clientWidth=780
  chart.draw(a,p,true)
  links[1].onclick()
  chart.draw(a,p,true)
  assert.ok(chart.region==='bridge0'&&chart.target.deck)
  chart.pick(.5,.46)
  assert.ok(Math.abs(chart.target.p.z+361.32)<.06)
  keys.keydown({key:'ArrowDown',preventDefault(){},stopImmediatePropagation(){}})
  assert.ok(Math.abs(chart.target.p.z+360.32)<.06)
  const panel=a.bridges[0].deck.find(d=>d.start<360.32&&d.end>360.32)
  panel.condition=.68
  chart.refresh()
  assert.ok(links[1].children[0].textContent==='Damaged')
  panel.standing=false
  a.physics.remove(panel)
  chart.go()
  assert.ok(onNorthbank(p.eye.x,p.eye.z)&&chart.target.mode==='air')
  assert.match(nodes.adjusted.textContent,/Deck unavailable .*Air at 14 m/)
  assert.ok(links[1].children[0].textContent==='Closed')
  chart.go()
  assert.ok(p.flying&&p.eye.equals(chart.target.p))
  chart.releaseRun()
  assert.ok(!chart.savedArena&&!chart.markers.length&&!chart.places.length)
})

test('Landmark menu and compact map preserve all categories across runs and screen sizes',t=>{
  const {nodes}=browser(t)
  const a=scene(t),p=new Player(),chart=new CityMap({jump(){},close(){}})
  hospital(a)
  for(const [x,z,kind,name] of [
    [84,-532,'market','Quay Market'],[196,-588,'hospital','Union Hospital'],
    [-28,-588,'park','Linden Gardens'],[140,-644,'park','Ferry Courts'],
    [84,-644,'civic','Public Library'],[-84,-700,'market','Harbor Foods'],
    [196,-700,'housing','Orchard Row'],[131,-479,'park','Tidewalk Park']
  ]){
    a.city.landmarks.push({x,z,kind,name})
    if(kind==='park'&&z< -500)a.city.parks.push({x,z})
  }
  for(const width of [320,740]){
    nodes.island.clientWidth=width
    chart.show(a,p)
    const menu=nodes['map-place']
    assert.ok(menu.children.length===3&&menu.children[1].children.length===9)
    assert.ok(menu.children[1].children.some(o=>o.textContent==='Quay Market · Supermarket'))
    menu.onchange({target:{value:'4'}})
    chart.draw(a,p,true)
    assert.ok(chart.region==='north'&&nodes['map-zone'].textContent==='Ferry Courts')
    assert.ok(chart.target.mode==='street'&&Math.abs(chart.target.p.x-140)<.1)
    const points=chart.markers.filter(m=>m.place)
    assert.ok(new Set(points.map(m=>m.place)).size===9)
    assert.ok(points.every(m=>m.x>0&&m.y>0&&m.x<width&&m.y<width))
    chart.frame('central')
    assert.ok(chart.region==='central'&&!onNorthbank(chart.target.p.x,chart.target.p.z))
    chart.frame('north')
    assert.ok(chart.target.mode==='street'&&onNorthbank(chart.target.p.x,chart.target.p.z))
    chart.releaseRun()
  }
})

test('Crater reconfirmation waits for the physical floor and refreshes the map and radar immediately',t=>{
  const {nodes}=browser(t)
  const a=scene(t),p=new Player(),chart=new CityMap({jump:where=>relocate(a,p,where),close(){}})
  const bowl={x:0,z:0,radius:8,depth:4}
  const field=a.craters=a.physics.craters={list:[],revision:0,
    heightAt(x,z){return this.list.length&&Math.hypot(x,z)<bowl.radius?-bowl.depth:null}}
  chart.mode='street'
  chart.show(a,p)
  chart.moveTo(0,0)
  const street=chart.target
  const grapple=new Player()
  grapple.eye.set(0,12,0)
  grapple.dir.set(0,-1,0)
  grapple.action('KeyQ',a,{notify(){}},{play(){}})
  assert.ok(grapple.anchor?.obj?.kind==='ground')
  field.list.push(bowl)
  field.revision++
  grapple.followAnchor(field)
  assert.ok(!grapple.tether)
  // A stale piece of pavement at the former street level is unsafe.
  assert.ok(!relocate(a,p,street))
  const rerouted=destination(a,0,0,'street')
  assert.ok(rerouted.adjusted&&Math.hypot(rerouted.p.x,rerouted.p.z)>=bowl.radius)
  a.physics.release(a.physics.landColliders.get(CENTRAL))
  const floor=a.physics.solid(vec(0,-4.5,0),vec(14,1,14),{kind:'ground'})
  chart.draw(a,p)
  const central=chart.plates.find(q=>q.land===CENTRAL)
  assert.ok(central.ctx.arcs.some(c=>c.x===0&&c.z===0&&c.r===8))
  assert.ok(Math.abs(chart.target.craterDepth-4)<.001&&chart.target.p.y<0)
  assert.match(nodes['map-coords'].textContent,/Crater 4\.0 m deep/)
  assert.match(nodes.adjusted.textContent,/fly out/)
  chart.mode='air'
  chart.refresh()
  assert.ok(chart.target.p.y===chart.height)
  assert.match(nodes.adjusted.textContent,/Crater floor 4\.0 m below street/)
  chart.mode='street'
  chart.refresh()
  const old=chart.target
  a.physics.release(floor)
  a.physics.solid(vec(0,-9.5,0),vec(22,1,22),{kind:'ground'})
  bowl.depth=9
  bowl.radius=12
  field.revision++
  assert.ok(!relocate(a,p,old))
  chart.go()
  assert.ok(p.eye.y===66&&Math.abs(chart.target.craterDepth-9)<.001)
  chart.go()
  assert.ok(p.grounded&&p.eye.y< -7&&!p.waterRescue)
  chart.hide()
  chart.draw(a,p)
  assert.ok(chart.mini.lastPlate===central.src)
  assert.ok(central.ctx.arcs.some(c=>c.x===0&&c.z===0&&c.r===12))
  chart.releaseRun()
})

test('Successive Northbank excavations leave walkable ground below sea level and an open flight exit',t=>{
  const a=scene(t),p=new Player()
  const field=a.craters=new Craters(a)
  const x=56,z=-560
  const keys=(...down)=>({stickX:0,stickY:0,held:k=>down.includes(k)})
  const impact=()=>field.hit(vec(x,field.heightAt(x,z)??0,z),17,true)
  const crater=impact()
  assert.ok(!!crater)
  const original=destination(a,x,z,'street')
  assert.ok(original.mode==='street'&&original.craterDepth>1)
  const radius=crater.radius
  for(let i=0;i<4;i++)impact()
  assert.ok(field.list.some(c=>c.radius>radius))
  assert.ok(!relocate(a,p,original))
  const floor=field.heightAt(x,z),target=destination(a,x,z,'street')
  assert.ok(target.mode==='street'&&!target.adjusted&&target.craterDepth>original.craterDepth)
  assert.ok(Math.abs(target.p.y-floor-1.735)<.002&&target.p.y< -3.6)
  assert.ok(relocate(a,p,target))
  for(let i=0;i<45;i++){
    p.move(1/60,keys(),a)
    assert.ok(!p.flying&&!p.waterGuard&&p.waterRescue===0)
  }
  assert.ok(p.grounded&&Math.abs(p.eye.y-floor-1.675)<.12)
  for(let i=0;i<15;i++)p.move(1/60,keys('KeyW'),a)
  assert.ok(Math.hypot(p.eye.x-x,p.eye.z-z)>1&&p.eye.y< -3.6&&!p.flying&&!p.waterRescue)
  p.action('Space',a,{notify(){}},{play(){}})
  for(let i=0;i<72;i++)p.move(1/60,keys('Space'),a)
  assert.ok(p.flying&&p.eye.y>5&&canStand(a,p.eye))
  assert.ok(!p.waterGuard&&p.waterRescue===0)
  const safe=destination(a,x+56,z,'street')
  assert.ok(safe.mode==='street'&&!safe.craterDepth&&Math.abs(safe.p.y-1.735)<.01)
})

test('A meteor through a raised sidewalk moves the landing down to the actual basin triangles',t=>{
  const a=scene(t),p=new Player(),field=a.craters=new Craters(a)
  const slab={p:vec(28,.095,28),s:vec(41,.25,41)}
  field.register(slab,a.physics.solid(slab.p,slab.s,{kind:'ground'}))
  const x=27.22,z=28.7
  const start=destination(a,x,z,'street')
  assert.ok(Math.abs(start.p.y-1.955)<.002)
  field.hit(vec(x,.22,z),17,true)
  assert.ok(!relocate(a,p,start))
  const floor=field.heightAt(x,z)
  const landing=destination(a,x,z,'street')
  assert.ok(landing.craterDepth>2&&!landing.adjusted&&relocate(a,p,landing))
  assert.ok(Math.abs(p.eye.y-floor-1.735)<.002)
  const curb=destination(a,x+16,z,'street')
  assert.ok(Math.abs(curb.p.y-1.955)<.002&&!curb.craterDepth)
})
