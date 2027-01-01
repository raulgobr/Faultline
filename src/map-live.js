import {TAU} from './game/common.js'
import {TYPES} from './game/airliner-types.js'
import {KINDS} from './game/forest-models.js'
import {CELL,heightAt} from './game/terrain.js'
import {NATURE} from './game/world.js'
import {airliner,blaze,circle,color,headingOf,rect} from './map-marks.js'
import {inReservoir} from './map-relief.js'
import {inView} from './map-view.js'

// What lives in the larger world: the woods and what fire and water do to them,
// airliners, cable cars, animals, and the wave of a reactor. Like map-layers.js it is
// drawn in every picture. What has many points is kept on a small canvas, which is
// painted again twice a second at most, and only if its system says that it changed.
const PAUSE=.5
const kept=new WeakMap()
const keep=arena=>{
  if(!kept.has(arena))kept.set(arena,{})
  return kept.get(arena)
}

// One point for each square of a net over the land.
class Raster{
  constructor(net){
    Object.assign(this,net,{next:0,seen:null})
    this.src=document.createElement('canvas')
    this.src.width=this.wide
    this.src.height=this.deep
    this.ctx=this.src.getContext('2d')
    this.pixels=this.ctx.createImageData?.(this.wide,this.deep)??{data:new Uint8ClampedArray(this.wide*this.deep*4)}
  }
  due(revision,t){
    if(revision===this.seen||t<this.next)return false
    this.seen=revision
    this.next=t+PAUSE
    return true
  }
  set(k,r,g,b,a){
    const {data}=this.pixels,o=k*4
    data[o]=r;data[o+1]=g;data[o+2]=b;data[o+3]=a
  }
  draw(c){c.drawImage(this.src,this.left-this.cell*.5,this.top-this.cell*.5,this.wide*this.cell,this.deep*this.cell)}
}

// Burnt land is black, what stands in flames is orange.
const COUNTRY={left:NATURE.left,top:NATURE.top,cell:CELL,wide:Math.round((NATURE.right-NATURE.left)/CELL)+1,deep:Math.round((NATURE.bottom-NATURE.top)/CELL)+1}
function burns(c,fire,own,t){
  if(!fire?.revision)return
  const net=own.burnt??=new Raster(COUNTRY)
  if(net.due(fire.revision,t)){
    const {cells,front}=fire
    for(let k=0;k<cells.length;k++)net.set(k,20,15,14,cells[k]?60+cells[k]*.6:0)
    for(let n=0;n<(front?.count??0);n++){
      const high=front.power?.[n]??1
      net.set(front.k[n],255,96+70*high,24+34*high,110+100*high)
    }
    net.ctx.putImageData(net.pixels,0,0)
  }
  net.draw(c)
}

// The lake behind the broken dam runs dry, and its water is in the valley.
const VALLEY={left:360,top:-1650,cell:10,wide:38,deep:72},WET=.12,MOUTH=-1080   // from there on it is the sea
function spill(c,water,own,t){
  if(!water?.broken)return
  const net=own.water??=new Raster(VALLEY)
  if(net.due(water.field?.revision??t,t)){
    for(let j=0,k=0;j<net.deep;j++)for(let i=0;i<net.wide;i++,k++){
      const x=net.left+i*net.cell,z=net.top+j*net.cell,depth=water.depthAt(x,z)
      if(depth>WET&&(z<MOUTH||heightAt(x,z)>-1))net.set(k,58,152,196,Math.min(240,140+depth*30))
      else if(inReservoir(x,z))net.set(k,104,88,66,240)
      else net.set(k,0,0,0,0)
    }
    net.ctx.putImageData(net.pixels,0,0)
  }
  net.draw(c)
}

