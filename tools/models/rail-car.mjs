import {block} from '../../src/game/automotive-mesh.js'
import {CAR} from '../../src/game/rail-shapes.js'
import {F,Work,band,beam,bolt,disc,even,flat,frame,pipe,plate,rect,rivets,row,sag,slab,soft,spread,toSide,tube,turned} from './rail-kit.mjs'

// The body of a car: stainless steel with pressed beads, a stripe in the colour of the
// line, and everything that is screwed to it. A wall is drawn on a page, with x along
// the car, y above the rails and z out of the page, and then set up at the right side.
// OWN is the paint of the livery.
const {WIDE,FLOOR,SILL,HEAD,EAVE,DOOR,LONG}=CAR
const OUT=[0,0,1],UP=[0,1,0],SIDES=[-1,1]
const page=(work,edit)=>new Work().add(work,edit).parts
const outside=work=>page(work,m=>toSide(m,1).moved(WIDE/2,0,0))

// Rolled beads from y0 to y1.
function beads(y0,y1,n,deep=.017){
  const step=(y1-y0)/n,list=[[y0,-.012]]
  for(let i=0;i<n;i++){
    const y=y0+i*step
    for(const [t,z] of [[.14,0],[.3,.75],[.5,1],[.7,.75],[.86,0]])list.push([y+t*step,-.012+z*deep])
  }
  return [...list,[y1,-.012]]
}
const WINDOW={y:2.475,h:.93,r:.1}
export const windowsOf=(l,n)=>{
  const w=(l-.3-.17*(n-1))/n
  return Array.from({length:n},(_,i)=>({x:(i-(n-1)/2)*(w+.17),w}))
}

