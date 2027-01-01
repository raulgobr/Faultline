import {PITCH,clamp} from './game/common.js'
import {LANDS,onLand} from './game/world.js'
import {crossingAt,crossings} from './game/navigation.js'
import {arrow,blaze,carriage,circle,color,landing as lander,rect,road,stateColor,tornado,unit,walker} from './map-marks.js'
import {SEA} from './map-paint.js'
import {WIDE,inView,pin} from './map-view.js'

// Everything of the map that moves or changes from one moment to the next. It is
// drawn over the sheets of map-sheets.js in every picture.
export const OFFSHORE=120 // metres outside the overview from which a ship is still marked
export const bridges=arena=>arena.bridges??arena.city.bridges??[]

export function crossingState(b){
  if(!b||!b.roadOpen||b.deck.some(u=>!u.standing))return 'Closed'
  if(b.units.some(u=>!u.standing||u.condition<.999||u.cells.some(c=>!c.alive||c.health<.999)))return 'Damaged'
  return 'Open'
}

export function drawBridge(c,b,view,k){
  const alongX=b.k%2===1,point=crossings.find(a=>a.k===b.k)
  if(!point||!inView(view,point.x,point.z,120))return
  // Fixed joint stations mark gaps even as severed panels drift or sink.
  // Cell positions, in contrast, follow the current pose of a standing deck.
  c.save()
  c.rotate(-b.k*Math.PI/2)
  for(const u of b.deck){
    const z=-(u.start+u.end)*.5,len=u.end-u.start
    if(!u.standing){
      rect(c,b.road,z,15,len,'#6a303557')
      for(const sign of [-1,1])road(c,b.road-5,z-sign*2.7,10,sign*5.4,Math.max(.82,k*.75),'#ff7662')
      continue
    }
    const broken=u.condition<.999||u.cells.some(a=>!a.alive||a.health<.999)
    rect(c,b.road,z,15,len+.11,broken?stateColor.Damaged:stateColor.Open)
    rect(c,b.road,z,12.7,len+.13,broken?'#684d36':'#18394a')
    rect(c,b.road,z,.7,len*.58,'#b0c7ca')
  }
  c.restore()
  for(const u of b.deck)if(u.standing)for(const a of u.cells){
    if(a.alive&&a.health>=.999)continue
    const w=alongX?a.s.z:a.s.x,d=alongX?a.s.x:a.s.z
    rect(c,a.p.x,a.p.z,w,d,a.alive?'#e6a14e':'#ff695f')
    if(!a.alive)rect(c,a.p.x,a.p.z,w-.82,d-.82,SEA)
  }
  for(const pier of b.pylons)for(const post of pier.legs){
    const p=post.rest
    rect(c,p.x,p.z,4.2,4.2,'#041824')
    rect(c,p.x,p.z,3,3,!post.standing?stateColor.Closed:post.condition<.999?stateColor.Damaged:'#d9e8e8')
  }
}

// Blocks without electricity, cut at the shores. Found anew only when the grid
// says that something has changed. On a wide map the lamps of the districts tell it.
const dimmed=new WeakMap()
export function darkBlocks(power){
  if(!power?.cells)return []
  const known=dimmed.get(power)
  if(known?.revision===power.revision)return known.list
  const list=[]
  for(const l of LANDS)for(let i=Math.floor(l.left/PITCH);i*PITCH<l.right;i++)for(let j=Math.floor(l.top/PITCH);j*PITCH<l.bottom;j++){
    if(power.cells[(i+32)*64+j+32])continue
    const x0=Math.max(l.left,i*PITCH),x1=Math.min(l.right,(i+1)*PITCH),z0=Math.max(l.top,j*PITCH),z1=Math.min(l.bottom,(j+1)*PITCH)
    list.push({x:(x0+x1)*.5,z:(z0+z1)*.5,w:x1-x0,d:z1-z0})
  }
  dimmed.set(power,{revision:power.revision,list})
  return list
}
function outage(c,arena,view){
  const list=darkBlocks(arena.power)
  for(let i=0;i<list.length;i++){
    const a=list[i]
    if(inView(view,a.x,a.z,28))rect(c,a.x,a.z,a.w,a.d,'#02070db0')
  }
}

// Water in the streets, in strips along x. The raster is that of the land, so
// that it stands still while the view moves.
const WET=.12,DEEP=1.3
function flooded(c,flood,view){
  if(!flood?.active)return
  const step=Math.max(6,view.r/26)
  for(const l of LANDS){
    const start=(from,low)=>from+Math.max(0,Math.floor((low-from)/step))*step
    const x0=start(l.left,view.x-view.r),z0=start(l.top,view.z-view.r)
    const x1=Math.min(l.right,view.x+view.r),z1=Math.min(l.bottom,view.z+view.r)
    for(let z=z0;z<z1;z+=step){
      const d=Math.min(step,l.bottom-z)
      let from=x0,was=0
      for(let x=x0;;x+=step){
        const depth=x<x1?flood.depthAt(Math.min(x+step*.5,l.right-1),z+d*.5):0,now=depth>DEEP?2:depth>WET?1:0
        if(now!==was){
          const to=Math.min(x,l.right)
          if(was)rect(c,(from+to)*.5,z+d*.5,to-from,d,was>1?'#2f93c4b8':'#58b4d680')
          from=x;was=now
        }
        if(x>=x1)break
      }
    }
  }
}

