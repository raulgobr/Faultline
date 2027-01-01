import {ID,MAT,UP,clamp,part,quat,rot,vec,toVec} from './common.js'
import {WATER} from './world.js'
import {tower} from './harbor.js'
import {unit,buildPier,buildDeck,tornGirder,updateBridgePose} from './bridge-model.js'
import {sever,moveStay,swingStays} from './bridge-stays.js'
import {blockedPanel,deckSupports} from './bridge-paths.js'
import {crossings} from './navigation.js'

const waterNormal=vec(),boxNormal=vec(),waterInverse=quat(),contactCorner=vec()
export function bridgeChips(a,u,p,n,count){
  if(p.y<WATER)return
  let face=0
  if(u.role==='pier'){
    // The impact direction points into the support. Eject chips from
    // the struck face, clear of the stump and the piece just released.
    const local=p.clone().sub(u.p).applyQuaternion(u.q.clone().invert())
    const axis=Math.abs(local.x)/u.s.x>=Math.abs(local.z)/u.s.z?'x':'z'
    n=vec()
    n[axis]=Math.sign(local[axis])||u.sign
    n.applyQuaternion(u.q)
    face=u.s[axis]*.5
  }
  for(let i=0;i<count;i++){
    const w=a.range(.31,1.56),h=a.range(.16,.56),d=a.range(.41,1.17)
    const stone=part(0,0,0,w,h,d,i%2?0x958d83:0x787777,MAT.WALL,ID,i%2?'slabA':'slabB')
    const v=a.scatter(3.2).addScaledVector(n,a.range(1,4))
    v.y+=1.3
    if(face&&v.dot(n)<0)v.addScaledVector(n,-2*v.dot(n))
    const pos=p.clone().addScaledVector(v,.16)
    if(face){
      const clearance=face+stone.s.length()*.5+.025
      const distance=pos.dot(n)-u.p.dot(n)
      if(distance<clearance)pos.addScaledVector(n,clearance-distance)
    }
    a.addRubble({kind:'rubble',active:true,rubble:true,crushed:true,p:pos,q:u.q.clone(),
      parts:[stone],s:stone.s,breakUntil:a.time+.21,originTower:u.bridge},v)
  }
}

function disappear(a,u){
  a.physics.remove(u)
  u.visible=u.active=false
  u.bridge.drops.delete(u)
}

// Detached spans use the real solver. The bridge keeps its own small body
// budget, independent of the loose masonry limit in a city-wide collapse.
function drop(a,u,v,spin){
  const b=u.bridge
  a.physics.remove(u)
  u.standing=false
  u.condition=0
  if(!u.hulls.length){u.visible=false;return}
  if(b.drops.size>=32){
    const old=[...b.drops].sort((x,y)=>x.p.y-y.p.y)[0]
    disappear(a,old)
  }
  u.active=true
  u.released=a.time
  const body=a.physics.attach(u)
  body.setLinvel(v,true)
  body.setAngvel(spin,true)
  body.setAngularDamping(.27)
  b.drops.add(u)
  b.revision++
}

export function releaseBrace(a,u,sign){
  if(!u.standing)return
  // Shatter the midspan joint as well as both sockets. A single rigid
  // crossbeam can wedge between a moving shaft and the intact leg.
  const b=u.bridge
  disappear(a,u)
  u.standing=false
  u.condition=0
  for(const side of [-1,1]){
    const size=vec(5.96,u.s.y,u.s.z)
    const half=unit(b,'brace',side*3.43,u.rest.y,u.pylon.z,size,u.mass*.5)
    half.hulls=[{p:vec(),s:size,q:ID}]
    half.local=[part(0,0,0,6.42,size.y,size.z,u.local[0].color,MAT.CONCRETE)]
    for(const edge of [-1,1]){
      half.local.push(part(edge*3.07,0,0,.44,size.y*.97,size.z*.96,0x948c80,MAT.WALL,rot(.035),'rock'))
    }
    updateBridgePose(half)
    const v=vec(-side*.48,-2.9,side*sign*1.6).applyQuaternion(b.q)
    const spin=vec(.16,sign*.59,side*1.02).applyQuaternion(b.q)
    drop(a,half,v,spin)
  }
  a.emit('creak',u.p.clone(),4,UP)
  b.dirty=true
}

