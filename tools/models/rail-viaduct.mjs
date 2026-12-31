import {block} from '../../src/game/automotive-mesh.js'
import {BAY,ACROSS} from '../../src/game/rail-shapes.js'
import {F,Work,angle,beam,bolt,disc,even,flat,pipe,plate,rect,ring,rivets,row,sag,slab,soft,tube,turned} from './rail-kit.mjs'

// The steel of the elevated line, bay by bay. Heights are metres above the street,
// x points to the right of a train, z back along the track. `fine` is the close-up.
const H=BAY/2,RAIL=7.16,GIRD=.94,UP=[0,1,0],DOWN=[0,-1,0]
const SIDES=[-1,1]
const mirror=(list,x=1)=>list.map(([a,b])=>[a*x,b])

// One rail: its foot stands on `y`, only the top is polished by the wheels.
function rail(work,x,y,h,fine){
  const a=[x,y,-H],b=[x,y,H]
  if(!fine){
    work.put(F.RUSTY,slab(x-.034,x+.034,y,y+h-.004,-H,H,'yzZ'))
    work.put(F.STEEL,slab(x-.026,x+.026,y+h-.004,y+h,-H,H,'yxXzZ'))
    return
  }
  const half=[[.068,0],[.068,.010],[.014,.028],[.009,h*.62],[.033,h*.72],[.035,h*.93],[.026,h]]
  work.put(F.RUSTY,beam(a,b,[...half,...mirror(half,-1).reverse()],{caps:false}))
  work.put(F.STEEL,slab(x-.025,x+.025,y+h,y+h+.0012,-H,H,'yxXzZ'))
}

// A sleeper lies along x with its middle at the origin. It brings the plates and spikes
// of both rails, and the hook bolts that hold it to the girders. OWN is its wood.
export function tie(fine){
  const work=new Work(),w=.25
  if(!fine){
    work.put(F.OWN,slab(-1.36,1.36,-.09,.09,-w/2,w/2))
    return work.parts
  }
  work.put(F.OWN,block([0,0,0],[2.72,.18,w],.016))
  // Cracks that open from the ends.
  for(const [x0,x1,z] of [[-1.363,-1.02,.03],[-1.363,-1.2,-.06],[1.363,1.13,-.035],[-.4,.1,.055],[.35,.6,-.07]])
    work.put(F.GAP,slab(Math.min(x0,x1),Math.max(x0,x1),.0895,.0912,z-.003,z+.003,'y'))
  for(const [x,z] of [[-1.362,.03],[1.362,-.035]])work.put(F.GAP,slab(x-.0012,x+.0012,-.05,.09,z-.003,z+.003))
  for(const s of SIDES){
    const x=s*.7525
    work.put(F.RUSTY,slab(x-.19,x+.19,.088,.106,-.095,.095,'y'))
    for(const [dx,dz] of [[-.1,-.06],[-.1,.06],[.1,-.06],[.1,.06]])work.put(F.DARK_STEEL,slab(x+dx-.017,x+dx+.017,.106,.14,dz-.017,dz+.017,'y'),
      flat([x+dx,.132,dz],[x+dx*.55,.125,dz],.026,.014))
    for(const e of SIDES){
      const at=s*(GIRD+e*.205)
      work.put(F.DARK_STEEL,flat([at,-.175,0],[at,-.09,0],.022,.022,{caps:false}),flat([at+e*.03,-.137,0],[at-e*.075,-.137,0],.08,.018),
        bolt([at,-.146,0],DOWN,.021,.026),disc([at,.0915,0],UP,.036,8),bolt([at,.0915,0],UP,.021,.018))
    }
  }
  return work.parts
}

export function deck(fine){
  const work=new Work(),ties=even(BAY,4)
  for(const s of SIDES)rail(work,s*.7525,fine?7.026:7.01,fine?.133:.15,fine)
  // Bolts of the guard timbers.
  if(fine)for(const x of [-1.2,1.06])for(const z of ties)work.put(F.DARK_STEEL,disc([x,7.1415,z],UP,.034,8),bolt([x,7.1415,z],UP,.021,.016))
  live(work,ties,fine)
  walk(work,fine)
  if(fine){
    // Signal cables on hangers at the right.
    for(const [x,y,r,drop] of [[1.23,6.74,.021,.05],[1.3,6.73,.015,.075],[1.27,6.69,.017,.035]])
      for(const e of SIDES)work.put(F.RUBBER,tube(sag([x,y,e<0?-H:0],[x,y,e<0?0:H],drop,6),r,5))
    for(const z of [-H+.001,0])work.put(F.GALVANISED,slab(1.2,1.33,6.75,6.83,z-.012,z+.012,'Y'),slab(1.2,1.33,6.655,6.67,z-.02,z+.02),slab(1.325,1.335,6.655,6.83,z-.015,z+.015))
  }
  return work.parts
}

