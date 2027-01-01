// Runs inside the page of tools/hud/run.mjs: the real HUD, map and menus with
// made-up states of play, in front of a still picture. No simulation and no 3D.
import {createUI} from '../../src/ui.js'
import {texts} from '../../src/hud-room.js'
import {CityMap} from '../../src/map.js'
import {views} from '../../src/map-view.js'
import {Targets} from '../../src/game/targets.js'
import {TOOLS,vec,rot} from '../../src/game/common.js'
import {Score} from '../../src/game/score.js'
import {Physics} from '../../src/game/physics.js'
import {Arena} from '../../src/game/arena.js'
import {createSystems} from '../../src/game/systems.js'
import {Lifelines} from '../../src/game/lifelines.js'
import {Player} from '../../src/game/player.js'
import {Career} from '../../src/game/career.js'
import {Choices,createRules} from '../../src/game/rules.js'
import {DISTRICTS} from '../../src/game/districts-list.js'
import {storyOf} from '../../src/result.js'

const nothing=()=>{}
// The bar has to hold ten tools, also in a checkout that has only nine.
if(TOOLS.length<10)TOOLS.push({...TOOLS[0],name:'Demolition charges',icon:'charges',color:0xff5b3c})
const ui=createUI({start:nothing,pause:nothing,resume:nothing,restart:nothing,next:nothing,menu:nothing,change:nothing,sound:nothing,
  size:()=>({width:innerWidth,height:innerHeight})})
const score=new Score('free')
const tank=o=>({obj:{kind:'tank'},name:'Tank',speed:9.4,hp:171,maxHp:240,armed:true,reload:.4,...o})
const boat=o=>({obj:{kind:'boat'},name:'Harbor ferry',speed:8.8,hp:100,maxHp:100,...o})
const car=o=>({obj:{kind:'cab',vehicle:true},name:'Taxi',speed:16,hp:22,maxHp:100,...o})
const heli=o=>({obj:{kind:'helicopter'},wings:'helicopter',name:'Patrol helicopter',speed:58,height:86,hp:88,maxHp:125,armed:true,
  weapons:[{name:'Rockets',ready:.6,left:6},{name:'Nose gun',ready:1}],flares:{ready:1},lock:null,warning:'',...o})
const jet=o=>({obj:{kind:'fighter'},wings:'jet',name:'F-16',speed:214,height:412,hp:28,maxHp:110,armed:true,
  weapons:[{name:'Cannon',ready:1},{name:'Bombs',ready:.4,left:4},{name:'Missiles',ready:1,left:2}],flares:{ready:.3},lock:{ready:1},warning:'',...o})
const unit=kind=>({contact:{kind,hp:52,maxHp:130,p:vec(0,58,-40),until:99}})
// What the systems of the city have to say, see systems.js.
const mission={id:'mission',title:'Good neighbor',text:'Bring down the Ferry House hotel\nUnion Hospital: 0 of 0 floors lost',bar:.4,timer:134,tone:'info'}
const flood={id:'flood',title:'Flood wave',text:'Get up high. The wave reaches the city from the south.',timer:21,tone:'bad'}
const boss={id:'boss',title:'The walker',text:'Aim for the joints of its legs',bar:.72,tone:'bad'}
const set={id:'charges',title:'Charges 4/6',text:'Y to set off · falls east',bar:.55,tone:'good'}
const fire={id:'blaze',title:'Helix Tower burns',text:'9 floors on fire',bar:.35,tone:'warn'}
const says=(...cards)=>cards.map(card=>({hud:()=>card,marks(){}}))
const wanted={level:5,label:'Army deployed',hp:64,lastHurt:9.4,haul:{hunted:true,worth:17480,factor:2}}
const SENTENCE='Two shots at the ring. The tower falls on the next one'
const one={level:1,label:'Patrol dispatched',haul:{hunted:true,worth:1328,factor:1}}
const fresh=()=>({view:{fov:72,eye:vec(0,60,0),q:rot(),aspect:innerWidth/innerHeight},simTime:10,strikes:[],spread:0,throwState:null,
  meteor:null,edgeAim:false,fps:60,score,weapon:0,cooldowns:TOOLS.map(()=>0),heat:0,overheat:0,flying:true,slow:false,holding:false,
  tether:false,melee:null,targetDistance:Infinity,target:'',cleanView:false,hidden:false,arrival:0,hit:0,yaw:0,height:66,speed:0,
  time:20,locked:true,firing:false,craft:null,near:null,mask:false,tip:false})
