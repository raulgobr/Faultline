import R from '@dimforge/rapier3d-simd-compat'
import {clamp,vec,ID,EDGE,PITCH} from './common.js'
import {AREAS,CENTRAL,NATURE,NORTH,WORLD,flatAt,groundAt,inWorld,lakeAt,landAt,limitToWorld,mainGrid,northGrid} from './world.js'
import {roads,end,deck} from './harbor.js'
import {avenues,northAvenues,northStreets,streets} from './labels.js'
import {streetNames} from './areas/names.js'
import {countryName,sightAt,wayName} from './country-places.js'
import {normalAt} from './terrain.js'
import {lotsOf} from './areas/plots.js'

const down=vec(0,-1,0)
const margin=1.6
const standingEye=1.735
const boundX=x=>clamp(x,WORLD.left+margin,WORLD.right-margin)
const boundZ=z=>clamp(z,WORLD.top+margin,WORLD.bottom-margin)
// The open country has a height of its own, and so has the lake behind the dam.
// Everywhere else 0 is the street.
const inCountry=(x,z)=>z<NATURE.bottom&&!flatAt(x,z)
const baseAt=(x,z)=>inCountry(x,z)?Math.max(0,groundAt(x,z),lakeAt(x,z)):0
const WADE=.6             // metres of water in which one can still stand
const heightOf=(arena,x,z)=>arena.craters?.heightAt(x,z)??(inCountry(x,z)?groundAt(x,z):null)
// Feet clear the paving by 3 cm. The overlap test is only accurate to about
// a centimetre against a ground slab half a kilometre wide.
const capsule=new R.Capsule(.53,.38)
const column=(x,grid)=>clamp(Math.floor(x/PITCH),grid.left,grid.right-1)-grid.left
const row=(z,grid)=>clamp(Math.floor(z/PITCH),grid.top,grid.bottom-(grid===northGrid?0:1))-grid.top
const middle=(EDGE+end)*.5
// Bridge k is the north one after k quarter turns to the left, and its road
// lies that far to the right of the middle.
const south=roads[2]??-PITCH
export const crossings=[
  {k:1,name:'West Harbor Bridge',road:roads[1],x:-middle,z:-roads[1]},
  {k:0,name:'Northbank Bridge',road:roads[0],x:roads[0],z:-middle},
  {k:3,name:'East Harbor Bridge',road:roads[3],x:middle,z:roads[3]},
  {k:2,name:'South Harbor Bridge',road:south,x:-south,z:middle}
]

export function crossingAt(x,z,extra=0){
  for(const a of crossings){
    const across=a.k%2?z-a.z:x-a.x
    const along=a.k%2?Math.abs(x-a.x):Math.abs(z-a.z)
    if(Math.abs(across)<=deck[0]*.5+extra&&along<=deck[2]*.5+extra)return a
  }
}

// The parts of the city that have a name of their own, each with the lines of
// the lattice around its blocks. The letter in front keeps its blocks apart.
const letters={fort:'F-',docks:'D-',refinery:'C-',power:'P-',oldtown:'L-',pier:'B-',airport:'A-',hills:'H-',
  concourse:'T-',cargo:'K-',airfield:'R-',meridian:'M-',pinewood:'W-',highmoor:'S-',goldfield:'G-',quarry:'Q-'}
export const quarters=[
  {id:'central',name:'Breakwater',letter:'',land:CENTRAL,grid:mainGrid},
  {id:'north',name:'Northbank',letter:'N-',land:NORTH,grid:northGrid},
  ...AREAS.map(area=>({id:area.id,name:area.name,letter:letters[area.id]??'',land:area.land,grid:area,area}))
]
const beyond=(v,from,to)=>Math.max(from*PITCH-v,v-to*PITCH,0)
// A quay belongs to the district behind it. Water and dams belong to none.
export function quarterAt(x,z){
  const land=landAt(x,z)
  let best=null,least=Infinity
  if(land)for(const a of quarters){
    if(a.land!==land)continue
    const d=beyond(x,a.grid.left,a.grid.right)+beyond(z,a.grid.top,a.grid.bottom)
    if(d<least){least=d;best=a}
  }
  return best
}

