import {FINISH as F} from '../../src/game/finishes.js'
import {bar,strip} from '../../src/game/automotive-mesh.js'
import {Bag,Field,aim,knob,slab,rim,oblong,bend,loft,shrink,screw,honeycomb,merge,sweep,steps,mix} from './face-kit.mjs'
import {emblem} from './face-badge.mjs'

// Grille, intakes, fog lamps, plate holder and small things on the bumper.
// Openings that cross the centre are drawn whole, the others on the right.

// How far an opening reaches to the side at one height.
function reach(f,y){
  let x=0
  f.poly.forEach((p,i)=>{
    const q=f.poly[(i+1)%f.poly.length]
    if((p[1]-y)*(q[1]-y)<=0&&p[1]!==q[1])x=Math.max(x,p[0]+(q[0]-p[0])*(y-p[1])/(q[1]-p[1]))
  })
  return x
}
const heights=f=>[Math.min(...f.poly.map(p=>p[1])),Math.max(...f.poly.map(p=>p[1]))]
const inside=(f,grow)=>(x,y)=>{
  const [lo,hi]=heights(f)
  return y>lo-grow&&y<hi+grow&&Math.abs(x)<reach(f,Math.min(hi-.002,Math.max(lo+.002,y)))+grow
}
// The cooler: a dark core with bright tubes, seen through the bars.
function radiator(f,bag,floor,pitch=.011){
  const [lo,hi]=heights(f)
  bag.put(F.BLACK,f.rings(f.poly,[[floor],[floor,0,1]]))
  for(let y=lo+pitch;y<hi-pitch*.5;y+=pitch){
    const x=reach(f,y)
    bag.put(F.DARK_STEEL,sweep(steps(-x,x,4).map(a=>f.on([a,y],floor+.001)),[[-pitch*.21,0,-.6,.8],[pitch*.21,0,.6,.8]]))
  }
}
// A slat with a black body and a polished nose.
function slat(f,bag,y,{lift=-.02,h=.012,deep=.018,nose=F.CHROME,body=F.GLOSS_BLACK,trim=.004,n=14}={}){
  const x=reach(f,y)-trim,path=steps(-x,x,n).map(a=>f.on([a,y],lift))
  bag.put(body,sweep(path,[[-h*.42,-deep,-1,0],[-h*.5,0,-1,0]]),sweep(path,[[h*.5,0,1,0],[h*.36,-deep,1,0]]))
  bag.put(nose,sweep(path,[[-h*.5,0,-.95,.3],[-h*.34,h*.3,-.5,.86],[h*.34,h*.3,.5,.86],[h*.5,0,.95,.3]]))
}
const posts=(f,bag,xs,lift,w=.007,deep=.01,finish=F.PLASTIC)=>{
  const [lo,hi]=heights(f)
  for(const x of xs)bag.put(finish,sweep(steps(lo,hi,3).map(y=>f.on([x,y],lift-deep)),bar(w,deep)))
}
// The frame around an opening. Its flanks run down into the recess.
function surround(f,bag,finish,{out=.011,high=.007,back=-.018}={}){
  bag.put(finish,f.rings(f.poly,[[.0005,-out],[high*.75,-out*.86],[high,-out*.42],[high*.7,.0015],[back,.004]]))
}
const mesh=(f,bag,pitch,{finish=F.GLOSS_BLACK,wall=.0036,front=-.012,depth=.02}={})=>{
  const [y0,y1]=heights(f),x1=Math.max(...f.poly.map(p=>p[0]))
  bag.put(finish,honeycomb((x,y,l)=>f.on([x,y],l),inside(f,pitch*.12),{x0:-x1,x1,y0,y1,pitch,wall,front,depth}))
}

