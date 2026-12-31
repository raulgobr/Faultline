import {FINISH as F} from '../../src/game/finishes.js'
import {bar} from '../../src/game/automotive-mesh.js'
import {Bag,Field,aim,knob,oblong,screw,bend,guide,lit,merge,sweep,steps,bench,DAY} from './face-kit.mjs'

// Tail lamps, right-hand side. Nothing lies behind their openings, so every
// unit brings its own closed tub and may be as deep as it likes.
const FLOOR=-.055

function housing(f,bag,{frame=F.GLOSS_BLACK,floor=F.GLOSS_BLACK,wall=F.RED_LENS}={}){
  bag.put(F.GAP,f.rings(f.poly,[[.0012,-.0035],[.002,.0012]]))
  bag.put(frame,f.rings(f.poly,[[.0018,.001],[.0028,.003],[-.002,.0046],[-.01,.0056]]))
  bag.put(wall,f.rings(f.poly,[[-.01,.0056],[FLOOR,.0075]]))
  bag.put(floor,f.rings(f.poly,[[FLOOR,.0075],[FLOOR,.0075,.5],[FLOOR,.0075,1]]))
  bag.put(F.CLEAR,f.rings(f.poly,[[-.001,.0042],[.0008,.006,.45],[.0012,.006,1]]))
}
const block=(f,bag,finish,area,top,{r=.005,n=5,crown=.002,bevel=.003,foot=FLOOR}={})=>
  bag.put(finish,f.boss(f.patch(...area,r,n),foot,top,bevel,crown))
// Prisms that step back into the unit, one behind the other.
function stairs(f,bag,finish,[t0,t1,h0,h1],n,top,drop,gap=.24){
  for(let i=0;i<n;i++){
    const w=(t1-t0)/n,t=t0+w*i
    block(f,bag,finish,[t,t+w*(1-gap),h0,h1],top-drop*i,{r:.003,n:1,crown:.0015})
  }
}
// The white lamp for reversing: fluted chrome behind a clear pane.
function reversing(f,bag,[t0,t1,h0,h1],n=6){
  block(f,bag,F.CHROME,[t0,t1,h0,h1],-.032,{r:.005,n:3,crown:-.006})
  for(let i=0;i<n;i++){
    const t=t0+(t1-t0)*(i+.12)/n
    block(f,bag,F.REFLECTOR,[t,t+(t1-t0)*.7/n,h0+.05,h1-.05],-.024,{r:.002,n:1,crown:.0025,foot:-.034})
  }
}
const line=(f,points,r=.014,lift=-.007)=>f.line(bend(points.map(p=>f.flat(...p)),r,.022),lift)
const ring=(f,t,h,r,lift=-.05)=>{const p=f.at(t,h,lift);return [p,[p[3]*.6,p[4],p[5]*.6+.5]]}
const halo=(r,w,d,bright)=>guide(steps(0,1,28).slice(0,-1).map(t=>bench(r*Math.sin(t*Math.PI*2),-r*Math.cos(t*Math.PI*2))),w,d,{closed:true,bright})