// The live rail on its insulators, under a board that keeps feet and rain away.
function live(work,ties,fine){
  const x=1.27
  if(!fine){
    work.put(F.RUSTY,slab(x-.04,x+.04,7.09,7.2,-H,H,'yzZ'))
    return
  }
  const half=[[.045,0],[.045,.012],[.012,.03],[.012,.07],[.04,.08],[.04,.105]]
  work.put(F.RUSTY,beam([x,7.09,-H],[x,7.09,H],[...half,...mirror(half,-1).reverse()],{caps:false}))
  work.put(F.STEEL,slab(x-.038,x+.038,7.195,7.197,-H,H,'yxXzZ'))
  for(const z of [ties[0],ties[2]]){
    work.put(F.CERAMIC,pipe([x,7.01,z],[x,7.05,z],.055,10),pipe([x,7.05,z],[x,7.09,z],.042,10))
    work.put(F.CERAMIC,disc([x,7.05,z],UP,.055,10))
  }
  for(const z of [ties[1],ties[3]]){
    work.put(F.DARK_STEEL,slab(1.352,1.362,6.95,7.28,z-.03,z+.03,'y'),slab(1.18,1.362,7.27,7.284,z-.03,z+.03),
      flat([1.355,7.17,z],[1.27,7.275,z],.03,.01))
    work.put(F.STEEL,bolt([1.362,6.98,z],[1,0,0],.014,.012))
  }
  // Screws of the board, which is a part of its own like all wood up here.
  for(const z of [ties[1],ties[3]])for(const e of SIDES)work.put(F.STEEL,bolt([x+e*.07,7.32,z],UP,.012,.005))
}

