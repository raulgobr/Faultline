import {clamp,vec} from './common.js'
import {FARM_ROAD} from './world.js'
import {STATIONS} from './cableway-line.js'
import {GONE,MISSING} from './missions-targets.js'

// The operations of the open country. Each is a mission, see missions-list.js, with the
// id of its `district`. They run inside the hunt: nobody is moved, there is no clock, and
// each has a medal of its own, because what makes it a good one is the way it is done.
const NEARLY=.99
const goal=(text,more)=>({text,progress:0,keep:false,failed:'',look(){},...more})
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
// 3, 2 or 1 by how much of something there was.
const medalOf=(value,silver,gold)=>value>=gold?3:value>=silver?2:1

// --- Dead air ------------------------------------------------------------------------
// Nothing goes on the air without the top of the mast. Its guys are cut one by one, or it
// is hit itself. What breaks while it falls does not count.
const WIRES=['guy10','guy11','guy12']        // the lowest ones, which the whole mast needs
const topOf=mast=>mast.members.filter(m=>m.id.startsWith('mast')).at(-1)
function mastDown(mast){
  const top=topOf(mast)
  return goal('Bring the television mast down',{cuts:0,clean:true,falls:false,
    hear(kind,p,size,dir,m){
      if(kind!=='steelBreak'||m?.structure!==mast||this.falls)return
      if(m.id.startsWith('guy'))this.cuts++
      else{
        this.falls=true
        this.clean=this.cuts>0
      }
    },
    look(){if(!top.standing)this.progress=1},
    marks(add){if(!this.falls)for(const id of WIRES)if(mast.ids.get(id).standing)add(mast.ids.get(id).p,'Wire','info')}
  })
}

// --- With the wind -------------------------------------------------------------------
const FAR=300                // metres from the line at which the bar begins
// `from` is how near to a pylon the player has lit the wood, where it has caught.
function burnLine({line}){
  const away=p=>Math.min(...line.feet.map(f=>flat(f,p)))
  return goal('Light the wood, the wind does the rest',{from:line.away,
    hear(kind,p){if(kind==='woodLit'&&line.up)this.from=Math.min(this.from,away(p))},
    look(){
      if(!line.up){
        if(line.burnt)this.progress=1
        else this.failed='The power line is down, but not by a fire'
        return
      }
      const d=line.away
      this.text=d<Infinity?`The fire is ${Math.round(d)} m from the power line`:'Light the wood, the wind does the rest'
      this.progress=d<Infinity?clamp(1-d/FAR,0,NEARLY):0
    },
    marks(add){for(const i of [1,4])add(vec(line.feet[i].x,30,line.feet[i].z),'Power line','warn')}
  })
}

// --- Last cabin -----------------------------------------------------------------------
const OUT=400                // metres from the station up there
const [VALLEY,SHOULDER]=STATIONS
function rideUp(line,player){
  let rode=false
  return goal('Ride a cabin up the mountain',{
    look(){
      const {y}=player.eye
      rode||=!!line.ride.cabin
      if(rode&&!line.ride.cabin&&y>SHOULDER.y-4)this.progress=1
      else if(line.halt==='broken')this.failed='The rope is torn, so nobody rides up any more'
      else this.progress=rode?clamp((y-VALLEY.y)/(SHOULDER.y-VALLEY.y),0,NEARLY):0
    },
    marks(add){if(!rode)add(vec(VALLEY.x,VALLEY.y+8,VALLEY.z),'Cable car','info')}
  })
}
function cutRope(arena,up){
  return goal('Cut the rope behind you',{at:null,
    hear(kind,p){
      if(kind!=='cableSnap'||up.progress<1||arena.unpaid)return
      this.progress=1
      this.at??=p.clone()
    }})
}
// `busy` helicopters have flown to the cabins, and `fell` tells of one that came down.
function getAway(line,player,cut){
  return goal(`Get ${OUT} m away`,{busy:0,fell:false,
    look(){
      this.fell||=line.cabins.some(c=>!c.hanging)
      if(!cut.at)return
      this.busy=Math.max(this.busy,line.bound)
      this.progress=clamp(flat(player.eye,cut.at)/OUT,0,1)
    }})
}

