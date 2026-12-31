import {EDGE,PITCH,clamp} from './common.js'
import {end} from './harbor.js'
import {WORLD,landAt} from './world.js'
import {inView} from './spawn-sight.js'

// The way of a landing craft over the water. A course is a smooth line that is
// laid once and then followed by the metre, so nothing is searched or
// allocated under way.
//   xs, zs  points every STEP metres     length  metres in all
//   tops    how fast it may be at each of them, for the bends and to come to rest
//   radius  of the tightest bend
const STEP=2,GRAIN=40
// Metres per second at the quay, what engine and brakes can do per second, and
// how hard a hull pulls to the outside of a bend before it slows down.
const TOUCH=.45,BRAKE=1.8,GRIP=2.8
export const CRUISE=14,THRUST=1.7
// Metres of water that the middle of a hull keeps from everything built. The
// last run to the quay is a little closer at its end than any turn may be.
export const CLEAR=18
// Outer corners of the main island, and the bridges that cut the harbour in
// four: no course leads under one, standing or not. The dams are land.
const CORNER=[EDGE-4.5,EDGE+16.5],BRIDGE=8,SPAN=end+8
export function openWater(x,z,margin=CLEAR){
  if(x<WORLD.left+margin||x>WORLD.right-margin||z<WORLD.top+margin||z>WORLD.bottom-margin||landAt(x,z,-margin))return false
  const ax=Math.abs(x),az=Math.abs(z)
  if(ax>CORNER[0]-margin&&ax<CORNER[1]+margin&&az>CORNER[0]-margin&&az<CORNER[1]+margin)return false
  if(az>EDGE&&az<SPAN&&Math.abs(x-PITCH)<BRIDGE+margin)return false
  return !(ax>EDGE&&ax<SPAN&&Math.abs(z-(x<0?PITCH:-PITCH))<BRIDGE+margin)
}

// Take the edge off where a straight line becomes a bend, as a rudder does.
const EASE=3
function soften(from){
  const n=from.length,out=new Float64Array(n)
  for(let i=0;i<n;i++){
    const k=Math.min(EASE,i,n-1-i)
    for(let j=i-k;j<=i+k;j++)out[i]+=from[j]
    out[i]/=2*k+1
  }
  return out
}
function measure(course){
  const {xs,zs,gap}=course,last=xs.length-1,tops=course.tops=new Float64Array(last+1)
  course.radius=1e3
  for(let i=1;i<last;i++){
    const ax=xs[i]-xs[i-1],az=zs[i]-zs[i-1],bx=xs[i+1]-xs[i],bz=zs[i+1]-zs[i]
    const radius=gap/Math.max(1e-3,Math.abs(Math.atan2(ax*bz-az*bx,ax*bx+az*bz)))
    course.radius=Math.min(course.radius,radius)
    tops[i]=Math.sqrt(GRIP*radius)
  }
  tops[last]=TOUCH
  tops[0]=tops[1]
  for(let i=last-1;i>=0;i--)tops[i]=Math.min(tops[i],Math.sqrt(tops[i+1]**2+2*BRAKE*gap))
  return course
}
// Lay a course through these points.
function trace(px,pz){
  const at=[0]
  for(let n=1;n<px.length;n++)at.push(at[n-1]+Math.hypot(px[n]-px[n-1],pz[n]-pz[n-1]))
  const length=at.at(-1),count=Math.max(3,Math.ceil(length/STEP)+1),gap=length/(count-1)
  const xs=new Float64Array(count),zs=new Float64Array(count)
  for(let i=0,k=1;i<count;i++){
    const s=Math.min(length,i*gap)
    while(k<at.length-1&&at[k]<s)k++
    const t=clamp((s-at[k-1])/(at[k]-at[k-1]||1),0,1)
    xs[i]=px[k-1]+(px[k]-px[k-1])*t
    zs[i]=pz[k-1]+(pz[k]-pz[k-1])*t
  }
  return measure({xs:soften(xs),zs:soften(zs),gap,length})
}
// Join cubic curves, each given by four points, into one course.
export function lay(...curves){
  const px=[],pz=[]
  for(const [a,b,c,d] of curves)for(let i=px.length?1:0;i<=GRAIN;i++){
    const t=i/GRAIN,u=1-t,k0=u*u*u,k1=3*u*u*t,k2=3*u*t*t,k3=t*t*t
    px.push(k0*a.x+k1*b.x+k2*c.x+k3*d.x)
    pz.push(k0*a.z+k1*b.z+k2*c.z+k3*d.z)
  }
  return trace(px,pz)
}
// Place and direction after `s` metres.
export function along({xs,zs,gap},s,out){
  const last=xs.length-1,f=clamp(s/gap,0,last-1e-6),i=Math.floor(f),t=f-i
  out.x=xs[i]+(xs[i+1]-xs[i])*t
  out.z=zs[i]+(zs[i+1]-zs[i])*t
  // The direction turns evenly from the middle of one step to the next.
  const j=clamp(t<.5?i-1:i,0,last-2),w=clamp(f-j-.5,0,1)
  const ax=xs[j+1]-xs[j],az=zs[j+1]-zs[j],bx=xs[Math.min(j+2,last)]-xs[j+1],bz=zs[Math.min(j+2,last)]-zs[j+1]
  const fx=ax+(bx-ax)*w,fz=az+(bz-az)*w,k=1/(Math.hypot(fx,fz)||1)
  out.fx=fx*k
  out.fz=fz*k
  return out
}
// The speed that the course allows after `s` metres.
export function paceAt({tops,gap},s){
  const f=clamp(s/gap,0,tops.length-1-1e-6),i=Math.floor(f),a=tops[i]**2,b=tops[i+1]**2
  return Math.sqrt(a+(b-a)*(f-i))
}
export function free({xs,zs}){
  for(let i=0;i<xs.length;i++)if(!openWater(xs[i],zs[i]))return false
  return true
}