// One entry is a list of frames, each a change to the one before.
const states={
  start:[{time:1,target1:SENTENCE}],
  calm:[{}],
  one:[{...one,reason:'Building down'}],
  'one-quiet':[{...one}],
  four:[{level:4,label:'Tank division',hp:81,lastHurt:9.4,haul:{hunted:true,worth:4210,factor:1.75},reason:'Two buildings down'}],
  six:[{level:6,label:'F-16 air strike',hp:64,lastHurt:9.4,haul:{hunted:true,worth:128450,factor:2.25},reason:'Armored carrier destroyed',
    systems:says(flood,fire)}],
  'four-quiet':[{level:4,label:'Tank division',hp:81,lastHurt:9.4,haul:{hunted:true,worth:4210,factor:1.75}}],
  five:[{level:6,label:'F-16 air strike',haul:{hunted:true,worth:48250,factor:2.25}}],
  million:[{level:6,label:'F-16 air strike',haul:{hunted:true,worth:1284500,factor:2.25}}],
  searched:[{level:3,label:'Searching',haul:{hunted:true,worth:4210,factor:1.5},unseen:16.4}],
  'searched-long':[{level:3,label:'Lost among the trees',haul:{hunted:true,worth:4210,factor:1.5},unseen:36.4}],
  safe:[{level:3,haul:{hunted:true,worth:4210,factor:1.75}},{level:0,label:'',haul:{hunted:false,worth:0,factor:1,last:{kind:'safe',points:4210,at:10}},
    banner:{text:'Haul safe',sub:'4,210 points at ×1.75',tone:'good'}}],
  half:[{level:6,haul:{hunted:true,worth:4210,factor:1.75}},{level:0,label:'',hp:100,haul:{hunted:false,worth:0,factor:1,last:{kind:'half',points:2105,at:10}},
    banner:{text:'You were stopped',sub:'Half the haul is lost: 2,105 points',tone:'bad'}}],
  raised:[{level:3,haul:{hunted:true,worth:4210,factor:1.5}},{level:4,label:'Tank division',reason:'Bridge lost',haul:{hunted:true,worth:4210,factor:1.75},hold:true}],
  chain:[{level:2,label:'Police backup',haul:{hunted:true,worth:3984,factor:1.25},note:true,series:4}],
  'tank-half':[{craft:tank(),flying:false,level:6,haul:{hunted:true,worth:4210,factor:1.75}},{time:60,level:0,label:'',haul:{hunted:false,worth:0,factor:1,last:{kind:'half',points:2105,at:10}},
    banner:{text:'You were stopped',sub:'Half the haul is lost: 2,105 points',tone:'bad'}}],
  learn:[{level:1,label:'Patrol dispatched',haul:{hunted:true,worth:328,factor:1},toast:{kind:'hint',text:'Get out of sight until the stars are gone',sub:'Then the haul is yours'}}],
  plain:[{}],
  near:[{near:tank(),target:'vehicle',flying:false,height:2}],
  board:[{near:tank(),flying:false},{craft:tank({reload:1}),near:null}],
  tank:[{craft:tank(),flying:false},{time:60,...wanted}],
  boat:[{craft:boat(),flying:false},{time:60}],
  car:[{craft:car(),flying:false,weapon:4,heat:.6},{time:60}],
  dust:[{tip:true,flying:false,height:2}],
  mask:[{mask:true,flying:false,height:2}],
  helm:[{craft:boat({name:'Landing craft',reload:1}),mask:true,flying:false},{time:60}],
  busy:[{craft:tank({hp:40}),mask:true,flying:false},{time:60,...wanted,...unit('truck'),slow:true,note:true,
    toast:'They saw you vanish: R is ready in 38 s'}],
  hit:[{...wanted,...unit('ambulance'),near:boat(),tip:true,edgeAim:true,locked:false,slow:true,tether:true}],
  blade:[{weapon:6,targetDistance:1,near:car()}],
  // The worst places for texts that move: right on the lines below the crosshair.
  meteor:[{weapon:3,near:tank(),target:'vehicle',tip:true,flying:false,meteor:{p:vec(0,56.6,-20),distance:20,early:true,live:false}}],
  enemies:[{...wanted,near:tank(),target:'vehicle',tip:true,locked:false,flying:false}],
  // New in 0.11: cards, news, marks on places, the name of a district, aircraft.
  card:[{systems:says(mission)}],
  cards:[{...wanted,level:7,systems:says(set,fire,boss,mission,flood),rules:'No police · Moon gravity',
    banner:{text:'Mission complete',sub:'Gold medal and 12,000 points',tone:'good'}}],
  district:[{...wanted,place:'oldtown'}],
  answer:[{...wanted,systems:says(mission),toast:'Aim at a vehicle, object or building'}],
  // The longest words of all news, of the search, and of what the army lacks.
  news:[{...wanted,systems:says(mission),banner:{text:'Fire heads for Goldfield and the quarry',sub:'Houses burn next if nobody puts it out',tone:'warn'}}],
  lost:[{...wanted,label:'Lost among the trees',pending:0,banner:{text:'Dynamo Flats is dead',sub:'In dark streets they lose you sooner',tone:'good'}}],
  cause:[{...wanted,level:4,label:'Few tanks: the refinery burns',banner:{text:'Cinder Point burns',sub:'Half as many tanks come, and late',tone:'good'}}],
  // The charge for vanishing: the last seconds of it, and on its way back.
  hidden:[{...wanted,hidden:true,systems:says(mission,flood),cloak:{hunted:true,counting:true,left:1.3}}],
  refill:[{...wanted,systems:says(mission,flood,boss),cloak:{hunted:true,counting:false,left:3.1}}],
  act:[{...wanted,level:7,systems:says(boss),banner:{text:'The seventh star',sub:'Goliath is coming: bring it down',tone:'bad'}}],
  marks:[{...wanted,near:tank(),flying:false,systems:says(mission,set)}],
  heli:[{craft:heli(),flying:false},{time:60,...wanted,systems:says(mission)}],
  'heli-in':[{craft:heli({speed:0,height:0}),flying:false}],
  jet:[{craft:jet(),flying:false},{time:60,...wanted,level:6,label:'Missile incoming',incoming:320,systems:says(mission)}]
}
// Labels of enemies are drawn by the game on a canvas. This remembers where.
const targets=new Targets(document.getElementById('targets'),texts.map(id=>document.getElementById(id))),labels=[]
const fillRect=targets.ctx.fillRect.bind(targets.ctx)
targets.ctx.fillRect=(x,y,w,h)=>{
  if(targets.ctx.fillStyle.startsWith('rgba(11, 19, 31'))labels.push({left:x,top:y,right:x+w,bottom:y+h,width:w,height:h})
  fillRect(x,y,w,h)
}
const hunters=[['tank',0,-1.6,-60],['truck',7,-5,-70],['patrol',-7,-6,-62],['apc',1,-9,-66],['helicopter',2,5,-90],['patrol',14,-2,-80]]
  .map(([kind,x,y,z])=>({kind,p:vec(x,60+y,z),q:rot(),s:vec(3,2.4,6),v:vec(),hp:80,maxHp:100}))
