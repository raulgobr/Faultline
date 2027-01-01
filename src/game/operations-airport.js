import {clamp,vec} from './common.js'
import {GONE,MISSING,absent,all,parked,structure,structureTarget} from './missions-targets.js'
import {board,destroy,kills,spare} from './missions-goals.js'

// The operations of the airport and of Meridian. Each is a mission, see missions-list.js,
// with the id of its `district`. They run inside the hunt: nobody is moved and no star is
// given or forgiven.
const LOOK=.5               // seconds between two counts of people
const goal=(text,more)=>({text,progress:0,keep:false,failed:'',look(){},...more})
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)

// --- Borrowed wings ---------------------------------------------------------------------
// The first star comes fifteen seconds after somebody has sat down in a helicopter that is
// not his own, see pilot-air.js. At full speed it is 600 metres away by then, minus the
// start, so this leaves two or three seconds.
const AWAY=400
const PADS=vec(-100,6,642)   // the two landing pads of Breakwater Field
const READY='Take off without a star',HUNTED='Lose your stars, then take off'
function slip({response},player,mine){
  const from=vec()
  return goal(READY,{
    craft:null,                // for the medal
    look(){
      const {craft,eye}=player,up=mine(craft)&&craft.flight?.down===false
      if(!up){
        from.copy(eye)
        this.progress=0
        this.text=response.level?HUNTED:READY
        return
      }
      if(response.level)this.failed='The tower noticed you'
      this.craft=craft
      const left=AWAY-flat(eye,from)
      this.progress=clamp(1-left/AWAY,0,1)
      this.text=`Get away before the first star  ${Math.max(0,Math.ceil(left/10)*10)} m`
    }
  })
}

// --- Last call --------------------------------------------------------------------------
const HALL={name:'Breakwater International',x0:400,x1:820,z0:622,z1:692,front:vec(610,6,630)}
const OUT=.5                 // of those who were inside have to be out
const PART=.25,SPARE=3       // of the roof has to come down, and pieces that may fall before
const inHall=p=>p.x>HALL.x0&&p.x<HALL.x1&&p.z>638&&p.z<689
function terminal(arena){
  const bays=(arena.structures?.list??[]).filter(s=>s.name===HALL.name)
  if(!bays.length||!arena.concourse)return MISSING
  const pieces=bays.flatMap(s=>s.members.filter(m=>m.id.startsWith('roof'))),need=Math.ceil(pieces.length*PART)
  const lost=()=>pieces.reduce((n,m)=>n+!m.standing,0),before=lost()
  return before>SPARE?GONE:{name:'The roof',at:vec(610,34,660),fallen:()=>lost()-before,
    left:()=>clamp(1-(lost()-before)/need,0,1),
    near:(p,r)=>p.x>HALL.x0-r&&p.x<HALL.x1+r&&p.z>HALL.z0-r&&p.z<HALL.z1+r}
}
function warning({concourse}){
  return goal('Fire a shot beside the terminal to warn the people',{
    hear(kind){if(kind==='terminalAlarm')this.progress=1},
    look(){if(concourse.alarm>0)this.progress=1},
    marks(add){add(HALL.front,'Terminal','info')}
  })
}
// Counts those who are still inside once they have been warned.
function emptied(arena,alarm,roof){
  let most=0,next=0
  return goal('Let most travelers out',{
    look(){
      if(roof.fallen()>SPARE)this.failed='The roof fell on the travelers'
      if(alarm.progress<1||arena.time<next)return
      next=arena.time+LOOK
      const inside=(arena.crowd?.people??[]).reduce((n,a)=>n+(!a.dead&&inHall(a.p)),0)
      most=Math.max(most,inside)
      this.progress=most?clamp((most-inside)/(most*OUT),0,1):1
      this.text=`Let most travelers out  ${most-inside} / ${Math.ceil(most*OUT)}`
    }
  })
}

// --- something tall that has to lie in one place ---------------------------------------
// It falls to the side on which it is hit. `head` picks the members at its upper end, and
// `over(p)` says whether their middle lies where it has to, which is `place` on the screen. It
// is judged once they lie still.
const STILL=1.5,CALM=2,LOW=45   // metres, seconds, and metres above the ground
function lay(arena,target,{head,over,place,text,wrong}){
  const s=target.obj,at=vec(),mark=vec(0,-1e3)
  let since=0
  const middle=()=>{
    let mass=0
    for(const w of arena.structures.wrecks)if(w.structure===s&&w.members.some(m=>head.test(m.id))){
      if(!mass)at.set(0,0,0)
      mass+=w.mass
      at.addScaledVector(w.p,w.mass)
    }
    if(mass)at.divideScalar(mass)
    return mass>0
  }
  let falls=false
  return goal(text,{
    targets:[target],
    look(dt){
      // Small pieces may be gone before all of it lies still. Then the last place counts.
      falls=middle()||falls
      if(!falls)return
      this.progress=Math.max(this.progress,.5)
      if(at.distanceTo(mark)>STILL){
        mark.copy(at)
        since=0
        return
      }
      since+=dt
      if(since<CALM||at.y>LOW)return
      if(over(at))this.progress=1
      else this.failed=wrong
    },
    marks(add){
      if(falls)return
      add(target.at,target.name,'warn')
      add(place.p,place.name,'info')
    }
  })
}
// The tower stands north of the road, and is eighty metres high.
const FREIGHT_ROAD={name:'Freight Road',p:vec(-322,4,630),z:616}
// With the terraces behind it, between two streets.
const PARK={name:'Lake Park',p:vec(1250,8,0),x0:1185,z:56}