// The way for the track workers with its brackets, cables and railing.
const OUT=-2.42,IN=-1.42
function walk(work,fine){
  const posts=even(BAY,2),y=7.035
  if(fine){
    for(let x=IN-.025;x>OUT+.02;x-=.049)work.put(F.GALVANISED,slab(x-.0035,x+.0035,y-.036,y,-H,H,'zZ'))
    for(const z of even(BAY,22))work.put(F.GALVANISED,slab(OUT+.02,IN,y-.007,y+.001,z-.005,z+.005,'xXy'))
    for(const x of [OUT,IN])work.put(F.OWN,slab(x-.007,x+.007,y-.05,y+.004,-H,H,'zZ'))
    for(const z of [-H+.004,H-.004])work.put(F.GALVANISED,slab(OUT,IN,y-.036,y+.001,z-.004,z+.004))
  }else work.put(F.GALVANISED,slab(OUT,IN,y-.045,y,-H,H,'zZ'))
  for(const z of posts){
    // A bracket from the girder: a flat arm, a strut below it, and plates where they meet.
    if(fine){
      work.put(F.OWN,angle([-1.0,6.945,z],[OUT-.02,6.945,z],.075,.011),angle([-1.06,6.36,z+.02],[-2.26,6.93,z+.02],.065,.01))
      const corner=plate([[-1.02,6.98],[-1.02,6.3],[-1.09,6.3],[-1.28,6.5],[-1.2,6.93],[-1.36,6.98]],-.006,.006)
      work.put(F.OWN,corner.moved(0,0,z-.035),plate([[-2.02,6.95],[-2.36,6.95],[-2.36,6.9],[-2.14,6.83]],-.005,.005).moved(0,0,z-.018))
      const at=[[-1.05,6.36],[-1.05,6.48],[-1.05,6.6],[-1.15,6.44],[-1.2,6.52],[-2.1,6.89],[-2.2,6.915],[-2.3,6.915]]
      for(const s of SIDES)work.put(F.OWN,rivets(at.map(([a,b])=>[a,b,z-.027+s*.012]),[0,0,s],.013))
    }else work.put(F.OWN,slab(OUT,-1.0,6.945,6.99,z-.03,z+.03,'xXY'),flat([-1.06,6.36,z],[-2.3,6.95,z],.05,.05,{caps:false}))
    post(work,OUT+.04,y,z,fine)
  }
  const top=8.06,sides=fine?8:4
  work.put(F.OWN,pipe([OUT+.04,top,-H],[OUT+.04,top,H],fine?.027:.03,sides),pipe([OUT+.04,7.56,-H],[OUT+.04,7.56,H],fine?.02:.024,sides))
  if(!fine)return
  work.put(F.OWN,slab(OUT+.008,OUT+.016,y,y+.13,-H,H,'zZ'))
  // Three conduits and a tray of cables run along below the grating.
  for(const [x,r] of [[-1.58,.032],[-1.67,.024],[-1.745,.02]]){
    work.put(F.GALVANISED,pipe([x,6.915-r,-H],[x,6.915-r,H],r,8))
    for(const z of posts)work.put(F.GALVANISED,pipe([x,6.915-r,z-.045],[x,6.915-r,z+.005],r+.006,8))
    work.put(F.GALVANISED,pipe([x,6.915-r,.55],[x,6.915-r,.63],r+.008,8))
  }
  work.put(F.GALVANISED,slab(-2.12,-1.86,6.862,6.866,-H,H,'zZ'),slab(-2.122,-2.118,6.862,6.92,-H,H,'zZ'),slab(-1.862,-1.858,6.862,6.92,-H,H,'zZ'))
  const wave=(x,k)=>[-1,-.5,0,.5,1].map((t,i)=>[x+Math.sin(i*Math.PI/2+k)*.012,6.888,t*H])
  for(const [x,k,r] of [[-2.08,0,.018],[-2.035,1,.014],[-1.99,2,.02],[-1.94,4,.013],[-1.9,3,.016]])work.put(k===2?F.GREY:F.RUBBER,tube(wave(x,k),r,5))
}
function post(work,x,y,z,fine){
  if(!fine){work.put(F.OWN,pipe([x,y+.002,z],[x,8.02,z],.028,4));return}
  // In three pieces, or the shade at both of its ends would run through all of it.
  work.put(F.OWN,tube([[x,y+.013,z],[x,y+.12,z],[x,7.9,z],[x,8.03,z]],.024,8),slab(x-.055,x+.055,y,y+.012,z-.055,z+.055,'y'))
  for(const h of [7.56,8.06])work.put(F.OWN,pipe([x,h,z-.05],[x,h,z+.05],h>8?.036:.029,8,true),pipe([x,h-.06,z],[x,h-.01,z],.032,8,true))
  for(const a of SIDES)for(const b of SIDES)work.put(F.STEEL,bolt([x+a*.036,y+.012,z+b*.036],UP,.009,.008))
}