// Places that the systems have marked: in front, beside each other, behind and far away.
const places=[['Hotel Ferry House',-9,6,-70,'bad'],['Union Hospital',6,8,-75,'good'],['Truck 1',2,-3,-55,'warn'],['1',-14,0,-30,'info'],['2',-12.5,0,-30,'info'],
  ['Landing zone',500,0,-20,'info'],['Freighter',-60,-50,900,'bad'],['Train',-900,30,300,'warn']].map(([text,x,y,z,tone])=>({p:vec(x,60+y,z),delta:vec(),text,tone}))
function hunt(state,on,marks,enemies=true){
  labels.length=0
  targets.clear()
  targets.measureAt=0
  document.getElementById('targets').hidden=!on
  if(on)targets.draw({time:10,detail:1,response:{level:5,units:hunters},crowd:{armed:[]},physics:{ray:()=>null}},state.view,{cleanView:false},[...marks],enemies)
}
function closeMap(){
  document.body.classList.remove('mapping')
  document.getElementById('city-map').hidden=true
}
function hud(name){
  closeMap()
  score.chainTime=score.chain=0
  score.mode='free'
  score.total=name==='start'?0:48250
  score.multiplier=(states[name]??[]).find(c=>c.series)?.series??(name==='busy'?6:1)
  score.comboTime=2
  ui.show('playing',score)
  const state=fresh(),response={level:0,label:'',hp:100,lastHurt:-99,hit:0,contact:null,incoming:Infinity,unseen:Infinity,reason:'',reasonAt:9,arena:{time:10,systems:null,cloak:null,haul:{hunted:false,worth:0,factor:1,last:null},firstTarget:{active:false,line:''}}}
  // A clean picture takes the news of the state before away.
  ui.update({...state,response,cleanView:true})
  for(const {note,toast,banner,place,systems,cloak,haul,target1,hold,series,...change} of states[name]??[{}]){
    for(const key of Object.keys(response))if(key in change)response[key]=change[key]
    Object.assign(response.arena,{systems:systems??null,cloak:cloak??null})
    if(haul)Object.assign(response.arena.haul,haul)
    Object.assign(response.arena.firstTarget,{active:!!target1,line:target1??''})
    Object.assign(state,change,{response})
    delete state.label
    if(note){score.chain={buildings:3,floors:41};score.chainTime=4}
    ui.update(state)
    // Long enough for the number to arrive, unless the moment itself is the picture.
    for(let i=0;i<(hold?0:40);i++){state.time+=.05;ui.update(state)}
    // Whoever comes to another district reads its name after the second look.
    if(place){
      const {x,z}=views[place]
      state.view.eye.set(x,60,z)
      for(let i=0;i<2;i++){state.time+=.6;ui.update(state)}
    }
    if(banner){ui.banner(banner);ui.update(state)}
    if(toast){ui.notify(toast,Infinity);ui.update(state)}
  }
  // Several times, since only four lines of sight are tested in one picture.
  for(let i=0;i<3;i++)hunt(state,name==='enemies'||name==='marks',name==='marks'?places:[])
}