// --- On the ground ----------------------------------------------------------------------
const jetsOf=({hangar})=>(hangar?.stands??[]).map(s=>s.kind==='jet'&&s.entry?.obj).filter(u=>u?.body&&u.hp>0&&!u.wrecked)
const flying=({response})=>response.units.filter(u=>u.kind==='fighter'&&u.hp>0)
const jetsNow=a=>[...jetsOf(a),...flying(a)]
const SPAN=5                 // metres from the middle of a jet to its ends
const ALERT=vec(-526,6,1250) // where two of them stand at The Runways, see areas/airfield.js

export const AIRPORT=[
  {id:'wings',district:'airport',title:'Borrowed wings',brief:'Fly the helicopter away before anyone notices',
    find(a){
      const target=a.response?parked(a,['helicopter'],'airport'):MISSING
      return absent(target)?target:{target}
    },
    spot:()=>PADS,
    goals({target},a,player){
      const mine=craft=>!!craft&&craft.obj===target.obj
      return [board(player,mine,'Get into the helicopter',target),slip(a,player,mine)]
    },
    // Half of its armor is silver, nearly all of it gold.
    medal({goals:[,{craft}]}){
      const left=craft?craft.hp/craft.maxHp:0
      return left>.9?3:left>.5?2:1
    },
    silver:'Silver: get away with half its armor left',gold:'Gold: get away without a scratch',reward:1500},
  {id:'lastcall',district:'concourse',title:'Last call',brief:'Warn the travelers, then drop the roof',
    find(a){
      const roof=terminal(a)
      return absent(roof)?roof:{roof}
    },
    spot:()=>HALL.front,
    goals({roof},a){
      const alarm=warning(a)
      return [alarm,emptied(a,alarm,roof),destroy([roof],'Bring down a quarter of the roof')]
    },
    // One strike of meteors takes two bays. Half a minute more, and hardly anybody is inside.
    few:4,dead:20,reward:3000},
  {id:'blindsky',district:'cargo',title:'Blind sky',brief:'Fell the control tower across Freight Road',
    find(a){
      const s=(a.structures?.list??[]).find(s=>s.def===a.city.flightTower&&s.def)
      return !s?MISSING:s.ids.get('cab')?.standing?{target:structureTarget(s,'Control tower')}:GONE
    },
    spot:({target:{obj}})=>vec(obj.p.x,6,obj.p.z),
    goals:({target},a)=>[lay(a,target,{head:/^(gallery|cab|roof)/,over:p=>p.z>FREIGHT_ROAD.z-6,place:FREIGHT_ROAD,
      text:'Hit the shaft low, on the side of Freight Road',wrong:'The control tower fell the wrong way'})],
    few:5,reward:2500},
  {id:'ground',district:'airfield',title:'On the ground',brief:'Destroy two F-16s, parked or in the air',
    find(a){
      const {response}=a
      if(!response||!a.hangar)return MISSING
      return jetsNow(a).length>1||response.command?.jets&&response.lines.left('fighter',2)>0?{}:GONE
    },
    spot(_,a){
      const list=jetsOf(a).map(u=>u.p)
      return list.length?list:ALERT
    },
    goals(_,a){
      const two=kills(a,'fighter',2,'F-16s destroyed',add=>{for(const u of jetsNow(a))add(u.p,'F-16','warn')})
      return [Object.assign(two,{targets:[{near:(p,r)=>jetsNow(a).some(u=>u.p.distanceTo(p)<r+SPAN)}]})]
    },
    medal:({causes})=>causes>2?1:causes>1?2:3,
    silver:'Silver: with two attacks',gold:'Gold: both with one attack',reward:2000},
  {id:'needle',district:'meridian',title:'Needlework',brief:'Lay the Needle over Lake Park, spare the opera',
    find:a=>all({needle:structure(a,{area:'meridian',name:/^The Needle$/},'The Needle'),
      opera:structure(a,{area:'meridian',name:/^Meridian Opera$/},'The opera')}),
    spot:({needle:{obj}})=>vec(obj.p.x,6,obj.p.z),
    goals:({needle,opera},a)=>[lay(a,needle,{head:/^(cup|deck|neck)/,over:p=>p.x>PARK.x0&&Math.abs(p.z)<PARK.z,place:PARK,
      text:'Hit it above the fins, on the side of the park',wrong:'The Needle fell the wrong way'}),
    spare([opera],'The opera must stay whole','The opera was hit')],
    few:6,reward:3500}
]
