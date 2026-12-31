// How a sound gets from its source to the listener. Pure geometry with no
// audio nodes, so all of it can be checked without a sound device.
// Distances are metres, times are seconds.
export const SOUND=343
export const TAU=Math.PI*2
export const limit=(x,lo,hi)=>Math.min(hi,Math.max(lo,x))
export const finite=(n,fallback=0)=>Number.isFinite(n)?n:fallback
export const random=(lo,hi)=>lo+(hi-lo)*Math.random()

// Air takes the top off a sound first. This is the frequency that has lost
// 3 dB after a distance, fitted to ISO 9613-1 at 20 °C and 50% humidity.
export const absorption=d=>limit(1000*(640/Math.max(1,d))**.746,420,20000)
// Mid and high frequencies spread almost spherically. The ground and the
// facades keep a low rumble together, so it carries across the city.
export const spread=d=>1/(1+Math.max(0,d)/26)
export const carry=d=>(1+Math.max(0,d)/55)**-.8

// Footprints and roofs of what still stands, copied into small flat records.
// Searching these is several times faster than visiting the real buildings.
export const outlines=towers=>(towers||[]).filter(b=>b.rows?.length!==0)
  .map(({x,z,w,d,top})=>({x,z,w,d,top}))

const dist=(ax,ay,az,bx,by,bz)=>Math.hypot(ax-bx,ay-by,az-bz)
// Plan-view length of the way past the corners on one side of a building.
function around(b,from,to,dx,dz,side){
  const route=[]
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const x=b.x+sx*b.w*.5,z=b.z+sz*b.d*.5
    if((dx*(z-from.z)-dz*(x-from.x))*side>0)route.push({x,z,along:x*dx+z*dz})
  }
  route.sort((p,q)=>p.along-q.along).push(to)
  let last=from,length=0
  for(const p of route){length+=Math.hypot(p.x-last.x,p.z-last.z);last=p}
  return length
}
// Extra metres a wavefront must travel around or over the buildings between
// two points. Zero means a clear line. A sound just past a corner loses
// little and one deep behind a tower loses a lot, as with a real barrier.
// A structure that breaks radiates from its whole shell. Mark it as exposed
// and the building around the source does not count.
export function detour(towers,from,to,exposed=false){
  const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z
  const length=Math.hypot(dx,dy,dz)
  if(!(length>.5))return 0
  const plan=Math.hypot(dx,dz),low=Math.min(from.y,to.y)
  let extra=0
  for(const b of towers||[]){
    if(b.rows?.length===0||low>=b.top)continue
    let start=0,end=1
    const cx=b.x-from.x,cz=b.z-from.z,hx=b.w*.5,hz=b.d*.5
    if(Math.abs(dx)<1e-6){if(Math.abs(cx)>=hx)continue}
    else{
      const a=(cx-hx)/dx,c=(cx+hx)/dx
      start=Math.max(start,Math.min(a,c));end=Math.min(end,Math.max(a,c))
    }
    if(start>=end)continue
    if(Math.abs(dz)<1e-6){if(Math.abs(cz)>=hz)continue}
    else{
      const a=(cz-hz)/dz,c=(cz+hz)/dz
      start=Math.max(start,Math.min(a,c));end=Math.min(end,Math.max(a,c))
    }
    if(start>=end)continue
    if(Math.abs(dy)>1e-6){
      // Only the part of the path below the roof is behind the building.
      const roof=(b.top-from.y)/dy
      if(dy<0)start=Math.max(start,roof)
      else end=Math.min(end,roof)
    }else if(from.y>=b.top)continue
    const through=(end-start)*length
    // The source itself often lies on a facade or just inside a breach.
    if(!(through>1.6))continue
    if(end>=1){extra+=exposed?0:Math.min(.12,through*.03);continue}
    if(start<=0){extra+=through*.09;continue}
    const ax=from.x+dx*start,az=from.z+dz*start,ex=from.x+dx*end,ez=from.z+dz*end
    const over=dist(from.x,from.y,from.z,ax,b.top,az)+Math.hypot(ex-ax,ez-az)+dist(ex,b.top,ez,to.x,to.y,to.z)-length
    extra+=Math.max(0,Math.min(over,around(b,from,to,dx,dz,1)-plan,around(b,from,to,dx,dz,-1)-plan))+.02
  }
  return Math.min(extra,30)
}
// Barrier loss grows with frequency and with the detour. A resonance-free
// low-pass and a small level drop approximate it with a single filter.
export const muffle=extra=>extra>0?{cut:Math.max(360,1750/(1+Math.sqrt(extra*2))),
  gain:10**(-(2+5*Math.sqrt(Math.min(extra,9)/9))/20)}:{cut:20000,gain:1}

// Bearing relative to the view, -1 left to 1 right. A source close to the
// head or straight above it has no clear side.
export function bearing(ear,p,width=3,edge=.92){
  const x=p.x-ear.eye.x,z=p.z-ear.eye.z
  return finite(limit((z*ear.dir.x-x*ear.dir.z)/Math.max(width,Math.hypot(x,z)),-edge,edge))
}
// Sound from behind loses a little brightness to the outer ear.
export function behind(ear,p){
  const x=p.x-ear.eye.x,z=p.z-ear.eye.z
  return Math.max(0,-(x*ear.dir.x+z*ear.dir.z)/Math.max(6,Math.hypot(x,z)))
}

// Walls and closed windows between a room and whatever is outside the house.
const FACADE={cut:640,gain:.42}
// `home` is the building that the listener is in, if any.
export const shutOut=(home,p)=>!!home&&(Math.abs(p.x-home.x)>home.w*.5+.4||Math.abs(p.z-home.z)>home.d*.5+.4||p.y>home.top+1)
export function indoors(home,p,way){
  if(!shutOut(home,p))return way
  return {cut:Math.min(way.cut,FACADE.cut),gain:way.gain*FACADE.gain}
}

