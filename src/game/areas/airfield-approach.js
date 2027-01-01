import {MAT as M,ID,part,rot} from '../common.js'
import {FLOOR,GALV,STEEL,YELLOW,hull,member,quarter,rod,trim} from './airport-parts.js'
import {APPROACHES,approachRows} from './airfield-lights.js'

// The lights that lead a pilot down to the runway go on far beyond the shore. They
// stand on trestles in the sea, and a narrow bridge of gratings joins them, so that
// somebody can walk out and change a bulb. Every row is a pair of piles and the span
// from there towards the land, so a hit takes away one length with its lights.
const SHORE=1021,ROAD=[998,1019],DECK=.95,SEA=-5.6
const TIMBER=0x574636,LENS=0xfff4dc,RUST=0x6a5a4c
const alongX=rot(0,0,quarter)

function trestle(u,x,wide){
  const pile=(z,lean)=>rod([x+lean,SEA,z*1.12],[x,DECK-.24,z],.42,TIMBER,M.BARK)
  const outer=wide>10?[-9.6,9.6].flatMap(z=>[pile(z,-.6),pile(z,.6)]):[]
  return member('p'+u,3.4,120,[pile(-1.1,-.7),pile(-1.1,.7),pile(1.1,-.7),pile(1.1,.7),part(x,DECK-.3,0,.36,.3,wide+.6,TIMBER,M.WOOD),
    rod([x,-2.6,-1.2],[x,-.1,1.2],.16,RUST),...outer],[],{hulls:[hull(x,-2.3,0,1.1,6.2,2.8)]})
}
// The span from one trestle to the next one on the side of the land.
function span(u,x,x0,{lights,wide},side,on){
  const long=Math.abs(x-x0),mid=(x+x0)/2,parts=[part(mid,DECK,0,long,.09,1.35,GALV,M.VENT)]
  for(const s of [-1,1]){
    parts.push(part(mid,DECK-.16,s*.62,long,.26,.09,STEEL,M.METAL),part(mid,DECK+1.02,s*.66,long,.05,.05,YELLOW,M.METAL),part(mid,DECK+.55,s*.66,long,.035,.035,YELLOW,M.METAL))
    for(let i=0;i<4;i++)parts.push(part(x0+(x-x0)*(i+.5)/4,DECK+.52,s*.66,.05,1.04,.05,YELLOW,M.METAL))
  }
  parts.push(part(x,DECK+.36,0,.16,.2,wide+.2,STEEL,M.METAL))
  const seen=new Set()
  for(const [z] of lights)if(!seen.has(z)){
    seen.add(z)
    parts.push(part(x,DECK+.62,z,.09,.36,.09,STEEL,M.METAL),part(x+side*.02,DECK+.82,z,.3,.26,.26,0xd9b02e,M.METAL,ID,'box'),trim(part(x+side*.19,DECK+.82,z,.2,.05,.2,LENS,M.PLAIN,alongX,'drum')))
  }
  return member('d'+u,2.2,80,parts,on,{needs:on.length,hulls:[hull(mid,DECK,0,long,.2,1.35),...wide>10?[hull(x,DECK+.4,0,.4,.5,wide)]:[]]})
}
export const approachName=({runway,side})=>'Approach '+runway.names[side<0?0:1]

// Builds the four of them and returns their lights, see airfield-lights.js.
export function approaches(kit){
  const list=[]
  for(const a of APPROACHES){
    const name=approachName(a),{side,runway}=a,members=[]
    let before=null
    for(const row of approachRows(a)){
      const out=Math.abs(row.x)
      // Nothing stands on the road behind the fence.
      if(out>ROAD[0]&&out<ROAD[1])continue
      if(out<SHORE){
        for(const [z,kind] of row.lights)list.push({x:row.x,y:FLOOR+.05,z:runway.z+z,kind,order:0,owner:null})
        continue
      }
      const x=side*(out-SHORE),x0=before?before.x:0
      members.push(trestle(row.u,x,row.wide),span(row.u,x,x0,row,side,before?['p'+row.u,'p'+before.u]:['p'+row.u]))
      for(const [z,kind] of row.lights)list.push({x:row.x+side*.3,y:DECK+.82,z:runway.z+z,kind,order:0,owner:{name,id:'d'+row.u}})
      before={u:row.u,x}
    }
    kit.structure({name,category:'structure',x:side*SHORE,y:0,z:runway.z,yaw:0,members})
  }
  return list
}