// A place seen from a slip: metres out from the quay and metres to its side.
export const off=({x,z,dx,dz},out,side)=>({x:x-dx*out-dz*side,z:z-dz*out+dx*side})
const toward=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t})

// In to the berth from anywhere: a circle to get on course, if the craft is
// under way with a `heading` already, a straight line, a circle, and straight at
// the quay for the last RUN metres. A hand of 1 turns from x towards z.
const RUN=34,RADII=[52,40,30,22],HANDS=[1,-1],NONE=[0],FULL=2*Math.PI
// Metres that it takes to slow down for the tightest circle.
const slowing=speed=>Math.max(0,speed*speed-GRIP*RADII.at(-1))/(2*BRAKE)
const around=a=>((a%FULL)+FULL)%FULL
function legs(from,heading,first,line,end,second,r){
  const ra=first*r,rb=second*r
  const ax=from.x-ra*Math.sin(heading),az=from.z+ra*Math.cos(heading)
  const bx=line.x-rb*Math.sin(end),bz=line.z+rb*Math.cos(end)
  const dx=bx-ax,dz=bz-az,k=ra-rb,rest=dx*dx+dz*dz-k*k
  if(rest<0)return null
  const run=Math.sqrt(rest),way=Math.atan2(dz,dx)-Math.atan2(-k,run)
  const one=first?around(first*(way-heading)):0,two=around(second*(end-way))
  // Seconds, and a little against tight bends that are not needed.
  const cost=run/CRUISE+r*(one+two)/Math.sqrt(GRIP*r)+60/r
  return {ax,az,bx,bz,ra,rb,r,heading,way,one:one*first,two:two*second,cost}
}
function draw({ax,az,bx,bz,ra,rb,r,heading,way,one,two},from,end){
  const px=[from.x],pz=[from.z]
  const arc=(x,z,side,start,angle)=>{
    const n=Math.max(1,Math.ceil(r*Math.abs(angle)/1.5))
    for(let i=0;i<=n;i++){
      const t=start+angle*i/n
      px.push(x+side*Math.sin(t))
      pz.push(z-side*Math.cos(t))
    }
  }
  if(ra)arc(ax,az,ra,heading,one)
  arc(bx,bz,rb,way,two)
  px.push(end.x)
  pz.push(end.z)
  return trace(px,pz)
}
// The quickest one that stays on open water, or null.
export function inbound(slip,berth,from,heading=null,speed=0){
  const line=off(slip,berth+RUN,0),end=off(slip,berth,0),inland=Math.atan2(slip.dz,slip.dx),plans=[]
  const run=heading===null?0:slowing(speed)
  const turn={x:from.x+run*Math.cos(heading??0),z:from.z+run*Math.sin(heading??0)}
  for(const r of RADII)for(const second of HANDS)for(const first of heading===null?NONE:HANDS){
    const plan=legs(turn,heading??0,first,line,inland,second,r)
    if(plan)plans.push(plan)
  }
  plans.sort((a,b)=>a.cost-b.cost)
  for(const plan of plans){
    const course=draw(plan,from,end)
    if(free(course))return course
  }
  return null
}

// Astern in a curve until the bow points along the shore, then away. `hand` is
// the side to which the stern swings, `swing` how far. Next to a bridge there
// is room for a short one only.
export function backing(slip,berth,hand,swing=38){
  return lay([off(slip,berth,0),off(slip,berth+28,0),off(slip,berth+45,swing*.1*hand),off(slip,berth+48,swing*hand)])
}
function outbound(slip,berth,hand,swing,to){
  const from=off(slip,berth+48,swing*hand),ahead=off(slip,berth+52,(swing-62)*hand)
  return lay([from,ahead,toward(ahead,to,.55),to])
}