// A pair of plate girders. Four angles hold the flanges to the web, stiffeners stand
// between them, and every one of these joints is a row of rivets.
const LOW=6.2,TOP=6.83
export function girders(fine){
  const work=new Work(),n=21
  for(const s of SIDES){
    const x=s*GIRD
    work.put(F.OWN,section(x,LOW,TOP,.36,fine))
    for(const e of SIDES){
      const face=x+e*.012
      if(fine){
        for(const y of [LOW+.088,TOP-.088])work.put(F.OWN,row([face+e*.013,y,-H],[face+e*.013,y,H],n,[e,0,0]))
        work.put(F.OWN,row([x+e*.105,LOW,-H],[x+e*.105,LOW,H],n,DOWN))
      }
      for(const z of even(BAY,3))stiff(work,face,e,z,LOW+.032,TOP-.032,.13,fine)
    }
  }
  bracing(work,LOW+.115,fine)
  strut(work,-H+.2,LOW+.1,TOP-.1,fine)
  return work.parts
}
// The outline of a girder: cover plates, angles and web in one piece.
function section(x,y0,y1,wide,fine){
  const w=wide/2,a=.115,web=.012,t=.028,k=.014
  const half=fine?[[w,0],[w,t],[a+web,t],[a+web,t+k],[web+k,t+k],[web+k,t+a],[web,t+a]]:[[w,0],[w,t+k],[web+.004,t+k]]
  const tall=y1-y0,side=[...half,...half.map(([p,q])=>[p,tall-q]).reverse()]
  return beam([x,y0,-H],[x,y0,H],[...side,...mirror(side,-1).reverse()],{caps:false})
}
function stiff(work,x,e,z,y0,y1,out,fine){
  const a=Math.min(x,x+e*out),b=Math.max(x,x+e*out),hide=e<0?'XyY':'xyY'
  work.put(F.OWN,slab(a,b,y0,y1,z-.007,z+.007,hide))
  if(!fine)return
  work.put(F.OWN,slab(e<0?x-.026:x,e<0?x:x+.026,y0,y1,z+.007,z+.092,hide))
  const count=Math.max(3,Math.round((y1-y0)/.115))
  work.put(F.OWN,row([x+e*.026,y0+.07,z+.052],[x+e*.026,y1-.07,z+.052],count-1,[e,0,0]))
}
// Crossed angles in one plane between the girders, with plates in the corners.
function bracing(work,y,fine){
  const x=GIRD-.05,z=H-.12
  if(!fine){
    for(const s of SIDES)work.put(F.OWN,flat([-x*s,y,-z],[x*s,y,z],.09,.03,{caps:false}))
    return
  }
  work.put(F.OWN,angle([-x,y,-z],[x,y,z],.085,.012),angle([x,y+.014,-z],[-x,y+.014,z],.085,.012))
  const tips=[[.02,-.02],[-.42,-.02],[-.42,.09],[-.2,.3],[.02,.36]]
  for(const s of SIDES)for(const e of SIDES){
    const gusset=plate(tips.map(([a,b])=>[a*s,b*e]),-.006,.006).turned(0,Math.PI/2)
    work.put(F.OWN,gusset.moved(s*x,y-.008,-e*z))
    work.put(F.OWN,rivets([[-.06,.02],[-.06,.13],[-.06,.24],[-.17,.02],[-.29,.02],[-.18,.115],[-.25,.165],[-.11,.18]].map(([a,b])=>[s*(x+a),y-.014,-e*(z+b*-1)]),DOWN,.014))
  }
  work.put(F.OWN,slab(-.17,.17,y-.014,y-.004,-.17,.17))
  work.put(F.OWN,rivets([[-.12,-.09],[-.06,-.03],[.06,.03],[.12,.09],[-.12,.09],[-.06,.03],[.06,-.03],[.12,-.09]].map(([a,b])=>[a,y-.014,b]),DOWN,.014))
}
// A lattice beam from girder to girder.
function strut(work,z,y0,y1,fine){
  const x=GIRD-.02
  if(!fine){
    for(const y of [y0,y1])work.put(F.OWN,slab(-x,x,y-.03,y+.03,z-.03,z+.03,'xX'))
    work.put(F.OWN,flat([-x,y0,z],[0,y1,z],.02,.05,{caps:false}),flat([0,y1,z],[x,y0,z],.02,.05,{caps:false}))
    return
  }
  for(const y of [y0,y1])for(const e of SIDES)work.put(F.OWN,slab(-x,x,y-.035,y+.035,z+e*.022-.006,z+e*.022+.006,'xX'),
    slab(-x,x,y+(y===y0?-.035:.023),y+(y===y0?-.023:.035),z+(e<0?-.085:.028),z+(e<0?-.028:.085),'xX'))
  const n=8
  for(let i=0;i<n;i++){
    const a=-x+.08+(2*x-.16)*i/n,b=a+(2*x-.16)/n,up=i%2
    work.put(F.OWN,flat([a,up?y1:y0,z],[b,up?y0:y1,z],.012,.05,{up:[0,0,1]}))
    for(const e of SIDES)work.put(F.OWN,rivets([[a,up?y1:y0,z+e*.028]],[0,0,e],.014))
  }
  for(const s of SIDES){
    work.put(F.OWN,slab(s<0?-x-.02:x-.2,s<0?-x+.2:x+.02,y0-.03,y1+.03,z-.006,z+.006))
    for(const e of SIDES)work.put(F.OWN,rivets([.08,.2,.32].flatMap(h=>[[s*(x-.05),y0+h,z+e*.03],[s*(x-.15),y0+h,z+e*.03]]),[0,0,e],.013))
  }
}

