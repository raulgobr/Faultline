import {vec} from './common.js'
import {register} from './crowd-folk.js'
import {heightAt,normalAt} from './terrain.js'
import {TRAILS} from './terrain-trails.js'

// The few who are out on the footpaths of the hills: hikers with rucksacks and rangers,
// alone or in pairs, and on the summit the guests of the cable car. The paths themselves
// are those of terrain-trails.js, on which nothing grows. Their corners are a part of the
// walks of the crowd, see crowd-shores.js, each at the height of the ground. Nobody out
// here is awake unless the player is close, see crowd-sleep.js.
//
// `paths` are the numbers of the footpaths. One that starts close to a corner of another
// one belongs to it. There is one person for `each` so many metres. Whoever gets to the
// end rests and looks towards `view`, or on in the same direction.
export const WALKS=[
  // From Highmoor past the station halfway up to the summit, with all its hairpins.
  {id:'summitWalk',area:'highmoor',paths:[0],each:95,trades:{hiker:.92,ranger:.08}},
  // To the observatory, the terrace of the inn, the cairn, the gliders and the radar.
  {id:'summit',area:'highmoor',paths:[8,9,10,11,12],each:9,trades:{guest:.5,hiker:.45,ranger:.05}},
  // Along the lake to Pinewood, and down to Fernhill.
  {id:'lakeWalk',area:'pinewood',paths:[1,7],each:105,trades:{hiker:.78,ranger:.12,camper:.1}},
  // To the fire watch over the camps.
  {id:'lookout',area:'pinewood',paths:[2],each:70,trades:{hiker:.55,ranger:.25,camper:.2},view:[-870,-1100]},
  {id:'shoreWalk',area:'pinewood',paths:[6],each:80,trades:{hiker:.5,camper:.5},view:[-900,-400]},
  // From the farms to the old tower on the crag.
  {id:'crag',area:'goldfield',paths:[3],each:75,trades:{hiker:.9,ranger:.1},view:[784,-1036]},
  // To both ends of the dam, where one sees the lake behind it.
  {id:'damWest',area:'highmoor',paths:[4],each:80,trades:{hiker:.8,ranger:.2},view:[505,-1480]},
  {id:'damEast',area:'highmoor',paths:[5],each:85,trades:{hiker:.8,ranger:.2},view:[505,-1480]}
]
const SHORT=3,LONG=24              // metres between two corners
const JOIN=12                      // metres from the start of a path to the one that it belongs to
const STAND=Math.cos(35*Math.PI/180) // on a steeper slope nobody stands
const REST=360,SHARE=[.3,.75]      // metres between two places to rest, and who does on the way and at the end

const up=vec()
// The corners of a line, more of them on a long piece and fewer in a narrow bend.
function corners(line){
  const list=[line[0]]
  for(const [x,z] of line.slice(1)){
    const [x0,z0]=list.at(-1),d=Math.hypot(x-x0,z-z0),n=Math.ceil(d/LONG)
    if(d>=SHORT)for(let k=1;k<=n;k++)list.push([x0+(x-x0)*k/n,z0+(z-z0)*k/n])
  }
  return list
}
// Could one stand everywhere between two corners? A path that crosses a steep flank is
// cut into it in the picture, but the ground that carries people is not.
function gentle([x0,z0],[x1,z1]){
  const n=Math.ceil(Math.hypot(x1-x0,z1-z0)/4)||1
  for(let k=0;k<=n;k++)if(normalAt(x0+(x1-x0)*k/n,z0+(z1-z0)*k/n,up).y<STAND)return false
  return true
}
const restAt=({x,y,z},dx,dz,share)=>{
  const d=Math.hypot(dx,dz)||1
  return {share,x,z,rx:1.7,rz:1.7,dx:dx/d,dz:dz/d,y:y-3}
}
function walk(d,line,view){
  const points=corners(line),[start]=points,near=n=>Math.hypot(n.p.x-start[0],n.p.z-start[1])
  let last=d.nodes.reduce((a,b)=>near(b)<(a?near(a):JOIN)?b:a,null),from=last&&[last.p.x,last.p.z],long=0
  for(const [i,at] of points.entries()){
    const [x,z]=at,n={p:vec(x,heightAt(x,z),z),sx:0,sz:0,block:d.block,links:[],over:[],rest:null,deck:null,spots:null}
    if(last&&gentle(from,at)){
      const far=last.p.distanceTo(n.p)
      last.links.push(n)
      n.links.push(last)
      d.runs.push({a:last,b:n,weight:far})
      if(i===points.length-1)n.rest=restAt(n.p,...view?[view[0]-x,view[1]-z]:[x-from[0],z-from[1]],SHARE[1])
      // On the way one looks down into the valley.
      else if((long+far)%REST<long%REST){
        normalAt(x,z,up)
        n.rest=restAt(n.p,up.x,up.z,SHARE[0])
      }
      long+=far
    }
    d.nodes.push(n)
    last=n
    from=at
  }
}
// Adds the paths whose district is there to the walks.
export function trails({areas},{nodes},districts){
  for(const {id,area,paths,each,trades,view} of WALKS)if(areas?.some(a=>a.id===area)){
    const d={area:{id},block:{shore:true,north:false,area:id},nodes:[],runs:[],wild:true,folk:null}
    for(const n of paths)walk(d,TRAILS[n],view)
    d.nodes=d.nodes.filter(n=>n.links.length)
    if(!d.runs.length)continue
    d.folk={people:Math.max(3,Math.round(d.runs.reduce((sum,r)=>sum+r.weight,0)/each)),trades,pairs:.45}
    nodes.push(...d.nodes)
    register(d)
    districts.push(d)
  }
}