// A stretch of wall between two doors, or between a door and the end of the car.
export function wall(l,n,fine){
  const work=new Work(),h=l/2,panes=windowsOf(l,n),{y,h:tall,r}=WINDOW
  const holes=panes.map(a=>soft(a.w,tall,r,a.x,y,fine?4:1))
  work.put(F.STEEL,plate([[-h,1.93],[h,1.93],[h,3.04],[-h,3.04]],-.05,-.006,{holes,back:false,smooth:fine}))
  if(!fine){
    work.put(F.STEEL,slab(-h,h,.88,1.72,-.03,0,'zxX'),slab(-h,h,3.2,3.3,-.03,-.004,'zxXY'))
    work.put(F.OWN,slab(-h,h,1.72,1.93,-.03,.004,'zxX'),slab(-h,h,3.04,3.2,-.03,.004,'zxX'))
    for(const a of panes)work.put(F.RUBBER,frame(a.w+.05,tall+.05,r+.02,.045,-.03,.0,a.x,y,1))
    work.put(F.DARK_STEEL,slab(-h,h,.84,.9,-.05,-.004,'zxX'))
    return outside(work)
  }
  work.put(F.STEEL,band([[.885,-.03],[.885,-.004],[.94,-.004],[.955,-.012]],-h,h,{smooth:false}))
  work.put(F.STEEL,band(beads(.955,1.7,9),-h,h))
  // Dust of the brakes sits on the lowest edge.
  work.put(F.RUSTY,slab(-h,h,.858,.884,-.045,-.006,'xXz'))
  work.put(F.OWN,band([[1.7,-.012],[1.715,.004],[1.735,.006],[1.905,.006],[1.925,.004],[1.94,-.006]],-h,h))
  work.put(F.OWN,band([[3.045,-.006],[3.05,.004],[3.19,.004],[3.195,-.006]],-h,h))
  work.put(F.STEEL,band([[3.195,-.006],[3.215,.02],[3.232,.022],[3.24,.012],[3.24,-.03]],-h,h),band([[3.02,-.006],[3.024,.016],[3.04,.016],[3.045,-.006]],-h,h))
  // Joints between the sheets, with spot welds beside them.
  for(const x of n>1?[0,-h+.05,h-.05]:[-h+.05,h-.05]){
    work.put(F.GAP,slab(x-.003,x+.003,1.94,3.02,-.02,-.0045,'zyY'),slab(x-.003,x+.003,.9,1.7,-.02,.0055,'zyY'))
    for(const e of SIDES)work.put(F.STEEL,row([x+e*.022,2.0,-.006],[x+e*.022,2.98,-.006],9,OUT,.0075,5))
  }
  work.put(F.STEEL,row([-h+.1,1.925,-.004],[h-.1,1.925,-.004],Math.round(l*6),OUT,.0065,5))
  for(const a of panes){
    // A metal frame, the rubber that holds the glass, and the bar below the vent.
    work.put(F.ALUMINIUM,frame(a.w+.075,tall+.075,r+.035,.034,-.01,.009,a.x,y,4))
    work.put(F.RUBBER,frame(a.w+.012,tall+.012,r+.004,.03,-.03,.001,a.x,y,4))
    work.put(F.ALUMINIUM,slab(a.x-a.w/2+.01,a.x+a.w/2-.01,2.675,2.712,-.04,-.004,'xX'),slab(a.x-.045,a.x+.045,2.635,2.675,-.06,-.03))
    work.put(F.RUBBER,slab(a.x-a.w/2+.02,a.x+a.w/2-.02,2.664,2.676,-.036,-.012,'xX'),slab(a.x-a.w/2+.02,a.x+a.w/2-.02,2.711,2.722,-.036,-.012,'xX'))
    for(const s of SIDES)work.put(F.STEEL,bolt([a.x+s*(a.w/2-.06),2.694,-.004],OUT,.008,.004))
    // Water that ran down from the lower corners.
    work.put(F.GAP,slab(a.x-.05,a.x-.02,2.017,2.022,-.02,.0095,'z'),slab(a.x+.02,a.x+.05,2.017,2.022,-.02,.0095,'z'))
  }
  // Bars to hold on to beside the doors, lamps over them, plates and a hatch.
  for(const s of n>1?SIDES:[-1]){
    const x=s*(h-.105)
    work.put(F.STEEL,tube([[x,1.28,0],[x,1.3,.055],[x,1.68,.055],[x,1.7,0]],.012,7))
    for(const q of [1.27,1.71])work.put(F.STEEL,turned([x,q,-.012],OUT,[[.028,0],[.028,.012],[.016,.016]],8))
    work.put(F.AMBER_LENS,turned([x,3.12,.004],OUT,[[.026,0],[.024,.012],[.012,.021],[0,.023]],10))
    work.put(F.STEEL,turned([x,3.12,.004],OUT,[[.034,0],[.034,.006],[.026,.008]],10))
  }
  work.put(F.ALUMINIUM,slab(-.42,-.16,1.79,1.86,.004,.0085,'z'))
  work.put(F.GAP,slab(-.39,-.27,1.832,1.842,.0085,.009,'z'),slab(-.39,-.21,1.81,1.818,.0085,.009,'z'))
  hatch(work,h-.75,1.24,.42,.3)
  return outside(work)
}
function hatch(work,x,y,w,h){
  work.put(F.STEEL,plate(soft(w,h,.02,x,y,2),-.012,.0095,{back:false,smooth:true}))
  work.put(F.GAP,frame(w+.014,h+.014,.026,.008,-.012,.0065,x,y,2))
  for(const s of SIDES)work.put(F.DARK_STEEL,turned([x+s*w*.36,y+h*.3,.0095],OUT,[[.02,0],[.02,.004],[0,.004]],8))
  work.put(F.YELLOW,slab(x-.05,x+.05,y-.06,y-.01,.0095,.0102,'z'))
}

