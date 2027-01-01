import {test} from 'node:test'
import assert from 'node:assert/strict'
import {setFlagsFromString} from 'node:v8'
import {runInNewContext} from 'node:vm'
import {openPage} from './helpers/page.js'
import {CityMap} from '../src/map.js'
import {color,pictureOf} from '../src/map-marks.js'
import {TINT} from '../src/hud-marks.js'
import {darkBlocks} from '../src/map-layers.js'
import {menuGroups} from '../src/map-places.js'
import {Sheet,Watch} from '../src/map-sheets.js'
import {paintWorld,streetsOf,survey} from '../src/map-paint.js'
import {CLOSEST,aim,inView,views,zoom} from '../src/map-view.js'
import {vec,rot,seeded,PITCH} from '../src/game/common.js'
import {Physics} from '../src/game/physics.js'
import {makeTower} from '../src/game/district.js'
import {createBridge} from '../src/game/bridge-model.js'
import {Player} from '../src/game/player.js'
import {AREAS,CENTRAL,DAMS,LANDS,NORTH,SOUTH,WEST,WORLD} from '../src/game/world.js'
import {crossings,quarterAt,quarters} from '../src/game/navigation.js'

await Physics.ready()

// The whole world as flat land and water, with what a test adds to it.
function world(t,more={}){
  const physics=new Physics()
  t.after(()=>physics.dispose())
  physics.expandHarbor()
  const bridges=crossings.map(c=>createBridge(c.k,c.road))
  for(const b of bridges)for(const d of b.deck)physics.mountBridge(d)
  const city={towers:[],parks:[],props:[],landmarks:[],fixed:[],structures:[],places:[],bridges,...more.city}
  return {physics,bridges,score:{mode:'free',left:0},ruins:[],cars:[],falling:[],revision:0,ruinRevision:0,emit(){},...more,city}
}
function open(t,more={}){
  const page=openPage(t),arena=world(t,more),player=new Player()
  Object.assign(page.getElementById('island'),{width:1200,height:1200,clientWidth:600})
  Object.assign(page.getElementById('radar'),{width:360,height:360})
  player.eye.set(3,66,96)
  const map=new CityMap({close(){},jump(){}})
  return {page,arena,player,map,text:id=>page.getElementById(id).textContent}
}
// Everything that is filled, with its colour, in the coordinates it was given.
function ink(c){
  const list=[]
  let x=0,y=0
  const saved=[]
  Object.assign(c,{save(){saved.push([x,y])},restore(){[x,y]=saved.pop()??[0,0]},translate(u,v){x+=u;y+=v},
    fillRect(u,v,w,d){list.push({tint:c.fillStyle,x:x+u+w*.5,z:y+v+d*.5,w,d})},fill(){list.push({tint:c.fillStyle,x,z:y,w:0,d:0})}})
  return list
}
const sheet=()=>{const c={canvas:{width:600},createRadialGradient:()=>({addColorStop(){}}),measureText:s=>({width:s.length*6})}
  for(const name of ['beginPath','moveTo','lineTo','closePath','arc','stroke','rotate','scale','rect','clip','clearRect','setTransform','fillText',
    'strokeRect','setLineDash','drawImage','quadraticCurveTo'])c[name]=()=>{}
  return c}
const all={left:WORLD.left-100,right:WORLD.right+100,top:WORLD.top-100,bottom:WORLD.bottom+100}

