import {FINISH as F} from '../../src/game/finishes.js'
import {bar} from '../../src/game/automotive-mesh.js'
import {Bag,Field,aim,knob,slab,rim,oblong,bench,bend,lens,guide,lit,merge,sweep,steps,unit,DAY,BEAM} from './face-kit.mjs'

// Head lamps, right-hand side. The body leaves a tub .085 m deep, so a unit has
// that much room behind its cover. What glows is kept apart: the game switches
// it, puts it out in a crash and draws it in a frame of its own.
const FLOOR=-.066,AHEAD=[0,.03,-1]

// Seal, black frame, walls and floor: the same for every unit.
function housing(f,bag,floor=F.GLOSS_BLACK){
  bag.put(F.GAP,f.rings(f.poly,[[.0012,-.0035],[.002,.0012]]))
  bag.put(F.GLOSS_BLACK,f.rings(f.poly,[[.0018,.001],[.0026,.0032],[-.002,.0048],[-.012,.0062]]))
  bag.put(F.PLASTIC,f.rings(f.poly,[[-.012,.0062],[FLOOR,.0085]]))
  bag.put(floor,f.rings(f.poly,[[FLOOR,.0085],[FLOOR,.0085,.5],[FLOOR,.0085,1]]))
  bag.put(F.CLEAR,f.rings(f.poly,[[-.0014,.0045],[.0004,.006,.45],[.0008,.006,1]]))
}
// Where a module looks: half with the body, half down the road.
const facing=p=>unit(p[3]*.45,p[4]*.3+AHEAD[1],p[5]*.45+AHEAD[2]*.6)
const seat=(f,t,h,lift=FLOOR)=>{const p=f.at(t,h,lift);return [p,facing(p)]}

// A projector: stepped barrel, polished ring and the bulging glass.
function projector(bag,glow,[p,out],r,{ring=F.CHROME,deep=.054}={}){
  const put=(finish,mesh)=>bag.put(finish,aim(mesh,p,out))
  put(F.GLOSS_BLACK,knob([[r*1.42,0],[r*1.42,deep*.8],[r*1.36,deep*.88],[r*1.24,deep*.88]],18))
  put(ring,knob([[r*1.26,deep*.86],[r*1.26,deep*.98],[r*1.2,deep],[r*1.12,deep*.96],[r*1.06,deep*.8]],18))
  put(F.DARK_STEEL,knob([[r*1.07,deep*.82],[r*1.07,deep*.62],[r*1.03,deep*.62],[r*1.03,deep*.42],[r*.9,deep*.42]],18))
  glow.push(aim(lens(r,r*.62).moved(0,0,deep*.42),p,out))
}
// A square LED module: a framed pane over its own bowl.
function module(bag,glow,[p,out],w,h,{frame=F.CHROME,deep=.05}={}){
  const pane=oblong(w,h,.006,3),put=(finish,mesh)=>bag.put(finish,aim(mesh,p,out))
  put(F.GLOSS_BLACK,rim(pane,.005,deep,deep*0).moved(0,0,0))
  put(frame,rim(oblong(w-.003,h-.003,.005,3),.0022,.0018,.006,.0006).moved(0,0,deep))
  glow.push(aim(lit(slab(pane,.012,.003,.006).moved(0,0,deep*.72),
    v=>Math.max(.05,1.05-1.5*Math.max(Math.abs(v[0])/w,Math.abs(v[1])/h)*1.6)**1.5,BEAM),p,out))
}
// A pressed chrome bowl with a bulb and its shield, as on a working van.
function bowl(bag,glow,[p,out],r,{deep=.054,bulb=.011}={}){
  const put=(finish,mesh)=>bag.put(finish,aim(mesh,p,out))
  put(F.CHROME,knob([[r*1.12,0],[r*1.12,deep],[r*1.06,deep+.002],[r,deep]],26))
  // Facets: every second flute of the bowl is a little deeper.
  put(F.REFLECTOR,knob([[r,deep],[r*.88,deep*.62],[r*.66,deep*.3],[r*.36,deep*.12],[r*.2,deep*.08]],13))
  put(F.DARK_STEEL,knob([[r*.24,0],[r*.24,deep*.2],[r*.16,deep*.24]],14))
  put(F.CHROME,knob([[bulb*.9,deep*.62],[bulb*.9,deep*.78],[bulb*.5,deep*.86],[0,deep*.88]],12))
  glow.push(aim(lit(knob([[bulb,deep*.1],[bulb,deep*.62]],12),1,BEAM),p,out),
    aim(lit(knob([[r*.62,deep*.29],[r*.36,deep*.135],[r*.2,deep*.095]],13),v=>.5*(1-Math.hypot(v[0],v[1])/r),BEAM),p,out))
}
const halo=(r,w,d)=>guide(steps(0,1,28).slice(0,-1).map(t=>bench(r*Math.sin(t*Math.PI*2),-r*Math.cos(t*Math.PI*2))),w,d,{closed:true})
// Slim upright ribs that catch the sky at the outer end of a unit.
function ribs(f,bag,t0,t1,n,h0,h1,finish=F.CHROME){
  for(let i=0;i<n;i++){
    const t=t0+(t1-t0)*i/n,w=(t1-t0)/n*.62
    bag.put(finish,f.boss(f.patch(t,t+w,h0,h1,.002,1),FLOOR,-.028+.012*i/n,.002,.001))
  }
}

