import {ID,MAT as M,TAU,part,placed,rot,vec} from '../common.js'
import {bare,doors,trimming,windows} from './oldtown-houses.js'
import {moor} from './highmoor-models.js'

// The grand hotel over the square: a block of six storeys between two wings of
// five. To the physics these are three towers like any other, with rooms and
// stairs. Every bay carries its own piece of the roof, its balcony and its part
// of the veranda, and each corner its storey of the turret.
const BAY=5.2,FACE=.18,CUT=1.35         // the roof leans back by CUT over its height
const OCHRE=0xe9cb8c,ROSE=0xe6b999,TRIM=0xf4eddd,SLATE=0x5d5f5e,SHUTTER=0x35624a,LEAD=0x6d8a80
// Paint of a turret or a gable beside the plaster of the panes, which is paler.
const PALE={[OCHRE]:0xeccf90,[ROSE]:0xebbf9e}
const DOOR=0x5a3422,quarter=TAU/4
const onWall=(name,color,more={})=>{
  const {x=0,y=0,z=FACE,...rest}=more
  return moor(name,color,M.PLAIN,{at:vec(x,y,z),...rest})
}

// A mansard of slates around the top of a tower with a flat roof of lead in the
// middle. `open` lists the sides that lean on a higher neighbour; `corners` says
// what closes the gap where two slopes meet: a turret does it by itself.
const PLACES=[[-1,1],[1,1],[1,-1],[-1,-1]]      // seen from above, beginning at the south-west
export function mansard(b,{open=[],turrets=[],color=SLATE,gap=()=>false}={}){
  const {w,d,nx,nz}=b,top=[part(0,3.52,0,w-5,.2,d-5,LEAD,M.METAL)]
  for(let side=0;side<4;side++){
    if(open.includes(side))continue
    const across=side%2?nz:nx,deep=(side%2?w:d)/2,q=rot(0,side*quarter)
    // The end of a slope goes up straight where a higher wall stands beside it.
    const cut=[!open.includes((side+3)%4),!open.includes((side+1)%4)]
    for(let i=0;i<across;i++){
      if(gap(side,i))continue
      const from=i===0&&cut[0]?CUT:0,to=i===across-1&&cut[1]?CUT:0
      top.push(moor('moorMansard',color,M.PLAIN,{at:vec((i+.5-across/2)*BAY+(from-to)/2,0,deep+FACE).applyQuaternion(q),q,sx:(BAY-from-to)/BAY}))
    }
  }
  for(const [k,[x,z]] of PLACES.entries()){
    if(turrets.includes(k)){
      top.push(moor('moorCone',color,M.PLAIN,{at:vec(x*w/2,0,z*d/2)}))
      continue
    }
    if(open.includes(x>0?1:3)||open.includes(z>0?0:2))continue
    top.push(...stack(x*(w/2-.55),z*(d/2-.55)))
  }
  b.crown=placed(top,vec(b.x,b.top,b.z))
  b.pitched=true
}
// A chimney of plaster closes a corner that has no turret.
const stack=(x,z)=>[part(x,2.5,z,1.6,5,1.6,TRIM),part(x,5.12,z,1.95,.26,1.95,TRIM),part(x,.12,z,2,.4,2,TRIM),
  ...[-.4,.4].flatMap(a=>[-.4,.4].map(c=>part(x+a,5.6,z+c,.36,.72,.36,0xa8593c,M.CONCRETE,ID,'drum')))]

// One storey of a turret around the corner at the lower or upper end of a front.
const SIDES=Array.from({length:8},(_,k)=>rot(0,k*TAU/8))
function turret(tile,color,x,y,z){
  const own=moor('moorTurret',PALE[color],M.PLAIN,{at:vec(x,y,z)})
  // Its panes are walls of their own, so that the room behind them stays open.
  own.solids=SIDES.map(q=>({p:vec(0,0,2.88).applyQuaternion(q).add(own.p),s:vec(2.44,4,.14),q}))
  tile.parts.push(own)
}
function turretsOf(b,color,places){
  for(const k of places){
    const [x,z]=PLACES[k],i=x>0?b.nx-1:0,j=z>0?b.nz-1:0
    for(const row of b.rows)turret(row.tiles.find(t=>t.i===i&&t.j===j),color,b.x+x*b.w/2,row.tiles[0].p.y-2,b.z+z*b.d/2)
  }
}