// A real city, since the map draws nothing else. Stand-ins for what other files
// of the game put into it.
let arena,chart
async function city(){
  if(arena)return
  await Physics.ready()
  arena=new Arena('free',nothing,false,{areas:true})
  arena.fx={fires:[{p:vec(-84,20,28)},{p:vec(140,12,-84)}]}
  const eye=vec(3,66,96)
  arena.response={level:5,missiles:[],units:[['patrol',-56,60],['tank',56,30],['truck',112,-30],['helicopter',20,-90],['engine',-84,56],
    ['ambulance',-60,112],['fighter',-180,-300]].map(([kind,x,z])=>({kind,hp:90,p:vec(x,0,z),v:vec(1,0,-1)}))}
  arena.city.parks=arena.city.parks.filter(p=>p.x!==-84||p.z!==196)
  arena.petrol??=[{name:'Tidefuel South Quay',p:vec(-84,0,196),alive:true},{name:'Kittiwake Quay Gardens',p:vec(196,0,28),alive:false},
    {name:'Redshank Tidewalk',p:vec(-94,0,-484.7),alive:true}]
  arena.garage??=[{kind:'tank',name:'Tank',p:vec(66,0,96)},{kind:'boat',name:'Freighter',p:vec(-112,0,245)},
    {kind:'car',name:'Fire engine',p:vec(-112,0,-60)},{kind:'tank',name:'Tank',p:vec(140,0,-588)}]
  if(!arena.landings?.length)arena.landings=[{p:vec(-262,-3,120),v:vec(4,0,0),q:rot(0,-1.57),hp:100,ramp:0,cargo:[{}]}]
  chart=new CityMap({close:nothing,jump:nothing,career:{points:12400}})
  chart.player=Object.assign(new Player(),{eye})
  if(!arena.systems)createSystems(arena,chart.player)
  arena.response.lines=new Lifelines(arena)
  arena.response.lines.step()
  troubled(arena)
  quiet=Object.fromEntries(['power','flood','boss','disasters','train','systems'].map(k=>[k,arena[k]]))
}
// Districts of every kind: with lines cut, with one dead, fallen, and with a van on its way.
function troubled(arena){
  const {districts,score}=arena
  for(const [id,line,dead] of [['docks','power'],['docks','roads'],['oldtown','power'],['oldtown','water'],['central','power'],
    ['north','roads',true],['meridian','command',true],['meridian','power'],['airport','fuel'],['goldfield','water']])districts.cut(id,line,null,!!dead)
  arena.repairs={vans:[{p:vec(28,0,112),district:'central',line:'power',state:'drive'},{p:vec(-28,0,640),district:'airport',line:'fuel',state:'work'}]}
  Object.assign(score.counts,{tower:143,floors:1874,bridge:3,tank:21,truck:18,helicopter:9,apc:10})
  Object.assign(score,{bestChain:19,evacuated:84,rescued:7})
  if(arena.haul)arena.haul.most=17480
  arena.systems.push({marks(add){add(vec(56,18,-620),'Northbank','info')}})
}
function breakBridge(b,from,to){
  b.roadOpen=false
  for(const u of b.deck.slice(from,to))u.standing=false
}
async function map(name){
  await city()
  hud('plain')
  document.body.classList.add('mapping')
  const bridges=arena.bridges
  if(name!=='map'&&bridges[0].roadOpen){
    breakBridge(bridges[0],7,11)
    bridges[1].deck[9].cells[2].alive=false
  }
  if(name==='map-down')for(const b of bridges)breakBridge(b,6,9)
  trouble(name==='map-trouble')
  // Seen, and with hardly anything left for a jump.
  const seen=name==='map-seen'
  arena.response.watched=seen
  Object.assign(arena.cloak,{left:seen?.6:8})
  // One heart of the hunt is dead, and the next one on its way.
  const [fort,works]=arena.response.lines.hearts,hurt=name==='map-hearts'
  Object.assign(fort,{dead:hurt,share:hurt?1:0})
  works.share=hurt?.45:0
  const from=performance.now()
  chart.show(arena,chart.player)
  opened.push(Math.round((performance.now()-from)*10)/10)
  const region=name==='map-bridge'?'bridge'+bridges[0].k:name.slice(4)
  if(views[region])chart.frame(region)
  chart.draw(arena,chart.player,true)
}
// Milliseconds that the map took to open, each time.
const opened=[]
// Everything at once that systems can put on the map.
const goal=vec(-672,0,-300)
let quiet
function trouble(on){
  const cells=new Uint8Array(4096).fill(1)
  for(let i=-3;i<2;i++)for(let j=0;j<4;j++)cells[(i+32)*64+j+32]=0
  Object.assign(arena,!on?quiet:{
    power:{cells,revision:1},flood:{active:true,depthAt:(x,z)=>x>462?Math.max(0,(z+80)/90):0},
    boss:{name:'Goliath',p:vec(112,0,-600),hp:700,maxHp:900,state:'walk'},disasters:{active:{kind:'tornado',left:40,p:vec(-60,0,660)}},
    systems:[{marks(add){add(goal,'Magazines','warn');add(vec(300,0,504),'Convoy','bad')}}]})
}
// A run that has just ended, with everything that the last page can tell.
const ended={how:'both',factor:3,points:412350,districts:11,buildings:143,floors:2210,chain:9,bridges:3,army:61,out:1840,best:38400,
  seconds:2520,city:1,marks:['districts','chain','best'],story:storyOf({boss:{p:vec()},districts:{near:()=>DISTRICTS[5],
    list:DISTRICTS.slice(0,11).map((d,at)=>({...d,at,down:true}))}},{how:'both'})}
