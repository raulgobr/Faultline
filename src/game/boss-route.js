import {PITCH,vec,clamp} from './common.js'
import {AREAS,DAMS,inWorld,onLand,mainGrid,northGrid} from './world.js'
import {LOOP} from './viaduct-route.js'

// The way of the great machine over the lattice of the streets, and through the harbour,
// where every line of the lattice is as good as any other. One search from the place it
// wants to reach fills the whole map, so a machine that is pushed off its way or a
// player who moves along the same block needs no new one. The map goes from Fernhill
// to the sea behind the runways and from there to Meridian. The mountains are not in it.
const LEFT=-19,RIGHT=25,TOP=-20,BOTTOM=28
const W=RIGHT-LEFT+1,D=BOTTOM-TOP+1,NODES=W*D
const STREET=1,WATER=1.15,QUAY=1.7,BLOCK=9,DECK=1.8,ALONG=7,TRACK=.8
const PASSED=8                    // metres from a crossing at which it turns
const AHEAD=15                    // how soon it is back in the middle of the street
const SETTLED=.4                  // so much better another way has to be
const ARRIVE=[95,170],CHANNEL=26  // metres from the player at least and at best, and from land
const index=(i,j)=>(j-TOP)*W+i-LEFT
const inside=(i,j)=>i>=LEFT&&i<=RIGHT&&j>=TOP&&j<=BOTTOM
const lineX=n=>(n%W+LEFT)*PITCH,lineZ=n=>(Math.floor(n/W)+TOP)*PITCH

// Runs of streets, as in AREAS: [axis,line,from,to]. Axis 0 goes along z. Dams and the
// roads through the open country carry one street each, from crossing to crossing.
const middle=(a,b)=>Math.round((a+b)/2/PITCH),before=a=>Math.floor(a/PITCH),after=b=>Math.ceil(b/PITCH)
function runs(){
  const list=DAMS.map(({left,right,top,bottom})=>right-left>bottom-top?
    [1,middle(top,bottom),before(left),after(right)]:[0,middle(left,right),before(top),after(bottom)])
  for(const {left,right,top,bottom} of [mainGrid,northGrid]){
    for(let i=left;i<=right;i++)list.push([0,i,top,bottom])
    for(let j=top;j<=bottom;j++)list.push([1,j,left,right])
  }
  for(const a of AREAS)list.push(...a.streets)
  return list
}
// The four bridges stand in the water on these lines. It steps over their decks.
const decks=[[0,1,-8,-5],[1,1,-8,-5],[1,-1,5,8],[0,1,5,8]]
const onDeck=(i,j)=>decks.some(([axis,line,from,to])=>axis?j===line&&i>=from&&i<=to:i===line&&j>=from&&j<=to)

// The elevated railway stands above some of the streets. It rather takes the next one.
const underTrack=(i,j,axis)=>{
  const a=(axis?i:j)*PITCH,line=(axis?j:i)*PITCH,[from,to]=axis?[LOOP.left,LOOP.right]:[LOOP.top,LOOP.bottom]
  return a>=from&&a<to&&(axis?line===LOOP.top||line===LOOP.bottom:line===LOOP.left||line===LOOP.right)
}

// What it costs to go from one crossing to the next where there is no street.
function ground(i,j,a,b){
  let land=0
  for(let k=0;k<5;k++)if(onLand((i+(a-i)*k/4)*PITCH,(j+(b-j)*k/4)*PITCH))land++
  return !land?WATER:land<5?QUAY:BLOCK
}

let costs=null
function survey(){
  const east=new Float32Array(NODES).fill(Infinity),south=new Float32Array(NODES).fill(Infinity)
  const streets=[new Set(),new Set()]
  // Some streets leave the map. Their numbers would fall into the next row.
  for(const [axis,line,from,to] of runs())for(let k=from;k<to;k++){
    const i=axis?k:line,j=axis?line:k
    if(inside(i,j))streets[axis].add(index(i,j))
  }
  for(let j=TOP;j<=BOTTOM;j++)for(let i=LEFT;i<=RIGHT;i++)for(const axis of [0,1]){
    const a=axis?i+1:i,b=axis?j:j+1,n=index(i,j)
    if(!inside(a,b)||!inWorld(i*PITCH,j*PITCH)||!inWorld(a*PITCH,b*PITCH))continue
    let cost=streets[axis].has(n)?STREET:ground(i,j,a,b)
    const from=onDeck(i,j),to=onDeck(a,b)
    if(from&&to)cost+=ALONG
    else if(from||to)cost+=DECK
    if(underTrack(i,j,axis))cost+=TRACK
    ;(axis?east:south)[n]=cost
  }
  return {east,south}
}

const heap=new Int16Array(NODES*4),keys=new Float32Array(NODES*4)
let count=0
function push(n,key){
  let i=count++
  while(i>0){
    const up=(i-1)>>1
    if(keys[up]<=key)break
    heap[i]=heap[up];keys[i]=keys[up]
    i=up
  }
  heap[i]=n;keys[i]=key
}
function pop(){
  const best=heap[0],n=heap[--count],key=keys[count]
  let i=0
  for(;;){
    let k=i*2+1
    if(k>=count)break
    if(k+1<count&&keys[k+1]<keys[k])k++
    if(keys[k]>=key)break
    heap[i]=heap[k];keys[i]=keys[k]
    i=k
  }
  heap[i]=n;keys[i]=key
  return best
}