test('the overview holds the whole world, each district and each bridge has its button and its view',t=>{
  const {page,arena,player,map}=open(t)
  const {overview}=views
  assert.ok(inView(overview,WORLD.left,WORLD.top)&&inView(overview,WORLD.right,WORLD.bottom)&&overview.r<1980)
  const buttons=page.querySelectorAll('[data-map-region]')
  assert.deepEqual(buttons.map(b=>b.dataset.mapRegion).sort(),['overview',...quarters.map(q=>q.id)].sort())
  map.show(arena,player)
  for(const b of buttons.slice(1)){
    const q=quarters.find(q=>q.id===b.dataset.mapRegion)
    assert.equal(b.textContent,q.name)
    b.click()
    assert.equal(map.region,q.id)
    assert.equal(b.getAttribute('aria-pressed'),'true')
    // The marker is on a street of the district and the picture shows it. The
    // player hovers over the island, there it stays where it is.
    assert.ok(quarterAt(map.target.p.x,map.target.p.z)===q&&map.target.mode===(q.id==='central'?'air':'street'),q.id)
    assert.ok(inView(map.view,map.target.p.x,map.target.p.z),q.id)
  }
  const links=page.querySelectorAll('[data-map-bridge]')
  assert.equal(links.length,4)
  for(const b of links){
    b.click()
    const at=crossings.find(c=>String(c.k)===b.dataset.mapBridge)
    assert.ok(map.region==='bridge'+at.k&&map.target.deck&&Math.hypot(map.target.p.x-at.x,map.target.p.z-at.z)<3)
    assert.equal(b.querySelector('b').textContent,'Open')
  }
})

test('zooming keeps the point under the pointer where it is and stays in the world',t=>{
  const view={...views.overview},at=(u,v)=>[view.x+(2*u-1)*view.r,view.z+(2*v-1)*view.r]
  const before=at(.2,.3)
  zoom(view,.3,.2,.3)
  const after=at(.2,.3)
  assert.ok(view.r<views.overview.r*.301&&Math.hypot(after[0]-before[0],after[1]-before[1])<.01)
  zoom(view,.01)
  assert.equal(view.r,CLOSEST)
  aim(view,-5000,5000)
  assert.ok(view.x-view.r>=WORLD.left-41&&view.z+view.r<=WORLD.bottom+41)
  zoom(view,1000)
  assert.deepEqual([view.x,view.z,view.r],[views.overview.x,views.overview.z,views.overview.r])
  // The same with the wheel over the picture.
  const {page,arena,player,map}=open(t),canvas=page.getElementById('island')
  canvas.getBoundingClientRect=()=>({left:0,top:0,width:600,height:600})
  map.show(arena,player)
  let stopped=0
  canvas.onwheel({deltaY:-400,deltaMode:0,clientX:120,clientY:180,preventDefault(){stopped++}})
  assert.ok(stopped===1&&map.region==='free'&&map.view.r<views.overview.r*.7)
  for(let i=0;i<9;i++)canvas.onwheel({deltaY:400,deltaMode:0,clientX:9,clientY:9,preventDefault(){}})
  assert.equal(map.region,'overview')
})

test('a drag moves the picture and leaves the marker, a click sets it',t=>{
  const {page,arena,player,map}=open(t),canvas=page.getElementById('island'),jumps=[]
  canvas.getBoundingClientRect=()=>({left:0,top:0,width:600,height:600})
  map.callbacks.jump=target=>jumps.push(target)
  map.show(arena,player)
  map.frame('airport')
  const {x}=map.view,marker=[map.x,map.z],at=(clientX,clientY)=>({pointerId:1,button:0,detail:1,currentTarget:canvas,clientX,clientY,preventDefault(){}})
  canvas.onpointerdown(at(300,300))
  canvas.onpointermove(at(240,300))
  canvas.onpointerup(at(240,300))
  canvas.onclick(at(240,300))
  canvas.ondblclick(at(240,300))
  assert.ok(Math.abs(map.view.x-x-60/300*map.view.r)<.01&&map.region==='free')
  assert.ok(map.x===marker[0]&&map.z===marker[1]&&!jumps.length)
  canvas.onpointerdown(at(300,300))
  canvas.onpointerup(at(302,300))
  canvas.onclick(at(302,300))
  assert.ok(Math.abs(map.x-map.view.x-2/300*map.view.r)<.01)
})