// A notch releases the upper shaft, leaving the pier below the cut intact.
// The rotating shaft breaks into short structural members once the hinge
// loses purchase. A second shot can cut the remaining stump independently.
export function breakPier(a,u,cell,p,dir){
  if(!cell?.alive)return
  const b=u.bridge,old=u.top
  const low=u.rest.y+cell.at.y-cell.s.y*.5
  // Keep the remaining part of a damaged height band. The lower lip
  // of the cut is both the collision surface and the hinge elevation.
  const footing=u.pylon.footing,cap=footing.p.y+footing.s.y*.5
  const cut=Math.min(p.y-.10,old-.85)
  const base=footing.standing&&cut>Math.max(low,cap)+.15?cut:low
  for(const c of u.cells)if(c.at.y>=cell.at.y)c.alive=false
  if(base>low){
    cell.alive=true
    cell.health=(base-low)/cell.s.y
    cell.s.y=base-low
    cell.at.y=low+cell.s.y*.5-u.rest.y
    cell.marks.length=0
  }
  u.top=base
  u.condition=(base+3)/54
  buildPier(u)
  a.physics.mountBridge(u)
  if(!u.hulls.length)u.visible=u.standing=false
  for(const stay of b.stays)if(stay.leg===u&&stay.top.y>base)sever(a,stay,stay.top)
  for(const beam of u.pylon.braces)if(beam.rest.y>base)releaseBrace(a,beam,u.sign)
  const direction=dir.clone().setY(0)
  if(direction.lengthSq()<.01)direction.set(-u.sign*.41,0,1).applyQuaternion(b.q)
  direction.normalize()
  // If the stump is completely gone, start free pieces above any
  // surviving footing, clear of the concrete embedded in the cap.
  const bottom=footing.standing?Math.max(base,cap):base
  const length=old-bottom
  if(length>.7){
    const shaft=unit(b,'pier',u.sign*8,bottom+length*.5,u.pylon.z,vec(tower[0],length,tower[2]),length*16.5)
    // Pivot on the compression edge (a corner for an oblique hit).
    // Turning about the centre would push one edge down into the stump.
    const local=direction.clone().applyQuaternion(b.q.clone().invert())
    const edge=(x,size)=>Math.abs(x)<1e-6?0:Math.sign(x)*size*.5
    const foot=vec(edge(local.x,tower[0]),0,edge(local.z,tower[2]))
    shaft.pivot=shaft.p.clone().setY(bottom).add(foot.clone().applyQuaternion(b.q))
    shaft.arm=foot.negate().setY(length*.5)
    shaft.support=u
    shaft.axis=vec().crossVectors(UP,direction)
    shaft.local=[part(0,0,0,tower[0],length,tower[2],0xc6c1b6,MAT.CONCRETE)]
    for(let i=5;i<length-1;i+=6)shaft.local.push(part(0,i-length*.5,0,2.4,.15,3.64,0x948e88,MAT.WALL))
    if(old===51){
      shaft.cap=true
      shaft.local.push(part(0,length*.5+.25,0,2.74,.5,4.1,0x717e80,MAT.METAL))
      shaft.local.push(part(0,length*.5+.75,0,.64,.56,.64,0xff4930,MAT.GLOW,ID,'drum'))
    }
    shaft.hulls=[{p:vec(),s:shaft.s,q:ID}]
    shaft.standing=false
    shaft.angle=0
    shaft.spin=clamp(7/length,.21,.65)
    shaft.age=0
    updateBridgePose(shaft)
    // Thin slices of a previously severed stump have no lever to tip.
    // Let their real mass carry the load of any shaft already above.
    if(u.standing&&footing.standing&&length>tower[0]){
      a.physics.attach(shaft,true)
      b.tip.add(shaft)
    }else{
      shaft.spin=0
      releaseShaft(a,shaft)
    }
  }
  b.dirty=true
  b.revision++
  a.emit('creak',p.clone(),7,direction)
  a.emit('dust',p.clone(),5,UP)
  bridgeChips(a,u,p,direction,3)
}

