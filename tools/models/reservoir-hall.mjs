import {F,HALF,Model,SIDES,TAU,kit,steps} from './west-parts.mjs'

// What stands in the power house of Stillwater Dam and on the masts of the valley.
// Metres; the foot at y=0 unless a line says otherwise.
const turn=(a,r,y=0)=>[Math.cos(a)*r,y,Math.sin(a)*r]

// A generator on the shaft of its turbine, 4.2 m wide, on a ring of concrete.
export function damTurbine(fine){
  const m=new Model(fine),n=fine?56:20,ribs=fine?24:12
  m.spin(F.CONCRETE,[[2.62,0],[2.62,.5],[2.5,.62],[2.2,.62]],n)
  m.spin(F.OWN,[[2.2,.6],[2.2,.72],[2.06,.74],[2.06,2.3],[2.2,2.32],[2.2,2.46],[1.95,2.56],[1.2,2.72],[1.2,2.86]],n)
  m.spin(F.YELLOW,[[1.02,2.8],[1.02,3.25],[.94,3.36],[.5,3.42]],n).spin(F.STEEL,[[.5,3.3],[.5,3.5],[.22,3.56],[.22,3.84],[0,3.86]],fine?28:10)
  for(let k=0;k<ribs;k++){
    const a=(k+.5)/ribs*TAU
    m.beam(F.OWN,turn(a,2.1,.72),turn(a,2.1,2.32),.05,.12,turn(a,1))
  }
  // Cooling louvres between the ribs, a door and the terminal box with its cables.
  m.near(()=>{
    for(let k=0;k<ribs;k++){
      if(k%3===0)continue
      const a=k/ribs*TAU
      for(let i=0;i<9;i++)m.beam(F.DARK_STEEL,turn(a-.085,2.085,.98+i*.13),turn(a+.085,2.085,.98+i*.13),.03,.07,[0,.75,.66])
    }
    m.bolts(steps(0,TAU*35/36,35).map(a=>turn(a,2.13,2.46)),[0,1,0],.03)
    m.bolts(steps(0,TAU*35/36,35).map(a=>turn(a,2.32,.62)),[0,1,0],.035)
    m.bolts(steps(0,TAU*15/16,15).map(a=>turn(a,1.1,2.83)),[0,1,0],.026)
    m.bolts(steps(0,TAU*7/8,7).map(a=>turn(a,.4,3.53)),[0,1,0],.022,F.BRASS)
    // Two gauges, an oil glass and a hand wheel.
    for(const [a,y] of [[.9,1.9],[1.02,1.9]])m.add([[F.BRASS,kit.turn([[.1,0],[.1,.05],[.085,.06]],22)],[F.CREAM,kit.disc(.085,0,.052,22)],[F.BLACK,kit.box(.008,.07,.004,[0,.02,.055],.001)]],{at:turn(a,2.12,y),out:turn(a,1)})
    m.add(kit.valveWheel({r:.19,spokes:5}),{at:turn(.55,2.22,1.25),out:turn(.55,1)})
    m.add(kit.railing({l:1.6,h:1.0,kind:'rails',posts:.8}),{at:[0,2.86,1.12]}).add(kit.railing({l:1.6,h:1.0,kind:'rails',posts:.8}),{at:[0,2.86,-1.12]})
  })
  m.box(F.GREY,2.45,1.5,0,.6,1.5,1.3,.03).box(F.GREY,2.45,2.34,0,.66,.08,1.36,.02)
  m.near(()=>{
    m.box(F.YELLOW,2.76,1.75,0,.012,.26,.3,.003).box(F.BLACK,2.768,1.75,0,.006,.14,.05,.002)
    m.bolts(SIDES.flatMap(s=>[.9,1.5,2.1].map(y=>[2.75,y,s*.58])),[1,0,0],.022)
  })
  for(const z of [-.36,0,.36])m.tube(F.BLACK,kit.bend([[2.6,.76,z],[2.6,.3,z],[3.15,.07,z],[3.6,.07,z]],.16,fine?5:1),.055)
  // Oil and water: a red and a blue pipe along the ring.
  for(const [f,y,a0] of [[F.RED,.8,2.2],[F.BLUE,1.0,2.35]])m.tube(f,steps(a0,a0+1.9,fine?18:5).map(a=>turn(a,2.36,y)).concat([turn(a0+1.9,2.36,.1)]),.06,fine?9:4)
  m.near(()=>{for(const a of [2.5,3.1,3.7])m.add(kit.clamp({r:.065}),{at:turn(a,2.36,.8),out:turn(a,-1),roll:HALF})})
  // Three steps up to the ring.
  for(let i=0;i<3;i++)m.box(F.CONCRETE,0,.09+i*.18,2.95-i*.2,1.1,.18,.3,.01)
  return m
}
// The desk from which the turbines are run: dials behind it, switches on top.
export function damDesk(fine){
  const m=new Model(fine)
  m.box(F.GREY,0,.4,0,3.2,.8,.7,.03).box(F.OWN,0,1.5,-.52,3.4,2.1,.24,.03).box(F.OWN,0,.25,-.52,3.5,.5,.3,.02)
  m.add([[F.ALUMINIUM,kit.plate(kit.rect(3.2,.72,.02),{z1:.03,bevel:.006})]],{at:[0,.93,.02],out:[0,.92,.38]})
  for(let i=0;i<6;i++)m.add([[F.BLACK,kit.turn([[.15,0],[.15,.04],[.13,.05]],fine?24:8)],[F.CREAM,kit.disc(.13,0,.042,fine?24:8)]],{at:[-1.35+i*.54,2.05,-.4]})
  m.near(()=>{
    for(let i=0;i<6;i++){
      const a=-.7+i*.31
      m.beam(F.RED,[-1.35+i*.54,2.0,-.35],[-1.35+i*.54+Math.sin(a)*.1,2.0+Math.cos(a)*.1,-.35],.008,.004)
      for(const [u,f] of [[-.08,F.GREEN],[0,F.AMBER_LENS],[.08,F.RED_LENS]])m.add([[f,kit.dome(.018,.014,10)]],{at:[-1.35+i*.54+u,1.76,-.39],out:[0,0,1],pitch:HALF})
      m.box(F.BLACK,-1.35+i*.54,1.5,-.385,.3,.2,.02,.006).box(F.SCREEN,-1.35+i*.54,1.5,-.372,.27,.16,.006,.002)
    }
    m.add(kit.switchPanel({columns:22,rows:3,step:.07,seed:4}),{at:[-.5,.955,.02],out:[0,.92,.38]})
    for(const x of [.95,1.15,1.35])m.add([[F.STEEL,kit.bar([0,0,0],[0,0,.14],.011,8)],[F.RED,kit.ball(.028).moved(0,0,.15)]],{at:[x,.96,.03],out:[0,.92,.38]})
    m.box(F.WHITE,.6,.985,.2,.21,.006,.3,.001)
  })
  return m
}
// Four horns on the top of a siren mast, the lamp above them.
export function damHorn(fine){
  const m=new Model(fine),n=fine?28:10
  m.drum(F.DARK_STEEL,0,-.05,0,.2,.5,n)
  m.around(4,h=>{
    h.add([[F.OWN,kit.turn([[.09,0],[.1,.12],[.15,.3],[.27,.52],[.44,.7],[.46,.71],[.44,.72],[.26,.53],[.1,.2],[0,.18]],n)]],{at:[0,0,.16]})
    h.beam(F.DARK_STEEL,[0,-.2,.14],[0,-.12,.5],.05)
    h.bolts([[.1,.08,.2],[-.1,.08,.2],[.1,-.08,.2],[-.1,-.08,.2]],[0,0,1],.014)
  })
  m.spin(F.DARK_STEEL,[[.14,.2],[.14,.3],[.1,.34]],n).add(kit.beacon({r:.09,h:.2,finish:F.RED_LENS}),{at:[0,.32,0]})
  return m
}