// The middle block. Its door is in the third bay, which is the middle one.
function centre(kit,x,z){
  const b=kit.tower(x,z,{nx:5,nz:4,levels:6}),color=OCHRE,house={color,trim:TRIM,door:DOOR}
  for(const {f,side,i,across,mount} of bare(b,{name:'GRAND HOTEL',use:'housing',color,trim:TRIM,fronts:[0,2]})){
    const out=[],front=side===0,middle=i===(across-1)/2
    if(f)windows(out,house,f,i)
    else out.push(trimming(part(0,.4,.24,5.2,.8,.16,0xb6ab98,M.CONCRETE)))
    if(f===0&&front){
      out.push(onWall(middle?'moorSteps':'moorPorch',TRIM,{y:-.2}))
      if(middle)out.push(kit.sign('GRAND HOTEL',0,3.2,3.42,4.4,.4,0xd8b25a))
    }
    // Balconies over the door on every storey, and on every other one beside it.
    if(f&&front&&(middle||f%2===0))out.push(onWall('moorIron',TRIM,{y:.52,z:FACE+.12}))
    if(f===2||f===4)out.push(trimming(part(0,.05,.27,5.2,.2,.2,TRIM)))
    if(f===0&&(side===0||side===2)&&i===2)doors(out,house)
    mount(out)
  }
  mansard(b,{turrets:[0,1]})
  turretsOf(b,color,[0,1])
  // The gable with the clock, over three bays of the front, and its flagpole.
  b.crown.push(...placed([moor('moorCrest',PALE[color],M.PLAIN,{at:vec(0,0,b.d/2+.25)}),kit.sign('HIGHMOOR',0,2.15,b.d/2+.62,7.2,.85,0x4a3a22),
    moor('moorFlag',0x9c2f26,M.PLAIN,{at:vec(0,5.6,b.d/2-.4)})],vec(b.x,b.top,b.z)))
  return b
}
// A wing with green shutters. `k` is -1 for the one in the west.
function wing(kit,x,z,k){
  const b=kit.tower(x,z,{nx:5,nz:3,levels:5}),color=ROSE,house={color,trim:TRIM,shutters:SHUTTER,flowers:true,door:DOOR},inner=k<0?1:3,outer=k<0?0:1
  for(const {f,side,i,mount} of bare(b,{name:'GRAND HOTEL',use:'housing',color,trim:TRIM,fronts:[0,2],party:[inner]})){
    if(side===inner)continue
    const out=[]
    if(f)windows(out,house,f,i)
    else out.push(trimming(part(0,.4,.24,5.2,.8,.16,0xb6ab98,M.CONCRETE)))
    if(f===0&&side===0)out.push(onWall(i===2?'moorSteps':'moorPorch',TRIM,{y:-.2}))
    if(f&&side===0&&i===2)out.push(onWall('moorIron',TRIM,{y:.52,z:FACE+.12}))
    if(f===1||f===4)out.push(trimming(part(0,.05,.27,5.2,.2,.2,TRIM)))
    if(f===0&&side%2===0&&i===2)doors(out,house)
    mount(out)
  }
  mansard(b,{open:[inner],turrets:[outer]})
  turretsOf(b,color,[outer])
  return b
}
export function hotel(kit,x,z){
  const main=centre(kit,x,z),wings=[-1,1].map(k=>wing(kit,x+k*26,z-2.6,k))
  for(const b of [main,...wings])b.neighborhood='Highmoor'
  return {main,wings}
}
export {FACE,OCHRE,TRIM,DOOR}