function tipPier(a,s,dt){
  const b=s.bridge,h=s.s.y
  // Another strike may remove the hinge before the shaft has tipped.
  if(!s.support.standing||s.support.top<s.pivot.y||!s.support.pylon.footing.standing){
    return releaseShaft(a,s)
  }
  s.age+=dt
  s.spin+=dt*14.715*Math.sin(s.angle)/h
  // A scripted hinge has infinite mass to the contact solver. Feed a
  // brace's resistance back into that hinge before it can squeeze the
  // brace against the other tower leg and store a separation impulse.
  const narrow=a.physics.scene.narrowPhase
  narrow.contactPairsWith(s.collider.handle,id=>{
    const other=a.physics.targets.get(id)
    if(other?.bridge!==b||other.role!=='brace'||!other.active)return
    narrow.contactPair(s.collider.handle,id,a.physics.scene.bodies,m=>{
      if(m.numSolverContacts())s.spin*=.15
    })
  })
  s.angle+=s.spin*dt
  s.q.setFromAxisAngle(s.axis,s.angle).multiply(b.q)
  s.p.copy(s.arm).applyQuaternion(s.q).add(s.pivot)
  updateBridgePose(s)
  s.body.setNextKinematicTranslation(s.p)
  s.body.setNextKinematicRotation(s.q)
  if(s.angle>=.24||s.age>=.84)releaseShaft(a,s)
}

function releaseShaft(a,s){
  const b=s.bridge,h=s.s.y
  a.physics.remove(s)
  b.tip.delete(s)
  s.visible=false
  const count=Math.ceil(h/12),length=h/count
  const omega=s.axis.clone().multiplyScalar(s.spin)
  for(let i=0;i<count;i++){
    const size=vec(tower[0],length-.05,tower[2])
    const chunk=unit(b,'pier',0,0,0,size,length*16.5)
    chunk.p.copy(s.arm).setY(length*(i+.5)).applyQuaternion(s.q).add(s.pivot)
    chunk.q.copy(s.q)
    chunk.local=[part(0,0,0,size.x,size.y,size.z,0xc6c1b6,MAT.CONCRETE)]
    if(s.cap&&i===count-1){
      chunk.local.push(part(0,size.y*.5+.25,0,2.74,.5,4.1,0x717e80,MAT.METAL))
      chunk.local.push(part(0,size.y*.5+.75,0,.64,.56,.64,0xff4930,MAT.GLOW,ID,'drum'))
    }
    for(const sign of [-1,1]){
      chunk.local.push(part(0,sign*size.y*.48,0,2.41,.63,3.67,0x948c80,MAT.WALL,ID,'rock'))
      chunk.local.push(part(.7,sign*size.y*.5,-1.19,.085,1.35,.085,0x714939,MAT.METAL,rot(.12),'rod'))
    }
    chunk.hulls=[{p:vec(),s:size,q:ID}]
    updateBridgePose(chunk)
    const v=vec().crossVectors(omega,chunk.p.clone().sub(s.pivot))
    drop(a,chunk,v,omega.clone().multiplyScalar(1+i*.11))
  }
  a.emit('dust',s.pivot.clone(),4,UP)
}

// Police, army and traffic have to go round from now on. That is worth a word.
function tell(a,b,u){
  const open=(a.bridges??[]).filter(o=>o.roadOpen).length,name=crossings.find(c=>c.k===b.k)?.name
  if(name)a.emit('notice',u.p.clone(),1,null,{text:name+' is cut',tone:'info',
    sub:open>1?`Police and army use the other ${open}`:open?'One bridge is left for police and army':'No bridge is left: the army lands by boat'})
}
function checkLanes(a,b){
  if(!b.roadOpen)return
  const u=blockedPanel(b)
  if(!u)return
  b.roadOpen=false
  if(!a.unpaid&&!b.unpaid){
    a.score.destroy(b)
    a.award(u.p,3600,'structure')
  }
  tell(a,b,u)
}

function supported(u,k){
  if(!u.standing)return false
  if(u.index===0||u.index===u.bridge.deck.length-1)return true
  return u.pylon?u.pylon.footing.standing:u.stays[k].standing
}

