import R from '@dimforge/rapier3d-simd-compat'
import {clamp,vec,ID,EDGE,PITCH} from './common.js'
import {CENTRAL,NORTH,WEST_PAD,EAST_PAD,WORLD,inWorld,landAt,mainGrid,northGrid} from './world.js'
import {roads,end,deck} from './harbor.js'

const down=vec(0,-1,0)
const margin=1.6
const standingEye=1.735
const boundX=x=>clamp(x,WORLD.left+margin,WORLD.right-margin)
const boundZ=z=>clamp(z,WORLD.top+margin,WORLD.bottom-margin)
// Feet clear the paving by 3 cm. The overlap test is only accurate to about
// a centimetre against a ground slab half a kilometre wide.
const capsule=new R.Capsule(.53,.38)
const column=(x,grid)=>clamp(Math.floor(x/PITCH),grid.left,grid.right-1)-grid.left
const row=(z,grid)=>clamp(Math.floor(z/PITCH),grid.top,grid.bottom-(grid===northGrid?0:1))-grid.top
const middle=(EDGE+end)*.5
export const crossings=[
  {k:1,name:'West Harbor Bridge',x:-middle,z:-roads[1]},
  {k:0,name:'Northbank Bridge',x:roads[0],z:-middle},
  {k:3,name:'East Harbor Bridge',x:middle,z:roads[3]}
]

export function crossingAt(x,z,extra=0){
  for(const a of crossings){
    const across=a.k?z-a.z:x-a.x
    const along=a.k?Math.abs(x-a.x):Math.abs(z-a.z)
    if(Math.abs(across)<=deck[0]*.5+extra&&along<=deck[2]*.5+extra)return a
  }
}

export function blockName(x,z){
  const land=landAt(x,z)
  if(land===WEST_PAD||land===EAST_PAD)return {block:land===WEST_PAD?'West':'East',zone:'Harbor Landing'}
  if(!land){
    const crossing=crossingAt(x,z)
    return crossing?{block:'Span',zone:crossing.name}:{block:'Air',zone:'Open water'}
  }
  const grid=land===NORTH?northGrid:mainGrid
  const i=column(x,grid),j=row(z,grid)
  const block=String.fromCharCode(65+i)+(j+1)
  if(land===NORTH)return {block:'N-'+block,zone:z>=northGrid.bottom*PITCH?'Northbank Quay':'Northbank'}
  const zone=(i===7&&(j===3||j===4))?'Quay Gardens':j===7?'South Quay':i===0?'West Pier':
    j<=1?'Crown Heights':i>=6?'East Market':j>=5?'Harbor Row':i<3?'Foundry Hill':'Financial District'
  return {block,zone}
}

export function canStand(arena,eye){
  const physics=arena.physics
  physics.guides?.near(eye,2)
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
      if(candidate.y<4||candidate.y>231||!inWorld(candidate.x,candidate.z,margin))continue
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

function nearbyRoofs(arena,x,z){
  const roofs=[]
  const land=landAt(x,z)
  if(land!==CENTRAL&&land!==NORTH)return roofs
  const grid=land===NORTH?northGrid:mainGrid
  const i=column(x,grid),j=row(z,grid)
  for(const b of arena.city.towers){
    if(!b.rows.length||landAt(b.x,b.z)!==land||column(b.x,grid)!==i||row(b.z,grid)!==j)continue
    const px=clamp(x,b.x-b.w*.5+1.25,b.x+b.w*.5-1.25)
    const pz=clamp(z,b.z-b.d*.5+1.25,b.z+b.d*.5-1.25)
    roofs.push({x:px,z:pz,b,d:(px-x)**2+(pz-z)**2})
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
function streetSupport(hit,height){
  if(hit.obj.kind!=='ground'||hit.p.y>.93)return false
  return height==null?hit.p.y>=-.12:Math.abs(hit.p.y-height)<.12
}

// Probe actual scene geometry again when the player confirms the jump.
// An intact roof can become a hole, a bridge or a debris pile while aiming.
export function destination(arena,x,z,mode='air',height=72){
  x=boundX(x); z=boundZ(z)
  const roofs=mode==='roof'?nearbyRoofs(arena,x,z):null
  const high=mode==='air'
  const land=landAt(x,z)
  const crossing=!land&&crossingAt(x,z)
  const bridge=crossing&&(arena.bridges??arena.city.bridges)?.find(b=>b.k===crossing.k)
  const overDeck=mode==='street'&&bridge&&bridge.surfaceAt(vec(x,0,z),.43)!=null
  let best=null, bestCost=Infinity
  const sample=(tx,tz,roof)=>{
    tx=boundX(tx);tz=boundZ(tz)
    const cost=(tx-x)**2+(tz-z)**2
    if(cost>=bestCost)return
    if(roof&&(Math.abs(tx-roof.x)>roof.w*.5-.8||Math.abs(tz-roof.z)>roof.d*.5-.8))return
    if(mode==='street'){
      if(land&&landAt(tx,tz,.45)!==land)return
      if(!land&&(!overDeck||crossingAt(tx,tz)!==crossing))return
      if(land&&arena.city.towers.some(b=>b.rows[0]&&Math.abs(tx-b.x)<b.w*.5+1&&Math.abs(tz-b.z)<b.d*.5+1))return
    }
    const terrain=mode==='street'&&land?arena.craters?.heightAt(tx,tz):null
    const from=vec(tx,mode==='street'?3.3:252,tz)
    const hit=arena.physics.ray(from,down,from.y+1-Math.min(0,terrain??0),null,true)
    if(!high&&(!hit||hit.normal?.y<.8))return
    if(mode==='street'&&(land?!streetSupport(hit,terrain):
        !deckSupport(hit)||hit.obj.bridge!==bridge))return
    if(roof&&(hit.obj!==roof||Math.abs(hit.p.y-roof.top)>.17||hit.roof))return
    // Open water intentionally has no collision floor.
    const floor=(hit?.p.y??0)+standingEye
    const y=high?Math.max(clamp(height,4,230),floor+1.2):floor
    if(y>231)return
    const p=vec(tx,y,tz)
    if(!canStand(arena,p))return
    bestCost=cost
    best={p,mode,requested:mode,deck:!!overDeck,adjusted:cost>.04||high&&Math.abs(y-height)>.1}
    if(terrain!=null&&hit.p.y<-.12)best.craterDepth=-hit.p.y
    if(mode==='street'&&land&&cost>4)best.yaw=Math.atan2(tx-x,tz-z)
  }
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
  const attempts=high?4:mode==='street'?(land?23:overDeck?5:0):0
  for(let i=1;i<=attempts&&!best;i++){
    const r=i*(high?.64:1)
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
    if(!hit||hit.normal?.y<.8||Math.abs(target.p.y-hit.p.y-standingEye)>.12)return false
    if(target.deck){
      if(!deckSupport(hit))return false
    }else if(target.mode==='roof'){
      if(hit.obj.kind!=='tower'||hit.roof||Math.abs(hit.p.y-hit.obj.top)>.17)return false
    }else{
      const {x,z}=target.p
      if(!landAt(x,z)||!streetSupport(hit,arena.craters?.heightAt(x,z)))return false
    }
  }
  player.dismount?.(arena)
  arena.indoors?.ride.reset()
  player.eye.copy(target.p)
  player.velocity.set(0,0,0)
  player.tether=null
  player.flying=target.mode==='air'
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