test('every street of the districts is painted, with its way to the bridge, the dam and the quay',t=>{
  const arena=world(t),model=survey(arena)
  for(const area of AREAS){
    const list=streetsOf(area.land)
    for(const [axis,line,from,to] of area.streets)
      assert.ok(list.some(s=>s.axis===axis&&s.at===line*PITCH&&s.from<=from*PITCH&&s.to>=to*PITCH),area.id)
  }
  // Along the middle of each bridge and dam there is no gap in the grey.
  const c=sheet(),drawn=ink(c)
  paintWorld(c,model,all,.6)
  const roads=drawn.filter(a=>a.tint==='#101d2a'),covered=(x,z)=>roads.some(a=>Math.abs(a.x-x)<=a.w*.5+.6&&Math.abs(a.z-z)<=a.d*.5+.6)
  for(const x of [-463,-461.5,461.5,463])assert.ok(covered(x,504),'dam at '+x)
  for(const z of [-853,-850,-742,-739])assert.ok(covered(56,z),'northern dam at '+z)
  assert.ok(covered(56,463)&&covered(-463,56)&&covered(463,-56),'heads of the bridges')
  assert.ok(covered(-820,56)&&covered(820,-56)&&covered(56,-1160),'roads to the tunnels')
  assert.ok(DAMS.every(d=>streetsOf(d).length===1))
  // Far from the box nothing is painted.
  const near=sheet(),few=ink(near)
  paintWorld(near,model,{left:-20,right:20,top:-20,bottom:20},2,CENTRAL)
  assert.ok(few.length>0&&few.length<40)
})

const crane={name:'Quay crane',category:'crane',x:-500,z:-20,yaw:Math.PI/2,members:[
  {id:'leg',parts:[{p:vec(0,10,0),s:vec(3,20,3),color:0xcc7722}]},{id:'boom',on:['leg'],parts:[{p:vec(0,20,14),s:vec(3,2,30),color:0xcc7722}]}]}
const tower=(x,z)=>Object.assign(makeTower(x,z,5,5,4,1,seeded(7),0,true),{kind:'tower'})

test('damage soils its own surroundings and nothing else',t=>{
  const b=tower(28,28),far=tower(-196,-196)
  const live={def:crane,members:[{standing:true},{standing:true}]}
  const arena=world(t,{city:{towers:[b,far],structures:[crane]},structures:{list:[live]},craters:{list:[],revision:0}})
  const watch=new Watch(arena),soiled=[],look=now=>{soiled.length=0;watch.look(box=>soiled.push(box),now);return soiled}
  assert.equal(look(1).length,0)
  b.rows.pop()
  arena.revision++
  assert.equal(look(1.1).length,0,'not at every step of a collapse')
  const [box,...more]=look(2)
  assert.ok(!more.length&&box.left>28-20&&box.right<28+20&&box.top<28&&box.bottom>28)
  assert.equal(look(3).length,0)
  // The boom falls: yaw turns it from the south of the crane to the east.
  assert.ok(watch.ready(Infinity))
  live.members[1].standing=false
  const [arm]=look(4)
  assert.ok(arm.right>-474&&arm.left> -506&&arm.top>-26&&arm.bottom<-14)
  // A crater is shown at once, it decides where one can land.
  const bowl={x:-28,z:28,radius:6,depth:2}
  arena.craters.list.push(bowl);arena.craters.revision++
  assert.equal(look(4.1).length,1)
  bowl.radius=9;arena.craters.revision++
  assert.ok(look(4.2)[0].left<=-37)
  const heap={p:vec(28,0,28),s:vec(12,2,12),revision:1}
  arena.ruins=[heap]
  assert.equal(look(5).length,1)
  arena.ruins=[]
  assert.equal(look(6).length,1)
})