// Approximate bending influence between consecutive surviving sockets.
// A lone cut can redistribute its load. A run of missing anchors or a free
// edge creates a much larger lever and propagates failure through the gap.
function bending(u,k){
  if(supported(u,k))return 0
  const distances=[]
  for(const dir of [-1,1]){
    let d=1
    for(;d<=4;d++){
      const next=u.bridge.deck[u.index+dir*d]
      if(!next?.standing){d=5;break}
      if(supported(next,k))break
    }
    distances.push(d)
  }
  return distances[0]*distances[1]
}

function deckPitch(u){
  const deck=u.bridge.deck
  const around=i=>deck[i]?.standing?deck[i].sag:u.sag
  return clamp((around(u.index-1)-around(u.index+1))/(u.s.z*2),-.14,.14)
}

export function supports(a,b){
  b.dirty=false
  deckSupports(b)
  for(const u of b.deck){
    if(!u.standing||!u.detachedMask||!u.attachedMask)continue
    // Part of the panel still has a load path. Transfer only the
    // isolated pieces to rigid bodies, keeping the other lanes usable.
    const loose=u.cells.filter((c,i)=>u.detachedMask&(1<<i))
    for(const c of loose){
      c.alive=false
      c.health=0
    }
    u.condition=u.cells.reduce((sum,c)=>sum+c.health,0)/8
    buildDeck(u)
    a.physics.mountBridge(u)
    dropIslands(a,u,loose)
    u.detachedMask=0
  }
  checkLanes(a,b)
  for(const u of b.deck){
    if(!u.standing)continue
    const left=bending(u,0),right=bending(u,1)
    const load=(left+right)*.5
    const fail=!u.attachedMask||!u.passMask||u.condition<.32||load>2.65*u.condition
    if(fail&&!u.failure){
      const distance=Math.abs(u.index-(b.source??u.index))
      u.failure={start:a.time,delay:.47+.087*Math.min(12,distance)+.043*(u.index%3)}
      if(!(b.nextStrain>a.time)){
        a.emit('creak',u.p.clone(),5,UP)
        b.nextStrain=a.time+.18
      }
    }
    const sag=clamp(load*.237+(1-u.condition)*.31,0,.85)
    const roll=clamp((left-right)*.023,-.102,.102)
    if(sag!==u.targetSag||roll!==u.targetRoll||u.failure){
      u.targetSag=sag
      u.targetRoll=roll
      if(sag||roll||u.failure||u.sag||u.roll)b.moving.add(u)
    }else if((u.sag||u.roll||u.pitch)&&Math.abs(deckPitch(u)-(u.pitch||0))>.0008){
      // A bearing can lose a neighbour long after settling. Refresh the
      // pitch even when its own target deflection has not changed.
      b.moving.add(u)
    }
  }
}

// A hole across both rows can split the left and right girders. Give
// each connected remnant its own inertia instead of joining it through
// the missing road. Joint concrete consumed by the crush leaves room for
// the freed panel to rotate clear of its neighbours.
function dropIslands(a,u,cells=u.cells.filter(c=>c.alive)){
  const left=new Set(cells)
  if(!left.size)for(const sign of [-1,1]){
    const beam=unit(u.bridge,'brace',0,0,0,vec(.83,1.15,u.s.z*.88),9.2)
    beam.p.set(6.66*sign,-1.11,0).applyQuaternion(u.q).add(u.p)
    beam.q.copy(u.q)
    beam.fragment=true
    beam.local=tornGirder(sign,beam.s.z)
    beam.hulls=[{p:vec(),s:beam.s,q:ID}]
    updateBridgePose(beam)
    drop(a,beam,vec(0,-3.3),vec(.82*sign,.13,.21).applyQuaternion(u.q))
  }
  while(left.size){
    const first=left.values().next().value
    const group=new Set([first])
    left.delete(first)
    for(const c of group){
      for(const other of left){
        // Mid-channel sockets are farther apart. Compare grid steps
        // instead of metres so an intact extra-long bay stays connected.
        const across=Math.abs(other.at.x-c.at.x)/c.s.x
        const along=Math.abs(other.at.z-c.at.z)/c.s.z
        if(across+along>1.001)continue
        group.add(other)
        left.delete(other)
      }
    }
    const min=vec(Infinity,0,Infinity),max=vec(-Infinity,0,-Infinity)
    for(const c of group){min.min(c.at);max.max(c.at)}
    const center=min.clone().lerp(max,.5)
    const size=max.sub(min).add(first.s)
    const chunk=unit(u.bridge,'deck',0,0,0,size,18*u.s.z*group.size/8)
    chunk.p.copy(center).applyQuaternion(u.q).add(u.p)
    chunk.q.copy(u.q)
    chunk.fragment=true
    const cells=u.cells.map(c=>({...c,alive:group.has(c),p:vec()}))
    const remnant={...u,cells}
    buildDeck(remnant)
    const shorten=(h,r)=>{
      const p=h.p.clone().sub(center),s=h.s.clone()
      p.z*=r
      if(s.z>.6)s.z*=r
      return {...h,p,s}
    }
    chunk.local=remnant.local.map(t=>shorten(t,.92))
    chunk.hulls=remnant.hulls.map(t=>shorten(t,.84))
    updateBridgePose(chunk)
    const sign=Math.sign(center.x)||1
    const v=vec(-.23*sign,-Math.max(1.7,u.rate),-.19).applyQuaternion(u.bridge.q)
    const spin=vec(u.index%2?.37:-.37,.024,clamp(u.roll*6+.53*sign,-.87,.87)).applyQuaternion(u.bridge.q)
    drop(a,chunk,v,spin)
  }
}

