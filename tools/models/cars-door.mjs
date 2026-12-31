import {TAU} from '../../src/game/common.js'
import {doorBoxes} from '../../src/game/car-door.js'
import {FINISH as F} from '../../src/game/finishes.js'
import {merge,sheet,sweep,cut,steps,mix,vertex,lathe,block} from '../../src/game/automotive-mesh.js'
import {rolled,section,around,offset,at,normal,plus,mended} from './cars-tools.mjs'
import {bendy} from './cars-body.mjs'

// The front door as a piece of its own, for a car whose driver has got out,
// and the dark opening that it leaves behind. Metres, still in its place.
const DEEP=.055
const ROWS=[2,2.9,3.86,4,4.14,4.9,6,7,7.58,7.87,8,8.14,8.9,9.9,10.8,11.4,12],ROUGH=[2,4,6,7.9,8.1,10,12]
// The dark sheet lies close over the round shoulder, so it bends with it.
const DARK=[2,4,6,7.9,8.1,9,10,10.7,11.4,12]

class Leaf{
  constructor(fine,house){
    const {doors,frame}=fine.fine,low=Math.min(...doors.path.map(p=>p[1])),foot=doors.path.findIndex(p=>p[1]===low)
    this.fine=fine;this.house=house;this.low=low
    this.front=doors.path.slice(0,foot+1)
    this.shut=doors.split??doors.path.at(-1)[0]
    this.frame={from:frame.from,to:frame.split??frame.to,top:frame.top}
    this.memo=new Map()
  }
  hinge(y){
    const l=this.front
    for(let i=1;i<l.length;i++)if(y>=l[i][1]){
      const [a,b]=[l[i-1],l[i]]
      return mix(b[0],a[0],Math.min(1,(y-b[1])/(a[1]-b[1])))
    }
    return l.at(-1)[0]
  }
  // t runs from the hinge to the lock, k is a row of the body.
  spot(t,k){
    const key=t.toFixed(5)+','+k.toFixed(5)
    let s=this.memo.get(key)
    if(s)return s
    const {fine}=this,{skin}=fine
    let y=.6*this.low+.4,a=0,v=k
    for(let i=0;i<4;i++){
      a=fine.z(mix(this.hinge(y)+.007,this.shut-.007,t))
      const sill=skin.level(a,this.low+.007)
      v=k<2.9?mix(sill,Math.max(sill+.01,2.9),(k-2)/.9):Math.max(sill+.01,fine.row(a,k))
      y=skin.profile(a,v)[1]
    }
    this.memo.set(key,s=[a,v])
    return s
  }
  on(t,k,lift=0){const [a,v]=this.spot(t,k);return this.fine.skin.row(a,v,lift)}
  rim(rows,n){
    const last=rows.at(-1),ways=[...steps(0,1,n).map(t=>[t,2]),...rows.slice(1).map(k=>[1,k]),...steps(1,0,n).slice(1).map(t=>[t,last]),...rows.slice(1,-1).reverse().map(k=>[0,k])]
    return ways.map(([t,k])=>this.on(t,k))
  }
  skin(rows,n,lift=0){
    const {skin}=this.fine
    return sheet(steps(0,1,n),rows,(t,k)=>skin.point(...this.spot(Math.max(0,Math.min(1,t)),k)),{flip:true,uv:(t,k,p)=>[p[2]*.2+.5,p[1]],ab:flank}).raised(lift)
  }
}
// Flat coordinates for cutting: along the car and up.
const flank=(a,b,p)=>[p[2],p[1]]
const inward=v=>vertex(at(v),normal(v).map(x=>-x))

