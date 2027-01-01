import {PITCH,vec} from './common.js'
import {AREAS,WORLD,flatAt,onLand} from './world.js'
import {DAM,areaOf,roadAt,stretches} from './street-net.js'
import {cell} from './crowd-grid.js'
import {WALK,keepAshore,pavementBeyond,shoreCurb} from './crowd-streets.js'
import {Obstacles} from './crowd-solids.js'
import {Halls} from './crowd-halls.js'
import {register} from './crowd-folk.js'

// Where people walk in the districts on the shores. Every lattice point with a
// street has up to four corners, one in each quarter around it. Pavements join
// them along the streets and around the lots, however large these are, and
// crossings only where three or four streets meet. A path follows the water
// along each quay, and a small square lies at every place where people gather.
const QUARTERS=[[-1,-1],[1,-1],[1,1],[-1,1]]
// The path along the water, and the people who stop there: metres from the edge.
const WATERSIDE=5.2,RAILING=2.2,DEEP=30
const SQUARE=[7,11,4.5],LANE=[8,5,3],NEARBY=90
const ACROSS=[[-1,0],[1,0]],ALONG=[[0,-1],[0,1]],SHAPES=[QUARTERS,ACROSS,ALONG]
// Fewer corners than this do not make a place to walk about.
const LEAST=8
const at=(axis,line,n)=>axis?n*256+line:line*256+n
// Streets that go on where two flat pieces of land touch. All the others between
// the districts lead over water or through open country, on a bank without a pavement.
const beside=({axis,line,low,high},side)=>{
  const along=(low+high)*.5,across=line*PITCH+side*WALK
  return axis?flatAt(along,across):flatAt(across,along)
}
const SEAMS=stretches.filter(s=>s.kind===DAM&&beside(s,-1)&&beside(s,1))

// `over` holds the corners on the far side of a street. The corners of the
// island know them by their blocks instead.
// `deck` is the floor of a hall that a corner lies on, see crowd-halls.js.
const makeNode=({block},x,z,sx,sz)=>({p:vec(x,.22,z),sx,sz,block,links:[],over:[],rest:null,deck:null})
// Where people stop: how many of those who come by, a rectangle to stand in, and
// the way they look. Without one they look at its middle.
const restAt=(share,x,z,rx,rz,dx=0,dz=0)=>({share,x,z,rx,rz,dx,dz})
const join=(a,b)=>{
  if(a.links.includes(b))return
  a.links.push(b)
  b.links.push(a)
}

