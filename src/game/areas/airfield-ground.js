import {MAT as M} from '../common.js'
import {APRONS,APRON_SHOULDER,BLAST_PAD,HALF_LANE,LANES,LANE_SHOULDER,RUNWAYS,RUNWAY_SHOULDER,SERVICE,TRACK,TURN} from '../airfield-plan.js'

// The ground of the airport is one level layer of large tiles. What a place is made
// of, asphalt, concrete or grass, and everything that is painted on it, the shader
// works out from airfield-plan.js: see render/materials/airfield-plan.js. Thin layers
// above each other would flicker, seen from a plane a kilometre away. The functions
// here say the same for the game: where wheels roll on something hard.
export const FIELD_GROUND=44               // param of the tiles
const TOP=.25,THICK=.35,TILE=128
// What the four districts of the airport leave to this layer: x0, x1, z0, z1.
const LAID={
  airport:[[-272.5,272.5,567.5,623.5],[-300,300,623.5,806]],
  cargo:[[-1000.5,-300,623.5,806]],concourse:[[300,1000.5,623.5,806]],
  airfield:[[-1000.5,1000.5,806,1448.5]]
}
// Whether the layer covers this lot or strip of a district, so that nothing else
// has to be laid there.
export const leftToField=(area,{x0,x1,z0,z1})=>!!LAID[area.id]?.some(([a,b,c,d])=>
  (x0+x1)*.5>a&&(x0+x1)*.5<b&&(z0+z1)*.5>c&&(z0+z1)*.5<d)

// Tiles are small enough that a crater costs little: its layer is cut up metre by metre.
export function layField(kit){
  for(const [x0,x1,z0,z1] of LAID[kit.area.id]??[]){
    const n=Math.ceil((x1-x0)/TILE),m=Math.ceil((z1-z0)/TILE),w=(x1-x0)/n,d=(z1-z0)/m
    for(let i=0;i<n;i++)for(let j=0;j<m;j++)
      kit.solid(kit.box(x0+(i+.5)*w,TOP-THICK*.5,z0+(j+.5)*d,w,THICK,d,0x6c7058,M.ROAD)).param=FIELD_GROUND
  }
}

const FAR=1e3,HALF_RUNWAY=RUNWAYS[0].wide*.5
const columns=LANES.filter(l=>!l.axis),rows=[
  ...LANES.filter(l=>l.axis).map(l=>({z:l.at,x0:l.from,x1:l.to,half:l.wide*.5,cap:l.wide*.5})),
  ...RUNWAYS.map(r=>({z:r.z,x0:r.x0,x1:r.x1,half:r.wide*.5,cap:0}))
]
// Two strips that meet at a right angle, with a round inner corner.
function joined(a,b,r){
  const u=Math.max(r-a,0),v=Math.max(r-b,0)
  return Math.max(r,Math.min(a,b))-Math.hypot(u,v)
}
const boxEdge=(x,z,x0,x1,z0,z1)=>{
  const u=Math.max(x0-x,x-x1),v=Math.max(z0-z,z-z1)
  return Math.hypot(Math.max(u,0),Math.max(v,0))+Math.min(Math.max(u,v),0)
}
// Metres from a place to the edge of the full-strength paving of lanes and runways,
// of an apron, and of anything hard at all. Negative means on it.
export function pavementAt(x,z){
  let lane=FAR,apron=FAR,strip=FAR,road=FAR
  for(const a of APRONS)apron=Math.min(apron,boxEdge(x,z,a.x0,a.x1,a.z0,a.z1))
  for(const r of RUNWAYS)strip=Math.min(strip,boxEdge(x,z,r.x0-BLAST_PAD,r.x1+BLAST_PAD,r.z-HALF_RUNWAY-RUNWAY_SHOULDER,r.z+HALF_RUNWAY+RUNWAY_SHOULDER))
  for(const r of SERVICE){
    const half=r.wide*.5
    road=Math.min(road,r.axis?boxEdge(x,z,r.from,r.to,r.at-half,r.at+half):boxEdge(x,z,r.at-half,r.at+half,r.from,r.to))
  }
  let row=FAR,near=null
  for(const r of rows){
    const over=Math.max(r.x0-x,x-r.x1)-r.cap,d=over<=0?Math.max(Math.abs(z-r.z)-r.half,over):FAR
    if(d<row){row=d;near=r}
  }
  lane=row
  for(const c of columns)if(z>=c.from&&z<=c.to){
    // Near the end of a lane the corner is as round as there is room for it.
    const b=Math.abs(x-c.at)-HALF_LANE,room=near?Math.max(0,(x>c.at?near.x1-c.at:c.at-near.x0)+near.cap-HALF_LANE):0
    lane=Math.min(lane,joined(row,b,Math.min(TURN-HALF_LANE,room)),joined(apron,b,18))
  }
  const ring=z<700?FAR:Math.abs(boxEdge(x,z,TRACK.x0,TRACK.x1,TRACK.z0,TRACK.z1))-TRACK.wide*.5
  return {lane,apron,strip,road,hard:Math.min(lane-LANE_SHOULDER,apron-APRON_SHOULDER,strip,ring,road)}
}
export const onRunway=(x,z)=>RUNWAYS.find(r=>x>=r.x0&&x<=r.x1&&Math.abs(z-r.z)<=HALF_RUNWAY)??null

// What is grass in a rectangle of a few metres, as rectangles again: strips of half a
// metre along x, those with the same ends put together.
const FINE=.5
export function openGrass({x0,x1,z0,z1,y}){
  const middle=pavementAt((x0+x1)*.5,(z0+z1)*.5).hard,reach=Math.hypot(x1-x0,z1-z0)*.5
  if(middle>reach)return [{x0,x1,z0,z1,y}]
  if(middle<-reach)return []
  const out=[]
  for(let z=z0;z<z1-.01;z+=FINE){
    let from=null
    for(let x=x0;x<=x1+.01;x+=FINE){
      const grass=x<x1-.01&&pavementAt(x+FINE*.5,z+FINE*.5).hard>.05
      if(grass&&from===null)from=x
      if(grass||from===null)continue
      const last=out.findLast(r=>r.z1===z&&r.x0===from&&r.x1===x)
      if(last)last.z1=z+FINE
      else out.push({x0:from,x1:x,z0:z,z1:z+FINE,y})
      from=null
    }
  }
  return out
}