// What stays in place around the two leaves of a door.
export function doorway(fine){
  const work=new Work(),h=DOOR/2
  work.put(F.STEEL,slab(-h,h,HEAD+.02,3.04,-.06,-.006,'zxX'),slab(-h,h,.86,.965,-.05,-.004,'zxX'))
  work.put(F.OWN,slab(-h,h,3.04,3.2,-.05,.004,'zxX'))
  work.put(F.ALUMINIUM,slab(-h,h,.965,FLOOR,-.12,.035,'xXz'))
  work.put(F.GAP,slab(-h,h,FLOOR,FLOOR+.02,-.12,-.03,'xXzy'),slab(-h,h,HEAD-.0,HEAD+.02,-.12,-.03,'xXzY'))
  if(!fine){
    for(const s of SIDES)work.put(F.RUBBER,slab(s*(h-.012)-.012,s*(h-.012)+.012,FLOOR,HEAD+.02,-.1,.0,'yYz'))
    return outside(work)
  }
  for(let i=0;i<4;i++)work.put(F.DARK_STEEL,slab(-h+.03,h-.03,FLOOR,FLOOR+.004,-.085+i*.03,-.073+i*.03,'xXy'))
  work.put(F.YELLOW,slab(-h,h,.972,.996,.035,.0365,'zxX'))
  work.put(F.STEEL,band([[3.195,-.006],[3.215,.02],[3.232,.022],[3.24,.012],[3.24,-.03]],-h,h))
  for(const s of SIDES){
    work.put(F.RUBBER,beam([s*(h-.004),FLOOR,-.035],[s*(h-.004),HEAD+.02,-.035],[[-.012,-.03],[.012,-.03],[.014,.022],[0,.034],[-.014,.022]],{up:OUT,smooth:true,caps:false}))
    work.put(F.STEEL,slab(s*(h+.012)-.008,s*(h+.012)+.008,.97,3.03,-.03,.006,'z'))
    work.put(F.STEEL,row([s*(h-.1),HEAD+.045,-.006],[s*(h-.4),HEAD+.045,-.006],3,OUT,.0075,5))
  }
  // The rail that the leaves hang from, behind its cover.
  work.put(F.DARK_STEEL,pipe([-h,HEAD-.005,-.075],[h,HEAD-.005,-.075],.012,6))
  work.put(F.GLOSS_BLACK,plate(soft(.3,.05,.02,0,3.12,3),.004,.012,{back:false,smooth:true}))
  work.put(F.RED_LENS,turned([-.08,3.12,.012],OUT,[[.016,0],[.014,.008],[0,.012]],8))
  work.put(F.AMBER_LENS,turned([.08,3.12,.012],OUT,[[.016,0],[.014,.008],[0,.012]],8))
  return outside(work)
}
// One leaf. Both of its edges carry rubber, so the same one hangs on either side.
export const GLASS={x:0,y:2.42,w:.4,h:.84}
export function leaf(fine){
  const work=new Work(),w=DOOR/4-.006,{x,y,w:gw,h:gh}=GLASS
  const outline=[[-w,FLOOR+.005],[w,FLOOR+.005],[w,HEAD-.005],[-w,HEAD-.005]]
  work.put(F.OWN,plate(outline,-.045,-.004,{holes:[soft(gw,gh,.08,x,y,fine?4:1)],back:fine,smooth:fine}))
  if(!fine){
    work.put(F.RUBBER,frame(gw+.03,gh+.03,.09,.03,-.02,.0,x,y,1),slab(w-.02,w+.004,FLOOR+.01,HEAD-.01,-.03,.002,'yYz'))
    return page(work,m=>toSide(m,1))
  }
  work.put(F.RUBBER,frame(gw+.045,gh+.045,.1,.03,-.012,.006,x,y,4))
  work.put(F.ALUMINIUM,frame(gw+.065,gh+.065,.11,.014,-.008,.003,x,y,4))
  for(const s of SIDES)work.put(F.RUBBER,beam([s*w,FLOOR+.01,-.024],[s*w,HEAD-.01,-.024],[[-.012,-.02],[.004,-.02],[.0065,0],[.004,.02],[-.012,.021]],{up:OUT,smooth:true,caps:false}))
  // A pressed panel, a worn plate at foot height and the handle for the staff.
  work.put(F.OWN,frame(.46,.52,.05,.012,-.004,.0035,0,1.62,3),frame(.43,.49,.04,.008,-.004,.0015,0,1.62,3))
  work.put(F.STEEL,plate(soft(.58,.22,.015,0,1.16,2),-.004,.0008,{back:false,smooth:true}))
  work.put(F.STEEL,rivets(spread(-.26,.26,5).flatMap(a=>[[a,1.07,.0008],[a,1.25,.0008]]),OUT,.006,5))
  work.put(F.GAP,slab(.2,.225,1.78,1.94,-.004,-.002,'z'))
  work.put(F.STEEL,frame(.05,.19,.012,.009,-.004,.002,.2125,1.86,2))
  work.put(F.YELLOW,plate([[-.05,1.965],[.05,1.965],[0,1.965+.085]],-.004,-.0028,{back:false,rim:false}))
  work.put(F.WHITE,disc([.0,1.36,.0012],OUT,.0,3))
  return page(work,m=>toSide(m,1))
}