// A pier cap carries a thin road surface. Break that topping along its
// lane seams, leaving clearance for the columns and for each neighbouring
// piece. The pieces settle on the cap and can fall if it breaks later.
function dropTopping(a,u,base){
  const top=base.rest.y+base.s.y*.5
  const depth=u.rest.y+u.s.y*.5-top-.015
  // The column plinths stop 6.075 m either side of the centre line.
  const left=u.pylon.legs[0].standing?-6.035:-u.s.x*.5
  const right=u.pylon.legs[1].standing?6.035:u.s.x*.5
  for(const c of u.cells){
    if(!c.alive)continue
    const min=Math.max(left,c.at.x-c.s.x*.5)+.035
    const max=Math.min(right,c.at.x+c.s.x*.5)-.035
    const size=vec(max-min,depth,c.s.z-.09)
    const tile=unit(u.bridge,'deck',0,0,0,size,size.x*size.y*size.z*2.35)
    tile.p.set((min+max)*.5,(u.s.y-depth)*.5-.002,c.at.z).applyQuaternion(u.q).add(u.p)
    tile.q.copy(u.q)
    tile.fragment=true
    tile.hulls=[{p:vec(),s:size,q:ID}]
    tile.local=[
      part(0,-.06,0,size.x,depth-.12,size.z,0x797b7c,MAT.CONCRETE),
      part(0,(depth-.12)*.5,0,size.x,.12,size.z,0x454a4e,MAT.WALL,ID,'box',18)
    ]
    updateBridgePose(tile)
    drop(a,tile,vec(0,-Math.max(.18,u.rate)),vec())
  }
}

function releaseDeck(a,u){
  const b=u.bridge
  b.moving.delete(u)
  for(const anchor of u.stays)if(anchor?.standing)sever(a,anchor,u.p)
  b.dirty=true
  disappear(a,u)
  u.standing=false
  u.condition=0
  const p=u.p.clone()
  if(u.pylon){
    dropTopping(a,u,u.pylon.footing)
    p.addScaledVector(u.normal,u.s.y*.5)
  }else dropIslands(a,u)
  a.emit('impact',p.clone(),5.3,UP)
  a.emit('dust',p.clone(),4.3,UP)
  bridgeChips(a,u,p,UP,2)
}