export function blockName(x,z){
  const land=landAt(x,z),quarter=quarterAt(x,z)
  if(!quarter){
    if(land===NATURE||!land&&z<NATURE.bottom&&sightAt(x,z))return countryName(x,z)
    if(land)return {block:'Road',zone:wayName(land.id)}
    const crossing=crossingAt(x,z)
    return crossing?{block:'Span',zone:crossing.name}:{block:'Air',zone:'Open water'}
  }
  const {grid}=quarter,i=column(x,grid),j=row(z,grid)
  const block=quarter.letter+(i>25?'A':'')+String.fromCharCode(65+i%26)+(j+1)
  if(quarter.area)return {block,zone:quarter.name}
  if(land===NORTH)return {block,zone:z>=northGrid.bottom*PITCH?'Northbank Quay':'Northbank'}
  const zone=(i===7&&(j===3||j===4))?'Quay Gardens':j===7?'South Quay':i===0?'West Pier':
    j<=1?'Crown Heights':i>=6?'East Market':j>=5?'Harbor Row':i<3?'Foundry Hill':'Financial District'
  return {block,zone}
}

// Line n of the lattice along z (axis 0) or along x (axis 1) in a district.
function lineName({land,grid},axis,n){
  if(land===CENTRAL)return axis?streets[n-grid.top]:avenues[n-grid.left]
  if(land===NORTH)return axis?northStreets[grid.bottom-n]:northAvenues[n-grid.left]
  return streetNames[land.id]?.[axis][n]
}
const HALF_ROAD=7.5
// Is there a street? Neighbours on a shore share the one between them, whoever
// of them it belongs to. Only one road crosses the quay of Northbank.
function runs({area,grid,land},axis,n,along){
  if(area)return AREAS.some(b=>b.land===land&&b.streets.some(([a,line,from,to])=>
    a===axis&&line===n&&along>=from*PITCH-HALF_ROAD&&along<=to*PITCH+HALF_ROAD))
  if(axis)return n>=grid.top&&n<=grid.bottom
  return n>=grid.left&&n<=grid.right&&(land!==NORTH||n===1||along<=grid.bottom*PITCH+HALF_ROAD)
}
const proper=name=>name.toLowerCase().replace(/\b[a-z]/g,c=>c.toUpperCase())
// The name of the street under a point, else null. At a crossing both names, on
// every land the avenue (along z) before the street that crosses it (along x).
export function streetAt(x,z){
  const quarter=quarterAt(x,z)
  if(!quarter)return null
  const i=Math.round(x/PITCH),j=Math.round(z/PITCH),names=[]
  if(Math.abs(x-i*PITCH)<=HALF_ROAD&&runs(quarter,0,i,z))names.push(lineName(quarter,0,i))
  if(Math.abs(z-j*PITCH)<=HALF_ROAD&&runs(quarter,1,j,x))names.push(lineName(quarter,1,j))
  return names.filter(Boolean).map(proper).join(' & ')||null
}

export function canStand(arena,eye){
  const physics=arena.physics
  // A hill is hollow for the solver.
  if(inCountry(eye.x,eye.z)&&eye.y<heightOf(arena,eye.x,eye.z)+1.5)return false
  physics.guides?.near(eye,2)
  physics.mounting?.reach(eye,2)
  physics.sync()
  const at=eye.clone().setY(eye.y-.73)
  return !physics.scene.intersectionWithShape(at,ID,capsule,undefined,undefined,physics.probe)
}

const directions=[]
for(const y of [1,0,-1])for(const x of [0,1,-1])for(const z of [0,1,-1]){
  if(x||y||z)directions.push(vec(x,y,z).normalize())
}