// Half of the roof with its cooling unit. z runs from -LONG/4 to LONG/4.
export function roof(fine){
  const work=new Work(),h=(LONG-.1)/4,x=WIDE/2
  const half=fine?[[x-.004,3.2],[x-.006,3.27],[x-.03,3.35],[x-.09,3.425],[x-.2,3.49],[x-.42,3.545],[x-.75,3.585],[x-1.1,3.605],[0,3.61]]
    :[[x-.004,3.2],[x-.03,3.36],[x-.2,3.49],[x-.75,3.585],[0,3.61]]
  const skin=[...half,...half.slice(0,-1).reverse().map(([a,b])=>[-a,b])]
  // band() draws along x. Seen from the front of the car this outline runs over the roof.
  const over=(points,a,b)=>band(points.map(([p,q])=>[p,q]).map(([p,q])=>[q,p]),a,b).turned(1,-Math.PI/2)
  work.put(F.GALVANISED,over(skin,-h,h))
  const ac=.375
  if(!fine){
    work.put(F.GREY,slab(-.85,.85,3.56,3.79,ac-1.25,ac+1.25,'y'))
    for(const z of [-.62,.62])work.put(F.GAP,disc([0,3.792,ac+z],UP,.42,12))
    work.put(F.DARK_STEEL,slab(-.2,.2,3.6,3.72,-2.5,-2.1,'y'))
    for(const s of SIDES)work.put(F.STEEL,slab(s*1.1-.025,s*1.1+.025,3.54,3.6,-h,h,'yzZ'))
    return work.parts
  }
  // Raised seams and beads.
  for(const z of [-h+.02,-h/2,0,h/2,h-.02])work.put(F.GALVANISED,over(skin.map(([a,b],i)=>{
    const k=Math.hypot(a,b-2.2)
    return [a+a/k*.007,b+(b-2.2)/k*.007]
  }),z-.022,z+.022))
  for(const s of SIDES)for(const [a,b] of [[.32,3.61],[.62,3.592],[.9,3.565]])
    work.put(F.GALVANISED,beam([s*a,b,-h],[s*a,b,h],[[-.02,-.004],[.02,-.004],[.01,.014],[-.01,.014]],{caps:false}))
  for(const s of SIDES){
    work.put(F.STEEL,beam([s*(x-.0),3.245,-h],[s*(x-.0),3.245,h],[[-.02,0],[.02,0],[.024,.022],[.016,.022],[.012,.008],[-.02,.008]],{caps:false}))
    // A conduit along the edge, on saddles.
    work.put(F.GALVANISED,pipe([s*1.13,3.575,-h],[s*1.13,3.575,h],.02,7))
    for(const z of even(2*h,6))work.put(F.GALVANISED,pipe([s*1.13,3.575,z-.02],[s*1.13,3.575,z+.02],.026,7,true),slab(s*1.13-.05,s*1.13+.05,3.545,3.556,z-.02,z+.02,'y'))
  }
  cooler(work,ac)
  mushroom(work,.0,-2.3)
  work.put(F.BLACK,slab(-.24,.24,3.612,3.617,-1.95,-1.1,'y'))
  work.put(F.GREY,block([.55,3.66,-2.75],[.34,.14,.5],.02))
  work.put(F.RUBBER,tube([[.55,3.66,-2.5],[.55,3.64,-2.3],[.75,3.62,-2.1],[1.1,3.59,-1.9]],.016,6))
  work.put(F.GLOSS_BLACK,turned([-.55,3.6,-2.8],UP,[[.07,0],[.07,.02],[.03,.05],[.012,.2],[.012,.2],[0,.205]],10))
  return work.parts
}
function cooler(work,z0){
  const hw=.86,hl=1.25,y0=3.555,y1=3.775,lean=.07
  // A case with leaning sides, louvres along them and two fans on top.
  const top=[[-hw+lean,-hl+lean],[hw-lean,-hl+lean],[hw-lean,hl-lean],[-hw+lean,hl-lean]]
  const holes=[-.6,.6].map(z=>Array.from({length:16},(_,i)=>[.4*Math.cos(i/16*6.2832),z+.4*Math.sin(i/16*6.2832)]))
  work.put(F.GREY,plate(top,0,.012,{holes,back:false,smooth:true}).turned(0,-Math.PI/2).moved(0,y1-.012,z0))
  for(const s of SIDES){
    work.put(F.GREY,flat([s*(hw-lean/2),(y0+y1)/2,z0-hl+.03],[s*(hw-lean/2),(y0+y1)/2,z0+hl-.03],.02,.24,{up:[s*lean,.22,0]}))
    work.put(F.GREY,flat([-hw+.05,(y0+y1)/2,z0+s*(hl-lean/2)],[hw-.05,(y0+y1)/2,z0+s*(hl-lean/2)],.02,.24,{up:[0,.22,-s*lean]}))
    for(let i=0;i<5;i++)for(const c of [-.6,.6]){
      const y=3.6+i*.033,at=hw-lean*(y-y0)/(y1-y0)
      work.put(F.DARK_STEEL,flat([s*(at+.012),y,z0+c-.5],[s*(at+.012),y,z0+c+.5],.006,.026,{up:[s*.6,.8,0]}))
    }
    work.put(F.GAP,flat([s*(hw-lean/2+.0115),(y0+y1)/2,z0-1.12],[s*(hw-lean/2+.0115),(y0+y1)/2,z0-.09],.002,.17,{up:[s*lean,.22,0]}),
      flat([s*(hw-lean/2+.0115),(y0+y1)/2,z0+.09],[s*(hw-lean/2+.0115),(y0+y1)/2,z0+1.12],.002,.17,{up:[s*lean,.22,0]}))
    for(const z of spread(-1.1,1.1,6))work.put(F.STEEL,bolt([s*.74,y1,z0+z],UP,.012,.008))
  }
  for(const c of [-.6,.6]){
    const z=z0+c
    work.put(F.GAP,disc([0,y1-.09,z],UP,.41,16))
    work.put(F.DARK_STEEL,turned([0,y1-.09,z],UP,[[.4,0],[.4,.09]],16).reversed())
    work.put(F.BLACK,turned([0,y1-.08,z],UP,[[.09,0],[.09,.05],[.06,.065],[0,.065]],10))
    for(let i=0;i<5;i++){
      const a=i/5*6.2832,c0=Math.cos(a),s0=Math.sin(a)
      work.put(F.BLACK,flat([c0*.08,y1-.055,z+s0*.08],[c0*.37,y1-.055,z+s0*.37],.13,.008,{up:[-s0*.4,1,c0*.4]}))
    }
    for(const r of [.12,.2,.28,.36])work.put(F.STEEL,turned([0,y1+.012,z],UP,[[r-.004,0],[r,.004],[r+.004,0]],16))
    for(const a of [0,1.0472,2.0944])work.put(F.STEEL,flat([-Math.cos(a)*.42,y1+.01,z-Math.sin(a)*.42],[Math.cos(a)*.42,y1+.01,z+Math.sin(a)*.42],.008,.006,{caps:false}))
    work.put(F.GREY,turned([0,y1,z],UP,[[.43,0],[.425,.014],[.4,.014],[.4,0]],16))
  }
}
const mushroom=(work,x,z)=>{
  work.put(F.GALVANISED,turned([x,3.6,z],UP,[[.2,0],[.2,.05],[.15,.06],[.15,.09]],14),turned([x,3.6,z],UP,[[.15,.075],[.27,.075],[.27,.085],[.2,.14],[0,.16]],14))
  work.put(F.GAP,turned([x,3.6,z],UP,[[.152,.06],[.152,.08]],14))
}