function flex(a,u,dt){
  const b=u.bridge
  const t=u.failure?(a.time-u.failure.start)/u.failure.delay:0
  if(u.pylon?.footing.standing){
    // Solid bearing directly under the road. It can fracture in place,
    // but cannot follow a swinging neighbour into the concrete below.
    if(t>=1)releaseDeck(a,u)
    else if(!u.failure)b.moving.delete(u)
    return
  }
  const sag=u.targetSag+1.35*t*t
  u.rate+=((sag-u.sag)*72-u.rate*13)*dt
  u.sag+=u.rate*dt
  u.roll+=(u.targetRoll-u.roll)*Math.min(1,dt*7)
  const pitch=deckPitch(u)
  // When a neighbour falls away, the bearing relaxes over time. Snapping
  // the pitch to a new slope in one tick can bat cars into the air even
  // though the centre of the supported deck is nearly stationary.
  const previous=u.pitch||0
  u.pitch=previous+clamp((pitch-previous)*Math.min(1,dt*10),-.39*dt,.39*dt)
  if(!u.body&&u.hulls.length){
    a.physics.remove(u)
    a.physics.attach(u,true)
  }
  u.p.y=u.rest.y-u.sag
  u.q.copy(b.q).multiply(rot(u.pitch,0,u.roll))
  updateBridgePose(u)
  if(u.body){
    u.body.setNextKinematicTranslation(u.p)
    u.body.setNextKinematicRotation(u.q)
  }
  for(const stay of u.stays)moveStay(a,stay)
  if(t>=1)releaseDeck(a,u)
  else if(!u.failure&&Math.abs(u.sag-sag)+Math.abs(u.rate)+Math.abs(u.roll-u.targetRoll)+Math.abs(pitch-u.pitch)<.0008){
    b.moving.delete(u)
    a.physics.mountBridge(u)
    for(const stay of u.stays)if(stay?.standing)a.physics.mountBridge(stay)
  }
}

export function advanceBridges(a,dt){
  for(const b of a.bridges){
    if(b.dirty)supports(a,b)
    if(!(b.moving.size||b.loose.size||b.tip.size||b.drops.size))continue
    let changing=!!(b.tip.size||b.loose.size||b.moving.size)
    for(const s of b.tip)tipPier(a,s,dt)
    for(const u of b.moving)flex(a,u,dt)
    if(b.dirty)supports(a,b)
    if(b.loose.size)swingStays(b,dt,a)
    for(const u of b.drops){
      if(u.body.isSleeping()){
        u.beforeV=u.beforeW=null
        continue
      }
      changing=true
      u.beforeV=u.body.linvel()
      u.beforeW=u.body.angvel()
    }
    if(changing)b.revision++
  }
}

export function settleBridges(a,dt){
  for(const b of a.bridges)for(const u of b.drops){
    if(!u.beforeV){
      if(u.body.isSleeping())continue
      b.revision++
    }
    a.physics.read(u)
    updateBridgePose(u)
    // The girders hang below the roadway and the rails can be the last
    // part above water. Test the same boxes as the contact solver uses.
    const n=waterNormal.copy(UP).applyQuaternion(waterInverse.copy(u.q).invert())
    let low=Infinity,high=-Infinity,wet=0,total=0
    for(const h of u.hulls){
      const axis=boxNormal.copy(n).applyQuaternion(waterInverse.copy(h.q).invert())
      const {x,y,z}=h.s
      const half=.5*(x*Math.abs(axis.x)+y*Math.abs(axis.y)+z*Math.abs(axis.z))
      const center=u.p.y+n.dot(h.p),bottom=center-half
      if(bottom<low){
        low=bottom
        if(!u.splashed&&low<WATER){
          contactCorner.set(-Math.sign(axis.x)*x*.5,-Math.sign(axis.y)*y*.5,-Math.sign(axis.z)*z*.5)
            .applyQuaternion(h.q).add(h.p)
        }
      }
      high=Math.max(high,center+half)
      const volume=x*y*z
      total+=volume
      wet+=volume*clamp((WATER-bottom)/(2*half),0,1)
    }
    if(low>=WATER)continue
    if(!u.splashed){
      u.splashed=true
      const p=contactCorner.clone().applyQuaternion(u.q).add(u.p).setY(WATER)
      const size=clamp(Math.cbrt(u.mass)*1.6,2,11)
      a.emit('splash',p,size,UP)
    }
    if(high<WATER-.78){disappear(a,u);continue}
    // A slender rail displaces less water than the slab following it.
    // Approximate each box's submerged fraction along the vertical.
    const v=toVec(u.body.linvel())
    const drag=wet/total*dt*.38
    u.body.setLinvel(v.multiplyScalar(1/(1+drag*v.length())),false)
    u.body.setAngvel(toVec(u.body.angvel()).multiplyScalar(1-drag*1.6),false)
  }
}
