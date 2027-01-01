import {clamp,vec} from './common.js'
import {BLOCK,BLOCKS,COLUMNS} from './forest-place.js'
import {heightAt} from './terrain.js'
import {LANDS,NATURE,OUTER_ROADS} from './world.js'
import {blame} from './score.js'
import {gale} from './tornado-wind.js'

// Who brings trees down: blasts and shells, craters, the wind of a tornado, the front
// of the great blast, lightning and fire. Blades and hulls need nothing from here, they
// meet a trunk like any other of the city, and the wave below the dam calls fell().
const NORMAL=.2               // metres: radius of a trunk that breaks at the edge of a blast
const REACH=1.15              // times the radius of the blast
const STRIPPED=.36            // times the radius: no branch is left on what stood here
const BLOWN=2.1               // rad/s that a tree gets right beside it
const RUNS=1/170              // seconds per metre until the blast is felt
const DOWN=3,GONE=4
const POINTS=60
// Where they break: torn out, near the foot, or half way up.
const ROOTS=.4,FOOT=.4,HIGH=[.1,.46]
const GUST=.2,TORN=[1.05,2.1] // seconds between two looks of the wind, times its radius
const FRONT=[290,720]         // metres: every tree falls, a last one falls, see REACH in reactor.js

const at=vec(),push=vec(),felled=[]
// Every log within `reach` metres: they have their numbers behind all trees.
function eachLog(forest,p,reach,each){
  const {trees,pieces}=forest,to=trees.count+Math.min(pieces.logs,pieces.room-trees.count)
  for(let j=trees.count;j<to;j++)if((trees.x[j]-p.x)**2+(trees.z[j]-p.z)**2<(reach+trees.size[j]*.5)**2&&forest.poses.has(j))each(j)
}
const breaks=forest=>{
  const dice=forest.random()
  return dice<ROOTS?0:dice<ROOTS+FOOT?.02+.03*forest.random():HIGH[0]+(HIGH[1]-HIGH[0])*forest.random()
}
const strip=(forest,i)=>{
  if(forest.pieces.black[i])return
  forest.pieces.black[i]=2
  forest.pieces.fine[i]=0
  forest.changed(i)
}

// Trees fall away from it. `hard` in 0 to 1 takes the leaves as well.
export function blow(forest,p,radius,pay=true){
  const {trees,arena}=forest,reach=radius*REACH*1.5
  if(p.z-reach>NATURE.bottom||p.y-heightAt(p.x,p.z)>reach)return 0
  felled.length=0
  forest.near(p.x,p.z,reach,i=>{if(trees.state[i]!==GONE)felled.push(i)})
  let count=0
  // The nearest ones first: they are the ones that get a body.
  felled.sort((a,b)=>away(trees,a,p)-away(trees,b,p))
  for(const i of felled){
    const d=Math.sqrt(away(trees,i,p)),r=forest.trunkOf(i),limit=radius*REACH*clamp(Math.sqrt(NORMAL/r),.62,1.35)
    if(trees.state[i]===DOWN){
      if(d<radius*.8&&forest.poses.has(i))stir(forest,i)
      continue
    }
    if(d>limit)continue
    const near=1-d/limit
    if(d<radius*STRIPPED)strip(forest,i)
    forest.falls.fell(i,trees.x[i]-p.x,trees.z[i]-p.z,.3+BLOWN*near*near,d*RUNS,breaks(forest))
    count++
  }
  eachLog(forest,p,radius*.8,j=>stir(forest,j))
  if(count&&pay)arena.award(p,POINTS*count)
  return count
}
// Metres squared from a place to the trunk, which is as high as the tree.
const away=({x,y,z,size},i,p)=>(x[i]-p.x)**2+(z[i]-p.z)**2+Math.max(0,p.y-y[i]-size[i]*.7,y[i]-p.y)**2
// A tree that lies already is pushed aside, by the blast itself: see shock().
function stir(forest,i){
  const {falls,trunks,arena}=forest
  if(falls.bodies.length<12&&!falls.slow.some(s=>s.i===i))arena.activate(trunks.owner(i))
}

// The fire has eaten through this one. It goes down the slope, or over a road that is
// near enough: where a wood has burnt nobody gets through for a while.
const ROADS=[...LANDS.filter(a=>a.bottom<=-420&&Math.min(a.right-a.left,a.bottom-a.top)<40),...OUTER_ROADS.filter(a=>a.bottom<NATURE.bottom)]
export function weaken(forest,i){
  const {x:{[i]:x},z:{[i]:z},size}=forest.trees,dice=()=>forest.random()
  push.set(heightAt(x-5,z)-heightAt(x+5,z),0,heightAt(x,z-5)-heightAt(x,z+5)).multiplyScalar(.3)
  push.x+=dice()-.5
  push.z+=dice()-.5
  for(const a of ROADS){
    const u=x<a.left?a.left-x:x>a.right?a.right-x:0,w=z<a.top?a.top-z:z>a.bottom?a.bottom-z:0
    if(u*u+w*w>(size[i]*.9)**2||dice()>.6)continue
    push.set(u,0,w)
    break
  }
  forest.falls.fell(i,push.x,push.z,.05,.5+dice()*9,dice()*.3)
}