async function menu(name){
  closeMap()
  const screen=name.startsWith('pause')?'pause':name==='end'?'end':'menu'
  score.mode=name==='pause-sandbox'?'sandbox':'free'
  const haul={safe:name==='pause-new'?0:12400,hunted:name==='pause-hunted'||name==='pause-new',worth:4210,factor:1.75,last:null}
  const career=name==='menu-last'?{last:{points:52300,stars:4,buildings:31,districts:4},fallen:{central:2,north:1,hills:1}}:{}
  ui.show(screen,score,{haul,tour:name==='pause-hunted'?2:1,result:ended,career})
  ui.progress(1)
  if(name==='controls'||name==='settings')document.querySelector('[data-command="'+name+'"]').click()
}
// The pages of the one window behind Tab, `page-map`, `page-career` and `page-statistics`,
// and the buttons of the free sandbox, `page-sandbox`.
async function pagesOf(name){
  await city()
  const id=name.slice(5).replace('-end','')
  // The city goes on behind the map, so there is no menu under it.
  if(id==='map')return map(name)
  arena.rules??=createRules(arena,chart.player,new Choices(null))
  arena.score.mode=name.includes('sandbox')?'sandbox':'free'
  arena.disasters??={start:nothing}
  await menu(id==='sandbox'?'pause-sandbox':'pause')
  arena.score.mode=id==='sandbox'?'sandbox':'free'
  // Cards of every kind: bought, complete, and too expensive.
  const career=Object.assign(new Career(null),{points:12400,earned:30000,owned:{impulse:2,cutter:3}})
  ui.openPage(id,{career,ui,score,menu:true,close:nothing,play:nothing,arena,player:chart.player})
  // The end of a long page.
  if(name.endsWith('-end'))document.getElementById('console-body').scrollTop=1e5
}
async function radar(name){
  await city()
  hud('plain')
  chart.visible=false
  const player=Object.assign(new Player(),{eye:vec(40,2,84)})
  arena.petrol[0].p.set(28,0,56)
  trouble(name==='radar-far')
  // Over the harbor to the west at the speed of a jet.
  if(name==='radar-far')player.eye.set(-430,60,20),player.velocity.set(-60,0,0)
  for(let i=0;i<60;i++)chart.draw(arena,player,true)
}
// Milliseconds: one picture of the radar and of the open map, and a building
// that loses a storey while the map is open.
async function mapCost(){
  await city()
  const player=Object.assign(new Player(),{eye:vec(40,2,84)}),out={}
  const run=(n,step)=>{
    const from=performance.now()
    for(let i=0;i<n;i++)step(i)
    // Reads a pixel back, or the browser would only have written a list.
    chart.mini.getImageData(0,0,1,1);chart.full.getImageData(0,0,1,1)
    return Math.round((performance.now()-from)/n*100)/100
  }
  trouble(false)
  chart.releaseRun()
  out.firstRadar=run(1,()=>chart.draw(arena,player,true))
  out.warm=run(300,()=>chart.draw(arena,player,true))
  out.radar=run(300,()=>chart.draw(arena,player,true))
  out.radarWalking=run(300,i=>{player.eye.x=40-i*.6;chart.draw(arena,player,true)})
  out.opening=run(1,()=>chart.show(arena,player))
  out.overview=run(60,()=>chart.draw(arena,player,true))
  out.district=run(1,()=>{chart.frame('oldtown');chart.draw(arena,player,true)})
  out.districtNext=run(60,()=>chart.draw(arena,player,true))
  out.hills=run(1,()=>{chart.frame('hills');chart.draw(arena,player,true)})
  chart.frame('central');chart.draw(arena,player,true)
  out.zoom=run(30,i=>{chart.closer(i%2?1.1:.9);chart.draw(arena,player,true)})
  const {towers}=arena.city
  out.damage=run(10,i=>{
    towers[i].rows.pop();arena.revision++
    if(chart.watch)chart.watch.due=0
    chart.nextBase=0
    chart.draw(arena,player,true)
  })
  chart.releaseRun()
  out.coldOpening=run(1,()=>chart.show(arena,player))
  chart.hide()
  return out
}