export class Route{
  constructor(){
    costs??=survey()
    this.far=new Float32Array(NODES)
    this.next=new Int16Array(NODES)
    this.goal=this.node=-1
    this.at=vec()
  }
  // The crossing nearest to a place that can be reached at all.
  nearest({x,z}){
    let best=-1,least=Infinity
    for(let n=0;n<NODES;n++){
      const d=(lineX(n)-x)**2+(lineZ(n)-z)**2
      if(d<least&&(costs.east[n]<Infinity||costs.south[n]<Infinity)){least=d;best=n}
    }
    return best
  }
  // From everywhere to this place. Returns whether anything has changed.
  plan(target){
    const i=Math.round(target.x/PITCH),j=Math.round(target.z/PITCH)
    let goal=inside(i,j)?index(i,j):-1
    if(goal<0||costs.east[goal]===Infinity&&costs.south[goal]===Infinity)goal=this.nearest(target)
    if(goal===this.goal)return false
    this.goal=goal
    const {far,next}=this,{east,south}=costs
    far.fill(Infinity)
    next.fill(-1)
    count=0
    far[goal]=0
    push(goal,0)
    while(count){
      const key=keys[0],n=pop()
      if(key>far[n])continue
      const col=n%W
      if(col<W-1)relax(far,next,n,n+1,east[n])
      if(col>0)relax(far,next,n,n-1,east[n-1])
      if(n<NODES-W)relax(far,next,n,n+W,south[n])
      if(n>=W)relax(far,next,n,n-W,south[n-W])
    }
    return true
  }
  // What it costs to get to a crossing of the block that a place lies in.
  approach(p,n){
    if(this.far[n]===Infinity)return Infinity
    const dx=Math.abs(p.x-lineX(n)),dz=Math.abs(p.z-lineZ(n))
    const open=Math.min(dx,dz)<9||!onLand(p.x,p.z)
    return this.far[n]+(open?Math.hypot(dx,dz)/PITCH:BLOCK*(dx+dz)/PITCH)
  }
  enter(p){
    const i=Math.floor(p.x/PITCH),j=Math.floor(p.z/PITCH)
    let best=-1,least=this.node>=0&&Math.hypot(p.x-lineX(this.node),p.z-lineZ(this.node))<PITCH*1.2?this.approach(p,this.node)-SETTLED:Infinity
    if(least<Infinity)best=this.node
    for(let k=0;k<4;k++){
      const a=i+(k&1),b=j+(k>>1)
      if(!inside(a,b))continue
      const cost=this.approach(p,index(a,b))
      if(cost<least){least=cost;best=index(a,b)}
    }
    this.node=best<0?this.nearest(p):best
  }
  // The next place to walk to. It joins the middle of the street soon and turns a
  // little before the middle of a crossing.
  toward(p){
    if(this.goal<0)return null
    if(this.node<0)this.enter(p)
    while(this.next[this.node]>=0&&Math.hypot(p.x-lineX(this.node),p.z-lineZ(this.node))<PASSED)this.node=this.next[this.node]
    const x=lineX(this.node),z=lineZ(this.node),dx=x-p.x,dz=z-p.z
    if(Math.abs(dx)<Math.abs(dz))return this.at.set(x,0,p.z+clamp(dz,-AHEAD,AHEAD))
    return this.at.set(p.x+clamp(dx,-AHEAD,AHEAD),0,z)
  }
  place(n,out){return out.set(lineX(n),0,lineZ(n))}
  // Deep water to come from: not too close to the player, and with a short way to them.
  // On its way home the nearest will do.
  landing(p,home=false){
    let best=-1,least=Infinity
    for(let n=0;n<NODES;n++){
      const x=lineX(n),z=lineZ(n)
      if(!deep(x,z)||this.far[n]===Infinity&&!home)continue
      const d=Math.hypot(x-p.x,z-p.z)
      if(!home&&d<ARRIVE[0])continue
      const cost=home?d:this.far[n]*PITCH*.6+Math.abs(d-ARRIVE[1])
      if(cost<least){least=cost;best=n}
    }
    return best<0?null:{x:lineX(best),z:lineZ(best),node:best}
  }
}
// Water all round, and no bridge over it.
function deep(x,z){
  if(!inWorld(x,z)||onDeck(Math.round(x/PITCH),Math.round(z/PITCH)))return false
  for(let k=0;k<8;k++)if(onLand(x+Math.cos(k*Math.PI/4)*CHANNEL,z+Math.sin(k*Math.PI/4)*CHANNEL))return false
  return !onLand(x,z)
}
function relax(far,next,from,to,cost){
  // The table holds short floats. Compared with the long sum, a way that is just as
  // good would look better than itself, for ever and over the whole harbour.
  const d=Math.fround(far[from]+cost)
  if(d>=far[to])return
  far[to]=d
  next[to]=from
  push(to,d)
}