// Unlike an air jump, a reset can fit under an overhang. Search outwards
// in 3D, refining the first clear radius against the actual player capsule.
export function clearAerial(arena,origin){
  if(!inWorld(origin.x,origin.z,margin))origin=vec(boundX(origin.x),origin.y,boundZ(origin.z))
  if(canStand(arena,origin))return origin
  const candidate=vec()
  let inner=0
  for(const radius of [.5,1,1.8,3,5,8,13,21,34]){
    let best,distance=Infinity
    for(const dir of directions){
      candidate.copy(origin).addScaledVector(dir,radius)
      const base=baseAt(candidate.x,candidate.z)
      if(candidate.y<base+4||candidate.y>base+231||!inWorld(candidate.x,candidate.z,margin))continue
      if(!canStand(arena,candidate))continue
      let low=inner,high=radius
      for(let i=0;i<6;i++){
        const mid=(low+high)*.5
        if(canStand(arena,candidate.copy(origin).addScaledVector(dir,mid)))high=mid
        else low=mid
      }
      if(high<distance){
        distance=high
        best=origin.clone().addScaledVector(dir,high)
      }
    }
    if(best)return best
    inner=radius
  }
  return destination(arena,origin.x,origin.z,'air',origin.y)?.p??null
}

// Two cells of the lattice are one block unless a street runs between them.
const lots=new WeakMap()
function lotAt({area,grid},x,z){
  const i=column(x,grid),j=row(z,grid)
  if(!area)return i*64+j
  if(!lots.has(area))lots.set(area,lotsOf(area))
  return lots.get(area).findIndex(l=>l.cells.some(([a,b])=>a-grid.left===i&&b-grid.top===j))
}
const ROOF_REACH=60       // metres, for the wide yards on the new shores
function nearbyRoofs(arena,x,z){
  const roofs=[]
  const quarter=quarterAt(x,z)
  if(!quarter)return roofs
  const lot=lotAt(quarter,x,z)
  for(const b of arena.city.towers){
    if(!b.rows.length||landAt(b.x,b.z)!==quarter.land)continue
    const px=clamp(x,b.x-b.w*.5+1.25,b.x+b.w*.5-1.25)
    const pz=clamp(z,b.z-b.d*.5+1.25,b.z+b.d*.5-1.25)
    const d=(px-x)**2+(pz-z)**2
    if(d>ROOF_REACH*ROOF_REACH||quarterAt(b.x,b.z)!==quarter||lotAt(quarter,b.x,b.z)!==lot)continue
    roofs.push({x:px,z:pz,b,d})
  }
  return roofs.sort((a,b)=>a.d-b.d)
}

// A panel may still have a collider as it tips into the water. Only its
// standing, unbroken cells can carry a player arriving on foot.
function deckSupport(hit){
  const u=hit?.obj
  if(u?.kind!=='bridge'||u.role!=='deck'||!u.standing)return false
  const y=u.bridge.surfaceAt(hit.p,.43)
  return y!=null&&Math.abs(hit.p.y-y)<.12
}

// A deformed street can drop below the harbor. Sample the live collision
// mesh at the requested point, with the terrain height as a range bound.
// Reject obsolete paving or a collider left behind by a deepening impact.
function streetSupport(hit,height,base){
  if(hit.obj.kind!=='ground'||hit.p.y>base+.93)return false
  return height==null?hit.p.y>=base-.12:Math.abs(hit.p.y-height)<.12
}
// The flat tops of tanks, sheds and cranes are as good as a roof. Boards on
// posts in the water are a street, whether they can break or not.
const PLATFORM=2.4
const platform=(hit,x,z)=>hit.obj.kind==='structure'&&hit.p.y>baseAt(x,z)+PLATFORM
const boards=hit=>(hit.obj.kind==='structure'||hit.obj.kind==='ground')&&hit.p.y>=-.12&&hit.p.y<=PLATFORM
const footing=(arena,hit,x,z)=>landAt(x,z)?streetSupport(hit,heightOf(arena,x,z),baseAt(x,z)):boards(hit)
// On a slope the round foot of the capsule touches beside the middle.
const CLIFF=.7,slope=vec()
const lean=(hit,x,z)=>hit?.normal&&inCountry(x,z)?capsule.radius*(1/Math.max(.8,hit.normal.y)-1):0

