import {FINISH as F} from '../../src/game/finishes.js'
import {Bag,box,soft,face,prism,moulding,rod,beam,pipe,field,disc,ball,turnedOn,hoop,dice,range,sides,TAU} from './hills-tools.mjs'
import {lantern} from './hills-joinery.mjs'

// The church of Fernhill: pointed windows with leaded glass, buttresses, the
// portal, the tower of boards with its clock, the belfry and the spire. Metres;
// z=0 is the wall for what sits on one, y=0 the foot of what stands.

// The line of a pointed arch, `out` metres outside the opening: up on the right,
// over the tip and down on the left.
function pointed(half,low,spring,out=0,n=7){
  const r=half*2+out,end=Math.acos(half/r)
  const right=range(n,i=>{const a=end*i/(n-1);return [-half+Math.cos(a)*r,spring+Math.sin(a)*r]})
  return [[half+out,low],...right,...right.slice(0,-1).reverse().map(([x,y])=>[-x,y]),[-half-out,low]]
}
// Stone or wood between two such lines: its front and both edges.
function band(bag,finish,inner,outer,z0,z1,from=0,to=inner.length-1){
  const at=([x,y],z)=>[x,y,z]
  for(let i=from;i<to;i++){
    const a=inner[i],b=inner[i+1],c=outer[i+1],d=outer[i]
    bag.put(finish,face(at(a,z1),at(d,z1),at(c,z1),at(b,z1)),face(at(d,z1),at(d,z0),at(c,z0),at(c,z1)),face(at(a,z0),at(a,z1),at(b,z1),at(b,z0)))
  }
}
// ---- windows ----
const LANCET={w:.95,h:2.3,d:.12}
// A flat strip of lead between two points.
const lead=(a,b,z,w=.011)=>{
  const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy),nx=-dy/l*w/2,ny=dx/l*w/2
  return face([a[0]-nx,a[1]-ny,z],[b[0]-nx,b[1]-ny,z],[b[0]+nx,b[1]+ny,z],[a[0]+nx,a[1]+ny,z])
}
// Diamonds of lead over one light.
function lattice(bag,x0,x1,y0,y1,z,step=.17,k=1.5){
  for(const s of sides)for(let c=y0-(x1-x0)*k;c<y1+(x1-x0)*k;c+=step){
    // y=c+k*u for u from 0 at one side to the width at the other.
    const from=Math.max(0,(y0-c)/k),to=Math.min(x1-x0,(y1-c)/k)
    if(to-from<.03)continue
    const x=u=>s>0?x0+u:x1-u,p=[x(from),c+k*from],q=[x(to),c+k*to]
    bag.put(F.DARK_STEEL,s>0?lead(p,q,z):lead(q,p,z))
  }
}
function lancet(){
  const bag=new Bag(),half=LANCET.w/2,low=-LANCET.h/2,spring=LANCET.h/2-.25,edge=pointed(half,low,spring)
  band(bag,F.STONE,edge,pointed(half,low,spring,.15),0,.1)
  // The hood over the arch ends in two knobs.
  const n=edge.length
  band(bag,F.STONE,pointed(half,low,spring,.15),pointed(half,low,spring,.22),0,.145,1,n-2)
  bag.put(F.STONE,...sides.map(s=>ball(s*(half+.185),spring-.02,.07,.055,7,5)),moulding([[0,low+.02],[.17,low-.035],[.17,low-.085],[.1,low-.11],[0,low-.11]],-half-.24,half+.24,true))
  bag.put(F.OWN,prism(edge,.01,.028,'ns'))
  // Two lights with a wheel over them.
  const wide=half-.03,small=wide/2-.012
  for(const s of sides){
    const at=(m)=>m.moved(s*(wide/2+.014),0,0),line=pointed(small,low,spring-.28,0,5),out=pointed(small,low,spring-.28,.03,5),light=new Bag()
    band(light,F.STONE,line,out,.02,.07)
    lattice(light,-small,small,low+.05,spring-.28,.031)
    // Panes of coloured glass in the middle of each light.
    for(const [y,f] of [[low+.42,F.RED_LENS],[low+1.0,F.AMBER_LENS],[low+1.5,F.RED_LENS]])light.put(f,face([0,y-.125,.03],[.083,y,.03],[0,y+.125,.03],[-.083,y,.03]))
    bag.with(light,at)
  }
  bag.put(F.STONE,box(0,(low+spring-.2)/2,.045,.05,spring-.2-low,.05,'ntb'),hoop(0,spring+.3,.045,.155,.022,16,4)).put(F.AMBER_LENS,disc(0,spring+.3,.026,.06,10,.006))
    .put(F.DARK_STEEL,...range(6,i=>lead([Math.cos(i*TAU/6)*.06,spring+.3+Math.sin(i*TAU/6)*.06],[Math.cos(i*TAU/6)*.14,spring+.3+Math.sin(i*TAU/6)*.14],.034,.014)),...[.55,1.15].map(y=>box(0,low+y,.05,LANCET.w,.014,.014,'nlr')))
  return bag
}
function plainLancet(){
  const half=LANCET.w/2,low=-LANCET.h/2,spring=LANCET.h/2-.25
  return new Bag().put(F.STONE,prism(pointed(half,low-.08,spring,.17,3),0,.09,'n'),box(0,0,.12,.05,LANCET.h,.012,'ntb')).put(F.OWN,prism(pointed(half,low,spring,0,3),.09,.105,'ns'))
}
// ---- a buttress of ashlar in two steps ----
const BUTTRESS={w:.52,h:3.5,d:.8}
function buttress(rich=true){
  const bag=new Bag(),{w,d}=BUTTRESS,edge=[[0,0],[d,0],[d,.35],[d-.06,.4],[d-.06,1.6],[d-.3,2],[d-.3,2.95],[0,3.5]]
  // Convex pieces one above the other, drawn sideways.
  for(const p of [[[0,0],[d,0],[d,.35],[d-.06,.4],[0,.4]],[[0,.4],[d-.06,.4],[d-.06,1.6],[d-.3,2],[0,2]],[[0,2],[d-.3,2],[d-.3,2.95],[0,3.5]]])
    bag.put(F.STONE,prism(p,-w/2,w/2).turned(1,-Math.PI/2))
  if(!rich)return bag
  for(const [y,z] of [[.4,d-.06],[.7,d-.06],[1,d-.06],[1.3,d-.06],[2.28,d-.3],[2.58,d-.3],[2.86,d-.3]]){
    bag.put(F.GAP,box(0,y,z+.0015,w,.011,.002,'nlrtb'),...sides.map(s=>box(s*(w/2+.0015),y,z/2,.002,.011,z,'tbfn')))
    bag.put(F.GAP,box((Math.round(y*10)%2?1:-1)*.07,y+.15,z+.0015,.011,.29,.002,'nlrtb'))
  }
  // Coping stones that overhang the weathered steps.
  for(const [a,b] of [[[d-.02,1.58],[d-.34,2.06]],[[d-.26,2.93],[-.02,3.53]]])bag.put(F.STONE,beam([0,a[1],a[0]],[0,b[1],b[0]],w+.09,.07))
  return edge.length?bag:bag
}
// ---- the portal ----
const PORTAL={w:2.6,h:3.3,d:.4}
function portal(){
  const bag=new Bag(),half=.92,low=.32,spring=1.95,line=(o,n=9)=>pointed(half,low,spring,o,n)
  // Three orders of stone, each further out, with a slim shaft in every corner.
  band(bag,F.STONE,line(0),line(.1),0,.1);band(bag,F.STONE,line(.1),line(.22),0,.2);band(bag,F.STONE,line(.22),line(.36),0,.3)
  band(bag,F.STONE,line(.36),line(.43),0,.36,1,line(0).length-2)
  for(const s of sides)for(const [o,z] of [[.1,.14],[.22,.25]]){
    const x=s*(half+o-.005)
    bag.put(F.STONE,turnedOn([[.075,low],[.075,low+.06],[.05,low+.1],[.043,low+.13],[.043,spring-.16],[.055,spring-.14],[.05,spring-.1],[.08,spring-.02],[.08,spring+.03]],9,x,0,z))
  }
  // Two leaves of boards on strap hinges that branch, clear of the stones behind.
  const door=new Bag()
  door.put(F.WOOD_TINT,prism(line(0),.0,.045,'ns')).put(F.GAP,box(0,1.7,.0465,.014,2.8,.002,'nlrtb'))
  const top=x=>spring+Math.sqrt(Math.max(0,(2*half)**2-(Math.abs(x)+half)**2))
  for(let i=1;i<12;i++){const x=-half+i*half/6;if(i!==6)door.put(F.GAP,box(x,(low+top(x))/2,.0465,.007,top(x)-low,.002,'nlrtb'))}
  for(const s of sides){
    for(const y of [.72,1.35,1.95])door.put(F.BLACK,beam([s*.9,y,.052],[s*.16,y,.052],.05,.012),...sides.flatMap(t=>[pipe([[s*.5,y,.055],[s*.4,y+t*.09,.055],[s*.28,y+t*.11,.055],[s*.22,y+t*.06,.055]],.011,4),pipe([[s*.72,y,.055],[s*.64,y+t*.07,.055],[s*.56,y+t*.08,.055]],.011,4)]),...range(4,i=>ball(s*(.82-i*.18),y,.062,.014,5,3)))
    door.put(F.BLACK,hoop(s*.12,1.28,.075,.065,.011,12,4),disc(s*.12,1.35,.05,.045,10,.014),box(s*.12,1.12,.05,.05,.12,.01,'n'))
  }
  bag.with(door,m=>m.moved(0,0,.08))
  // Steps of stone with rails of iron, and a mat.
  bag.put(F.STONE,...range(4,i=>soft(0,.31-i*.08+(-.04),.62+i*.34+.12,3.0+i*.24,.08,1.5-(i?1.16:0)+(i?.0:0),.012,'n')),box(0,.13,.75,3.0,.26,1.4,'nb'))
  for(const s of sides)bag.put(F.BLACK,pipe([[s*1.42,.3,.55],[s*1.42,1.2,.55],[s*1.42,.95,1.75],[s*1.42,.0,1.75]],.018,6),pipe([[s*1.42,.75,.55],[s*1.42,.52,1.75]],.011,5),ball(s*1.42,1.22,.55,.035,8,5),...range(5,i=>rod([s*1.42,.25-i*.05,.75+i*.2],[s*1.42,1.16-i*.042,.75+i*.2],.008,4)))
  bag.put(F.ROPE,box(0,.317,.75,1.4,.014,.7,'b'))
  lantern(bag,-1.62,2.35);lantern(bag,1.62,2.35)
  // The board with the hours, without a word that could be read.
  bag.put(F.WOOD,box(1.72,1.55,.05,.52,.72,.05,'n')).put(F.WHITE,box(1.72,1.55,.077,.44,.62,.004,'nlrtb')).put(F.BLACK,...range(7,i=>box(1.68+(i%3)*.02,1.79-i*.075,.0795,.3-(i%3)*.05,.018,.001,'nlrtb')))
  return bag
}
const plainPortal=()=>new Bag().put(F.STONE,prism(pointed(.92,0,1.95,.36,4),0,.28,'n'),box(0,.15,.75,3,.3,1.4,'nb'),box(0,.07,1.6,3.6,.14,.7,'nb')).put(F.WOOD_TINT,prism(pointed(.92,.3,1.95,0,4),.28,.29,'ns')).put(F.GAP,box(0,1.8,.292,.02,3,.002,'nlrtb'))
// ---- the tower ----
const TOWER={w:4.1,h:9.3}
function tower(){
  const bag=new Bag(),{w,h}=TOWER,z=w/2,foot=.62,roll=dice(33),n=52,step=(h-foot-.3)/n
  for(let k=0;k<4;k++){
    const side=new Bag()
    for(let i=0;i<n;i++){const y=foot+.08+i*step;side.put(F.WOOD_TINT,face([-w/2+.1,y,z+.017],[w/2-.1,y,z+.017],[w/2-.1,y+step,z+.003],[-w/2+.1,y+step,z+.003]),face([-w/2+.1,y,z],[w/2-.1,y,z],[w/2-.1,y,z+.017],[-w/2+.1,y,z+.017])).put(F.GAP,face([-w/2+.1,y+step-.012,z+.0068],[w/2-.1,y+step-.012,z+.0068],[w/2-.1,y+step,z+.0058],[-w/2+.1,y+step,z+.0058]))}
    side.put(F.WHITE,...sides.map(s=>box(s*(w/2-.09),(foot+h)/2,z+.016,.2,h-foot,.04,'ntb')),moulding([[z,7.42],[z+.1,7.38],[z+.1,7.33],[z+.03,7.28],[z+.03,7.12],[z,7.12]],-w/2-.03,w/2+.03))
    // Field stones under a sill.
    for(let r=0;r<2;r++)for(let i=0;i<7;i++){const a=w/7,x=-w/2+(i+.5)*a+(r?.0:0);side.put(F.STONE,field(x+(roll()-.5)*.05,.16+r*.3,z+.02,a-.03-roll()*.05,.27,.03+roll()*.02,.03))}
    side.put(F.CONCRETE,box(0,.31,z-.02,w,.62,.08,'nb')).put(F.STONE,moulding([[z+.01,foot+.09],[z+.1,foot+.03],[z+.1,foot-.02],[z+.02,foot-.02]],-w/2-.06,w/2+.06))
    // Cornice with brackets under the belfry.
    side.put(F.WHITE,moulding([[z+.3,h+.17],[z+.3,h+.1],[z+.2,h+.02],[z+.12,h],[z+.12,h-.16],[z,h-.2]],-w/2-.25,w/2+.25),...range(9,i=>box(-w/2+.25+i*(w-.5)/8,h-.04,z+.16,.1,.2,.18,'nt')))
    bag.with(side,m=>m.turned(1,k*Math.PI/2))
  }
  return bag.put(F.OWN,box(0,h/2,0,w-.02,h,w-.02,'tb')).put(F.ROOFING,box(0,h+.16,0,w+.5,.02,w+.5,'b'))
}
const plainTower=()=>new Bag().put(F.OWN,box(0,TOWER.h/2,0,TOWER.w,TOWER.h,TOWER.w,'tb')).put(F.STONE,box(0,.31,0,TOWER.w+.1,.62,TOWER.w+.1,'b')).put(F.WHITE,box(0,TOWER.h+.05,0,TOWER.w+.5,.24,TOWER.w+.5),box(0,7.3,0,TOWER.w+.12,.2,TOWER.w+.12),...sides.flatMap(s=>sides.map(t=>box(s*(TOWER.w/2-.06),TOWER.h/2,t*(TOWER.w/2-.06),.22,TOWER.h,.22,'tb'))))
// ---- the clock ----
function clock(rich=true){
  const bag=new Bag(),n=rich?32:14,r=.72
  bag.put(F.BLACK,turnedOn([[r,-.02],[r,.03],[r-.03,.055],[r-.09,.055],[r-.1,.03]],n).turned(0,Math.PI/2)).put(F.WHITE,disc(0,0,.0,r-.09,n,.03))
  const mark=(i,m,a,b,w)=>{const t=i/m*TAU,c=Math.cos(t),s=Math.sin(t);return lead([s*a,c*a],[s*b,c*b],.032,w)}
  bag.put(F.BLACK,...range(12,i=>mark(i,12,.46,.57,i%3?.03:.05)),...(rich?range(60,i=>mark(i,60,.585,.605,.008)):[]))
  bag.put(F.BLACK,prism([[-.016,-.09],[.016,-.09],[.03,.3],[0,.4],[-.03,.3]],.04,.05).turned(2,.9),prism([[-.012,-.12],[.012,-.12],[.018,.44],[0,.54],[-.018,.44]],.052,.06).turned(2,-1.35))
  return rich?bag.put(F.BRASS,disc(0,0,.06,.035,12,.012)).put(F.BLACK,hoop(0,0,.034,.61,.005,32,3)):bag
}
// ---- the belfry ----
const BELFRY={w:3.5,h:3.1}
function belfry(rich=true){
  const bag=new Bag(),{w,h}=BELFRY,z=w/2-.1,low=-1.05,spring=.45,r=.8,n=rich?8:4
  for(let k=0;k<4;k++){
    const side=new Bag(),arc=range(n*2+1,i=>[Math.cos(i/(n*2)*Math.PI)*r,spring+Math.sin(i/(n*2)*Math.PI)*r]),half=w/2-.36
    // The wall around an opening with a round head.
    side.put(F.WHITE,...sides.map(s=>box(s*(half+r)/2,(-h/2+spring)/2,z-.05,half-r,spring+h/2,.1,'ntb')),box(0,(-h/2+low)/2,z-.05,r*2,low+h/2,.1,'nlrb'))
    for(let i=0;i<n*2;i++){const [a,b]=arc[i],[c,d]=arc[i+1],e=i<n?half:-half;side.put(F.WHITE,face([a,b,z],[e,b,z],[e,d,z],[c,d,z]),face([a,b,z-.12],[a,b,z],[c,d,z],[c,d,z-.12]))}
    side.put(F.WHITE,box(0,(spring+r+h/2)/2,z-.05,half*2,h/2-spring-r,.1,'nlrt'),...sides.map(s=>face([s*r,low,z-(s>0?.12:0)],[s*r,low,z-(s>0?0:.12)],[s*r,spring,z-(s>0?0:.12)],[s*r,spring,z-(s>0?.12:0)]))).put(F.GAP,box(0,.1,z-.32,r*2.2,h-.4,.02,'nlrtb'))
    // Slats that throw the sound down and keep the rain out.
    for(let i=0,m=rich?15:7;i<m;i++){
      const y=low+(i+.4)*(spring+r-low)/m,x=y<spring?r:Math.sqrt(Math.max(.01,r*r-(y-spring)**2)),t=(spring+r-low)/m*1.15
      side.put(F.GREY,face([-x,y,z-.03],[x,y,z-.03],[x,y+t,z-.19],[-x,y+t,z-.19]))
      if(rich)side.put(F.GREY,face([-x,y-.018,z-.03],[x,y-.018,z-.03],[x,y,z-.03],[-x,y,z-.03]))
    }
    if(rich){
      // Archivolt with its keystone, sill, pilasters on the corners.
      band(side,F.WHITE,arc,arc.map(([x,y])=>[x*1.13,spring+(y-spring)*1.13]),z,z+.04)
      side.put(F.WHITE,prism([[-.07,spring+r-.03],[.07,spring+r-.03],[.1,spring+r+.17],[-.1,spring+r+.17]],z,z+.08,'n'),box(0,low-.03,z+.05,r*2+.3,.08,.16,'n'),...sides.map(s=>box(s*r*1.07,(low+spring)/2,z+.02,.1,spring-low,.05,'nt')))
      side.put(F.WHITE,moulding([[w/2+.3,h/2+.16],[w/2+.3,h/2+.09],[w/2+.18,h/2],[w/2+.1,h/2-.02],[w/2+.1,h/2-.14],[w/2,h/2-.17]],-w/2-.25,w/2+.25),...range(8,i=>box(-w/2+.22+i*(w-.44)/7,h/2-.04,w/2+.13,.09,.15,.15,'nt')))
    }
    bag.with(side,m=>m.turned(1,k*Math.PI/2))
  }
  for(const a of sides)for(const b of sides){
    bag.put(F.WHITE,box(a*(w/2-.19),0,b*(w/2-.19),.4,h,.4,'tb'))
    if(rich)bag.put(F.WHITE,box(a*(w/2-.19),-h/2+.12,b*(w/2-.19),.48,.24,.48,'b'),box(a*(w/2-.19),h/2-.42,b*(w/2-.19),.47,.07,.47),box(a*(w/2-.19),h/2-.34,b*(w/2-.19),.44,.05,.44))
  }
  return bag.put(F.WHITE,box(0,h/2+.06,0,w+.56,.2,w+.56,rich?'lrfn':''))
}
// ---- the spire ----
const SPIRE={w:3.9,h:9.8}
function spire(rich=true){
  const bag=new Bag(),{w,h}=SPIRE,rows=rich?34:7,m=8,over=w/2*1.12
  // A foot that spreads, then straight to the tip.
  const radius=t=>over*(1-t)+(t<.12?(.12-t)*2.2*over*.55:0),y=t=>-h/2+t*h
  const spot=(i,t,out=0)=>{const a=(i+.5)/m*TAU;return [Math.sin(a)*(radius(t)+out),y(t),Math.cos(a)*(radius(t)+out)]}
  for(let i=0;i<m;i++)for(let k=0;k<rows;k++){
    const t=k/rows,u=(k+1)/rows,lift=rich?.035*(1-t*.6):0,a=spot(i,t,lift),b=spot(i+1,t,lift),c=spot(i+1,u),d=spot(i,u)
    bag.put(F.OWN,k===rows-1?face(a,b,c):face(a,b,c,d))
    if(rich){
      const e=spot(i,t),f=spot(i+1,t)
      bag.put(F.OWN,face(e,f,b,a))
      // Joints between the shingles of a course.
      const wide=Math.hypot(b[0]-a[0],b[2]-a[2]),n=Math.floor(wide/.3),mix=(p,q,s)=>p.map((x,j)=>x+(q[j]-x)*s)
      for(let j=1;j<n;j++){
        const s=(j+(k%2)*.5)/n,p=mix(a,b,s-.004/wide*2),q=mix(a,b,s+.004/wide*2),r=mix(d,c,s+.004/wide*2),v=mix(d,c,s-.004/wide*2),o=(x,l)=>{const g=Math.hypot(x[0],x[2])||1;return [x[0]*(1+l/g),x[1],x[2]*(1+l/g)]}
        bag.put(F.GAP,face(o(p,.004),o(q,.004),o(r,.004),o(v,.004)))
      }
    }
  }
  if(!rich)return bag
  for(let i=0;i<m;i++)bag.put(F.PATINA,pipe([0,.12,.5,.985].map(t=>spot(i,t,.03)),.035,5))
  // Four little gables with slats, above the foot.
  for(let k=0;k<4;k++){
    const g=new Bag(),t=.2,z=radius(t)*Math.cos(Math.PI/8)+.1,b=y(t)
    g.put(F.WHITE,prism([[-.36,b-.35],[.36,b-.35],[.36,b+.35],[0,b+.95],[-.36,b+.35]],z-.5,z+.12,'n')).put(F.GAP,prism([[-.24,b-.22],[.24,b-.22],[.24,b+.32],[0,b+.68],[-.24,b+.32]],z+.12,z+.124,'ns')).put(F.GREY,...range(7,i=>{const v=b-.18+i*.115,x=v<b+.3?.24:Math.max(.03,.24*(b+.7-v)/.4);return box(0,v,z+.135,x*2,.05,.025,'n')}))
    g.put(F.OWN,...sides.map(s=>beam([s*.5,b+.24,z-.18],[0,b+1.06,z-.18],.78,.05)))
    bag.with(g,q=>q.turned(1,k*Math.PI/2))
  }
  return bag.put(F.PATINA,turnedOn([[.13,h/2-.35],[.15,h/2-.3],[.1,h/2-.2],[.08,h/2-.05],[.12,h/2],[.07,h/2+.06],[.04,h/2+.1]],10))
}
export function* chapel(){
  const shade={reach:.2,strength:.35},on=(w,h,d)=>({p:[0,h/2,0],s:[w,h,d]}),middle=(w,h,d,z=0)=>({p:[0,0,z],s:[w,h,d]})
  const pair=function*(name,frame,rich,plain,look=shade){
    yield {name,box:frame,parts:plain().parts,shade:false}
    yield {name:name+'+',box:frame,parts:rich().parts,shade:look}
  }
  yield* pair('hillLancet',middle(LANCET.w,LANCET.h,LANCET.d,LANCET.d/2),lancet,plainLancet,{reach:.12,strength:.9})
  yield* pair('hillButtress',{p:[0,BUTTRESS.h/2,BUTTRESS.d/2],s:[BUTTRESS.w,BUTTRESS.h,BUTTRESS.d]},()=>buttress(),()=>buttress(false),false)
  yield* pair('hillPortal',{p:[0,PORTAL.h/2,PORTAL.d/2],s:[PORTAL.w,PORTAL.h,PORTAL.d]},portal,plainPortal)
  yield* pair('hillTower',on(TOWER.w,TOWER.h,TOWER.w),tower,plainTower,false)
  yield* pair('hillClock',middle(1.45,1.45,.12),()=>clock(),()=>clock(false),false)
  yield* pair('hillBelfry',middle(BELFRY.w,BELFRY.h,BELFRY.w),()=>belfry(),()=>belfry(false))
  yield* pair('hillSpire',middle(SPIRE.w,SPIRE.h,SPIRE.w),()=>spire(),()=>spire(false),false)
}
