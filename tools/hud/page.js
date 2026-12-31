// Runs inside the page of tools/hud/run.mjs: the real HUD, map and menus with
// made-up states of play, in front of a still picture. No simulation and no 3D.
import {createUI} from '../../src/ui.js'
import {CityMap} from '../../src/map.js'
import {Scoreboard} from '../../src/stats.js'
import {Targets} from '../../src/game/targets.js'
import {TOOLS,vec,rot} from '../../src/game/common.js'
import {Score} from '../../src/game/score.js'
import {Physics} from '../../src/game/physics.js'
import {Arena} from '../../src/game/arena.js'
import {Player} from '../../src/game/player.js'

const nothing=()=>{}
// The bar has to hold nine tools, also in a checkout that has only eight.
while(TOOLS.length<9)TOOLS.push({...TOOLS[0],name:'Pump shotgun'})
const ui=createUI({start:nothing,pause:nothing,resume:nothing,restart:nothing,menu:nothing,change:nothing,sound:nothing,
  size:()=>({width:innerWidth,height:innerHeight})})
const board=new Scoreboard()
const score=new Score('free')
const tank=o=>({obj:{kind:'tank'},name:'Tank',speed:9.4,hp:171,maxHp:240,armed:true,reload:.4,...o})
const boat=o=>({obj:{kind:'boat'},name:'Harbor ferry',speed:8.8,hp:100,maxHp:100,...o})
const car=o=>({obj:{kind:'cab',vehicle:true},name:'Taxi',speed:16,hp:22,maxHp:100,...o})
const unit=kind=>({contact:{kind,hp:52,maxHp:130,until:99}})
const wanted={level:5,label:'Army deployed',hp:64,lastHurt:9.4,pending:1,advance:31}
const fresh=()=>({view:{fov:72,eye:vec(0,60,0),q:rot(),aspect:innerWidth/innerHeight},simTime:10,strikes:[],spread:0,throwState:null,
  meteor:null,edgeAim:false,fps:60,score,weapon:0,cooldowns:TOOLS.map(()=>0),heat:0,overheat:0,flying:true,slow:false,holding:false,
  tether:false,melee:null,targetDistance:Infinity,target:'',cleanView:false,hidden:false,arrival:0,hit:0,yaw:0,height:66,speed:0,
  time:20,locked:true,firing:false,craft:null,near:null,mask:false,tip:false})
// One entry is a list of frames, each a change to the one before.
const states={
  start:[{time:1}],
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
    toast:'All bridges down: the army lands by boat'}],
  hit:[{...wanted,...unit('ambulance'),near:boat(),tip:true,edgeAim:true,locked:false,slow:true,tether:true}],
  blade:[{weapon:6,targetDistance:1,near:car()}]
}
function closeMap(){
  document.body.classList.remove('mapping')
  document.getElementById('city-map').hidden=true
}
function hud(name){
  closeMap()
  score.chainTime=score.chain=0
  score.total=name==='start'?0:48250
  score.multiplier=name==='busy'?6:1
  score.comboTime=2
  board.bind(score)
  ui.show('playing',score)
  board.show('playing')
  const state=fresh(),response={level:0,label:'',hp:100,lastHurt:-99,pending:0,advance:0,hit:0,contact:null,arena:{time:10}}
  if(board.expanded)board.toggle()
  if(name==='stats'){
    Object.assign(score.counts,{tower:14,floors:213,bridge:3,tank:4,truck:6,petrol:2,traffic:87})
    Object.assign(score.fatalities,{civilian:31,trooper:12})
    board.toggle()
  }
  for(const {note,toast,...change} of states[name]??[{}]){
    for(const key of Object.keys(response))if(key in change)response[key]=change[key]
    Object.assign(state,change,{response})
    if(note){score.chain={buildings:3,floors:41};score.chainTime=4}
    ui.update(state)
    if(toast)ui.notify(toast,Infinity)
  }
}

