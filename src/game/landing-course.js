import {EDGE,clamp} from './common.js'
import {landAt} from './world.js'
import {inView} from './spawn-sight.js'

// The way of a landing craft over the water. A course is a smooth line that is
// laid once and then followed by the metre, so nothing is searched or
// allocated under way.
//   xs, zs  points every STEP metres     length  metres in all
const STEP=2,GRAIN=40
// Metres of water that the middle of a hull keeps from everything built. The
// last run to the quay is a little closer at its end than any turn may be.
export const CLEAR=18
const FAIRWAY={left:-440,right:440,top:-725,bottom:330}
// Outer corners of the main island, and the bridges that cut the harbour in
// three: no course leads under one, standing or not.
const CORNER=[EDGE-4.5,EDGE+16.5],BRIDGE=8
export function openWater(x,z,margin=CLEAR){
  if(x<FAIRWAY.left||x>FAIRWAY.right||z<FAIRWAY.top||z>FAIRWAY.bottom||landAt(x,z,-margin))return false
  const ax=Math.abs(x),az=Math.abs(z)
  if(ax>CORNER[0]-margin&&ax<CORNER[1]+margin&&az>CORNER[0]-margin&&az<CORNER[1]+margin)return false
  if(z<-EDGE&&z>-470&&Math.abs(x-56)<BRIDGE+margin)return false
  return !(ax>EDGE&&Math.abs(z-(x<0?56:-56))<BRIDGE+margin)
}

// Join cubic curves, each given by four points, into one course.
export function lay(...curves){
  const px=[],pz=[],at=[0]
  for(const [a,b,c,d] of curves)for(let i=px.length?1:0;i<=GRAIN;i++){
    const t=i/GRAIN,u=1-t,k0=u*u*u,k1=3*u*u*t,k2=3*u*t*t,k3=t*t*t
    px.push(k0*a.x+k1*b.x+k2*c.x+k3*d.x)
    pz.push(k0*a.z+k1*b.z+k2*c.z+k3*d.z)
    const n=px.length
    if(n>1)at.push(at[n-2]+Math.hypot(px[n-1]-px[n-2],pz[n-1]-pz[n-2]))
  }
  const length=at.at(-1),count=Math.max(2,Math.ceil(length/STEP)+1),gap=length/(count-1)
  const xs=new Float64Array(count),zs=new Float64Array(count)
  for(let i=0,k=1;i<count;i++){
    const s=Math.min(length,i*gap)
    while(k<at.length-1&&at[k]<s)k++
    const t=clamp((s-at[k-1])/(at[k]-at[k-1]||1),0,1)
    xs[i]=px[k-1]+(px[k]-px[k-1])*t
    zs[i]=pz[k-1]+(pz[k]-pz[k-1])*t
  }
  return {xs,zs,gap,length}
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
export function free({xs,zs}){
  for(let i=0;i<xs.length;i++)if(!openWater(xs[i],zs[i]))return false
  return true
}

// A place seen from a slip: metres out from the quay and metres to its side.
export const off=({x,z,dx,dz},out,side)=>({x:x-dx*out-dz*side,z:z-dz*out+dx*side})
const toward=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t})

// In to the berth from anywhere: one bend, then straight at the quay. `ahead`
// is the direction in which the craft is under way already, if it is.
const RUN=34
export function inbound(slip,berth,from,ahead=null){
  const line=off(slip,berth+RUN,0),reach=Math.hypot(from.x-line.x,from.z-line.z)
  const mouth=off(slip,berth+RUN+clamp(reach*.42,12,70),0)
  const bend=ahead?{x:from.x+ahead.fx*reach*.4,z:from.z+ahead.fz*reach*.4}:toward(from,mouth,.55)
  const end=off(slip,berth,0)
  return lay([from,bend,mouth,line],[line,toward(line,end,.33),toward(line,end,.67),end])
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
const IDEAL=150,LEAST=112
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
// The harbour does not move, so every course from open water to a slip is laid
// once, when somebody asks for that slip. The best ones come first.
const charts=new Map()
function chartOf(slip,berth){
  let chart=charts.get(slip.id)
  if(chart)return chart
  charts.set(slip.id,chart={near:[],far:[],home:[]})
  const collect=(outs,sides,into)=>{
    for(const out of outs)for(const side of sides){
      const from=off(slip,berth+out,side)
      if(!openWater(from.x,from.z))continue
      const course=inbound(slip,berth,from)
      if(course.length>=LEAST&&free(course))into.push(course)
    }
  }
  collect(OUTS,SIDES,chart.near)
  collect(FAR_OUTS,FAR_SIDES,chart.far)
  chart.near.sort((a,b)=>Math.abs(a.length-IDEAL)-Math.abs(b.length-IDEAL))
  for(const hand of [1,-1])for(const swing of [38,25]){
    const back=backing(slip,berth,hand,swing)
    if(!free(back))continue
    for(const out of [120,80,60])for(const side of [170,240,110]){
      const to=off(slip,berth+out,-side*hand)
      if(!openWater(to.x,to.z))continue
      const ahead=outbound(slip,berth,hand,swing,to)
      if(free(ahead))chart.home.push({back,ahead,to})
    }
  }
  chart.home.sort((a,b)=>Math.abs(a.ahead.length-230)-Math.abs(b.ahead.length-230))
  return chart
}
// Another hull lies there already.
function crowded(arena,x,z){
  for(const o of arena.landings)if((o.p.x-x)**2+(o.p.z-z)**2<45*45)return true
  for(const o of arena.boats)if(o.afloat&&(o.p.x-x)**2+(o.p.z-z)**2<50*50)return true
  return false
}
// The best course in from a place that nobody is looking at.
export function hiddenCourse(arena,slip,berth){
  for(const course of chartOf(slip,berth).near){
    along(course,0,ends)
    if(!crowded(arena,ends.x,ends.z)&&unseen(arena,ends,ends.fx,ends.fz))return course
  }
  return null
}
// The farthest one, if somebody has the whole harbour in sight.
export function distantCourse(arena,slip,berth,eye){
  const {near,far}=chartOf(slip,berth)
  let best=null,most=-1
  for(const list of [far,near])for(const course of list){
    along(course,0,ends)
    const d=eye?Math.hypot(ends.x-eye.x,ends.z-eye.z):course.length
    if(d<=most||crowded(arena,ends.x,ends.z))continue
    most=d
    best=course
  }
  return best
}
// The way home: astern to one side, then off to where nobody looks.
export function departure(arena,slip,berth){
  const {home}=chartOf(slip,berth)
  return home.find(a=>!inView(arena,a.to,2))??home[0]??null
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
    if(free(course))return course
  }
  return null
}