test('a sheet paints its rectangles once, those in the picture first and the rest within its time',t=>{
  openPage(t)
  const arena=world(t),model=survey(arena),plate=new Sheet(CENTRAL)
  plate.cover(-246,-246,492,492,2)
  assert.equal(plate.soiled.length,16)
  plate.paint(model,{left:-60,right:60,top:-60,bottom:60},0)
  assert.equal(plate.soiled.length,12)
  plate.paint(model)
  assert.equal(plate.soiled.length,0)
  const seen=ink(plate.ctx)
  plate.paint(model)
  assert.equal(seen.length,0)
  // Two pieces of damage side by side are one rectangle, one elsewhere is another.
  plate.soil({left:0,right:10,top:0,bottom:10})
  plate.soil({left:8,right:20,top:4,bottom:12})
  plate.soil({left:-200,right:-190,top:0,bottom:10})
  plate.soil({left:900,right:910,top:0,bottom:10})
  assert.deepEqual(plate.soiled.map(a=>a.right).sort((a,b)=>a-b),[-190,20])
})

test('the map points to Fort Calder and explains how to board a vehicle from its list',t=>{
  const city={parked:[{area:'fort',kind:'jet'}]}
  const jet={kind:'jet',name:'Fighter jet',p:vec(-755,2,-519),obj:{kind:'fighter',q:rot(0,-Math.PI/2)}}
  const {page,arena,player,map,text}=open(t,{city,garage:[jet]})
  map.show(arena,player)
  assert.match(text('adjusted'),/jets start at Fort Calder/)
  map.frame('fort')
  assert.match(text('adjusted'),/blue square/)
  const menu=page.getElementById('map-place'),option=menu.options.find(item=>item.textContent==='Fighter jet · Fort Calder')
  assert.ok(option)
  menu.onchange({target:option})
  assert.match(text('adjusted'),/press Z to board/)
  page.querySelector('[data-landing="air"]').click()
  assert.match(text('adjusted'),/Choose Street/)
})

test('places of the districts are listed under their names, with a picture for their kind',t=>{
  const city={places:[{name:'Tank farm',x:-588,z:420,kind:'fuel',area:'refinery'},{name:'Radio mast',x:-745,z:-212,kind:'mast',area:'fort'},
    {name:'IRONSIDE DOCKS',x:-566,z:-38,kind:'district',area:'docks'},{name:'FISH MARKET',x:-600,z:0,kind:'market',area:'docks'},
    {name:'Control tower',x:20,z:560,kind:'tower',area:'airport'},{name:'Lantern Lane',x:562,z:-82,kind:'crowd',area:'oldtown'}]}
  const {page,arena,player,map,text}=open(t,{city,garage:[{kind:'jet',name:'Fighter',p:vec(-40,2,640)},{kind:'boat',name:'Container ship',p:vec(-441,0,-60)}],
    train:{stations:[{name:'UNION HALT',s:140,first:3}],trains:[],at:s=>vec(-28,9,s-120)}})
  map.show(arena,player)
  const groups=page.getElementById('map-place').querySelectorAll('optgroup')
  const under=label=>groups.find(g=>g.label===label)?.textContent??''
  assert.match(under('Cinder Point'),/Tank farm · Fuel/)
  // Nothing is said twice, and nothing is shouted.
  assert.equal(under('Fort Calder').trim(),'Radio mast')
  assert.equal(under('Ironside Docks').trim(),'Fish Market · Supermarket')
  assert.equal(under('Lantern Quarter').trim(),'Lantern Lane')
  assert.match(under('Breakwater'),/Union Halt · Train station/)
  assert.match(under('Vehicles to drive'),/Fighter · Breakwater Field\s*Container ship · Ironside Docks/)
  // The overview leaves them out, the district names them, and one click gets there.
  assert.ok(!map.markers.some(m=>m.place?.area))
  map.frame('airport')
  map.draw(arena,player,true)
  const mark=map.markers.find(m=>m.place?.name==='Control tower')
  map.pick(mark.x/600,mark.y/600)
  assert.equal(text('map-zone'),'Control tower')
  assert.ok(map.region==='airport'&&map.target.mode==='street'&&Math.hypot(map.target.p.x-20,map.target.p.z-560)<30)
  for(const [kind,picture] of Object.entries({helipads:'pad',bunkers:'star',fuel:'drop',battery:'star',substation:'bolt','container yard':'box',
    lighthouse:'spire',runway:'plane',airstrip:'plane',school:'civic',nonsense:'flag'}))assert.equal(pictureOf(kind),picture,kind)
  for(const [name,kind,picture] of [['Water tower','landmark','spire'],['The flare','landmark','works'],['Television mast','landmark','mast'],
    ['Turbine hall','place','bolt'],['Reactors','place','reactor'],['Market Square','crowd','market'],['Parade ground','place','star'],
    ['Harbour battery','battery','star'],['Slipway','yard','anchor'],['Breakwater Field Terminal','landmark','plane'],
    ['Airfield Fire Rescue','station','hospital'],['Brightwater Light','place','spire'],['Wild Heron','crowd','wheel']])assert.equal(pictureOf(kind,name),picture,name)
  // The larger world. A gate of the airport is no gate of a base.
  for(const [kind,name,area,picture] of [['gate','Gate A1','concourse','boarding'],['gate','Calder gate','fort','gate'],['strip','Runway 09L/27R','airfield','strip'],
    ['summit','Highmoor Summit','','summit'],['cableway','Halfway Station','','cableway'],['lake','Larch Lake','','lake'],['dam','Stillwater Dam','','dam'],
    ['landmark','Pinewood Timber','pinewood','sawmill'],['pasture','Sheep Pasture','goldfield','farm'],['place','Greyrock Quarry','quarry','quarry'],
    ['crowd','Opera','meridian','opera'],['place','Museum','meridian','museum'],['crowd','Arena','meridian','arena'],
    ['crowd','Breakwater International','concourse','plane'],['seat','Airport station','concourse','stop'],['place','Mountain rescue','highmoor','hospital'],
    ['crowd','General store','pinewood','market'],['place','Ski jump','highmoor','flag'],['crowd','Camp Pinewood','pinewood','tent']])assert.equal(pictureOf(kind,name,area),picture,name)
  assert.deepEqual(menuGroups([]),[])
})