const units={
  // Two nested blades that hook down beside the boot lid.
  saloon(f,bag,glow){
    housing(f,bag)
    block(f,bag,F.RED_LENS,[.03,.965,.62,.95],-.014,{n:12})
    glow.push(guide(line(f,[[.055,.22],[.055,.79],[.5,.8],[.95,.78]]),.0105,.006))
    glow.push(guide(line(f,[[.135,.4],[.4,.4],[.7,.41]],.014,-.012),.0075,.005,{bright:.8}))
    bag.put(F.CHROME,sweep(f.run(.1,.955,.555,-.01,18),bar(.0035,.005),{caps:true}))
    reversing(f,bag,[.13,.34,.08,.33])
    block(f,bag,F.AMBER_LENS,[.365,.6,.08,.33],-.02,{n:4})
    stairs(f,bag,F.RED_LENS,[.62,.93,.12,.46],6,-.012,.0045)
  },
  // A clamp of light around stacked fins.
  suv(f,bag,glow){
    housing(f,bag)
    glow.push(guide(line(f,[[.6,.13],[.05,.13],[.05,.87],[.955,.86]],.018),.0115,.007))
    for(const [i,h] of [.27,.405,.54,.675].entries()){
      block(f,bag,i===1?F.AMBER_LENS:F.RED_LENS,[.32-.02*i,.93-.03*i,h,h+.095],-.014-.004*i,{r:.003,n:7,crown:.001})
    }
    bag.put(F.CHROME,sweep(f.run(.32,.95,.79,-.014,14),bar(.003,.005),{caps:true}))
    reversing(f,bag,[.115,.275,.27,.72],4)
  },
  // Two round lamps with a ring of light each, in a red shell.
  hatch(f,bag,glow){
    housing(f,bag)
    block(f,bag,F.RED_LENS,[.03,.97,.04,.96],-.036,{n:9,r:.02})
    for(const [t,h,r,inner] of [[.29,.5,.056,F.AMBER_LENS],[.64,.52,.05,F.REFLECTOR]]){
      const at=ring(f,t,h,r)
      bag.put(F.CHROME,aim(knob([[r*1.12,.0],[r*1.12,.036],[r*1.07,.0385],[r*1.02,.036]],28),...at))
      bag.put(F.GLOSS_BLACK,aim(knob([[r*1.02,.036],[r*.98,.022],[r*.74,.02]],28),...at))
      glow.push(aim(halo(r*.86,.011,.006).moved(0,0,.028),...at))
      bag.put(F.CHROME,aim(knob([[r*.72,.018],[r*.72,.03],[r*.66,.032],[r*.62,.03]],24),...at))
      bag.put(inner,aim(knob(inner===F.REFLECTOR?[[r*.62,.03],[r*.4,.02],[r*.16,.014],[0,.014]]:[[r*.62,.028],[r*.44,.035],[r*.2,.039],[0,.04]],18),...at))
      if(inner===F.REFLECTOR)bag.put(F.CLEAR,aim(knob([[r*.64,.03],[r*.4,.036],[0,.039]],18),...at))
    }
    stairs(f,bag,F.RED_LENS,[.83,.95,.3,.72],3,-.018,.006)
  },
  // Chambers one above the other, held by four screws.
  van(f,bag,glow){
    housing(f,bag,{frame:F.PLASTIC,floor:F.CHROME,wall:F.PLASTIC})
    const rows=[[.745,.965,F.AMBER_LENS],[.375,.715,F.RED_LENS],[.205,.35,0],[.035,.18,F.RED_LENS]]
    for(const [h0,h1,finish] of rows){
      if(finish)block(f,bag,finish,[.05,.95,h0,h1],-.012,{r:.008,n:3,crown:.004,bevel:.004})
      else reversing(f,bag,[.06,.94,h0,h1],7)
      bag.put(F.CHROME,f.boss(f.patch(.03,.97,h0-.024,h0-.006,.001,3),FLOOR,-.008,.001,0))
    }
    // The lit filament box shows as a bright window in the middle chamber.
    glow.push(guide(line(f,[[.17,.68],[.17,.41],[.83,.41],[.83,.68],[.17,.68]],.012,-.0095),.0095,.004))
    glow.push(lit(f.boss(f.patch(.33,.67,.48,.61,.008,3),-.02,-.0055,.003,.002),v=>.75))
    for(const t of [.09,.91])for(const h of [.985,.015]){
      const p=f.at(t,h,-.004)
      bag.add(screwAt(p))
    }
  }
}
const screwAt=p=>new Bag().add(screw(.0048),m=>aim(m,p,[p[3],p[4],p[5]]))

export function taillamp(body,name){
  const f=new Field(body,'lens'),bag=new Bag(),glow=[]
  units[name](f,bag,glow)
  return {bag,glow:merge(...glow)}
}