// The end wall, drawn on the page from the outside: a door to the next car between two
// windows, and below it everything that joins two cars.
export function end(fine){
  const work=new Work(),x=WIDE/2,r=fine?4:1
  const panes=SIDES.map(s=>soft(.66,.84,.09,s*.9,2.47,r)),gate=[[-.4,FLOOR+.02],[.4,FLOOR+.02],[.4,2.96],[-.4,2.96]]
  const crown=[[x-.02,3.22],[x-.05,3.36],[x-.2,3.485],[x-.75,3.58],[0,3.605],[-x+.75,3.58],[-x+.2,3.485],[-x+.05,3.36],[-x+.02,3.22]]
  work.put(F.STEEL,plate([[-x+.02,.9],[x-.02,.9],...crown],-.06,0,{holes:[...panes,gate],back:false}))
  work.put(F.OWN,...SIDES.flatMap(s=>[slab(s<0?-x+.02:.46,s<0?-.46:x-.02,1.72,1.93,-.01,.006,'z')]))
  work.put(F.DARK_STEEL,slab(-1.1,1.1,.8,1.0,-.1,.09,''))
  work.put(F.STEEL,slab(-.4,.4,FLOOR+.02,2.96,-.07,-.045,'zxXyY'))
  if(!fine){
    for(const s of SIDES)work.put(F.RUBBER,frame(.71,.89,.11,.04,-.02,.004,s*.9,2.47,1))
    work.put(F.WINDOW,slab(-.25,.25,1.95,2.8,-.045,-.04,'z'))
    work.put(F.DARK_STEEL,slab(-.13,.13,.5,.76,0,.34,'z'))
    work.put(F.GLOSS_BLACK,slab(-.68,.68,3.09,3.31,0,.012,'z'))
    return work.parts
  }
  for(const s of SIDES){
    work.put(F.ALUMINIUM,frame(.735,.915,.125,.03,-.01,.01,s*.9,2.47,4))
    work.put(F.RUBBER,frame(.675,.855,.095,.032,-.03,.003,s*.9,2.47,4))
    wiper(work,s)
    lamps(work,s)
    // Rails to hold on to at both sides of the door, and chains across the gap.
    work.put(F.STEEL,tube([[s*.47,1.25,0],[s*.47,1.27,.07],[s*.47,2.8,.07],[s*.47,2.82,0]],.014,8))
    for(const y of [1.24,2.83])work.put(F.STEEL,turned([s*.47,y,0],OUT,[[.03,0],[.03,.01],[.018,.016]],8))
    for(const y of [1.42,1.78,2.14])work.put(F.GALVANISED,tube(sag([s*.52,y,.02],[s*.6,y-.02,.34],.09,6),.0085,5))
    work.put(F.RUBBER,beam([s*.62,1.1,.17],[s*.62,2.7,.17],rect(.035,.32),{up:OUT}))
    for(const y of [1.2,1.95,2.6])work.put(F.STEEL,flat([s*.62,y,0],[s*.62,y,.33],.06,.012))
    work.put(F.STEEL,row([s*.55,1.02,0],[s*1.35,1.02,0],7,OUT,.009,5),row([s*1.36,1.1,0],[s*1.36,3.1,0],15,OUT,.008,5))
  }
  gangway(work)
  bumper(work)
  // The case of the destination sign, with its glass.
  work.put(F.GLOSS_BLACK,plate(soft(1.4,.25,.03,0,3.2,3),-.01,.008,{back:false,smooth:true}))
  work.put(F.ALUMINIUM,frame(1.45,.3,.05,.03,-.01,.02,0,3.2,3))
  return work.parts
}
function wiper(work,s){
  const x=s*.72,y=2.0
  work.put(F.BLACK,turned([x,y,.0],OUT,[[.022,0],[.022,.02],[.012,.03],[0,.03]],8))
  work.put(F.BLACK,flat([x,y,.028],[x+s*.12,y+.44,.022],.014,.008,{up:OUT}),flat([x+s*.02,y+.17,.012],[x+s*.215,y+.7,.012],.012,.018,{up:OUT}))
  work.put(F.RUBBER,flat([x+s*.02,y+.17,.002],[x+s*.215,y+.7,.002],.005,.012,{up:OUT}))
}
function lamps(work,s){
  const x=s*.95,y=1.45
  work.put(F.STEEL,plate(soft(.46,.27,.05,x,y,3),0,.014,{back:false,smooth:true}))
  work.put(F.CHROME,frame(.31,.25,.05,.022,.012,.03,x,y,3))
  work.put(F.REFLECTOR,turned([x,y,.018],OUT,[[.1,.006],[.07,-.004],[.03,-.01],[0,-.012]],12))
  work.put(F.RED_LENS,turned([x+s*.185,y+.05,.014],OUT,[[.03,0],[.028,.012],[.012,.022],[0,.024]],10))
  work.put(F.AMBER_LENS,turned([x+s*.185,y-.05,.014],OUT,[[.03,0],[.028,.012],[.012,.022],[0,.024]],10))
  for(const [a,b] of [[-.2,.11],[.2,.11],[-.2,-.11],[.2,-.11]])work.put(F.STEEL,bolt([x+a,y+b,.014],OUT,.009,.005))
  // Marker lamps at the upper corners.
  const u=s*1.12
  work.put(F.STEEL,turned([u,3.2,0],OUT,[[.05,0],[.05,.02],[.036,.026]],12))
  work.put(F.CLEAR,turned([u,3.2,.02],OUT,[[.036,0],[.03,.014],[0,.022]],10))
  work.put(F.RED_LENS,disc([u,3.2,.022],OUT,.034,10))
}
function gangway(work){
  // The door in the middle: a frame, a window in rubber, a handle and three hinges.
  work.put(F.ALUMINIUM,plate([[-.435,FLOOR],[.435,FLOOR],[.435,3.0],[-.435,3.0]],-.02,.012,{holes:[[[-.392,FLOOR+.03],[.392,FLOOR+.03],[.392,2.955],[-.392,2.955]]],back:false}))
  work.put(F.GAP,frame(.79,1.93,.03,.008,-.05,-.043,0,1.99,2))
  work.put(F.RUBBER,frame(.54,.92,.09,.03,-.05,-.036,0,2.38,4))
  work.put(F.WINDOW,plate(soft(.5,.88,.08,0,2.38,3),-.05,-.042,{back:false,rim:false}))
  work.put(F.STEEL,frame(.6,.62,.05,.014,-.05,-.04,0,1.45,3),slab(-.38,.38,1.03,1.13,-.05,-.041,'z'))
  work.put(F.CHROME,tube([[.3,1.78,-.045],[.3,1.78,-.0],[.2,1.78,-.0],[.18,1.78,-.01]],.011,6),turned([.3,1.78,-.045],OUT,[[.03,0],[.03,.008],[0,.008]],10))
  for(const y of [1.3,2.0,2.75])work.put(F.STEEL,pipe([-.392,y-.05,-.038],[-.392,y+.05,-.038],.012,6,true))
}
function bumper(work){
  // Ribs that keep one car from climbing over the next one, and the step between them.
  for(let i=0;i<4;i++)work.put(F.DARK_STEEL,slab(-1.0,1.0,.815+i*.045,.84+i*.045,.05,.165,'z'))
  work.put(F.ALUMINIUM,block([0,1.005,.15],[.78,.022,.3],.006))
  for(let i=0;i<6;i++)work.put(F.DARK_STEEL,slab(-.36,.36,1.016,1.02,.03+i*.045,.045+i*.045,'y'))
  // The coupler: shank, head with a hook, electric box, and hoses at both sides.
  work.put(F.DARK_STEEL,block([0,.63,.06],[.2,.2,.34],.03),block([0,.63,.28],[.34,.3,.16],.035))
  work.put(F.STEEL,turned([-.07,.63,.35],OUT,[[.07,0],[.06,.03],[.03,.045],[0,.045]],10),turned([.08,.63,.34],OUT,[[.045,.012],[.06,.012],[.06,.002]],10))
  work.put(F.GREY,block([0,.44,.25],[.36,.09,.18],.015))
  work.put(F.DARK_STEEL,slab(-.05,.05,.3,.62,-.06,.02))
  for(const s of SIDES){
    work.put(F.RUBBER,tube(sag([s*.3,.74,.06],[s*.24,.62,.32],.2,8),.021,7),tube(sag([s*.55,.82,.08],[s*.42,.8,.35],.24,9),.017,6))
    work.put(s<0?F.RED:F.BLUE,turned([s*.24,.62,.3],[0,.1,1],[[.03,0],[.036,.01],[.036,.05],[0,.06]],8))
    work.put(F.STEEL,turned([s*.3,.76,.05],[0,-1,0],[[.028,-.02],[.028,.03],[.02,.035]],7))
    work.put(F.GREY,block([s*.55,.86,.07],[.12,.12,.08],.012))
    work.put(F.STEEL,spring([s*.8,.72,.06],OUT))
  }
  // Two horns below the floor.
  for(const [x,l,r] of [[-.72,.2,.05],[-.86,.15,.04]])work.put(F.STEEL,turned([x,.7,-.06],OUT,[[.012,0],[.014,l*.4],[r*.55,l*.8],[r,l],[r*.9,l],[.0,l*.55]],10))
}
const spring=(p,n)=>turned(p,n,[[.055,0],[.055,.02],[.03,.03],[.03,.15],[.07,.16],[.075,.2],[.075,.2],[0,.205]],10)
