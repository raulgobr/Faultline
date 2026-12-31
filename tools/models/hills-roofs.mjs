import {FINISH as F} from '../../src/game/finishes.js'
import {Bag,box,face,prism,moulding,rod,beam,turnedOn,hoop,pipe,dice,range,sides} from './hills-tools.mjs'

// Roofs of shingles for Fernhill. A slope lies in its own frame: x along the
// eave, y up the slope, z out of it. The gutter hangs level although the slope
// that carries it leans; all houses pitch within eight degrees of LEAN.
const LEAN=32*Math.PI/180,THICK=.1
export const SLOPE={w:5.5,long:5.2},LOW={w:5,long:2.5}

function courses(bag,w,long,seed){
  const roll=dice(seed),n=Math.round(long/.18),step=long/n
  for(let i=0;i<n;i++){
    const y=-long/2+i*step,z=THICK+.011
    bag.put(F.OWN,face([-w/2,y,z],[w/2,y,z],[w/2,y+step,THICK+.002],[-w/2,y+step,THICK+.002]),face([-w/2,y,THICK-.004],[w/2,y,THICK-.004],[w/2,y,z],[-w/2,y,z]))
    // The thicker tabs of a laminated shingle, never twice at the same place.
    for(let x=-w/2+roll()*.4;x<w/2-.2;x+=1+roll()*1.3){
      const wide=.13+roll()*.2,u=z+.009
      bag.put(F.OWN,face([x,y-.004,u],[x+wide,y-.004,u],[x+wide-.012,y+step,THICK+.006],[x+.012,y+step,THICK+.006]),
        face([x,y-.004,THICK],[x+wide,y-.004,THICK],[x+wide,y-.004,u],[x,y-.004,u]))
    }
  }
}
function underside(bag,w,long,count){
  bag.put(F.WOOD,box(0,0,-.025,w-.04,long-.04,.05,'f'))
  for(let i=0;i<count;i++)bag.put(F.WOOD,box(-w/2+(i+.5)*w/count,-.02,-.12,.07,long-.1,.14,'ft'))
}
// Half a pipe of folded sheet with its hangers, turned back to the level.
function gutter(bag,w,long){
  const c=Math.cos(LEAN),s=Math.sin(LEAN),y=-long/2-.015,z=.045
  // Points as [out, up] of the house, from the edge of the roof.
  const at=([out,up])=>[z+out*s+up*c,y-out*c+up*s]
  const profile=[[.012,.0],[.125,.0],[.125,-.018],[.105,-.04],[.095,-.075],[.02,-.085],[.012,-.085]]
  const strip=(list,finish)=>{
    for(let i=0;i<list.length-1;i++){
      const [za,ya]=at(list[i]),[zb,yb]=at(list[i+1])
      bag.put(finish,face([-w/2,yb,zb],[w/2,yb,zb],[w/2,ya,za],[-w/2,ya,za]))
    }
  }
  strip(profile.slice(1),F.WHITE)
  // The trough: what one sees from a window above.
  strip([[.118,-.006],[.09,-.07],[.02,-.075],[.012,0]].reverse().reverse(),F.GREY)
  for(let i=0;i<Math.round(w/.75);i++){
    const x=-w/2+.3+i*.75,[za,ya]=at([.014,-.004]),[zb,yb]=at([.12,-.004])
    bag.put(F.ALUMINIUM,face([x-.0125,yb,zb],[x+.0125,yb,zb],[x+.0125,ya,za],[x-.0125,ya,za]))
  }
  // Fascia behind it and the drip edge over it.
  bag.put(F.WHITE,box(0,-long/2-.012,-.05,w,.024,.24,'n')).put(F.ALUMINIUM,box(0,-long/2+.01,THICK+.006,w,.05,.004,'n'))
}
function slope({w,long},seed,rafters){
  const bag=new Bag()
  courses(bag,w,long,seed)
  underside(bag,w,long,rafters)
  gutter(bag,w,long)
  bag.put(F.WOOD,...sides.map(s=>box(s*w/2,0,.02,.004,long,.14,'tb')))
  return bag
}
// From afar the slope is one sheet, but it takes the light at the lean of the
// courses. Next to a slope drawn close up it would be another grey otherwise.
function plainSlope({w,long}){
  const sheet=face([-w/2,-long/2,THICK],[w/2,-long/2,THICK],[w/2,long/2,THICK],[-w/2,long/2,THICK])
  const tilt=Math.atan2(.009,long/Math.round(long/.18))
  for(const v of sheet.v){v[3]=0;v[4]=-Math.sin(tilt);v[5]=Math.cos(tilt)}
  return new Bag().put(F.OWN,sheet,box(0,0,.05,w,long,.1,'nf')).put(F.WOOD,box(0,0,-.03,w-.04,long-.04,.06,'f'))
    .put(F.WHITE,box(0,-long/2-.06,-.0,w,.1,.16))
}