const grilles={
  saloon(f,bag,[lo,hi]){
    surround(f,bag,F.CHROME)
    radiator(f,bag,-.046)
    posts(f,bag,[-.27,-.18,-.09,0,.09,.18,.27],-.03)
    for(let i=1;i<6;i++)slat(f,bag,mix(lo,hi,i/6),{h:.0105})
  },
  suv(f,bag,[lo,hi]){
    surround(f,bag,F.ALUMINIUM,{out:.018,high:.011})
    // A dark step inside the bright frame, clear of its flank.
    bag.put(F.GLOSS_BLACK,f.rings(f.poly,[[-.012,.0035],[-.012,.0085],[-.03,.0095]]))
    radiator(f,bag,-.047,.018)
    mesh(f,bag,.049,{front:-.022,depth:.016,wall:.0044})
    for(const t of [.22,.5,.78])slat(f,bag,mix(lo,hi,t),{h:.024,lift:-.012,deep:.014,nose:F.ALUMINIUM})
  },
  hatch(f,bag,[lo,hi]){
    surround(f,bag,F.GLOSS_BLACK,{out:.008,high:.005})
    radiator(f,bag,-.047,.015)
    mesh(f,bag,.033,{front:-.013,depth:.022,wall:.0038})
    // One bright line below the mesh that turns up at its ends.
    const x=reach(f,mix(lo,hi,.45))
    bag.put(F.CHROME,sweep(f.line(bend([[-x+.004,mix(lo,hi,.62)],[-x*.9,lo-.006],[x*.9,lo-.006],[x-.004,mix(lo,hi,.62)]],.02,.05),.004),bar(.0085,.005),{caps:true}))
  },
  van(f,bag,[lo,hi]){
    surround(f,bag,F.PLASTIC,{out:.013,high:.009})
    radiator(f,bag,-.047,.016)
    posts(f,bag,[-.32,-.21,.21,.32],-.03,.009)
    for(let i=1;i<5;i++)slat(f,bag,mix(lo,hi,i/5),{h:.022,lift:-.016,nose:i>2?F.CHROME:F.PLASTIC,body:F.PLASTIC})
  }
}
const intakes={
  saloon(f,bag){
    radiator(f,bag,-.066,.018)
    mesh(f,bag,.05,{finish:F.PLASTIC,front:-.018,depth:.022,wall:.005})
    lip(f,bag,F.GLOSS_BLACK)
  },
  suv(f,bag,[lo,hi]){
    radiator(f,bag,-.066,.02)
    posts(f,bag,[-.36,-.18,0,.18,.36],-.04,.01)
    for(const t of [.3,.62])slat(f,bag,mix(lo,hi,t),{h:.016,lift:-.026,nose:F.PLASTIC,body:F.PLASTIC})
    lip(f,bag,F.PLASTIC)
    // A skid plate below the mouth.
    const y=lo-.022
    bag.put(F.ALUMINIUM,sweep(f.line(bend([[-.42,y+.012],[-.33,y],[.33,y],[.42,y+.012]],.03,.06),.002),
      [[-.017,-.004,-1,0],[-.013,.0055,-.4,.9],[.013,.0055,.4,.9],[.017,-.004,1,0]],{caps:true}))
  },
  hatch(f,bag,[lo,hi]){
    radiator(f,bag,-.066,.02)
    mesh(f,bag,.056,{finish:F.PLASTIC,front:-.024,depth:.02,wall:.0055})
    slat(f,bag,mix(lo,hi,.55),{h:.02,lift:-.01,nose:F.GLOSS_BLACK})
    lip(f,bag,F.GLOSS_BLACK)
  },
  van(f,bag,[lo,hi]){
    radiator(f,bag,-.066,.02)
    posts(f,bag,steps(-.51,.51,17),-.02,.016,.016)
    lip(f,bag,F.PLASTIC)
  }
}
const lip=(f,bag,finish)=>bag.put(finish,f.rings(f.poly,[[.0005,-.006],[.0035,-.004],[.0035,.0005],[-.02,.004]]))

// Side vents with a fog lamp, right-hand side.
function fogs(body,name,bag){
  const f=new Field(body,'vent'),floor=-.045,p=f.at(name==='saloon'?.62:.56,.5,floor),look=[p[3]*.35,.02,p[5]*.35-.65]
  const put=(finish,...m)=>bag.put(finish,...m.map(x=>aim(x,p,look)))
  bag.put(F.PLASTIC,f.rings(f.poly,[[floor],[floor,0,1]]))
  lip(f,bag,name==='saloon'||name==='hatch'?F.GLOSS_BLACK:F.PLASTIC)
  for(const h of [.2,.4,.6,.8]){
    const [x0,x1]=[.06,.97]
    bag.put(F.PLASTIC,sweep(f.run(x0,x1,h,floor+.004,5),bar(.0055,.016)))
  }
  const r=name==='van'?.034:name==='suv'?.037:.031,deep=.03
  put(F.GLOSS_BLACK,knob([[r*1.45,.004],[r*1.42,deep*.74],[r*1.3,deep*.86],[r*1.12,deep*.7]],18))
  put(name==='van'?F.PLASTIC:F.CHROME,knob([[r*1.13,deep*.6],[r*1.13,deep*.92],[r*1.06,deep],[r*.99,deep*.9]],18))
  put(F.REFLECTOR,knob([[r,deep*.9],[r*.8,deep*.5],[r*.45,deep*.25],[r*.24,deep*.2]],13))
  put(F.CHROME,knob([[r*.25,deep*.2],[r*.25,deep*.55],[r*.13,deep*.68],[0,deep*.7]],12))
  put(F.CLEAR,knob([[r,deep*.9],[r*.7,deep*1.07],[r*.35,deep*1.14],[0,deep*1.16]],14))
}