test('what a mission points at is marked, and stays on the rim of the radar',t=>{
  const at=vec(-640,0,-336),system={marks(add){add(at,'Magazine','bad');at.set(0,0,0);add(at,'Decoy','good');at.set(-640,0,-336)}}
  const {arena,player,map}=open(t,{systems:[{step(){}},system]})
  map.draw(arena,player,true)
  const drawn=ink(map.mini)
  map.draw(arena,player,true)
  const spot=drawn.find(a=>a.tint===TINT.bad)
  // 180 pixels wide, the target is to the west and north, far outside.
  // The frame hides nine pixels at the top.
  assert.ok(spot.x>4&&spot.x<16&&spot.z>14&&spot.z<24)
  assert.ok(drawn.some(a=>a.tint===TINT.good))
  map.show(arena,player)
  const mark=map.markers.find(m=>m.goal?.x===-640&&m.w<40)
  assert.ok(mark&&mark.x<220&&mark.y<330)
  map.pick(mark.x/map.size,mark.y/map.size)
  assert.ok(map.view.r<200&&Math.hypot(map.x+640,map.z+336)<.01)
  // The number of a charge shows from nearby, not on the overview.
  system.marks=add=>add(at,'3','warn')
  map.frame('overview')
  map.draw(arena,player,true)
  assert.ok(!map.markers.some(m=>m.goal))
  map.frame('fort')
  map.draw(arena,player,true)
  assert.ok(map.markers.some(m=>m.goal))
})