// Cars on the rails and beside them. Their long side is along z.
function trains(c,arena,view,k){
  for(const train of arena.train?.trains??[])for(const {p,q,s} of train.cars??[]){
    if(!p||!inView(view,p.x,p.z,20))continue
    const turn=q?Math.atan2(1-2*(q.x*q.x+q.y*q.y),2*(q.x*q.z+q.w*q.y)):Math.PI*.5
    carriage(c,p.x,p.z,turn,Math.max(s?.z??14,6*k),k)
  }
}

function traffic(c,arena,view,k,clock,wide){
  for(const car of arena.cars){
    if(car.wrecked||!inView(view,car.p.x,car.p.z))continue
    rect(c,car.p.x,car.p.z,car.axis?3.5:1.55,car.axis?1.55:3.5,'#a1b3c062')
  }
  for(const fall of arena.falling){
    c.save()
    c.translate(fall.p.x,fall.p.z)
    c.rotate(Math.atan2(fall.dir.z,fall.dir.x))
    rect(c,0,0,Math.abs(Math.sin(fall.angle))*fall.s.y+Math.abs(Math.cos(fall.angle))*fall.s.x,fall.s.z,'#c5975fbd')
    c.restore()
  }
  for(const site of arena.fx?.fires??[])if(inView(view,site.p.x,site.p.z,9*k))blaze(c,site.p.x,site.p.z,(2.8+Math.sin(clock*4)*.43)*k)
  // Before they enter the world they are outside the overview.
  const rim=view.r-10*k
  for(const o of arena.landings??[]){
    const {x,z}=o.p
    if(!inView(view,x,z,wide?OFFSHORE:20))continue
    if(wide)lander(c,o,k,clamp(x,view.x-rim,view.x+rim),clamp(z,view.z-rim,view.z+rim))
    else lander(c,o,k)
  }
  for(const u of arena.response?.units??[])if(!u.aboard&&inView(view,u.p.x,u.p.z,12*k))unit(c,u,k)
  for(const {p} of arena.response?.missiles??[])circle(c,p.x,p.z,k*2.6,'#fff2c2',color.enemy,k*1.2)
}

export const giant=arena=>{
  const a=arena.boss
  return a?.p&&a.hp>0&&a.alive!==false?a:null
}
export const twister=arena=>{
  const a=arena.disasters?.active
  return a?.kind==='tornado'&&a.p?a:null
}
// How far the blast of a reactor will reach, and the ground that nobody goes back
// to: [{p,r,tone}], the widest first.
function reactorRings(c,rings,k,clock){
  for(const {p,r,tone} of rings??[]){
    const beat=tone==='bad'?.5+.5*Math.sin(clock*5):0
    circle(c,p.x,p.z,r,tone==='bad'?'#ff3b2b22':'#e6d23a2b',tone==='bad'?color.enemy:'#e6d23a',(1.6+beat*1.4)*k)
  }
}
// The two largest dangers are drawn over everything else, and stay on the rim of
// the picture while they are outside.
export function drawDangers(c,arena,view,k,clock){
  reactorRings(c,arena.reactor?.rings,k,clock)
  for(const [who,draw] of [[twister(arena),tornado],[giant(arena),walker]])if(who){
    const {x,z,inside}=pin(view,who.p,15*k)
    draw(c,x,z,inside?k:k*.72,clock)
  }
}

export function drawLayers(c,arena,view,k,clock,wide=false){
  if(view.r<=WIDE)outage(c,arena,view)
  flooded(c,arena.flood,view)
  for(const b of bridges(arena))drawBridge(c,b,view,k)
  trains(c,arena,view,k)
  traffic(c,arena,view,k,clock,wide)
}

export function locator(c,player,k){
  const {x,z}=player.eye
  c.save();c.translate(x,z);c.rotate(-player.yaw)
  const wedge=c.createRadialGradient(0,0,2*k,0,0,34*k)
  wedge.addColorStop(0,'#91eaff65');wedge.addColorStop(1,'#7ae8ff00')
  c.fillStyle=wedge;c.beginPath();c.moveTo(0,0);c.arc(0,0,34*k,-2.36,-.78);c.fill()
  arrow(c,k)
  c.restore()
}

// In the broad channel the local radar can contain nothing but open
// water. Point to a real shoreline, independent of the player's heading.
export function coastBearing(c,view,k){
  if(onLand(view.x,view.z)||crossingAt(view.x,view.z,44))return
  let dx,dz,r=Infinity
  for(const land of LANDS){
    const x=clamp(view.x,land.left,land.right)-view.x
    const z=clamp(view.z,land.top,land.bottom)-view.z
    const d=Math.hypot(x,z)
    if(d<r){dx=x;dz=z;r=d}
  }
  if(r<view.r-8)return
  c.save()
  c.translate(view.x,view.z)
  c.rotate(Math.atan2(dz,dx))
  const end=view.r*.79
  for(const side of [-1,1])road(c,end-5*k,side*6*k,5*k,-side*6*k,2.4*k,'#97d8d1')
  c.restore()
}

export function sight(c,target,k,t){
  const {x,z}=target.p
  const rise=.7*Math.sin(t*5)
  circle(c,x,z,(10+rise)*k,'#ffb22b1e','#101c27',3.3*k)
  circle(c,x,z,(10+rise)*k,null,color.target,1.61*k)
  for(let i=0;i<4;i++){
    const dx=Math.cos(i*Math.PI/2),dz=Math.sin(i*Math.PI/2)
    road(c,x+dx*8*k,z+dz*8*k,7*dx*k,7*dz*k,1.6*k,color.target)
  }
}