// The number plate stands upright on a holder that fits the bumper behind it.
export function plateHolder(body,bag,y,dir,{w=.33,h=.155,z,foot=-.004,m0=.022}={}){
  const {skin}=body,wall=(x,at,grow)=>{
    const a=skin.find([dir<0?'f':'r',Math.abs(x)]),p=skin.on(a,at,foot)
    return [x,at,p[2]]
  }
  const loop=(m,at,follow)=>{
    const poly=oblong(w+m*2,h+m*2,.012,3,0,y),list=dir<0?poly:poly.slice().reverse()
    return list.map(([x,b])=>follow?wall(x,b):[x,b,at])
  }
  const back=z+dir*-.0075,front=z+dir*.0105
  bag.put(F.PLASTIC,loft([loop(m0,0,true),loop(.011,back),loop(.009,front-dir*.002),loop(.0075,front),loop(.0015,front),loop(-.001,z)]))
  // Four screws, the lower pair is only ever half as tight.
  for(const x of [-.108,.108])for(const v of [-1,1]){
    bag.add(new Bag().add(screw(.0052),m=>aim(m.turned(2,x*7+v),[x,y+v*(h/2-.0165),z+dir*.0075],[0,0,dir])))
  }
}

// Round sensors with a dark ring, flush with the bumper.
export function sensor(bag,p){
  const out=[p[3],p[4],p[5]]
  bag.put(F.GAP,aim(knob([[.0132,.0012],[.0105,.0014]],12),p,out))
  bag.put(F.BLACK,aim(knob([[.0106,.0006],[.0098,.0026],[0,.0032]],12),p,out))
}
// The lid over the towing eye is only a fine square groove.
export function towLid(bag,f,[x,y],r=.026){
  const loop=oblong(r*2,r*2,.008,3,x,y)
  bag.put(F.GAP,sweep(loop.map(p=>f.on(p,.0006)),strip(.0032,.0006),{closed:true}))
  bag.put(F.GAP,f.rings(oblong(.011,.0045,.002,2,x,y-r+.004),[[.0014],[.0014,0,1]]))
}

const places={
  saloon:{sensors:[[.24,.44],[.78,.46]],lid:[.46,.42],badge:'grille',size:.042},
  suv:{sensors:[[.25,.525],[.82,.6]],lid:[.5,.5],badge:'grille',size:.052},
  hatch:{sensors:[[.23,.47],[.74,.5]],lid:[.42,.46],badge:'nose',size:.04},
  van:{sensors:[[.27,.58],[.9,.6]],lid:[.47,.57],badge:'grille',size:.066}
}
// Returns what is drawn whole and what is drawn on the right.
export function front(body,name,{plate=true}={}){
  const {spec,skin}=body,whole=new Bag(),half=new Bag(),at=places[name]
  const grille=new Field(body,'grille',4),intake=new Field(body,'intake')
  grilles[name](grille,whole,heights(grille))
  intakes[name](intake,whole,heights(intake))
  fogs(body,name,half)
  if(plate)plateHolder(body,whole,spec.plates[0],-1,{z:skin.on(0,spec.plates[0])[2]-.006})
  for(const p of at.sensors)sensor(half,grille.on(p))
  towLid(whole,grille,at.lid)
  const [lo,hi]=heights(grille),h=at.badge==='grille'?mix(lo,hi,.54):hi+.044,p=grille.on([0,h],at.badge==='grille'?.004:.001)
  whole.add(emblem(name,at.size,at.badge==='grille'),m=>aim(m,p,[p[3],p[4]*.7,p[5]]))
  return {whole,half}
}