test('blocks without power are dark, and found again only when the grid changes',t=>{
  const cells=new Uint8Array(4096).fill(1),power={cells,revision:1},cell=(i,j)=>(i+32)*64+j+32
  assert.equal(darkBlocks(power).length,0)
  cells[cell(-12,0)]=cells[cell(0,3)]=cells[cell(6,0)]=0
  assert.equal(darkBlocks(power).length,0,'nobody has said so yet')
  power.revision++
  const list=darkBlocks(power)
  // The third one is open water. The one at the south quay ends at the wall.
  assert.deepEqual(list.map(a=>[a.x,a.z,a.w,a.d]).sort((a,b)=>a[0]-b[0]),[[-11.5*PITCH,28,PITCH,PITCH],[28,196,PITCH,PITCH]])
  assert.ok(darkBlocks(power)===list)
  const {arena,player,map,page}=open(t,{power})
  map.show(arena,player)
  assert.equal(page.querySelector('[data-when="dark"]').hidden,false)
  assert.equal(page.querySelector('[data-when="flood"]').hidden,true)
})

test('the flood covers the streets that are under water and leaves the hills dry',t=>{
  let asked=0
  const flood={active:true,depthAt(x,z){asked++;return z>0&&x<0?2:0}}
  const {arena,player,map}=open(t,{flood})
  map.draw(arena,player,true)
  const wet=ink(map.mini)
  asked=0
  player.eye.set(0,40,0)
  map.draw(arena,player,true)
  const strips=wet.filter(a=>a.tint==='#2f93c4b8')
  assert.ok(strips.length>8&&strips.every(a=>a.x+a.w*.5<7&&a.z-a.d*.5>-7))
  assert.ok(asked<700,'asked '+asked+' times')
  flood.active=false
  wet.length=0
  map.draw(arena,player,true)
  assert.ok(!wet.some(a=>a.tint==='#2f93c4b8'))
})

test('the radar looks further ahead in fast flight and comes back slowly',t=>{
  const {arena,player,map}=open(t)
  map.draw(arena,player,true)
  assert.equal(map.reach,67)
  player.velocity.set(57,0,0)
  const seen=[]
  for(let i=0;i<40;i++){map.draw(arena,player,true);seen.push(map.reach)}
  assert.ok(seen[0]<74&&seen.at(-1)>100&&seen.every((r,i)=>!i||r>=seen[i-1]))
  player.velocity.set(0,0,0)
  for(let i=0;i<60;i++)map.draw(arena,player,true)
  assert.equal(map.reach,67)
  // On foot and in a car nothing changes, in a jet it is wide.
  player.craft={obj:{},speed:70}
  for(let i=0;i<40;i++)map.draw(arena,player,true)
  assert.equal(map.reach,110)
})

test('trains are drawn along their track, a car beside it as it lies',t=>{
  const car=(x,z,yaw)=>({p:vec(x,9,z),q:rot(0,yaw),s:vec(2.86,3.8,14.2)})
  const {arena,player,map}=open(t,{train:{stations:[],trains:[{cars:[car(-28,96,0),car(-28,81,Math.PI/2)]}]}})
  map.draw(arena,player,true)
  const turns=[],drawn=ink(map.mini)
  map.mini.rotate=a=>turns.push(a)
  map.draw(arena,player,true)
  const cars=drawn.filter(a=>a.tint===color.train)
  assert.deepEqual(cars.map(a=>[Math.round(a.x),Math.round(a.z)]),[[-28,96],[-28,81]])
  assert.ok(cars.every(a=>Math.abs(a.w-14.2)<.01&&a.d<5))
  // Along z for the first one, across for the other.
  assert.ok(turns.some(a=>Math.abs(a-Math.PI/2)<.01)&&turns.some(a=>Math.abs(a)<.01))
})