// --- where a craft enters and leaves the picture -------------------------------

const OUTS=[62,92,128,40],SIDES=[150,-150,118,-118,182,-182,84,-84,0]
const FAR_OUTS=[70,110],FAR_SIDES=[270,-270,225,-225,330,-330]
// Metres that a craft likes to come in from, and the least of them.
const IDEAL=132,LEAST=112
const ends={x:0,z:0,fx:0,fz:0},middle={x:0,z:0}
export function unseen(arena,p,fx,fz){
  if(inView(arena,p,2))return false
  for(let s=-13;s<14;s+=26){
    middle.x=p.x+fx*s
    middle.z=p.z+fz*s
    if(inView(arena,middle,3))return false
  }
  return true
}
// The harbour does not move, so a course from open water to a slip is laid once,
// when somebody asks for it. The places it can begin at come in the order of
// preference.
const charts=new Map()
function chartOf(slip,berth){
  let chart=charts.get(slip.id)
  if(chart)return chart
  const starts=(outs,sides)=>{
    const list=[]
    for(const out of outs)for(const side of sides){
      const from=off(slip,berth+out,side),metres=Math.hypot(out-RUN,side)+RUN
      if(metres>LEAST-6&&openWater(from.x,from.z))list.push({from,metres,course:undefined})
    }
    return list.sort((a,b)=>Math.abs(a.metres-IDEAL)-Math.abs(b.metres-IDEAL))
  }
  charts.set(slip.id,chart={near:starts(OUTS,SIDES),far:starts(FAR_OUTS,FAR_SIDES),home:null})
  return chart
}
function courseFrom(start,slip,berth){
  if(start.course===undefined){
    const course=inbound(slip,berth,start.from)
    start.course=course?.length>=LEAST?course:null
  }
  return start.course
}
// The best course in from a place that nobody is looking at. `clear` tells
// whether a course keeps off everything else that is afloat.
export function hiddenCourse(arena,slip,berth,clear){
  for(const start of chartOf(slip,berth).near){
    if(inView(arena,start.from,2))continue
    const course=courseFrom(start,slip,berth)
    if(!course)continue
    along(course,0,ends)
    if(unseen(arena,ends,ends.fx,ends.fz)&&clear(course))return course
  }
  return null
}
// The farthest one, if somebody has the whole harbour in sight.
export function distantCourse(slip,berth,eye,clear){
  const {near,far}=chartOf(slip,berth),away=({from})=>eye?Math.hypot(from.x-eye.x,from.z-eye.z):0
  for(const start of [...far,...near].sort((a,b)=>away(b)-away(a))){
    const course=courseFrom(start,slip,berth)
    if(course&&clear(course))return course
  }
  return null
}
function homesOf(slip,berth){
  const chart=chartOf(slip,berth)
  if(chart.home)return chart.home
  const list=chart.home=[]
  for(const hand of HANDS)for(const swing of [38,25]){
    const back=backing(slip,berth,hand,swing)
    if(!free(back))continue
    for(const out of [120,80,60])for(const side of [170,240,110]){
      const to=off(slip,berth+out,-side*hand)
      if(!openWater(to.x,to.z))continue
      const ahead=outbound(slip,berth,hand,swing,to)
      if(free(ahead))list.push({back,ahead,to})
    }
  }
  return list.sort((a,b)=>Math.abs(a.ahead.length-230)-Math.abs(b.ahead.length-230))
}
// The way home: astern to one side, then off to where nobody looks. Without
// `anyway` it has to be clear of the others.
export function departure(arena,slip,berth,clear,anyway=true){
  const home=homesOf(slip,berth),open=home.filter(a=>clear(a.back))
  return open.find(a=>!inView(arena,a.to,2))??open[0]??(anyway&&home[0]||null)
}
// From one place on open water to the next, for a craft that is not wanted
// anywhere. `turn` walks around the clock.
export function idleCourse(from,ahead,turn){
  for(let i=0;i<9;i++)for(const reach of [170,110]){
    const angle=Math.atan2(ahead.fz,ahead.fx)+((i+turn)%9-4)*.55
    const to={x:from.x+Math.cos(angle)*reach,z:from.z+Math.sin(angle)*reach}
    if(!openWater(to.x,to.z))continue
    const bend={x:from.x+ahead.fx*reach*.4,z:from.z+ahead.fz*reach*.4}
    const course=lay([from,bend,toward(bend,to,.55),to])
    if(course.radius>RADII.at(-1)&&free(course))return course
  }
  return null
}