const units={
  // A long blade along the lower lip that turns up beside the grille, two
  // round projectors and an amber brow.
  saloon(f,bag,glow){
    housing(f,bag)
    for(const t of [.235,.44])projector(bag,glow,seat(f,t,.6),.0225)
    glow.push(guide(f.line(bend([f.flat(.055,.8),f.flat(.03,.15),f.flat(.5,.14),f.flat(.95,.2)],.02,.024),-.012),.0095,.006))
    bag.put(F.CHROME,sweep(f.run(.07,.955,.3,-.016,22),bar(.0035,.004),{caps:true}))
    bag.put(F.AMBER_LENS,sweep(f.run(.56,.93,.8,-.017,12),bar(.011,.006),{caps:true}))
    ribs(f,bag,.57,.86,6,.38,.68)
  },
  // Three square modules under a brow of light that drops down at both ends.
  suv(f,bag,glow){
    housing(f,bag)
    for(const t of [.17,.345,.52])module(bag,glow,seat(f,t,.47),.047,.036)
    glow.push(guide(f.line(bend([f.flat(.27,.12),f.flat(.03,.13),f.flat(.05,.87),f.flat(.5,.88),f.flat(.955,.82)],.018,.024),-.011),.0088,.006))
    bag.put(F.AMBER_LENS,sweep(f.run(.34,.9,.13,-.016,14),bar(.0095,.006),{caps:true}))
    bag.put(F.ALUMINIUM,sweep(f.run(.62,.93,.5,-.02,8),bar(.004,.005),{caps:true}))
    ribs(f,bag,.62,.88,5,.24,.44,F.GLOSS_BLACK)
    ribs(f,bag,.62,.88,5,.56,.74,F.CHROME)
  },
  // One big round eye with a ring of light, a smaller one beside it.
  hatch(f,bag,glow){
    housing(f,bag)
    const eye=seat(f,.31,.5),side=seat(f,.6,.52)
    projector(bag,glow,eye,.0265)
    glow.push(aim(halo(.0415,.0075,.005).moved(0,0,.048),...eye))
    projector(bag,glow,side,.0175)
    glow.push(aim(halo(.0285,.0055,.004).moved(0,0,.049),...side))
    bag.put(F.AMBER_LENS,f.boss(f.patch(.755,.93,.25,.8,.006,4),FLOOR,-.014,.003,.003))
    bag.put(F.CHROME,sweep(f.run(.06,.94,.94,-.012,20),bar(.004,.004),{caps:true}))
    bag.put(F.CHROME,f.boss(f.patch(.05,.14,.2,.72,.004,2),FLOOR,-.02,.003,.002))
  },
  // Plain and large: two pressed bowls with bulbs, a round indicator and a row
  // of daytime lights.
  van(f,bag,glow){
    housing(f,bag,F.REFLECTOR)
    bowl(bag,glow,seat(f,.27,.56),.049)
    bowl(bag,glow,seat(f,.53,.58),.041,{bulb:.009})
    const [p,out]=seat(f,.77,.58)
    bag.put(F.CHROME,aim(knob([[.034,0],[.034,.05],[.031,.052],[.029,.05]],22),p,out))
    bag.put(F.AMBER_LENS,aim(knob([[.0295,.046],[.024,.053],[.014,.057],[0,.058]],20),p,out))
    bag.put(F.GLOSS_BLACK,sweep(f.run(.06,.92,.12,-.02,18),bar(.019,.004),{caps:true}))
    for(let i=0;i<9;i++){
      const [q,o]=seat(f,.1+.085*i,.125,-.0165)
      glow.push(aim(lit(knob([[.0062,0],[.0056,.0025],[0,.0035]],10),v=>1.1-60*Math.hypot(v[0],v[1]),DAY),q,o))
    }
  }
}
// The unit in the frame of the car, and its glowing pieces.
export function headlamp(body,name){
  const f=new Field(body,'head'),bag=new Bag(),glow=[]
  units[name](f,bag,glow)
  return {bag,glow:merge(...glow)}
}