test('the walker of the seventh star stays on the rim until it is near',t=>{
  const boss={name:'Goliath',p:vec(56,0,640),hp:900,maxHp:900,state:'walk'}
  const {arena,player,map,page}=open(t,{boss})
  map.draw(arena,player,true)
  const drawn=ink(map.mini)
  map.draw(arena,player,true)
  const red=()=>drawn.filter(a=>a.tint===color.enemy)
  assert.ok(red().length&&red().every(a=>a.z<player.eye.z+55&&a.z>player.eye.z+40))
  // To the south-west it stays above the name of the key.
  boss.p.set(-600,0,640)
  drawn.length=0
  map.draw(arena,player,true)
  assert.ok(red().length&&red().every(a=>a.x<player.eye.x-45&&a.z<player.eye.z+34))
  map.show(arena,player)
  assert.equal(page.querySelector('[data-when="walker"]').hidden,false)
  map.hide()
  drawn.length=0
  boss.hp=0
  map.draw(arena,player,true)
  assert.equal(red().length,0)
  // Back under water it has its strength, but nobody can see it.
  Object.assign(boss,{hp:900,alive:false})
  map.draw(arena,player,true)
  assert.equal(red().length,0)
})

test('names on the overview never cover each other, and every district can be clicked in any window',t=>{
  const garage=[{kind:'tank',name:'Battle tank',p:vec(-680,1,-238)},{kind:'jet',name:'Fighter jet',p:vec(-755,2,-532)}]
  const {arena,player,map,page}=open(t,{garage}),canvas=page.getElementById('island')
  for(const size of [286,350,454,599,600,668,740,868]){
    canvas.clientWidth=size
    map.show(arena,player)
    const names=map.markers.filter(m=>m.region||m.bridge!=null)
    assert.equal(names.length,quarters.length+4,size+' px')
    for(const [i,a] of names.entries()){
      assert.ok(a.x-a.w*.5>=0&&a.x+a.w*.5<=size&&a.y>0&&a.y<size,size+' px')
      for(const b of names.slice(i+1))
        assert.ok(Math.abs(a.x-b.x)>=(a.w+b.w)*.5-1||Math.abs(a.y-b.y)>=(a.h+b.h)*.5-1,
          size+' px: '+(a.region??a.bridge)+' and '+(b.region??b.bridge))
    }
    const pier=names.find(m=>m.region==='pier')
    map.pick(pier.x/size,pier.y/size)
    assert.equal(map.region,'pier')
    map.show(arena,player)
    const fort=map.markers.find(m=>m.region==='fort')
    for(const ride of map.markers.filter(m=>m.place?.ride))
      assert.ok(Math.abs(ride.y-fort.y)>=(ride.h+fort.h)*.5,size+' px: Calder and '+ride.place.name)
    map.pick(fort.x/size,fort.y/size)
    assert.ok(map.region==='fort'&&!map.selected)
    map.hide()
  }
})

test('the overview is painted ahead, so that opening the map only copies it',t=>{
  const {arena,player,map}=open(t,{city:{towers:[tower(28,28)]}})
  // A clock of its own: how busy this machine is does not count.
  let clock=1e5
  t.mock.method(performance,'now',()=>clock+=.02)
  for(let i=0;i<400&&(!map.overview?.scale||map.overview.fresh);i++)map.draw(arena,player,true)
  assert.ok(map.overview.scale>0&&!map.overview.soiled.length)
  const painted=ink(map.overview.ctx)
  map.show(arena,player)
  map.draw(arena,player,true)
  assert.equal(painted.length,0)
  // Only the lands near the player have a plate.
  assert.ok(map.plates.some(a=>a.land===CENTRAL)&&!map.plates.some(a=>a.land===SOUTH||a.land===WEST||a.land===NORTH&&player.eye.z>0))
  assert.ok(LANDS.length>map.plates.length)
})

test('a map that outlives a run lets go of its city',async t=>{
  const {arena,player,map}=open(t,{city:{towers:[tower(28,28)]}})
  map.draw(arena,player,true)
  map.hide()
  const city=new WeakRef(arena.city)
  // What Arena.dispose() does. The map itself, its sheets and the arena stay.
  arena.city=null
  setFlagsFromString('--expose-gc')
  const collect=runInNewContext('gc')
  for(let i=0;i<20&&city.deref();i++){await new Promise(done=>setTimeout(done,5));collect()}
  assert.ok(!city.deref())
  assert.ok(map.watch.arena===arena)
})