// --- High water -----------------------------------------------------------------------
const BESIDE=45,DEEP=.6      // metres from the road, and of water that take a vehicle along
const ARMY=new Set(['tank','apc','truck']),SETTLED=4
function drownRoad(arena,{dam}){
  const road=FARM_ROAD,caught=new Set()
  let gone=null
  const look=()=>{
    for(const u of arena.response?.units??[]){
      const {x,z}=u.p
      if(x>road.left&&x<road.right+BESIDE*2&&z>road.top-BESIDE&&z<road.bottom+BESIDE&&dam.depthAt(x,z)>DEEP)caught.add(u)
    }
  }
  return goal('Break Stillwater Dam',{caught,
    look(){
      if(!dam.broken){this.progress=clamp(dam.hurt/12,0,.5);return}
      look()
      this.text='The wave takes the farm road'
      if(arena.country.road('farm')){this.progress=.6;return}
      gone??=arena.time
      this.progress=arena.time-gone>SETTLED?1:.9
    },
    marks(add){if(!dam.broken)add(vec(dam.dam.p.x,40,dam.dam.p.z),'Stillwater Dam','warn')}
  })
}
const washed=({caught})=>[...caught].some(u=>ARMY.has(u.kind))?3:caught.size?2:1

// --- Big bang -------------------------------------------------------------------------
const LEAST=300              // metres from the quarry
function blowTruck({loads},player){
  return goal('Take a truck with explosives',{far:0,
    hear(kind,p,size,dir,load){
      if(kind!=='loadBlast'||!load.mine)return
      if(load.far>=LEAST){this.far=load.far;this.progress=1}
      else if(!loads.list.length)this.failed='It went up too close to the quarry'
    },
    look(){
      if(this.progress===1)return
      const mine=loads.list.find(l=>l.u===player.craft?.obj)??loads.list.find(l=>l.mine),far=mine?flat(mine.from,mine.u.p):0
      this.progress=mine?clamp(.2+.7*far/LEAST,0,.9):0
      this.text=!mine?'Take a truck with explosives':far<LEAST?`Drive it ${LEAST} m away  ${Math.round(far)} m`:'Now blow it up where it helps you'
    },
    marks(add){if(!loads.list.some(l=>l.mine))for(const {u} of loads.list)add(u.p,'Explosives','info')}
  })
}

export const COUNTRY=[
  {id:'deadair',district:'hills',title:'Dead air',place:'Fernhill',
    brief:'One shot at one wire brings the mast down',
    text:'Bring the television mast down. It hangs on nine wires and falls when one of them is cut. One wire is gold.',
    find({structures}){
      const mast=structures?.list?.find(s=>s.name==='Television mast')
      return !mast?MISSING:topOf(mast).standing?{mast}:GONE
    },
    goals:({mast})=>[mastDown(mast)],
    medal:({goals:[{cuts,clean}]})=>!clean?1:cuts===1?3:cuts<=3?2:1,
    reward:1500},
  {id:'wind',district:'pinewood',title:'With the wind',place:'Pinewood',
    brief:'Lead a forest fire to the power line',
    text:'Light the wood so that the wind carries the fire to the pylons by Timber Road. The farther away it starts, the better.',
    find({country}){return !country?.line?MISSING:country.line.up?{line:country.line}:GONE},
    goals:found=>[burnLine(found)],
    medal:({goals:[{from}]})=>medalOf(from===Infinity?0:from,70,150),
    reward:2500},
  {id:'cabin',district:'highmoor',title:'Last cabin',place:'Highmoor',
    brief:'Ride up, cut the rope, get away',
    text:'Ride up the mountain, cut the rope behind you and get away. Gold if people hang in the cabins and nobody falls.',
    find({cableway}){return !cableway?MISSING:cableway.halt==='broken'?GONE:{line:cableway}},
    goals({line},arena,player){
      const up=rideUp(line,player),cut=cutRope(arena,up)
      return [up,cut,getAway(line,player,cut)]
    },
    medal:({goals:[,,{busy,fell}]})=>fell?1:busy?3:2,
    reward:2500},
  {id:'highwater',district:'goldfield',title:'High water',place:'Stillwater Dam',
    brief:'Break the dam, the wave takes the farm road',
    text:'Break Stillwater Dam so that the wave takes the farm road. Silver if it takes police along, gold if it takes the army.',
    find({reservoir,country}){return !reservoir||!country?MISSING:reservoir.state!=='whole'||!country.road('farm')?GONE:{dam:reservoir}},
    goals:(found,arena)=>[drownRoad(arena,found)],
    medal:({goals:[own]})=>washed(own),
    reward:3000},
  {id:'bigbang',district:'quarry',title:'Big bang',place:'Greyrock Quarry',
    brief:'Drive a loaded truck away and blow it up',
    text:'Take a truck with explosives out of the quarry and blow it up 300 m away or more. 600 m is silver, 1,000 m is gold.',
    find({quarry}){return !quarry?.loads?MISSING:quarry.loads.list.length?{loads:quarry.loads}:GONE},
    goals:(found,arena,player)=>[blowTruck(found,player)],
    medal:({goals:[{far}]})=>medalOf(far,600,1000),
    reward:3000}
]