// The deeper part of the girders over a crossing. `taper` rises towards -z.
export function keel(fine,taper){
  const work=new Work(),y=5.58,top=6.2,low=z=>taper?y+(top-.07-y)*Math.max(0,(H-.0-z)/BAY)**1.0:y
  for(const s of SIDES){
    const x=s*GIRD,cuts=taper&&fine?4:taper?2:1
    for(let i=0;i<cuts;i++){
      const z0=-H+BAY*i/cuts,z1=z0+BAY/cuts,a=low(z0),b=low(z1)
      const wall=e=>[[x+e*.012,a,z0],[x+e*.012,b,z1],[x+e*.012,top,z1],[x+e*.012,top,z0]]
      for(const e of SIDES)work.put(F.OWN,sheetOf(wall(e),[e,0,0]))
      work.put(F.OWN,flat([x,a+.015,z0],[x,b+.015,z1],.36,.03,{caps:taper&&i===0}))
      if(fine)for(const e of SIDES){
        work.put(F.OWN,flat([x+e*.075,a+.037,z0],[x+e*.075,b+.037,z1],.115,.014,{caps:false}),flat([x+e*.02,a+.09,z0],[x+e*.02,b+.09,z1],.014,.115,{caps:false}))
        const n=Math.round(21/cuts)
        work.put(F.OWN,row([x+e*.028,a+.09,z0],[x+e*.028,b+.09,z1],n,[e,0,0]),row([x+e*.105,a,z0],[x+e*.105,b,z1],n,DOWN))
      }
    }
    for(const z of even(BAY,3))for(const e of SIDES)if(top-low(z)>.16)stiff(work,x+e*.012,e,z,low(z)+.03,top,.13,fine)
  }
  if(taper)return work.parts
  // Crossed bars keep both webs upright.
  const z=-H+.2,x=GIRD-.02
  for(const s of SIDES)work.put(F.OWN,fine?angle([-x*s,y+.12,z+s*.012],[x*s,top-.02,z+s*.012],.075,.011):flat([-x*s,y+.1,z],[x*s,top,z],.05,.05,{caps:false}))
  work.put(F.OWN,fine?angle([-x,y+.1,z],[x,y+.1,z],.08,.012):slab(-x,x,y+.08,y+.13,z-.03,z+.03,'xX'))
  if(!fine)return work.parts
  work.put(F.OWN,slab(-.12,.12,5.78,6.0,z-.004,z+.004))
  for(const s of SIDES){
    work.put(F.OWN,plate([[0,0],[-.3,0],[-.3,.1],[-.12,.34],[0,.34]].map(([a,b])=>[a*s,b]),-.005,.005).moved(s*(x+.01),y+.05,z))
    for(const e of SIDES)work.put(F.OWN,rivets([[.05,.06],[.05,.16],[.05,.26],[.14,.06],[.24,.06],[.13,.16]].map(([a,b])=>[s*(x-a),y+.05+b,z+e*.012]),[0,0,e],.013))
  }
  return work.parts
}
function sheetOf([a,b,c,d],n){
  const work=slab(0,0,0,0,0,0,'xXyYzZ'),at=p=>[...p,...n,p[2],p[1],p[2],p[1]]
  work.quad(at(a),at(b),at(c),at(d))
  return work
}

// A length of the girder that crosses the street, drawn along x.
export function across(fine){
  const work=new Work(),half=ACROSS/2,y0=5.36,y1=6.2,n=20
  const w=.26,a=.12,web=.014,t=.032,k=.015
  const outline=fine?[[w,0],[w,t],[a+web,t],[a+web,t+k],[web+k,t+k],[web+k,t+a],[web,t+a]]:[[w,0],[w,t+k],[web+.004,t+k]]
  const side=[...outline,...outline.map(([p,q])=>[p,y1-y0-q]).reverse()]
  work.put(F.OWN,beam([-half,y0,0],[half,y0,0],[...side,...mirror(side,-1).reverse()],{caps:false}))
  for(const e of SIDES){
    for(const x of even(ACROSS,3)){
      const z0=Math.min(e*web,e*.22),z1=Math.max(e*web,e*.22)
      work.put(F.OWN,slab(x-.007,x+.007,y0+.045,y1-.045,z0,z1,e<0?'ZyY':'zyY'))
      if(!fine)continue
      work.put(F.OWN,slab(x+.007,x+.1,y0+.045,y1-.045,e<0?-web-.014:web,e<0?-web:web+.014,e<0?'ZyY':'zyY'),
        row([x+.056,y0+.13,e*(web+.014)],[x+.056,y1-.13,e*(web+.014)],5,[0,0,e]))
    }
    if(!fine)continue
    for(const y of [y0+.092,y1-.092])work.put(F.OWN,row([-half,y,e*(web+.015)],[half,y,e*(web+.015)],n,[0,0,e]))
    for(const z of [.085,.2])work.put(F.OWN,row([-half,y0,e*z],[half,y0,e*z],n,DOWN))
    // Needles against pigeons on the upper edge.
    for(const x of even(ACROSS,16))for(const lean of [-1,1])
      work.put(F.STEEL,beam([x,y1,e*.2],[x+lean*.035,y1+.13,e*(.2+lean*.03)],ring(.0028,3),{caps:false}))
    work.put(F.CLEAR,slab(-half,half,y1,y1+.004,e*.2-.02,e*.2+.02,'yxX'))
  }
  if(fine)work.put(F.GALVANISED,pipe([-half,y0+.24,web+.045],[half,y0+.24,web+.045],.021,7),
    ...even(ACROSS,2).map(x=>slab(x-.02,x+.02,y0+.205,y0+.275,web,web+.07,'z')))
  return work.parts
}

