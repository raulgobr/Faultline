import {part,placed,rot,vec,MAT as M} from './common.js'
import {NORTH} from './world.js'
import {directions} from './corridor.js'
import {lettering} from './northbank-buildings.js'
import {end as DECK_END} from './harbor.js'
import {OUTER,gates} from './street-graph.js'
import {tunnelCover} from './tunnel-cover.js'

// The roads that lead into the city from outside end in a tunnel at the outer
// edge of the world. Whoever comes in sets off inside it, so nobody appears in
// the open, however closely the player watches. In the frame of a tunnel -Z
// points into the city and zero is the place of the first vehicle in the queue.
//
// The longest vehicle fits between the first place and the dark. Behind it
// there is room for as many as wait at one gate, see arrivals.js.
const MOUTH=-9.4,DARK=-6.1,TAIL=58
const WIDE=21.6,INNER=15.4,WALL=(WIDE-INNER)*.5,CLEAR=5.7
const concrete=0x8b8579,pale=0xb1aa9b,asphalt=0x626368,yellow=0xe6b14b,paint=0xd5d8d2

function tunnel(sign,banked){
  const long=TAIL-MOUTH,middle=(TAIL+MOUTH)*.5,list=[]
  const box=(...a)=>list.push(part(...a)),firm=(...a)=>list.push({...part(...a),solid:true})
  for(const s of [-1,1]){
    firm(s*(WIDE-WALL)*.5,CLEAR*.5-.2,middle,WALL,CLEAR+.4,long,concrete,M.CONCRETE)
    // Wing walls beside the way in. Where earth is banked up they are higher.
    if(!banked){
      firm(s*(WIDE*.5+4.2),1.5,MOUTH+1.1,8.6,3.4,1.4,concrete,M.CONCRETE)
      box(s*(WIDE*.5+4.2),3.28,MOUTH+1.1,8.8,.2,1.7,pale,M.CONCRETE)
    }
    box(s*4.1,CLEAR-.13,(MOUTH+DARK)*.5,.5,.12,2.2,0xffddb4,M.GLOW)
    box(s*(INNER*.5-.06),1.1,(MOUTH+DARK)*.5,.1,.34,3.1,0xe9b04a)
  }
  firm(0,CLEAR+.8,middle,WIDE,1.6,long,concrete,M.CONCRETE)
  box(0,CLEAR+1.1,MOUTH-.28,WIDE+.8,2.2,.6,pale,M.CONCRETE)
  box(0,CLEAR+1.72,middle+1,WIDE-2.4,.3,long-4,0x66743f,M.GRASS)
  box(0,CLEAR*.5-.1,DARK+.1,INNER,CLEAR+.2,.2,0x06080a)
  list.push({...lettering(sign,0,CLEAR+1.1,MOUTH-.6,sign.length*.86,1.16),q:rot(0,Math.PI)})
  return list
}

// Somebody between the walls of one of them, on either side of the dark.
export const inTunnel=({x,y,z})=>y<CLEAR&&gates.some(g=>{
  const {x:fx,z:fz}=directions[g.dir],out=(g.x-x)*fx+(g.z-z)*fz,side=(x-g.x)*fz-(z-g.z)*fx
  return out>MOUTH&&out<TAIL&&Math.abs(side)<INNER*.5
})

// Two lanes on a stretch of road along z, from `near` out to `far`.
function lanes(box,near,far){
  const middle=(near+far)*.5,long=near-far
  box(0,.032,middle,15,.06,long,asphalt,M.ROAD)
  for(const s of [-1,1]){
    box(s*.14,.066,middle,.08,.019,long,yellow,M.MARK)
    box(s*6.88,.066,middle,.11,.015,long,paint,M.MARK)
    for(let z=near-4;z>far+2;z-=6.8)box(s*3.52,.066,z,.14,.017,3.8,paint,M.MARK)
  }
}

// Which district the road from a gate goes through, and how far it reaches there.
// The districts draw their own part of it. A city without one of them still
// has the road, on bare ground, because help keeps coming in on it.
const reach={
  1:{area:'docks',far:DECK_END-OUTER.side},
  3:{area:'oldtown',far:DECK_END-OUTER.side},
  0:{area:'hills',far:OUTER.north-NORTH.top}
}

export function outerRoads({fixed,expanded},areas=false){
  for(const gate of gates){
    const {k,x,z,dir}=gate
    if(k===0&&!expanded)continue
    const {x:fx,z:fz}=directions[dir],{area,far}=reach[k]
    const list=[...tunnel(k?'HARBOR':'FERNHILL',k!==1),...tunnelCover(gate,{half:WIDE*.5,high:CLEAR+1.6,from:MOUTH,to:TAIL})]
    // From the bridge or from Northbank into the dark.
    if(areas!==true&&!areas?.includes?.(area))lanes((...a)=>list.push(part(...a)),DARK,far)
    fixed.push(...placed(list,vec(x,0,z),rot(0,Math.atan2(-fx,-fz))))
  }
}