// Trees one by one, on a canvas that is kept until the view leaves it.
const SHARP=1                    // pixels a metre from which single trees can be told apart
const NEARBY={r:150,scale:2}     // of the radar: metres to each side and pixels a metre
const LOOKS=['#24573a','#ff8a2e','#17110f','#6d573d']   // green, in flames, black, felled
const DOWN=3,GONE=4
const crown=Object.values(KINDS).map(a=>a.crown/a.tall)   // metres for each metre of height
class Woods{
  constructor(){
    this.src=document.createElement('canvas')
    this.ctx=this.src.getContext('2d')
    this.list=[]
    this.scale=this.r=this.next=0
    this.x=this.z=Infinity
    this.add=i=>this.list.push(i)
  }
  leaves(view){return Math.abs(view.x-this.x)+view.r>this.r+.01||Math.abs(view.z-this.z)+view.r>this.r+.01}
  show(c,forest,view,r,scale,t){
    if(this.leaves(view)||scale!==this.scale||r!==this.r||forest.revision!==this.seen&&t>=this.next)this.paint(forest,view,r,scale,t)
    c.drawImage(this.src,this.x-r,this.z-r,2*r,2*r)
  }
  paint(forest,{x,z},r,scale,t){
    const {src,ctx,list}=this,size=Math.ceil(2*r*scale)
    Object.assign(this,{x,z,r,scale,seen:forest.revision,next:t+PAUSE})
    if(src.width!==size)src.width=src.height=size
    ctx.setTransform(scale,0,0,scale,(r-x)*scale,(r-z)*scale)
    ctx.clearRect(x-r,z-r,2*r,2*r)
    list.length=0
    forest.near(x,z,r*1.42,this.add)
    // The shadow of a crown lies to the south-east, as that of the hills.
    this.crowns(forest,-1,'#0c21189c',.9)
    for(let i=0;i<LOOKS.length;i++)this.crowns(forest,i,LOOKS[i],0)
  }
  crowns(forest,only,tint,aside){
    const {ctx,list}=this,{x,z,size,state,kind}=forest.trees
    ctx.fillStyle=tint
    ctx.beginPath()
    for(const i of list){
      if(state[i]===GONE||only>=0&&(state[i]===DOWN?3:forest.look(i))!==only)continue
      const r=size[i]*(state[i]===DOWN?.06:crown[kind[i]]),u=x[i]+aside,v=z[i]+aside
      ctx.moveTo(u+r,v)
      ctx.arc(u,v,r,0,TAU)
    }
    ctx.fill()
  }
}
function woods(c,arena,view,scale,t,own,near){
  const {forest}=arena
  if(!forest?.trees?.count||view.z-view.r>NATURE.bottom||view.z+view.r<NATURE.top)return
  if(near)(own.near??=new Woods()).show(c,forest,view,NEARBY.r,NEARBY.scale,t)
  else if(scale>=SHARP)(own.wide??=new Woods()).show(c,forest,view,view.r,scale,t)
}

// The land itself, below everything that people have built. `near` for the radar.
export function drawWild(c,arena,view,scale,t,near=false){
  const own=keep(arena)
  woods(c,arena,view,scale,t,own,near)
  burns(c,arena.wildfire,own,t)
  spill(c,arena.reservoir,own,t)
}

// ---- what moves ----
const LEAST=15                   // pixels of the longest side, however far away
function planes(c,list,view,k){
  for(const {type,p,q,speed,state} of list??[]){
    if(!inView(view,p.x,p.z,60))continue
    const t=TYPES[type]??TYPES.narrow,f=Math.max(1,LEAST*k/t.long),turn=headingOf(q)
    const high=Math.min(p.y*.3,16*k),lost=state==='falling',moves=lost||Math.abs(speed)>.4
    if(high>1.5)airliner(c,p.x+high,p.z+high,turn,t.long*f,t.span*f,'#04101a80')
    airliner(c,p.x,p.z,turn,t.long*f,t.span*f,lost?color.fire:moves?'#ffffff':'#b4c6d3','#0b2233',.8*k)
  }
}
function cabins(c,list,view,k){
  for(const {p,side} of list??[]){
    if(!p||!inView(view,p.x,p.z,8))continue
    const w=Math.max(5,6*k)
    rect(c,p.x,p.z,w,w,'#0b2233')
    rect(c,p.x,p.z,w-1.6*k,w-1.6*k,side>0?'#ff7d68':'#7db7ff')
  }
}
// Animals are small: whoever sees a wide piece of land does not see them.
const HERDS=190
function herds(c,list,view,k){
  if(view.r>HERDS)return
  for(const a of list??[]){
    const {x,z}=a.p??a
    if(!a.dead&&inView(view,x,z))circle(c,x,z,1.5*k,'#ecd6a8','#2b2117',.6*k)
  }
}
const FLAMES=12                  // fires that have a mark of their own
function flames(c,fire,view,k,clock){
  const list=fire?.burning?fire.plumes?.list??[]:[]
  for(let i=0;i<Math.min(FLAMES,list.length);i++){
    const {p}=list[i]
    if(inView(view,p.x,p.z,9*k))blaze(c,p.x,p.z,(2.8+Math.sin(clock*4+i)*.43)*k)
  }
}
// The wave of the reactor on its way over land and water.
function wave(c,reactor,k){
  if(reactor?.state!=='blast'||!(reactor.front>0))return
  const {p,front}=reactor
  circle(c,p.x,p.z,front,'#ff9a4a30','#fff1d0',3.4*k)
  if(front>9*k)circle(c,p.x,p.z,front-5*k,null,'#ff8a3c',2.2*k)
}
export function drawLife(c,arena,view,k,clock){
  herds(c,arena.livestock?.list,view,k)
  herds(c,arena.wildlife?.animals,view,k)
  cabins(c,arena.cableway?.cabins,view,k)
  planes(c,arena.airtraffic?.planes,view,k)
  flames(c,arena.wildfire,view,k,clock)
  wave(c,arena.reactor,k)
}