// A column with its foot at the origin. The bracket to the girder reaches towards -x.
export function column(fine){
  const work=new Work(),y0=.62,y1=5.36
  // Anchor bolts and a base plate with ribs on the concrete.
  work.put(F.OWN,slab(-.41,.41,y0,y0+.045,-.41,.41,'y'))
  for(const s of SIDES)work.put(F.OWN,slab(-.28,.28,y0,y1,s*.2-.011,s*.2+.011,'yY'))
  work.put(F.OWN,slab(-.012,.012,y0,y1,-.19,.19,'yYzZ'))
  const reach=[[-.2,4.02],[-1.6,5.3]]
  if(!fine){
    for(const s of SIDES)work.put(F.OWN,slab(s*.225-.03,s*.225+.03,y0,y1,-.19,.19,'yYzZ'))
    work.put(F.OWN,beam([-.24,4.02,0],[-1.6,5.33,0],rect(.2,.2),{caps:false}))
    return work.parts
  }
  for(const a of SIDES)for(const b of SIDES){
    work.put(F.STEEL,bolt([a*.33,y0+.045,b*.33],UP,.042,.036),pipe([a*.33,y0+.08,b*.33],[a*.33,y0+.15,b*.33],.02,7,true))
    work.put(F.OWN,disc([a*.33,y0+.047,b*.33],UP,.058,10))
  }
  for(const s of SIDES){
    // Ribs from the plate up to the flanges, and rivets along all four edges.
    for(const x of [-.17,.17])work.put(F.OWN,plate([[0,0],[.18,0],[.05,.3],[0,.3]],-.008,.008).turned(1,-s*Math.PI/2).moved(x,y0+.045,s*.21))
    for(const x of [-.235,.235])work.put(F.OWN,row([x,y0+.36,s*.211],[x,y1-.12,s*.211],29,[0,0,s]))
    work.put(F.OWN,row([-.05,y0+.36,s*.211],[-.05,y1-.12,s*.211],15,[0,0,s]),row([.05,y0+.36,s*.211],[.05,y1-.12,s*.211],15,[0,0,s]))
    // Lacing bars close the open sides.
    const x=s*.262,n=13,z=.15,low=y0+.62,step=(y1-.62-low)/n
    for(let i=0;i<n;i++){
      const a=i%2?z:-z
      work.put(F.OWN,flat([x,low+i*step,a],[x,low+(i+1)*step,-a],.055,.011,{up:[1,0,0]}),rivets([[x+s*.007,low+i*step,a]],[s,0,0],.017))
    }
    for(const y of [y0+.33,y1-.33])work.put(F.OWN,slab(x-.008,x+.008,y-.24,y+.24,-.195,.195),
      rivets([-.18,-.06,.06,.18].flatMap(h=>[-.155,.155].map(q=>[x+s*.008,y+h,q])),[s,0,0],.016))
    for(const z of [-.2,.2])work.put(F.OWN,slab(s*.225-.035,s*.225+.035,y0,y1,z*.9-.012,z*.9+.012,'yY'))
  }
  knee(work,reach)
  // A drain pipe with its clamps, and the box where the cables come down.
  const px=.12,pz=-.275
  work.put(F.OWN,tube([[px,5.3,pz],[px,4.0,pz],[px,2.5,pz],[px,1.0,pz],[px+.02,.86,pz-.03],[px+.02,.76,pz-.09]],.05,10))
  for(const y of [1.5,2.9,4.3])work.put(F.GALVANISED,pipe([px,y-.025,pz],[px,y+.025,pz],.056,10,true),slab(px-.09,px+.09,y-.02,y+.02,-.225,-.211))
  work.put(F.GALVANISED,pipe([-.12,1.95,pz+.03],[-.12,5.3,pz+.03],.017,7))
  work.put(F.GREY,block([-.12,1.8,-.275],[.2,.3,.12],.012))
  work.put(F.STEEL,...[[-.2,1.68],[-.04,1.68],[-.2,1.92],[-.04,1.92]].map(([x,y])=>bolt([x,y,-.335],[0,0,-1],.008,.006)))
  work.put(F.YELLOW,slab(-.16,-.08,1.8,1.87,-.337,-.334,'Z'))
  return work.parts
}
// The bracket: a web with a flange that swings out in a curve below the girder.
function knee(work){
  const n=10,arc=Array.from({length:n+1},(_,i)=>{
    const t=i/n*Math.PI/2
    return [-.26-1.32*(1-Math.cos(t)),4.02+1.28*Math.sin(t)]
  })
  work.put(F.OWN,plate([[-.26,5.34],...arc.map(([x,y])=>[x,Math.min(y,5.33)])],-.009,.009))
  for(let i=0;i<n;i++)work.put(F.OWN,flat([...arc[i],0],[...arc[i+1],0],.2,.018,{caps:i===0||i===n-1}))
  for(const s of SIDES){
    work.put(F.OWN,rivets(arc.slice(0,-1).flatMap((p,i)=>{
      const q=arc[i+1],m=[(p[0]+q[0])/2,(p[1]+q[1])/2],d=Math.hypot(q[0]-p[0],q[1]-p[1]),nx=(q[1]-p[1])/d,ny=-(q[0]-p[0])/d
      return [[p,.5],[p,1]].map((_,k)=>[p[0]+(q[0]-p[0])*(k?.75:.25)+nx*.07,p[1]+(q[1]-p[1])*(k?.75:.25)+ny*.07,s*.0095])
    }),[0,0,s],.014))
    work.put(F.OWN,slab(-.36,-.26,4.2,5.32,s<0?-.021:.009,s<0?-.009:.021),row([-.31,4.25,s*.021],[-.31,5.3,s*.021],8,[0,0,s],.014))
    work.put(F.OWN,flat([-.36,5.2,s*.012],[-.75,4.74,s*.012],.06,.012,{up:[0,0,1]}))
  }
}