// A real city, since the map draws nothing else. Stand-ins for what other files
// of the game put into it.
let arena,chart
async function city(){
  if(arena)return
  await Physics.ready()
  arena=new Arena('free',nothing,true)
  arena.fx={fires:[{p:vec(-84,20,28)},{p:vec(140,12,-84)}]}
  const eye=vec(3,66,96)
  arena.response={level:5,missiles:[],units:[['patrol',-56,60],['tank',56,30],['truck',112,-30],['helicopter',20,-90],['engine',-84,56],
    ['ambulance',-60,112],['fighter',-180,-300]].map(([kind,x,z])=>({kind,hp:90,p:vec(x,0,z),v:vec(1,0,-1)}))}
  arena.city.parks=arena.city.parks.filter(p=>p.x!==-84||p.z!==196)
  arena.petrol??=[{name:'Tidefuel South Quay',p:vec(-84,0,196),alive:true},{name:'Kittiwake Quay Gardens',p:vec(196,0,28),alive:false},
    {name:'Redshank Tidewalk',p:vec(-94,0,-484.7),alive:true}]
  arena.garage??=[{kind:'tank',name:'Tank',p:vec(66,0,96)},{kind:'boat',name:'Freighter',p:vec(-112,0,245)},
    {kind:'car',name:'Fire engine',p:vec(-112,0,-60)},{kind:'tank',name:'Tank',p:vec(140,0,-588)}]
  arena.landings??=[{p:vec(-262,-3,120),v:vec(4,0,0),q:rot(0,-1.57),hp:100,ramp:0,cargo:[{}]}]
  chart=new CityMap({close:nothing,jump:nothing})
  chart.player=Object.assign(new Player(),{eye})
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
  if(name!=='map'&&!bridges[0].broken){
    bridges[0].broken=true
    breakBridge(bridges[0],7,11)
    bridges[1].deck[9].cells[2].alive=false
    if(name==='map-down')for(const b of bridges)breakBridge(b,6,9)
  }
  chart.show(arena,chart.player)
  const region={'map-central':'central','map-north':'north','map-bridge':'bridge'+bridges[0].k}[name]
  if(region)chart.frame(region)
  chart.draw(arena,chart.player,true)
}
async function menu(name){
  closeMap()
  ui.show(name==='pause'||name==='end'?name:'menu',score)
  board.show(name==='pause'?'pause':'menu')
  ui.progress(1)
  if(name==='controls')document.querySelector('[data-command="controls"]').click()
}
async function radar(){
  await city()
  hud('plain')
  chart.visible=false
  const player=Object.assign(new Player(),{eye:vec(40,2,84)})
  arena.petrol[0].p.set(28,0,56)
  chart.draw(arena,player,true)
}

const panels={
  hud:['hud-score','hud-mode','response','mini','armor','player-state','loadout','craft','prompts','hints','toast','collapse-note',
    'timer','frame-meter','reticle','tally'],
  menu:['menu','footer','utilities','news']
}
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
  }
  for(const button of document.querySelectorAll('#touch button')){
    const b=button.getBoundingClientRect()
    if(b.width>1)list.push({id:button.dataset.key,b})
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
// Microseconds that one update of the HUD takes on foot, and in a vehicle whose
// speed and gun change all the time.
function cost(){
  const n=4000,state={...fresh(),response:{level:0,label:'',hp:100,lastHurt:-99,pending:0,advance:0,hit:0,contact:null,arena:{time:10}}}
  const run=change=>{
    const from=performance.now()
    for(let i=0;i<n;i++){change(i);ui.update(state)}
    return Math.round((performance.now()-from)/n*1e4)/10
  }
  const foot=run(()=>{state.time=60}),craft=tank()
  state.craft=craft
  return {foot,driving:run(i=>{craft.speed=8+Math.sin(i/30)*4;craft.reload=i%168/168})}
}
window.lab={
  cost,
  names:[...Object.keys(states),'stats','radar','map','map-broken','map-down','map-central','map-north','map-bridge','menu','controls','pause','end'],
  async show(name){
    const kind=name.startsWith('map')?'map':['menu','controls','pause','end'].includes(name)?'menu':'hud'
    if(kind==='map')await map(name)
    else if(kind==='menu')await menu(name)
    else if(name==='radar')await radar()
    else hud(name)
    await document.fonts.ready
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
    return problems(name==='controls'?'':kind)
  }
}
void Targets