// The country in blocks: those that a ring around p with the radii a and b touches.
function eachInRing({trees},p,a,b,each){
  for(let n=0;n<BLOCKS;n++){
    const left=NATURE.left+n%COLUMNS*BLOCK,top=NATURE.top+Math.floor(n/COLUMNS)*BLOCK
    const dx=Math.max(left-p.x,0,p.x-left-BLOCK),dz=Math.max(top-p.z,0,p.z-top-BLOCK)
    if(dx*dx+dz*dz>b*b||Math.hypot(Math.max(p.x-left,left+BLOCK-p.x),Math.max(p.z-top,top+BLOCK-p.z))<a)continue
    for(let i=trees.first[n*64],to=trees.first[n*64+64];i<to;i++){
      const d=Math.hypot(trees.x[i]-p.x,trees.z[i]-p.z)
      if(d>=a&&d<b)each(i,d)
    }
  }
}
// The front of the great blast runs through the woods, ring by ring. Nobody is paid for
// its trees nor for what they fall on: the blast is one sum, see reactor-front.js.
function front(forest){
  const {reactor}=forest.arena
  if(!reactor?.front||!reactor.p||reactor.state!=='blast'&&reactor.state!=='after'){
    forest.reached=0
    return
  }
  const {p}=reactor,from=forest.reached??0,to=Math.min(FRONT[1],reactor.front)
  if(to-from<6&&to<FRONT[1]||from>=to)return
  forest.reached=to
  blame(forest.arena,true,()=>eachInRing(forest,p,from,to,(i,d)=>{
    const {trees}=forest
    if(trees.state[i]>=DOWN||d>FRONT[0]&&forest.random()<((d-FRONT[0])/(FRONT[1]-FRONT[0]))**.7)return
    if(d<FRONT[0]*.8)strip(forest,i)
    forest.falls.fell(i,trees.x[i]-p.x,trees.z[i]-p.z,.5+1.5*(1-d/FRONT[1]),.001,breaks(forest))
  }))
}

// The funnel tears out whatever it crosses, in the direction in which it turns.
function wind(forest,dt){
  const {disasters}=forest.arena,storm=disasters?.run?.funnel??disasters?.run
  if(!storm?.p||!(storm.power>.35)||!(storm.r>0)||storm.p.z-storm.r*TORN[1]>NATURE.bottom)return
  forest.gust=(forest.gust??0)-dt
  if(forest.gust>0)return
  forest.gust=GUST
  const {p,r,power}=storm,{trees}=forest
  blame(forest.arena,!disasters.paid,()=>forest.near(p.x,p.z,r*TORN[1],i=>{
    if(trees.state[i]>=DOWN)return
    const dx=trees.x[i]-p.x,dz=trees.z[i]-p.z,d=Math.hypot(dx,dz)||1,blow=gale(d,r)*power
    if(forest.random()>(d<r*TORN[0]?.5:.16)*blow*NORMAL/forest.trunkOf(i))return
    const o=forest.falls.fell(i,dz/d-dx/d*.5,-dx/d-dz/d*.5,.6+blow,0,d<r*1.3?0:breaks(forest))
    if(!o?.body||d>r*1.3)return
    // Uprooted: it goes round with everything else.
    const f=forest.falls.bodies.at(-1)
    if(f?.o===o)forest.falls.free(f)
    o.body.setLinvel(push.set(dz/d*8*blow,5+7*blow*forest.random(),-dx/d*8*blow),true)
    f.fresh=false
    f.landed=true
  }))
}
export function watch(forest,dt){
  front(forest)
  wind(forest,dt)
}

// A bolt goes into the highest thing around, and that is a tree. It burns.
function strike(forest,p){
  let best=-1,top=0
  const {trees}=forest
  forest.near(p.x,p.z,16,i=>{
    if(trees.state[i]<DOWN&&trees.y[i]+trees.size[i]>top){best=i;top=trees.y[i]+trees.size[i]}
  })
  if(best<0)return
  // The wildfire lights the ground by itself, see wildfire-causes.js.
  if(forest.burn(best))forest.arena.emit('spark',vec(trees.x[best],top-2,trees.z[best]),2.4)
}
const heard={
  blast:(forest,p,radius)=>blow(forest,p,radius),
  excavate:(forest,p,radius)=>blow(forest,p,radius*.6),
  quarryBlast:(forest,p,size)=>blow(forest,p,Math.min(30,size),false),
  planeCrash:(forest,p,size)=>blow(forest,p,Math.min(45,Math.max(12,size)),false),
  lightning:strike
}
export function hear(forest,kind,p,size,dir,obj){
  if(p&&p.z<NATURE.bottom+60&&Object.hasOwn(heard,kind))heard[kind](forest,p,size??0,dir,obj)
}