// The end of the girder over a column: stiffeners on both sides, and a plate that closes
// the web at +x.
export function seat(fine){
  const work=new Work(),y0=5.4,y1=6.16
  for(const e of SIDES)for(const x of [-.16,.16])work.put(F.OWN,slab(x-.01,x+.01,y0,y1,e<0?-.25:.014,e<0?-.014:.25,'yY'))
  work.put(F.OWN,slab(.435,.452,5.36,6.2,-.26,.26))
  if(!fine)return work.parts
  for(const e of SIDES){
    for(const x of [-.16,.16])work.put(F.OWN,slab(Math.min(x,x-Math.sign(x)*.1),Math.max(x,x-Math.sign(x)*.1),y0,y1,e<0?-.032:.014,e<0?-.014:.032,'yY'),
      row([x-Math.sign(x)*.055,y0+.06,e*.032],[x-Math.sign(x)*.055,y1-.06,e*.032],6,[0,0,e]))
    work.put(F.OWN,row([.452,5.42,e*.19],[.452,6.14,e*.19],6,[1,0,0]),row([.452,5.42,e*.07],[.452,6.14,e*.07],6,[1,0,0]))
    for(const x of [-.2,.2])work.put(F.STEEL,bolt([x,5.395,e*.2],UP,.026,.03),bolt([x,5.36,e*.2],DOWN,.026,.024))
  }
  return work.parts
}

