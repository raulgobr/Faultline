import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openPage} from './helpers/page.js'
import {CityMap,crossingState} from '../src/map.js'
import {color,landing,legend,bridgeGap,unit} from '../src/map-marks.js'
import {Arena} from '../src/game/arena.js'
import {Player} from '../src/game/player.js'
import {Physics} from '../src/game/physics.js'
import {vec,rot} from '../src/game/common.js'

await Physics.ready()

// The real map over the real city. `more` is what other parts of the game add.
function chart(t,more={}){
  const page=openPage(t),arena=new Arena('free'),player=new Player()
  t.after(()=>arena.dispose())
  Object.assign(arena,more)
  Object.assign(page.getElementById('island'),{width:1200,height:1200,clientWidth:600})
  Object.assign(page.getElementById('radar'),{width:360,height:360})
  player.eye.set(3,66,96)
  const jumps=[],map=new CityMap({close(){},jump:target=>jumps.push(target)})
  map.show(arena,player)
  const group=label=>[...page.getElementById('map-place').querySelectorAll('optgroup')].find(g=>g.label===label)
  return {page,arena,player,map,jumps,group,text:id=>page.getElementById(id).textContent}
}
// Keeps the colours, places and outlines of everything that is filled.
function recorder(){
  const list=[],at=[0,0],saved=[]
  const c={fillStyle:'',save(){saved.push([...at])},restore(){[at[0],at[1]]=saved.pop()},
    translate(x,y){at[0]+=x;at[1]+=y},fill(){list.push({tint:c.fillStyle,x:at[0],y:at[1],by:'path'})},
    fillRect(){list.push({tint:c.fillStyle,x:at[0],y:at[1],by:'box'})}}
  for(const name of ['beginPath','moveTo','lineTo','closePath','arc','stroke','rotate','scale','quadraticCurveTo'])c[name]=()=>{}
  return {c,list,tints:()=>new Set(list.map(a=>a.tint))}
}
const station=(name,x,z,alive=true)=>({kind:'petrol',name,p:vec(x,0,z),alive})

test('petrol stations are on the map and in the list, a burnt one is crossed out',t=>{
  const petrol=[station('Tidefuel South Quay',-140,84),station('Redshank Tidewalk',-94,-484)]
  const {map,arena,player,group,text}=chart(t,{petrol})
  const marks=()=>map.markers.filter(m=>m.place?.kind==='petrol')
  assert.equal(marks().length,2)
  assert.ok(marks().every(m=>m.x>0&&m.x<600&&m.y>0&&m.y<600))
  for(const [label,name] of [['Breakwater','Tidefuel South Quay'],['Northbank','Redshank Tidewalk']])
    assert.ok(group(label).textContent.includes(name+' · Petrol station'))
  const [mark]=marks()
  map.pick(mark.x/600,mark.y/600)
  assert.equal(text('map-zone'),'Tidefuel South Quay')
  petrol[0].alive=false
  map.draw(arena,player,true)
  assert.equal(text('map-zone'),'Tidefuel South Quay · Destroyed')
  // Stations that are only there after the first picture are not missed.
  arena.petrol=[...petrol,station('Kittiwake Quay Gardens',140,-84)]
  map.frame('overview')
  map.draw(arena,player,true)
  assert.equal(marks().length,3)
})

test('vehicles to drive have their own marks and list, and a click lands within reach',t=>{
  const garage=[{kind:'tank',name:'Battle tank',p:vec(56,1.3,84)},{kind:'car',name:'Fire engine',p:vec(-112,1,-60),obj:{hp:100,body:{}}}]
  const {map,arena,player,jumps,group}=chart(t,{garage})
  const marks=()=>map.markers.filter(m=>m.place?.kind==='ride')
  assert.equal(marks().length,2)
  assert.equal(group('Vehicles to drive').children.length,2)
  const tank=marks().find(m=>m.place.name==='Battle tank')
  map.pick(tank.x/600,tank.y/600)
  map.go()
  assert.equal(jumps.length,1)
  assert.ok(Math.hypot(jumps[0].p.x-56,jumps[0].p.z-84)<5)
  // The marks follow the vehicle, and leave with it.
  garage[0].p.set(70,1.3,84)
  map.draw(arena,player,true)
  assert.ok(marks().some(m=>m.place.x===70))
  garage[1].obj.wrecked=true
  map.frame('overview')
  map.draw(arena,player,true)
  assert.deepEqual(marks().map(m=>m.place.name),['Battle tank'])
  garage[0].obj={hp:100,body:{}}
  player.craft={obj:garage[0].obj}
  map.draw(arena,player,true)
  assert.equal(marks().length,0)
  // A new one turns up while the map is open. The choice in the list stays.
  player.craft=null
  const chosen=map.selected=map.places.find(p=>p.name==='Battle tank')
  garage.push({kind:'boat',name:'Tugboat',p:vec(-112,0,243)})
  map.draw(arena,player,true)
  assert.ok(marks().some(m=>m.place.name==='Tugboat'))
  assert.ok(map.selected===chosen&&map.places.includes(chosen))
})

test('a ship out on the water is reached from low in the air above its deck',t=>{
  const {map,jumps,text}=chart(t,{garage:[{kind:'boat',name:'Harbor ferry',p:vec(-330,0,120)}]})
  const mark=map.markers.find(m=>m.place?.kind==='ride')
  map.pick(mark.x/600,mark.y/600)
  assert.match(text('adjusted'),/^Above the deck/)
  map.go()
  assert.ok(jumps[0].mode==='air'&&jumps[0].p.y<12)
  assert.ok(Math.hypot(jumps[0].p.x+330,jumps[0].p.z-120)<3)
})

