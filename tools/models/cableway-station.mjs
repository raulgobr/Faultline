import {F,HALF,Model,SIDES,TAU,kit,sheet,steps} from './west-parts.mjs'

// The fittings of the stations of the cable cars and of the inn on the summit. Metres.

// The wheel at which a haul rope turns, its axle along x through the origin.
export function cableSheave(fine){
  const m=new Model(fine),n=fine?48:18,r=1.25
  const rim=[[r-.16,-.09],[r+.05,-.09],[r+.05,-.055],[r-.03,-.03],[r-.03,.03],[r+.05,.055],[r+.05,.09],[r-.16,.09],[r-.16,-.09]]
  m.put(F.OWN,kit.spin(rim,n).turned(2,HALF))
  m.put(F.RUBBER,kit.spin([[r-.028,-.03],[r-.012,0],[r-.028,.03]],n).turned(2,HALF))
  for(let i=0;i<8;i++){
    const a=i*TAU/8,at=q=>[0,Math.sin(a)*q,Math.cos(a)*q]
    m.beam(F.OWN,at(.2),at(r-.12),.1,.05,[1,0,0])
    if(fine)m.beam(F.OWN,at(.2),at(r-.12),.02,.16,[1,0,0])
  }
  m.axle(F.OWN,0,0,0,.26,.3).axle(F.CHROME,0,0,0,.1,.62)
  m.near(()=>m.bolts(steps(0,TAU*7/8,7).map(a=>[.155,Math.sin(a)*.19,Math.cos(a)*.19]),[1,0,0],.022))
  return m
}
// Its frame with the motor and the gearbox beside it; the wheel turns at the origin.
export function cableDrive(fine){
  const m=new Model(fine),n=fine?22:9
  for(const s of SIDES){
    m.beam(F.OWN,[s*.27,0,0],[s*.27,1.75,-.55],.09,.2).beam(F.OWN,[s*.27,0,0],[s*.27,1.75,.55],.09,.2)
    m.box(F.OWN,s*.27,0,0,.12,.34,.34,.03)
  }
  m.box(F.OWN,0,1.78,0,.8,.12,1.6,.02)
  m.box(F.BLUE,-.78,0,0,.55,.7,.8,.06).axle(F.GREY,-1.36,0,0,.3,.7,n).axle(F.DARK_STEEL,-1.78,0,0,.25,.14,n)
  m.box(F.GREY,-1.36,.36,0,.3,.2,.24,.02).beam(F.OWN,[-1.2,-.36,0],[-.3,-.36,0],.5,.08)
  m.near(()=>{
    for(let i=0;i<14;i++){const a=i*TAU/14;m.beam(F.GREY,[-1.64,Math.sin(a)*.31,Math.cos(a)*.31],[-1.08,Math.sin(a)*.31,Math.cos(a)*.31],.012,.04,[0,Math.sin(a),Math.cos(a)])}
    m.tube(F.RUBBER,kit.bend([[-1.36,.46,0],[-1.36,1.2,0],[-.6,1.7,0]],.2,4),.03,7)
    m.bolts(SIDES.flatMap(s=>SIDES.map(e=>[-.5,s*.27,e*.32])),[1,0,0],.026)
    m.box(F.YELLOW,-.78,.36,0,.4,.012,.6,.002)
  })
  return m
}
// Two gates with arms, a reader and a lamp. It stands at the origin, one walks along z.
export function cableGate(fine){
  const m=new Model(fine)
  for(const x of [-1.05,0,1.05]){
    m.box(F.ALUMINIUM,x,.5,0,.2,1,1.05,.05).box(F.BLACK,x,1.02,0,.18,.04,1,.015)
    m.near(()=>m.box(F.SCREEN,x,1.045,.3,.12,.008,.18,.002).box(F.GREEN,x,1.046,.05,.05,.008,.05,.002).box(F.OWN,x,.62,.0,.206,.18,.9,.01))
  }
  for(const x of [-1.05,0])for(let i=0;i<3;i++){
    const a=i*TAU/3+HALF*.0,y=.82+Math.cos(a)*.0
    const end=[x+.12+.42*(i?.55:1),y-(i?.36:0),(i===1?.34:i===2?-.34:0)]
    m.bar(F.CHROME,[x+.1,.82,0],end,.018,fine?10:4,true)
  }
  return m
}
// The desk from which a cabin is driven, with windows of its own around it.
export function cableDesk(fine){
  const m=new Model(fine)
  m.box(F.GREY,0,.4,0,1.7,.8,.6,.03)
  m.put(F.ALUMINIUM,kit.place([[F.ALUMINIUM,kit.plate(kit.rect(1.7,.62,.02),{z1:.03})]],{at:[0,.92,.02],out:[0,.9,.42]})[0][1])
  m.box(F.BLACK,-.45,1.25,-.22,.52,.34,.05,.012).box(F.BLACK,.2,1.25,-.22,.52,.34,.05,.012)
  m.near(()=>{
    m.box(F.SCREEN,-.45,1.25,-.19,.47,.29,.01,.002).box(F.SCREEN,.2,1.25,-.19,.47,.29,.01,.002)
    m.add(kit.switchPanel({columns:9,rows:3,step:.06,seed:9}),{at:[-.35,.955,.02],out:[0,.9,.42]})
    m.bar(F.CHROME,[.45,.95,.05],[.45,1.16,.16],.014,8,true).put(F.BLACK,kit.ball(.035,10,6).moved(.45,1.18,.17))
    m.spin(F.RED,[[0,0],[.05,0],[.05,.035],[0,.045]],16,.68,.95,.06)
    m.add(kit.intercom({rows:3,columns:2}),{at:[.68,1.2,-.2],out:[0,0,1]})
  })
  return m
}
// Skis and boards of the guests on a rack, seen from +z.
export function cableSkis(fine){
  const m=new Model(fine),paint=[F.RED,F.YELLOW,F.BLUE,F.WHITE,F.ORANGE,F.BLACK,F.GREEN,F.RED,F.WHITE,F.BLUE]
  for(const y of [.3,1.05])m.box(F.WOOD,0,y,0,2.4,.09,.07,.01)
  for(const x of [-1.15,1.15])m.beam(F.WOOD,[x,0,.18],[x,1.3,-.12],.09,.09).beam(F.WOOD,[x,0,-.42],[x,1.12,-.1],.08,.08)
  paint.forEach((f,i)=>{
    const x=-.98+i*.217,h=1.5+((i*37)%10)*.035,y=t=>.02+t*h,z=t=>.24-.24*t-.14*Math.max(0,t-.88)*Math.max(0,t-.88)*40
    for(const s of SIDES){
      const blade=sheet(steps(0,1,fine?10:3),[-1,1],(t,k)=>[x+s*.05+k*.04*(t>.9?1-(t-.9)*5:1),y(t),z(t)+.02],{})
      m.put(f,blade,blade.moved(0,0,-.012).reversed())
      m.near(()=>m.box(F.BLACK,x+s*.05,y(.46),z(.46)+.05,.06,.26,.06,.012))
    }
    m.near(()=>m.bar(F.ALUMINIUM,[x+.1,.02,.3],[x+.09,1.2,.03],.007,6).spin(F.BLACK,[[0,0],[.014,.01],[.012,.11],[0,.12]],8,x+.09,1.18,.03))
  })
  return m
}
// A board with the runs and the lifts of the mountain, readable from +z.
export function cableBoard(fine){
  const m=new Model(fine)
  for(const x of [-1.25,1.25])m.box(F.WOOD,x,1.15,0,.13,2.3,.13,.015)
  m.box(F.WOOD,0,1.5,0,2.5,1.36,.06,.012).box(F.BLUE,0,1.5,.034,2.36,1.22,.01,.002)
  m.box(F.WOOD,0,2.36,.05,3,.07,.5,.012)
  const hill=(points,f,z)=>m.put(f,kit.plate(points,{z1:.004}).moved(0,1.5,z))
  hill([[-1.17,-.6],[1.17,-.6],[1.17,-.1],[.8,.05],[.45,-.08],[.12,.46],[-.1,.22],[-.42,.38],[-.8,-.02],[-1.17,.14]],F.GREY,.04)
  hill([[-.05,.27],[.12,.46],[.3,.18],[.14,.23],[.06,.14]],F.WHITE,.046)
  hill([[-.55,.29],[-.42,.38],[-.27,.29],[-.4,.24]],F.WHITE,.046)
  hill([[-1.17,-.6],[1.17,-.6],[1.17,-.34],[.4,-.42],[-.3,-.36],[-1.17,-.44]],F.GREEN,.046)
  m.near(()=>{
    for(const [f,line] of [[F.RED,[[-.1,1.12],[0,1.45],[.1,1.94]]],[F.BLUE,[[.1,1.9],[.32,1.6],[.2,1.35],[.42,1.1]]],[F.BLACK,[[-.4,1.84],[-.6,1.5],[-.45,1.3],[-.62,1.12]]],[F.YELLOW,[[.8,1.5],[.7,1.3],[.86,1.1]]]])
      m.tube(f,kit.bend(line.map(([x,y])=>[x,y,.052]),.06,4),.008,5)
    for(const [x,y] of [[-.1,1.12],[0,1.45],[.1,1.94],[.42,1.1],[-.62,1.12]])m.put(F.WHITE,kit.disc(.026,.05,.06,14).moved(x,y,0))
    m.box(F.WHITE,-.88,1.98,.043,.46,.16,.008,.001).box(F.RED,.92,.96,.043,.4,.08,.008,.001)
    m.bolts([-1.1,1.1].flatMap(x=>[.92,2.08].map(y=>[x,y,.045])),[0,0,1],.014)
  })
  return m
}
export function cableBench(fine){
  const m=new Model(fine)
  for(const z of fine?[-.17,0,.17]:[0])m.box(F.WOOD,0,.45,z,1.8,.045,fine?.15:.5,.01)
  for(const y of [.66,.84])m.beam(F.WOOD,[-.9,y,-.27-(y-.6)*.25],[.9,y,-.27-(y-.6)*.25],.03,.14,[0,1,0])
  for(const x of [-.7,.7])m.box(F.DARK_STEEL,x,.21,0,.05,.42,.42,.008).beam(F.DARK_STEEL,[x,.4,-.2],[x,.92,-.35],.05,.05)
  return m
}
// A window of a mountain house with its shutters and a box of flowers. Its middle is the
// origin, the wall behind it lies at z=0.
export function cableWindow(fine){
  const m=new Model(fine),w=1.15,h=1.35
  m.slab(F.WINDOW,0,0,.02,w,h,.02)
  for(const s of SIDES){
    m.box(F.WHITE,s*(w/2+.03),0,.05,.09,h+.16,.1,.012).box(F.WHITE,0,s*(h/2+.03),.05,w+.16,.09,.1,.012)
    m.box(F.OWN,s*(w+.03),0,.06,w/2-.03,h+.08,.05,.01)
    m.near(()=>{
      for(let i=0;i<11;i++)m.beam(F.OWN,[s*(w+.03)-.21,-h/2+.12+i*.112,.09],[s*(w+.03)+.21,-h/2+.12+i*.112,.09],.012,.075,[0,.7,.7])
      m.box(F.DARK_STEEL,s*(w/2+.11),h*.32,.095,.14,.03,.012,.002).box(F.DARK_STEEL,s*(w/2+.11),-h*.32,.095,.14,.03,.012,.002)
    })
  }
  m.box(F.WHITE,0,0,.045,.06,h,.05,.008).box(F.WHITE,0,.18,.045,w,.05,.05,.008)
  m.box(F.WOOD,0,-h/2-.12,.13,w+.3,.05,.26,.01).box(F.WOOD,0,-h/2-.02,.2,w+.1,.17,.18,.012)
  const random=kit.randomOf?.(5)??(()=>{let s=5;return ()=>{s=Math.imul(s,1664525)+1013904223|0;return (s>>>0)/4294967296}})()
  m.near(()=>{
    for(let i=0;i<34;i++){
      const x=(random()-.5)*(w+.02),z=.14+random()*.16,y=-h/2+.08+random()*.1
      m.put(i%3?F.LEAF:F.RED,kit.ball(.03+random()*.035,6,4).moved(x,y+(i%3?0:.05),z))
    }
  })
  m.far(()=>m.slab(F.LEAF,0,-h/2+.1,.2,w,.12,.18))
  return m
}
// A door of boards in its frame, with steps of stone. y=0 is the floor.
export function cableDoor(fine){
  const m=new Model(fine),w=1.15,h=2.15
  m.box(F.OWN,0,h/2,.04,w,h,.06,.01)
  for(const s of SIDES)m.box(F.WOOD,s*(w/2+.08),h/2+.05,.05,.16,h+.1,.16,.015)
  m.box(F.WOOD,0,h+.1,.05,w+.44,.2,.18,.015).slab(F.WINDOW,0,1.62,.075,.52,.5,.01)
  m.box(F.STONE,0,-.06,.4,w+.7,.14,.8,.02)
  m.near(()=>{
    for(let i=-3;i<=3;i++)m.slab(F.BLACK,i*.155,.66,.0715,.008,1.1,.004)
    for(const [x,y,a,b] of [[0,1.62,.6,.04],[0,1.88,.6,.05],[0,1.36,.6,.05]])m.box(F.WOOD,x,y,.082,a,b,.03,.006)
    for(const x of [-.28,.28])m.box(F.WOOD,x,1.62,.082,.05,.56,.03,.006)
    m.tube(F.CHROME,kit.bend([[.42,.95,.08],[.42,.95,.15],[.42,1.15,.15],[.42,1.15,.08]],.03,4),.013,7)
    for(const y of [.4,1.05,1.9])m.box(F.DARK_STEEL,-.38,y,.076,.36,.05,.012,.003)
    m.spin(F.LAMP,[[0,0],[.05,.01],[.07,.12],[.04,.17],[0,.18]],10,.86,1.85,.17).box(F.DARK_STEEL,.86,2.06,.1,.05,.05,.2,.008)
  })
  return m
}
// The triangle of a wall under a roof, 13 m wide and 3.4 m high, seen from both sides.
// Its foot lies at y=0, its middle at the origin.
export const GABLE={w:13,h:3.4}
export function cableGable(fine){
  const m=new Model(fine),{w,h}=GABLE,tri=[[-w/2,0],[w/2,0],[0,h]]
  m.put(F.OWN,kit.plate(tri,{z0:-.1,z1:.1}),kit.plate(tri,{z0:-.1,z1:.1}).turned(1,Math.PI))
  const n=fine?38:0
  for(let i=0;i<n;i++){
    const x=-w/2+(i+.5)*w/n,top=h*(1-Math.abs(x)/(w/2))-.06
    if(top>.12)for(const s of SIDES)m.box(F.OWN,x,top/2,s*.115,w/n-.045,top,.03,.006)
  }
  m.box(F.WOOD,0,.06,.14,w,.2,.1,.012).box(F.WOOD,0,.06,-.14,w,.2,.1,.012)
  for(const s of SIDES)m.beam(F.WOOD,[s*(w/2+.9),-.32,.2],[0,h+.16,.2],.14,.3,[0,0,1])
  return m
}