// Probe actual scene geometry again when the player confirms the jump.
// An intact roof can become a hole, a bridge or a debris pile while aiming.
export function destination(arena,x,z,mode='air',height=72){
  ;({x,z}=limitToWorld({x:boundX(x),z:boundZ(z)},margin))
  const roofs=mode==='roof'?nearbyRoofs(arena,x,z):null
  const high=mode==='air'
  const land=landAt(x,z)
  const crossing=!land&&crossingAt(x,z)
  const bridge=crossing&&(arena.bridges??arena.city.bridges)?.find(b=>b.k===crossing.k)
  const overDeck=mode==='street'&&bridge&&bridge.surfaceAt(vec(x,0,z),.43)!=null
  let best=null, bestCost=Infinity
  const sample=(tx,tz,roof)=>{
    tx=boundX(tx);tz=boundZ(tz)
    if(!inWorld(tx,tz,margin*.5))return
    const cost=(tx-x)**2+(tz-z)**2
    if(cost>=bestCost)return
    if(roof&&(Math.abs(tx-roof.x)>roof.w*.5-.8||Math.abs(tz-roof.z)>roof.d*.5-.8))return
    if(mode==='street'){
      if(land&&landAt(tx,tz,.45)!==land)return
      if(crossing&&(!overDeck||crossingAt(tx,tz)!==crossing))return
      // Nobody stands on a cliff. Asking the land costs less than asking the solver.
      if(land===NATURE&&normalAt(tx,tz,slope).y<CLIFF)return
      if(land&&arena.city.towers.some(b=>b.rows[0]&&Math.abs(tx-b.x)<b.w*.5+1&&Math.abs(tz-b.z)<b.d*.5+1))return
    }
    const base=baseAt(tx,tz),terrain=mode==='street'&&land?heightOf(arena,tx,tz):null
    const from=vec(tx,base+(mode==='street'?3.3:252),tz)
    const hit=arena.physics.ray(from,down,from.y-base+1-Math.min(0,(terrain??base)-base),null,true)
    if(!high&&(!hit||hit.normal?.y<.8||inCountry(tx,tz)&&lakeAt(tx,tz)>hit.p.y+WADE))return
    if(mode==='street'&&(crossing?!deckSupport(hit)||hit.obj.bridge!==bridge:!footing(arena,hit,tx,tz)))return
    if(mode==='roof'&&(roof?hit.obj!==roof||Math.abs(hit.p.y-roof.top)>.17||hit.roof:!platform(hit,tx,tz)))return
    // Open water intentionally has no collision floor.
    const floor=(hit?.p.y??base)+standingEye+(high?0:lean(hit,tx,tz))
    const y=high?Math.max(base+clamp(height,4,230),floor+1.2):floor
    if(y>base+231)return
    const p=vec(tx,y,tz)
    if(!canStand(arena,p))return
    bestCost=cost
    best={p,mode,requested:mode,deck:!!overDeck,adjusted:cost>.04||high&&Math.abs(y-base-height)>.1}
    if(terrain!=null&&!inCountry(tx,tz)&&hit.p.y<-.12)best.craterDepth=-hit.p.y
    if(mode==='street'&&land&&cost>4)best.yaw=Math.atan2(tx-x,tz-z)
  }
  // Whatever stands right under the point comes before the houses around it.
  if(roofs&&roofs[0]?.d!==0)sample(x,z)
  if(best)return best
  if(roofs){
    for(const site of roofs){
      const {b}=site
      sample(site.x,site.z,b)
      // Check the whole deck, including the opposite end of a long roof.
      // A blocked row house can share its block with a second clear one.
      if(!best)for(const t of b.rows.at(-1).tiles||[]){
        if(!t.alive)continue
        sample(t.p.x,t.p.z,b)
        for(const sx of [-1,1])for(const sz of [-1,1])sample(t.p.x+sx*b.dx*.25,t.p.z+sz*b.dz*.25,b)
      }
      if(best)break
    }
  }else sample(x,z)
  if(!best&&mode==='street'&&land){
    for(const {p,s,elevated} of arena.ruins??[]){
      if(elevated)continue
      if(Math.abs(x-p.x)>s.x*.5+1||Math.abs(z-p.z)>s.z*.5+1)continue
      for(const side of [-1,1]){
        sample(p.x+side*(s.x*.5+1.35),z)
        sample(x,p.z+side*(s.z*.5+1.35))
      }
    }
    // Project a selection inside a building to its nearest sidewalk first.
    for(const b of arena.city.towers){
      if(!b.rows.length||Math.abs(x-b.x)>b.w*.5+1.2||Math.abs(z-b.z)>b.d*.5+1.2)continue
      for(const side of [-1,1]){
        sample(b.x+side*(b.w*.5+1.64),z)
        sample(x,b.z+side*(b.d*.5+1.64))
      }
    }
  }
  // The yards on the new shores can fill more than a block, so the last rings
  // there are further apart. A pier over the water is found from close by.
  const attempts=high?4:mode!=='street'?0:land?(land===NATURE||quarterAt(x,z)?.area?32:23):!crossing||overDeck?5:0
  for(let i=1;i<=attempts&&!best;i++){
    const r=high?i*.64:i<=23?i:23+(i-23)*3
    for(let n=0;n<12;n++)sample(x+Math.cos(n*Math.PI/6)*r,z+Math.sin(n*Math.PI/6)*r)
  }
  if(best)return best
  // A city with no remaining towers or a fully obstructed block can still
  // be reached in flight. Never respawn inside a solid object.
  if(!high){
    const air=destination(arena,x,z,'air',Math.max(14,(roofs?.[0]?.b.top??0)+5))
    if(air){
      air.adjusted=true
      air.requested=mode
      if(!land&&!crossing)air.reason='Open water'
      if(crossing&&mode==='street')air.reason='Deck unavailable'
    }
    return air
  }
  return null
}