// Caps over the ridge, as wide as the box and as steep as it is high.
const RIDGE={w:5,h:.12,d:.4}
function ridge(){
  const bag=new Bag(),{w,h,d}=RIDGE,n=20,step=w/n
  for(let i=0;i<n;i++)for(const s of sides){
    const a=-w/2+i*step,b=a+step+.01,up=.014
    bag.put(F.OWN,face([a,h/2+up,0],[a,-h/2+up,s*d/2],[b,-h/2+.002,s*d/2],[b,h/2+.002,0].map(v=>v)),face([a,h/2+up,0],[a,h/2-.01,0],[a,-h/2-.01,s*d/2],[a,-h/2+up,s*d/2]))
  }
  return outwards(bag)
}
// Both slopes of a ridge look up, whichever way their corners went round.
function outwards(bag){
  for(const mesh of bag.sets.values())for(let i=0;i<mesh.v.length;i+=3){
    const [a,b,c]=mesh.v.slice(i,i+3)
    if(a[4]>=0)continue
    for(const v of new Set([a,b,c]))if(!v.up){v[3]*=-1;v[4]*=-1;v[5]*=-1;v.up=true}
    mesh.v[i+1]=c;mesh.v[i+2]=b
  }
  return bag
}
const plainRidge=()=>outwards(new Bag().put(F.OWN,...sides.map(s=>face([-RIDGE.w/2,RIDGE.h/2+.01,0],[-RIDGE.w/2,-RIDGE.h/2+.01,s*RIDGE.d/2],[RIDGE.w/2,-RIDGE.h/2+.01,s*RIDGE.d/2],[RIDGE.w/2,RIDGE.h/2+.01,0]))))

// The board along an open gable, in the frame of the slope.
const RAKE={w:.05,long:5.2,d:.25}
function rake(){
  const {long,d}=RAKE,bag=new Bag().put(F.WHITE,box(0,0,0,.05,long,d),...sides.map(s=>box(s*.012,0,.085,.05,long+.02,.075,'tb')),...sides.map(s=>box(s*.02,-long/2+.16,-.1,.05,.32,.12)))
  return bag.put(F.ALUMINIUM,box(0,0,d/2+.004,.1,long,.006,'n'))
}

// A downpipe from the outlet of the gutter to its shoe over the lawn.
function downpipe(h){
  const bag=new Bag(),w=.075,d=.055,x=0,top=h/2,wall=.045
  const run=(a,b)=>bag.put(F.WHITE,beam(a,b,w,d,'e'))
  run([x,top,.53],[x,top-.12,.53]);run([x,top-.1,.54],[x,top-.42,wall]);run([x,top-.38,wall],[x,-h/2+.2,wall]);run([x,-h/2+.23,wall],[x,-h/2+.1,.2])
  for(const s of [-.018,.018])bag.put(F.WHITE,box(s,(top-.38-h/2+.2)/2,wall+d/2+.003,.012,h-.6,.006,'ntb'))
  for(const t of [.16,.55,.86])bag.put(F.WHITE,box(x,top-.4-t*(h-.7),wall,.12,.03,d+.014,'n'))
  // A stone that keeps the water off the wall.
  return bag.put(F.CONCRETE,prism([[-.14,-h/2-.02],[.14,-h/2-.02],[.12,-h/2+.05],[-.12,-h/2+.05]],.08,.62),box(0,-h/2+.052,.36,.15,.004,.5,'nlrb'))
}
const plainPipe=h=>new Bag().put(F.WHITE,box(0,-.1,.045,.08,h-.3,.06,'nt'),beam([0,h/2,.52],[0,h/2-.3,.045],.075,.055,'e'))