class Walks{
  constructor(city,{blocks,nodes}){
    this.blocks=blocks
    this.nodes=nodes
    this.built=new Set(city.areas.map(area=>AREAS.indexOf(area)))
    this.solids=new Obstacles(city)
    this.points=new Map()
    this.quay=new Map()
    this.districts=city.areas.map(area=>({area,nodes:[],block:{shore:true,north:false,area:area.id}}))
    for(const d of this.districts)this.corners(d)
    for(const d of this.districts){
      this.pavements(d.area.streets)
      this.waterside(d)
    }
    this.pavements(SEAMS.map(({axis,line,from,to})=>[axis,line,from,to]))
    for(const place of city.places||[])if(place.kind==='crowd')this.square(place)
    for(const d of this.districts)d.solids=this.solids
    for(const d of this.districts)if(city.structures?.length){
      d.halls=new Halls(this,d,city)
      d.decks=d.halls.floors
    }
    this.reached=this.mainland()
    for(const d of this.districts)this.finish(d)
    for(const d of this.districts)for(const n of d.nodes)if(n.rest&&!n.deck)n.rest.solids=this.solids
    for(const d of this.districts)this.cells(d,city.towers)
  }
  // Is there a street, in a district that was built or on the way to one?
  street(axis,line,n){
    const area=areaOf(axis,line,n)
    return roadAt(axis,line,n)&&(area<0||this.built.has(area))
  }
  // Streets that leave a lattice point to the west, south, east and north.
  arms(i,j){return [this.street(1,j,i-1),this.street(0,i,j),this.street(1,j,i),this.street(0,i,j-1)]}
  make(d,x,z,sx,sz){return makeNode(d,x,z,sx,sz)}
  join(a,b){join(a,b)}
  free(x,z){return onLand(x,z,1.5)&&!this.solids.blocked(x,z,x,z,.55)}
  add(d,x,z,sx,sz){
    if(!this.free(x,z))return null
    const n=this.make(d,x,z,sx,sz)
    d.nodes.push(n)
    return n
  }
  link(a,b,over=false){
    if(!a||!b||this.solids.blocked(a.p.x,a.p.z,b.p.x,b.p.z,.4))return
    join(a,b)
    if(!over)return
    a.over.push(b)
    b.over.push(a)
  }
  corners(d){
    const {left,right,top,bottom}=d.area
    for(let i=left;i<=right;i++)for(let j=top;j<=bottom;j++){
      const key=at(0,i,j)
      if(this.points.has(key))continue
      const arms=this.arms(i,j),count=arms.filter(Boolean).length
      if(!count)continue
      // A corner looks at the junction, like those of the island.
      const four=QUARTERS.map(([x,z])=>this.add(d,i*PITCH+x*WALK,j*PITCH+z*WALK,-x,-z))
      this.points.set(key,four)
      const [w,s,e,n]=arms,around=[[0,1,n],[1,2,e],[2,3,s],[3,0,w]]
      for(const [a,b,street] of around)if(!street||count>2)this.link(four[a],four[b],street)
    }
  }
  // Both sides of every stretch between two lattice points.
  pavements(streets){
    for(const [axis,line,from,to] of streets)for(let n=from;n<to;n++){
      const a=this.points.get(at(axis,line,n)),b=this.points.get(at(axis,line,n+1))
      if(!a||!b)continue
      const sides=axis?[[1,0],[2,3]]:[[3,0],[2,1]]
      for(const [u,v] of sides)this.link(a[u],b[v])
    }
  }
  // A path along the edge of a deep quay. It meets the street at every lattice
  // point and stops at both sides of a road to a bridge, and where the land goes on
  // behind the edge.
  waterside(d){
    const {area}=d,{land}=area,ends=[]
    for(const [axis,side,edge,line] of [[0,1,land.right,area.right],[0,-1,land.left,area.left],[1,1,land.bottom,area.bottom],[1,-1,land.top,area.top]]){
      const outer=edge===(axis?side>0?WORLD.bottom:WORLD.top:side>0?WORLD.right:WORLD.left),deep=Math.abs(edge-line*PITCH)
      if(outer||deep<DEEP||deep>PITCH)continue
      const across=edge-side*WATERSIDE,[from,to]=axis?[area.left,area.right]:[area.top,area.bottom]
      let last=null,wet=false
      for(let n=from;n<=to;n++){
        const four=this.points.get(at(axis,line,n)),beyond=edge+side*WATERSIDE
        if(axis?onLand(n*PITCH,beyond):onLand(beyond,n*PITCH)){
          last=null
          continue
        }
        wet=true
        const pair=[-1,1].map(s=>this.shoreNode(d,axis,side,across,n*PITCH+s*WALK))
        if(!four)continue
        if(!this.street(1-axis,n,side>0?line:line-1))this.link(...pair)
        for(const [k,s] of [[0,-1],[1,1]]){
          const inner=four[QUARTERS.findIndex(([x,z])=>axis?x===s&&z===side:x===side&&z===s)]
          this.link(pair[k],inner)
        }
        this.link(last,pair[0])
        last=pair[1]
      }
      if(wet)ends.push([axis,side,across])
    }
    this.turns(d,ends)
  }
  // Neighbours share the corners at the street between them.
  shoreNode(d,axis,side,across,along){
    const [x,z]=axis?[along,across]:[across,along],key=x+':'+z
    if(this.quay.has(key))return this.quay.get(key)
    const n=this.add(d,x,z),out=side*(WATERSIDE-RAILING)
    if(n)n.rest=axis?restAt(.3,x,z+out,12,.2,0,side):restAt(.3,x+out,z,.2,12,side,0)
    this.quay.set(key,n)
    return n
  }
  // Where two quays meet, the path turns the corner.
  turns(d,ends){
    for(const [,sx,x] of ends.filter(e=>!e[0]))for(const [,sz,z] of ends.filter(e=>e[0])){
      const n=this.add(d,x,z)
      if(!n)continue
      for(const onX of [true,false]){
        let best=null
        for(const m of d.nodes)if(m!==n&&m.rest&&Math.abs(onX?m.p.x-x:m.p.z-z)<.01)
          if(!best||m.p.distanceToSquared(n.p)<best.p.distanceToSquared(n.p))best=m
        this.link(n,best)
      }
    }
  }
  // Four corners around a place where people gather, joined to the pavements. In
  // a narrow lane there is only room for two.
  square(place){
    const d=this.districts.find(e=>e.area.id===place.area)
    if(!d)return
    const p=keepAshore(vec(place.x,.22,place.z),3)
    for(const shape of SHAPES)for(const r of shape===QUARTERS?SQUARE:LANE){
      const spots=shape.map(([x,z])=>[p.x+x*r,p.z+z*r]).filter(([x,z])=>shoreCurb(x,z)>1&&this.free(x,z))
      if(spots.length<2)continue
      const four=spots.map(([x,z])=>this.add(d,x,z))
      for(let i=0;i<four.length;i++)this.link(four[i],four[(i+1)%four.length])
      // Nobody could get there, or away from it.
      if(four.every(n=>n.links.length)&&this.approach(d,four,p)){
        for(const n of four)n.rest=restAt(.62,p.x,p.z,shape===QUARTERS||shape===ACROSS?r+1:1.6,shape===QUARTERS||shape===ALONG?r+1:1.6)
        return
      }
      for(const n of four)this.forget(n)
    }
  }
  // Straight ways to the pavements on all four sides, as far as they are free.
  // Where there is none, the closest corners will do.
  approach(d,four,p){
    const by=(x,z)=>four.reduce((a,b)=>(a.p.x-x)**2+(a.p.z-z)**2<=(b.p.x-x)**2+(b.p.z-z)**2?a:b)
    let ways=0
    for(const place of ['x','z'])for(const side of [-1,1]){
      const line=pavementBeyond(p,place,side,NEARBY)
      if(line===null)continue
      const [x,z]=place==='x'?[line,p.z]:[p.x,line],corner=by(x,z)
      // The way starts at a corner, and so it meets the pavement in line with it.
      const [tx,tz]=place==='x'?[line,corner.p.z]:[corner.p.x,line]
      if(this.solids.blocked(corner.p.x,corner.p.z,tx,tz,.4)||overRoad(corner.p,vec(tx,0,tz)))continue
      const n=this.joint(tx,tz)
      if(n){join(corner,n);ways++}
    }
    if(ways)return true
    const near=d.nodes.filter(n=>!four.includes(n)&&n.links.length&&n.p.distanceToSquared(p)<NEARBY**2)
      .sort((a,b)=>a.p.distanceToSquared(p)-b.p.distanceToSquared(p))
    for(const n of near){
      const corner=by(n.p.x,n.p.z),before=n.links.length
      if(overRoad(corner.p,n.p))continue
      this.link(corner,n)
      if(n.links.length>before&&++ways>1)break
    }
    return ways>0
  }
  // A corner in the middle of the pavement that runs through this place.
  joint(x,z){
    const inLine=a=>Math.abs(a.p.z-z)<.01||Math.abs(a.p.x-x)<.01
    for(const d of this.districts)for(const a of d.nodes)if(inLine(a))for(const b of a.links){
      const onX=Math.abs(a.p.z-z)<.01&&Math.abs(b.p.z-z)<.01&&(a.p.x-x)*(b.p.x-x)<=0
      const onZ=Math.abs(a.p.x-x)<.01&&Math.abs(b.p.x-x)<.01&&(a.p.z-z)*(b.p.z-z)<=0
      if(!onX&&!onZ||a.over.includes(b))continue
      for(const end of [a,b])if(end.p.distanceToSquared(vec(x,end.p.y,z))<9)return end
      const n=this.add(d,x,z)
      if(!n)return null
      a.links[a.links.indexOf(b)]=n
      b.links[b.links.indexOf(a)]=n
      n.links.push(a,b)
      return n
    }
    return null
  }
  forget(n){
    for(const m of n.links)m.links.splice(m.links.indexOf(n),1)
    n.links.length=0
    n.rest=null
  }
  // All corners from which one gets a good way around: not those between two
  // cranes that are cut off from the streets.
  mainland(){
    const seen=new Set(),kept=new Set()
    for(const d of this.districts)for(const start of d.nodes){
      if(seen.has(start)||!start.links.length)continue
      const piece=[start]
      seen.add(start)
      for(let i=0;i<piece.length;i++)for(const n of piece[i].links)if(!seen.has(n)){
        seen.add(n)
        piece.push(n)
      }
      if(piece.length>=LEAST)for(const n of piece)kept.add(n)
    }
    return kept
  }
  // Leave out what nobody can walk to, and note the stretches to stroll along.
  finish(d){
    d.nodes=d.nodes.filter(n=>this.reached.has(n))
    d.runs=[]
    for(const a of d.nodes)for(const b of a.links){
      if(a.over.includes(b)||a.p.x>b.p.x||a.p.x===b.p.x&&a.p.z>b.p.z)continue
      const lively=Math.min(a.rest?.share??0,b.rest?.share??0)
      d.runs.push({a,b,weight:a.p.distanceTo(b.p)*(1+(lively>.5?6:lively*2))})
    }
    this.nodes.push(...d.nodes)
    register(d)
  }
  // One record per square of the lattice, like the blocks of the island. A large
  // lot has several, and a house stands in each one that it reaches into.
  cells(d,towers){
    const {area}=d,{land}=area,own=towers.filter(b=>b.area===area.id)
    for(let i=Math.floor(land.left/PITCH);i*PITCH<land.right;i++)
      for(let j=Math.max(area.top-1,Math.floor(land.top/PITCH));j<=area.bottom&&j*PITCH<land.bottom;j++){
        const x=(i+.5)*PITCH,z=(j+.5)*PITCH,key=cell(x,z)
        if(!this.blocks.has(key))this.blocks.set(key,{x,z,corners:[],towers:[],north:false,shore:true,area:area.id,solids:this.solids})
        const block=this.blocks.get(key),reach=PITCH*.5
        for(const n of d.nodes)if(Math.abs(n.p.x-x)<=reach&&Math.abs(n.p.z-z)<=reach)block.corners.push(n)
        for(const b of own)if(Math.abs(b.x-x)<reach+b.w*.5+1&&Math.abs(b.z-z)<reach+b.d*.5+1)block.towers.push(b)
        if(!block.corners.length)block.corners.push(...closest(d.nodes,x,z))
      }
  }
}
function overRoad(a,b){
  const steps=Math.ceil(a.distanceTo(b)/4)
  for(let i=1;i<steps;i++)if(shoreCurb(a.x+(b.x-a.x)*i/steps,a.z+(b.z-a.z)*i/steps)<.5)return true
  return false
}
// Inside a large lot no corner is close by.
function closest(nodes,x,z,count=4){
  const far=n=>(n.p.x-x)**2+(n.p.z-z)**2
  return [...nodes].sort((a,b)=>far(a)-far(b)).slice(0,count)
}

// Adds the shores to the graph from sidewalks(). Returns what crowd-folk.js
// needs to people each district: {area, nodes, runs}.
export function shoreWalks(city,graph){
  return city.areas?.length?new Walks(city,graph).districts:[]
}