function panel(leaf,rows,n,near){
  const out={paint:[leaf.skin(rows,n)],trim:[],dark:[],bright:[],glass:[],rubber:[]}
  const rim=leaf.rim(rows,n),c=leaf.on(.5,6.5)
  out.paint.push(rolled(rim,rim.map(v=>vertex(plus(at(v),at(v).map((x,k)=>x-c[k])),normal(v))),{r:.003,depth:DEEP,closed:true}))
  // Door card: padded top, armrest with a pull, pocket and loudspeaker.
  out.trim.push(leaf.skin(ROUGH,6,-DEEP).reversed())
  const card=(t0,t1,k,m)=>steps(t0,t1,m).map(t=>inward(leaf.on(t,k,-DEEP+.002)))
  if(near)out.trim.push(sweep(card(.14,.9,7.2,6),section([[.045,-.002],[.04,.05],[.026,.062],[-.02,.062],[-.05,.03],[-.075,-.002]]),{caps:true}),
    sweep(card(.12,.86,4.6,5),section([[.06,-.002],[.055,.04],[.045,.044],[-.05,.03],[-.07,-.002]]),{caps:true}),
    sweep(card(.03,.97,11.4,5),section([[.04,-.002],[.03,.022],[-.03,.024],[-.045,-.002]]),{caps:true}))
  if(near){
    const s=inward(leaf.on(.17,5.1,-DEEP)),spin=Math.atan2(s[3],s[5])
    const ring=(profile,d)=>lathe(profile,18).turned(0,Math.PI/2).turned(1,spin).moved(s[0]+s[3]*d,s[1],s[2]+s[5]*d)
    out.dark.push(ring([[.062,0],[.062,.003],[0,.006]],.002))
    out.trim.push(ring([[.078,-.004],[.076,.006],[.064,.008],[.062,.002]],0))
    out.bright.push(sweep(card(.3,.46,9.4,4),section([[.013,-.002],[.01,.014],[-.01,.014],[-.013,-.002]]),{caps:true}))
  }
  // Frame of the window with its pane.
  const {house,frame}=leaf,a=house.z(frame.from),b=house.z(frame.to),line=bendy([[a,house.up(-.1)],[a,house.up(frame.top)],[b,house.up(frame.top)],[b,house.up(-.1)]],.05)
  const path=offset(line,-.026).map(([s,h])=>house.wall.on(s,h)),bar=section([[.021,-.03],[.021,-.0015],[.018,.001],[-.018,.001],[-.021,-.0015],[-.021,-.03],[.021,-.03]])
  out.paint.push(sweep(path,bar))
  const w=house.list.find(g=>g.name==='front'),low=w.low??house.spec.house.v0,high=w.high??house.spec.house.v1
  const edge=house.house.frame(w.from,w.to,low,high,.045,near?.12:.4).path.map(([s,v])=>house.house.row(s,v))
  if(near)out.rubber.push(sweep(around(edge,c),section([[.015,.0015],[-.006,.0015],[-.011,-.009],[-.006,-.024],[.015,-.026]]),{closed:true}))
  const pane=sheet(steps(w.from-.01,w.to+.01,near?6:2),steps(low-.02,high+.02,near?4:2),(s,v)=>house.house.point(s,v),{flip:true,h:.003,k:.003}).raised(-.011)
  out.glass.push(pane,pane.reversed())
  if(near)out.paint.push(leaf.fine.grips.paint[1])
  return out
}
// What stays dark behind an open door, with a dim view of seat, wheel and end
// of the dashboard in low relief. The shut door of the body lies underneath.
function opening(leaf){
  const {house,frame,fine,low}=leaf,lift=fine.fine.moulding?.017:.009
  const hole=leaf.skin(DARK,6,lift),rim=leaf.rim(DARK,8).map(v=>vertex(plus(at(v),normal(v),lift),normal(v)))
  const a=house.z(frame.from),b=house.z(frame.to)
  const window=sheet(steps(a+.012,b-.012,5),[-.06,.2,.6,1,frame.top-.05],(s,v)=>house.house.point(s,v),{flip:true,h:.003,k:.003,ab:flank}).raised(lift)
  const grip=fine.grips.paint[1].bounds(),cap=block(grip.p,grip.s.map(x=>x+.014),.006)
  const seal=around(rim,leaf.on(.5,6.5)),lock=leaf.on(.985,7.6,lift)
  const belt=fine.skin.point(fine.z((leaf.front[0][0]+leaf.shut)/2),12)[1],z0=leaf.front[0][0],z1=leaf.shut
  // Cut out of the dark itself, so that nothing sinks into its curve.
  const flat=(points,k)=>merge(...[hole,window].map(m=>cut(m,points.map(([t,y])=>[mix(z0,z1,t),y]))[0].raised(k)))
  const seat=[[[.42,low+.13],[.99,low+.13],[.99,low+.33],[.5,low+.34],[.42,low+.29]],[[.8,low+.3],[.99,low+.3],[.99,belt+.1],[.93,belt+.12],[.86,belt+.02]],[[.95,belt+.15],[.99,belt+.15],[.99,belt+.29],[.95,belt+.28]]]
  const wheel=steps(0,TAU,12).slice(0,-1).map(q=>[.36+.035*Math.cos(q)+.06*Math.sin(q),belt-.03+.15*Math.sin(q)])
  return {dark:[hole,window,cap],trim:[...seat.map((s,i)=>flat(s,.002+i*.001)),flat([[.03,belt-.36],[.17,belt-.34],[.24,belt-.08],[.2,belt-.015],[.03,belt-.015]],.002)],
    rubber:[flat(wheel,.003),
      sweep(seal,section([[-.004,-.002-lift],[-.008,.005],[-.02,.005],[-.024,-.004]]),{closed:true})],
    steel:[sweep(steps(.08,.92,4).map(t=>leaf.on(t,2.5,lift)),section([[.018,-.002],[.016,.003],[-.016,.003],[-.018,-.002]]),{caps:true}),
      block([lock[0],lock[1],lock[2]-.02],[.018,.05,.03],.004)]}
}
export function* door(name,{fine,house,grips}){
  fine.grips=grips
  const leaf=new Leaf(fine,house),boxes=doorBoxes(name),shade={reach:.25,strength:.8}
  const finish=o=>[[F.OWN,o.paint],[F.PLASTIC,o.trim],[F.GAP,o.dark],[F.ALUMINIUM,o.bright],[F.RUBBER,o.rubber],[F.STEEL,o.steel]]
    .filter(([,list])=>list?.length).map(([f,list])=>[f,mended(merge(...list))])
  const both=function*(piece,suffix,parts,more={shade}){
    const {p,s}=boxes[piece]
    yield {name:name+piece+'R'+suffix,box:boxes[piece],parts,...more}
    yield {name:name+piece+'L'+suffix,box:{p:[-p[0],p[1],p[2]],s},parts:parts.map(([f,m])=>[f,m.mirrored()]),...more}
  }
  yield* both('Hollow','',finish(opening(leaf)))
  for(const [suffix,rows,n,near] of [['+',ROWS,9,true],['',ROUGH,4,false]]){
    const made=panel(leaf,rows,n,near)
    yield* both('Door',suffix,finish(made))
    if(!near)yield* both('Pane','',[[F.OWN,merge(...made.glass)]],{shade:false})
  }
}