// ---- the chimney ----
// Its foot leans on the gable, the head carries two pots. Both keep their size.
const HEAD={w:.85,h:1.2,d:1.15},FOOT={w:1,h:2.3,d:1.7}
function head(){
  const bag=new Bag(),{w,h,d}=HEAD,top=h/2
  bag.put(F.OWN,box(0,-.12,0,w,h-.24,d,'tb'))
  // Courses that step out and in again.
  for(const [y,k,high] of [[top-.6,.04,.075],[top-.3,.04,.075],[top-.225,.09,.075],[top-.15,.05,.075]])bag.put(F.OWN,box(0,y,0,w+k*2,high,d+k*2))
  bag.put(F.CONCRETE,box(0,top-.09,0,w+.16,.05,d+.16),...[0,1,2,3].map(k=>{
    const a=k%2?(d+.16)/2:(w+.16)/2,b=k%2?(w+.16)/2:(d+.16)/2
    return face([-a,top-.065,b],[a,top-.065,b],[a-.2,top+.03,b-.2],[-a+.2,top+.03,b-.2]).turned(1,k*Math.PI/2)
  }),box(0,top+.015,0,w-.2,.03,d-.2,'b'))
  const pot=[[.13,0],[.115,.06],[.105,.3],[.125,.32],[.125,.37],[.09,.375]]
  for(const s of sides)bag.put(F.TERRACOTTA,turnedOn(pot,9,0,top+.03,s*.27))
  // A hood of wire and sheet keeps the sparks in one of them.
  bag.put(F.DARK_STEEL,...range(4,i=>rod([Math.sin(i*1.571)*.1,top+.38,.27+Math.cos(i*1.571)*.1],[Math.sin(i*1.571)*.1,top+.52,.27+Math.cos(i*1.571)*.1],.006,3)),turnedOn([[.17,0],[0,.07]],9,0,top+.52,.27))
  return bag
}
const plainHead=()=>new Bag().put(F.OWN,box(0,-.12,0,HEAD.w,HEAD.h-.24,HEAD.d,'tb'),box(0,.33,0,HEAD.w+.14,.2,HEAD.d+.14)).put(F.CONCRETE,box(0,.5,0,HEAD.w+.18,.13,HEAD.d+.18,'b'))
  .put(F.TERRACOTTA,...sides.map(s=>rod([0,.56,s*.27],[0,.97,s*.27],.115,8,true)))
function foot(plain=false){
  const bag=new Bag(),{w,h,d}=FOOT,y=h/2
  bag.put(F.OWN,box(0,-.25,0,w,h-.5,d,'tb'))
  // Shoulders, stepped course by course up to the shaft.
  const n=plain?1:6
  for(let i=0;i<n;i++)bag.put(F.OWN,box(0,y-.5+(i+.5)*.5/n,0,w-(plain?.08:.15*(i+1)/n),.5/n,d-(plain?.28:.55*(i+1)/n),'b'))
  if(plain)return bag
  bag.put(F.CONCRETE,box(0,-y+.06,0,w+.12,.12,d+.12,'b')).put(F.DARK_STEEL,box(w/2+.01,-y+.42,0,.02,.26,.34,'l'),box(w/2+.03,-y+.42,.1,.03,.03,.09,'l'))
  return bag.put(F.STONE,box(0,.02,0,w+.05,.07,d+.05))
}

export function* roofs(){
  const shade={reach:.16,strength:.8}
  const flat=({w,long})=>({p:[0,0,THICK/2],s:[w,long,THICK]})
  yield {name:'hillRoof',box:flat(SLOPE),parts:plainSlope(SLOPE).parts,shade:false}
  // No baked shade on the shingles: half a roof can be drawn close up while the
  // other half is still plain, and both have to be the same grey.
  yield {name:'hillRoof+',box:flat(SLOPE),parts:slope(SLOPE,31,8).parts,shade:false}
  yield {name:'hillEave',box:flat(LOW),parts:plainSlope(LOW).parts,shade:false}
  yield {name:'hillEave+',box:flat(LOW),parts:slope(LOW,32,7).parts,shade:false}
  const cap={p:[0,0,0],s:[RIDGE.w,RIDGE.h,RIDGE.d]},board={p:[0,0,0],s:[RAKE.w,RAKE.long,RAKE.d]}
  yield {name:'hillRidge',box:cap,parts:plainRidge().parts,shade:false}
  yield {name:'hillRidge+',box:cap,parts:ridge().parts,shade:false}
  yield {name:'hillRake',box:board,parts:[[F.WHITE,box(0,0,0,RAKE.w,RAKE.long,RAKE.d)]],shade:false}
  yield {name:'hillRake+',box:board,parts:rake().parts,shade:false}
  for(const [name,h] of [['hillPipe',2.7],['hillPipeTall',5.25]]){
    const frame={p:[0,0,.045],s:[.08,h,.06]}
    yield {name,box:frame,parts:plainPipe(h).parts,shade:false}
    yield {name:name+'+',box:frame,parts:downpipe(h).parts,shade}
  }
  const top={p:[0,0,0],s:[HEAD.w,HEAD.h,HEAD.d]},base={p:[0,0,0],s:[FOOT.w,FOOT.h,FOOT.d]}
  yield {name:'hillStack',box:top,parts:plainHead().parts,shade:false}
  yield {name:'hillStack+',box:top,parts:head().parts,shade}
  yield {name:'hillHearth',box:base,parts:foot(true).parts,shade:false}
  yield {name:'hillHearth+',box:base,parts:foot().parts,shade}
}
export {hoop,pipe,moulding}