export function relocate(arena,player,target){
  if(!target||!inWorld(target.p.x,target.p.z,1)||!canStand(arena,target.p))return false
  if(target.mode!=='air'){
    const hit=arena.physics.ray(target.p,down,1.9,null,true)
    if(!hit||hit.normal?.y<.8||Math.abs(target.p.y-hit.p.y-standingEye-lean(hit,target.p.x,target.p.z))>.12)return false
    if(target.deck){
      if(!deckSupport(hit))return false
    }else if(target.mode==='roof'){
      if(!platform(hit,target.p.x,target.p.z)&&(hit.obj.kind!=='tower'||hit.roof||Math.abs(hit.p.y-hit.obj.top)>.17))return false
    }else{
      if(!footing(arena,hit,target.p.x,target.p.z))return false
    }
  }
  player.dismount?.(arena)
  // What is in the hand stays behind. The grip would drag it through every wall on the way.
  if(arena.held){
    arena.physics.hold(arena.held,false)
    arena.held.body.enableCcd(false)
    arena.held=null
  }
  arena.indoors?.ride.reset()
  player.eye.copy(target.p)
  player.velocity.set(0,0,0)
  player.tether=null
  player.flying=target.mode==='air'
  player.gliding=false
  player.grounded=!player.flying
  player.vanished=false
  player.arrival=1.5
  player.waterRescue=0
  player.waterGuard=false
  player.liftSample=null
  player.dx=player.dy=0
  if(Number.isFinite(target.yaw))player.yaw=target.yaw
  player.pitch=player.flying?-.32:target.mode==='roof'?-.18:0
  player.orient()
  arena.emit('arrival',player.eye.clone(),3)
  return true
}
