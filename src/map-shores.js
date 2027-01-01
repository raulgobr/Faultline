import {DAMS,FIELD,FIELD_EAST,FIELD_WEST,GOLDFIELD,HIGHMOOR,HILLS,NATURE,NORTH,PINEWOOD,QUARRY,landAt} from './game/world.js'
import {rect,road} from './map-marks.js'

// The ground of the flat pieces on the map and what surrounds them: a quay where
// there is water, nothing where another piece or the open country goes on.
const STEP=6,OUT=1.6      // metres between two looks over an edge, and how far out
const green='#2f5a4b',grey='#324656'
const tints=new Map([[NORTH,'#364e5a'],[HILLS,'#33564f'],[PINEWOOD,'#3a5747'],[HIGHMOOR,'#465c59'],[GOLDFIELD,'#5a6442'],[QUARRY,'#6a6e6c'],
  [FIELD,green],[FIELD_EAST,grey],[FIELD_WEST,grey]])
const VERGE='#466651'
// A road through the open country, not one over water.
export const isCountry=land=>DAMS.includes(land)&&(land.top+land.bottom)*.5<NATURE.bottom

const shores=new Map()
// The stretches of the edge of a land with water beyond, as {axis,at,out,from,to}
// in the way of the streets: axis 0 runs along z at x=at. `out` points seawards.
export function shoresOf(land){
  if(shores.has(land))return shores.get(land)
  const list=[]
  for(const [axis,at,out,low,high] of [[1,land.top,-1,land.left,land.right],[1,land.bottom,1,land.left,land.right],
    [0,land.left,-1,land.top,land.bottom],[0,land.right,1,land.top,land.bottom]]){
    const wet=v=>!(axis?landAt(v,at+out*OUT):landAt(at+out*OUT,v)),count=Math.ceil((high-low)/STEP)
    let from=null
    for(let i=0;i<=count;i++){
      const a=low+(high-low)*i/count,here=i<count&&wet(a+(high-low)*.5/count)
      if(here&&from===null)from=a
      if(!here&&from!==null){list.push({axis,at,out,from,to:a});from=null}
    }
  }
  shores.set(land,list)
  return list
}

export function paintGround(c,land,fine){
  const x=(land.left+land.right)*.5,z=(land.top+land.bottom)*.5,edges=shoresOf(land)
  if(!DAMS.includes(land)){
    // Rings in the water around the quay. At a corner they meet.
    const wide=fine?.54:1.3
    for(const e of fine?[3,6,9]:[6])for(const {axis,at,out,from,to} of edges){
      const low=axis?land.left:land.top,high=axis?land.right:land.bottom,a=from===low?from-e:from,b=to===high?to+e:to
      axis?road(c,a,at+out*e,b-a,0,wide,'#295268'):road(c,at+out*e,a,0,b-a,wide,'#295268')
    }
  }
  rect(c,x,z,land.right-land.left,land.bottom-land.top,isCountry(land)?VERGE:tints.get(land)??grey)
  for(const {axis,at,out,from,to} of edges)
    axis?rect(c,(from+to)*.5,at-out*.25,to-from,1.5,'#7696a2'):rect(c,at-out*.25,(from+to)*.5,1.5,to-from,'#7696a2')
}