const panels={
  hud:[...texts,'reticle'],
  menu:['menu','footer','utilities','news']
}
// Panels whose words have to stay on their plate.
const plates=new Set(['craft','news','response'])
// Pairs of panels that cover each other, and what reaches over the edge.
function problems(kind){
  const found=[],list=[]
  const boxes=node=>{
    const own=node.getBoundingClientRect()
    return node.id==='menu'?[...node.children].map(n=>n.getBoundingClientRect()):[own]
  }
  for(const id of panels[kind]??[]){
    const node=document.getElementById(id)
    if(!node||!node.offsetParent&&getComputedStyle(node).position!=='fixed')continue
    if(getComputedStyle(node).visibility==='hidden')continue
    for(const b of boxes(node))if(b.width>1&&b.height>1)list.push({id,b})
    if(plates.has(id)&&node.scrollWidth>node.clientWidth+1)found.push(id+' is too narrow for its words')
  }
  for(const button of document.querySelectorAll('#touch button')){
    const b=button.getBoundingClientRect()
    if(b.width>1)list.push({id:button.dataset.key,b})
  }
  if(kind==='hud'){
    const text=document.querySelector('#meteor-mark span'),b=text.getBoundingClientRect()
    if(b.width>1&&getComputedStyle(text).visibility!=='hidden')list.push({id:'meteor text',b})
    labels.forEach((b,i)=>list.push({id:'label '+(i+1),b}))
  }
  for(const {id,b} of list)
    if(b.left<-.5||b.top<-.5||b.right>innerWidth+.5||b.bottom>innerHeight+.5)found.push(id+' leaves the screen')
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
    const a=list[i],c=list[j]
    if(a.id===c.id)continue
    const x=Math.min(a.b.right,c.b.right)-Math.max(a.b.left,c.b.left),y=Math.min(a.b.bottom,c.b.bottom)-Math.max(a.b.top,c.b.top)
    if(x>1&&y>1)found.push(a.id+' × '+c.id+' '+Math.round(x)+'×'+Math.round(y))
  }
  return found
}
// Microseconds that one update of the HUD takes on foot, with the marker of the
// meteor moving, in a vehicle whose speed and gun change all the time, in a jet,
// and with five systems that have a card. `enemies` is a picture with the labels of
// six of them, `marks` one with eight marks.
function cost(){
  // Once for nothing, so that the first one does not pay for the compiler.
  const n=4000,state={...fresh(),response:{level:0,label:'',hp:100,lastHurt:-99,pending:0,advance:0,hit:0,contact:null,arena:{time:10}}}
  const run=change=>{
    const from=performance.now()
    for(let i=0;i<n;i++){change(i);ui.update(state)}
    return Math.round((performance.now()-from)/n*1e4)/10
  }
  run(()=>{state.time=60})
  const foot=run(()=>{state.time=60}),craft=tank(),p=vec(0,60,-20)
  state.meteor={p,distance:20,early:false,live:false}
  const meteor=run(i=>{p.x=Math.sin(i/40)*3;state.meteor.distance=20+i%9})
  state.meteor=null
  state.craft=craft
  const driving=run(i=>{craft.speed=8+Math.sin(i/30)*4;craft.reload=i%168/168})
  const plane=state.craft=jet()
  const flying=run(i=>{plane.speed=200+Math.sin(i/30)*40;plane.height=300+i%200;plane.weapons[0].ready=i%7/7})
  state.craft=null
  const job={...mission}
  state.response.arena.systems=says(set,fire,boss,job,flood)
  const cards=run(i=>{state.time=60+i/60;job.timer=100-i/60%90;job.bar=i%600/600})
  const canvas=(enemies,marks)=>{
    const from=performance.now()
    for(let i=0;i<400;i++)hunt(state,true,marks,enemies)
    return Math.round((performance.now()-from)/400*1e4)/10
  }
  return {foot,meteor,driving,flying,cards,enemies:canvas(true,[]),marks:canvas(false,places)}
}
window.lab={
  cost,
  mapCost,
  opened,
  names:[...Object.keys(states),'radar','radar-far','map','map-broken','map-down','map-trouble','map-seen','map-hearts','map-central','map-north','map-bridge','menu','menu-last','controls','settings','pause','pause-hunted','pause-new','pause-sandbox','end',
    'page-map','page-career','page-career-end','page-statistics','page-sandbox'],
  async show(name){
    const kind=name.startsWith('map')?'map':['menu','menu-last','controls','settings','pause','pause-hunted','pause-new','pause-sandbox','end'].includes(name)?'menu':'hud'
    if(name.startsWith('page-'))await pagesOf(name)
    else if(kind==='map')await map(name)
    else if(kind==='menu')await menu(name)
    else if(name.startsWith('radar'))await radar(name)
    else hud(name)
    await document.fonts.ready
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
    return problems(['controls','settings'].includes(name)||name.startsWith('page-')?'':kind)
  }
}