// A lamp below the deck: a cast body, a glass, a cage and its cable.
export function lamp(fine){
  const work=new Work()
  work.put(F.GREY,fine?block([0,-.04,0],[.34,.08,.16],.02):slab(-.17,.17,-.08,0,-.08,.08))
  work.put(F.LAMP,fine?block([0,-.115,0],[.26,.07,.1],.03):slab(-.13,.13,-.15,-.08,-.05,.05))
  if(!fine)return work.parts
  for(const x of [-.09,0,.09])work.put(F.GALVANISED,tube([[x,-.08,-.07],[x,-.15,-.066],[x,-.168,0],[x,-.15,.066],[x,-.08,.07]],.005,4))
  for(const z of SIDES)work.put(F.GALVANISED,tube([[-.15,-.08,z*.05],[-.145,-.14,z*.045],[.145,-.14,z*.045],[.15,-.08,z*.05]],.005,4))
  for(const s of SIDES)work.put(F.STEEL,bolt([s*.145,-.08,.06],DOWN,.009,.007),bolt([s*.145,-.08,-.06],DOWN,.009,.007))
  work.put(F.GALVANISED,tube([[.17,-.04,0],[.24,-.04,0],[.26,-.02,0],[.26,.05,0]],.013,6))
  return work.parts
}

// A signal beside the walkway: its foot at the origin, three lamps in hoods that look
// towards +z, where the trains come from.
export function signal(fine){
  const work=new Work()
  work.put(F.GREY,fine?tube([[0,.02,0],[0,.3,0],[0,1.9,0],[0,2.1,0]],.045,10):pipe([0,0,0],[0,2.1,0],.045,5))
  work.put(F.BLACK,fine?plate(soft(.34,.98,.14,0,2.5,4),-.012,.0,{smooth:true}):slab(-.17,.17,2.01,2.99,-.012,0))
  work.put(F.GLOSS_BLACK,fine?block([0,2.5,-.1],[.2,.8,.18],.02):slab(-.1,.1,2.1,2.9,-.19,-.012))
  if(!fine){
    for(const y of [2.24,2.5,2.76])work.put(F.BLACK,beam([0,y,0],[0,y,.16],ring(.085,6),{caps:false}))
    return work.parts
  }
  for(const y of [2.24,2.5,2.76]){
    // Each hood is open below, so that rain and leaves fall out of it.
    const arc=Array.from({length:9},(_,i)=>i/8*Math.PI*1.34-.53),hood=r=>arc.map(a=>[Math.cos(a)*r,y+Math.sin(a)*r])
    work.put(F.BLACK,plate([...hood(.088),...hood(.082).reverse()],0,.19,{smooth:false}))
    work.put(F.REFLECTOR,turned([0,y,.0],[0,0,1],[[.078,.012],[.05,.004],[0,.0]],14))
    work.put(F.BLACK,turned([0,y,.0],[0,0,1],[[.095,0],[.095,.02],[.078,.02]],14))
  }
  for(const [x,y] of [[-.13,2.08],[.13,2.08],[-.13,2.92],[.13,2.92]])work.put(F.STEEL,bolt([x,y,0],[0,0,1],.011,.008))
  // The ladder at its back, a cabinet with its cable, a foot with bolts and a number.
  for(const x of [-.14,.14])work.put(F.GALVANISED,tube([[x,.05,-.16],[x,1.0,-.16],[x,2.4,-.16],[x*.8,2.55,-.2]],.012,6))
  for(let y=.3;y<2.4;y+=.28)work.put(F.GALVANISED,pipe([-.14,y,-.16],[.14,y,-.16],.009,6))
  for(const y of [.5,1.5])work.put(F.GALVANISED,flat([0,y,-.16],[0,y,0],.03,.01))
  work.put(F.GREY,block([0,1.15,.1],[.24,.34,.13],.014),slab(-.13,.13,1.32,1.335,.02,.18))
  work.put(F.STEEL,bolt([.085,1.15,.165],[0,0,1],.014,.012))
  work.put(F.YELLOW,slab(-.05,.05,1.2,1.27,.165,.167,'z'))
  work.put(F.WHITE,slab(-.09,.09,1.62,1.74,.047,.052))
  work.put(F.BLACK,slab(-.055,-.035,1.64,1.72,.052,.0535,'z'),slab(-.01,.01,1.64,1.72,.052,.0535,'z'),slab(.035,.055,1.64,1.72,.052,.0535,'z'))
  work.put(F.RUBBER,tube([[.05,1.0,.1],[.06,.7,.07],[.055,.3,.05],[.06,.02,.06]],.014,6),tube([[-.04,1.32,.06],[-.05,1.6,-.05],[-.04,2.1,-.08]],.014,6))
  work.put(F.GREY,slab(-.13,.13,0,.02,-.13,.13,'y'))
  for(const a of SIDES)for(const b of SIDES)work.put(F.STEEL,bolt([a*.095,.02,b*.095],UP,.017,.014))
  return work.parts
}