test('a ship at the quay is boarded from the quay, face to face with it',t=>{
  const {map,jumps}=chart(t,{garage:[{kind:'boat',name:'Freighter',p:vec(-112,0,245.3)}]})
  const mark=map.markers.find(m=>m.place?.kind==='ride')
  assert.ok(mark.y+mark.h*.5<=600)
  map.pick(mark.x/600,mark.y/600)
  map.go()
  const {p,mode,yaw}=jumps[0]
  assert.equal(mode,'street')
  assert.ok(Math.abs(p.x+112)<4&&p.z>228&&Math.cos(yaw)<-.9)
})

test('an ambulance and a landing craft look different from everything that hunts you',t=>{
  const draw=run=>{const r=recorder();run(r.c);return r}
  const at=kind=>({kind,hp:90,p:vec(12,0,-30),v:vec(1,0,0)})
  const ambulance=draw(c=>unit(c,at('ambulance'),1)),truck=draw(c=>unit(c,at('truck'),1)),engine=draw(c=>unit(c,at('engine'),1))
  assert.ok(ambulance.tints().has(color.rescue)&&!ambulance.tints().has(color.enemy))
  assert.ok(engine.tints().has(color.rescue)&&engine.list.length!==ambulance.list.length)
  assert.ok(truck.tints().has(color.enemy)&&!truck.tints().has(color.rescue))
  const craft={p:vec(-262,0,120),q:rot(0,1),hp:200,ramp:0,cargo:[]}
  const hull=draw(c=>landing(c,craft,1))
  assert.ok(hull.list.some(a=>a.tint===color.enemy&&a.x===-262&&a.y===120))
  assert.equal(draw(c=>landing(c,{...craft,hp:0},1)).list.length,0)
  assert.equal(draw(c=>landing(c,{...craft,gone:true},1)).list.length,0)
})

test('a landing craft shows at the edge of the overview before it reaches the harbor',t=>{
  const craft={p:vec(40,0,1560),q:rot(0,1.57),hp:200,ramp:0,cargo:[]},crew={kind:'truck',hp:90,p:craft.p,v:vec(),aboard:craft}
  const {map,arena,player}=chart(t,{landings:[craft]}),half=300,seen=[]
  arena.response={units:[crew]}
  // The square goes from 0 to 600 on the page. Where is something red, in these pixels?
  const watch=()=>{
    const r=recorder(),c=map.full
    let view=null
    seen.length=0
    for(const name of ['save','restore','translate','fill'])c[name]=(...a)=>r.c[name](...a)
    // The first transform of a picture is that of the city, the second is for the names.
    c.setTransform=(s,b,d,e,x,z)=>{view??={r:600/s,x:600/s-x/s,z:600/s-z/s}}
    Object.defineProperty(c,'fillStyle',{configurable:true,get:()=>r.c.fillStyle,set:v=>{r.c.fillStyle=v}})
    map.draw(arena,player,true)
    for(const a of r.list)if(a.tint===color.enemy&&a.by==='path')seen.push([(a.x-view.x)/view.r*half+half,(a.y-view.z)/view.r*half+half])
    return seen
  }
  const [[x,y],...more]=watch()
  // One mark: the hull stands for the trucks on it.
  assert.equal(more.length,0)
  assert.ok(x>300&&x<340&&y>575&&y<597)
  // In the harbor south of the island it is where it is, and gone when it is far out.
  craft.p.set(40,0,350)
  assert.equal(watch().length,1)
  assert.ok(seen[0][0]>305&&seen[0][0]<320&&seen[0][1]>415&&seen[0][1]<430)
  craft.p.set(40,0,1700)
  assert.equal(watch().length,0)
})

test('police and army can be told apart',()=>{
  const outline=kind=>{
    const r=recorder()
    unit(r.c,{kind,hp:90,p:vec(),v:vec(1,0,0)},1)
    return r.list.filter(a=>a.tint===color.enemy).map(a=>a.by).join()
  }
  assert.equal(outline('patrol'),'box')
  for(const kind of ['tank','apc','truck'])assert.equal(outline(kind),'path',kind)
})

test('the cross of a broken bridge lies on its gap, an intact one has none',t=>{
  const {arena}=chart(t)
  for(const b of arena.bridges){
    assert.equal(crossingState(b),'Open')
    assert.equal(bridgeGap(b),null)
    const u=b.deck[6],before=u.standing
    u.standing=false
    const gap=bridgeGap(b),cell=u.cells[0].p
    assert.ok(Math.hypot(gap.x-cell.x,gap.z-cell.z)<14,'bridge '+b.k)
    u.standing=before
  }
})

test('the legend draws every kind of mark with the code of the map',t=>{
  const {page}=chart(t),names=page.querySelectorAll('[data-mark]').map(el=>el.dataset.mark)
  assert.deepEqual([...names].sort(),['ambulance','army','boat','bridge','burnt','crew','dark','fire','flood','goal','heart','petrol','plane','police','reactor','ride','tornado','walker','you'])
  for(const name of names){
    const r=recorder()
    legend(r.c,name)
    assert.ok(r.list.length>0,name)
  }
  assert.ok(page.querySelector('.map-legend').textContent.replace(/\s+/g,' ').length<175)
})