// Everything one event needs to know about its way to the listener. Lows
// bend around a corner more easily, so they lose less than the highs.
// A facade or a fireball is not a point, so loss starts at its surface.
export function place(ear,p,towers,{exposed=false,radius=0}={}){
  const distance=finite(dist(p.x,p.y,p.z,ear.eye.x,ear.eye.y,ear.eye.z),1e6),gap=Math.max(0,distance-radius)
  const screen=indoors(ear.home,p,muffle(detour(towers,ear.eye,p,exposed)))
  return {distance,pan:bearing(ear,p,3+radius),
    cut:Math.min(absorption(gap),screen.cut)*(1-.3*behind(ear,p)),
    high:spread(gap)*screen.gain,low:carry(gap)*Math.sqrt(screen.gain)}
}

// The place of something so large or so loud that it carries across the city,
// as Loops.set() expects it. `level` is that of its lows and `high` the share
// that its highs lose on top. Fills `out`, because it is asked on every tick.
export function afar(ear,p,radius,out){
  const x=p.x-ear.eye.x,y=p.y-ear.eye.y,z=p.z-ear.eye.z,distance=finite(Math.sqrt(x*x+y*y+z*z),1e6),gap=Math.max(0,distance-radius)
  const shut=shutOut(ear.home,p)
  out.distance=gap
  out.pan=bearing(ear,p,3+radius)
  out.level=carry(gap)*(shut?.6:1)
  out.high=spread(gap)/carry(gap)*(shut?FACADE.gain:1)
  out.cut=Math.min(absorption(gap),shut?FACADE.cut:20000)*(1-.3*behind(ear,p))
  // Doppler of a source that moves with `v`, for a listener who may move too.
  const v=p.v,away=((finite(v?.x)-finite(ear.dx))*x+(finite(v?.y)-finite(ear.dy))*y+(finite(v?.z)-finite(ear.dz))*z)/Math.max(1,distance)
  out.rate=limit(SOUND/(SOUND+limit(away,-149,225)),.66,1.58)
  return out
}

// Select the nearest source for a continuous sound. Pitch follows relative
// radial velocity, so an object passing across the view only shifts down
// as it recedes.
export function nearest(ear,list,match,range){
  let best=null,near=range*range*9
  const {eye}=ear
  for(const obj of list||[]){
    if(!obj?.p||!match(obj))continue
    const {x,y,z}=obj.p
    const d=(x-eye.x)**2+(y-eye.y)**2+(z-eye.z)**2
    if(d<near){near=d;best=obj}
  }
  if(!best)return {level:0,pan:0,rate:1}
  const x=best.p.x-eye.x,y=best.p.y-eye.y,z=best.p.z-eye.z
  const drive=finite(best.velocity)*finite(best.sign,1)
  const vx=finite(best.v?.x,finite(best.velocity?.x,best.axis?drive:0))
  const vy=finite(best.v?.y,finite(best.velocity?.y))
  const vz=finite(best.v?.z,finite(best.velocity?.z,best.axis?0:drive))
  const relative=finite((x*(vx-finite(ear.dx))+y*(vy-finite(ear.dy))+z*(vz-finite(ear.dz)))/Math.max(1,Math.sqrt(near)))
  const rate=limit(SOUND/(SOUND+limit(relative,-149,225)),.66,1.58)
  return {level:finite(Math.max(0,1.1/(1+near/(range*range))-.11)),pan:bearing(ear,best.p),rate:finite(rate,1),
    distance:Math.sqrt(near),best}
}

const probes=Array.from({length:8},(_,i)=>[Math.cos(i*TAU/8),Math.sin(i*TAU/8)])
const REACH=74
// Eight probes find the walls around the listener. Open water, parks and a
// flight over the roofs return little. The two sides of the head keep their
// own arrival time, so the nearer wall answers first.
export function surroundings(eye,dir,towers){
  let power=0,total=0,inside=0
  const sides=[{power:0,total:0},{power:0,total:0}]
  const close=[]
  for(const b of towers||[]){
    if(b.rows?.length===0||!(b.top>eye.y-.5)||Math.abs(b.x-eye.x)>98||Math.abs(b.z-eye.z)>98)continue
    close.push(b)
    if(eye.y<b.top&&Math.abs(b.x-eye.x)<b.w*.5&&Math.abs(b.z-eye.z)<b.d*.5)inside=1
  }
  for(const [vx,vz] of probes){
    let near=REACH
    for(const b of close){
      const dx=b.x-eye.x,dz=b.z-eye.z
      const x=dx*Math.sign(vx)-b.w*.5,z=dz*Math.sign(vz)-b.d*.5
      const a=Math.max(1e-6,Math.abs(vx)),c=Math.max(1e-6,Math.abs(vz))
      const start=Math.max(x/a,z/c),end=Math.min((x+b.w)/a,(z+b.d)/c)
      if(start>=0&&start<=end&&start<near)near=start
    }
    if(near>=REACH)continue
    const strength=1/(1+(near/32)**2)
    total+=near*strength
    power+=strength
    const turn=dir?vz*dir.x-vx*dir.z:0
    for(let i=0;i<2;i++){
      const share=strength*Math.max(0,i?turn:-turn)
      sides[i].power+=share
      sides[i].total+=near*share
    }
  }
  const back=s=>({gain:limit(s.power/2.2,0,1),delay:s.power?limit(s.total/s.power*2/SOUND+.008,.03,.4):.25})
  return {gain:.021+.235*power/8,delay:power?limit(total/power*2/SOUND+.012,.038,.259):.226,
    left:back(sides[0]),right:back(sides[1]),inside}
}
