import {F,HALF,Model,SIDES,TAU,kit,steps} from './west-parts.mjs'

// What one meets on the crest of Stillwater Dam and on its walls. Metres; the foot at
// y=0 unless a line says otherwise; +z looks towards the valley.

// Railing of one segment of the crest, 7.02 m.
export function damRail(fine){
  const m=new Model(fine),L=3.51,n=fine?10:4
  m.bar(F.OWN,[-L,1.1,0],[L,1.1,0],.032,n).bar(F.OWN,[-L,.14,0],[L,.14,0],.018,n)
  for(let i=0;i<6;i++){
    const x=-L+.585+i*1.17
    m.beam(F.OWN,[x,0,0],[x,1.1,0],.05,.03)
    m.near(()=>{
      m.box(F.OWN,x,.012,0,.16,.024,.12,.004)
      m.bolts([[x-.055,.024,.035],[x+.055,.024,.035],[x-.055,.024,-.035],[x+.055,.024,-.035]],[0,1,0],.012)
    })
  }
  // Bars so close that nobody falls through; from afar two rails stand for them.
  if(fine)for(let i=0;i<58;i++){
    const x=-L+.06+i*.121
    m.bar(F.OWN,[x,.14,0],[x,1.1,0],.0085,5)
  }else for(const y of [.42,.74])m.bar(F.OWN,[-L,y,0],[L,y,0],.02,3)
  return m
}
// A lamp on the parapet; its arm reaches 1.3 m over the road.
export function damLamp(fine){
  const m=new Model(fine),n=fine?16:6
  m.box(F.OWN,0,.03,0,.34,.06,.34,.01).spin(F.OWN,[[.11,.06],[.1,.7],[.07,.76],[.058,3.5]],n)
  m.tube(F.OWN,kit.bend([[0,3.4,0],[0,4.05,0],[0,4.2,.5],[0,4.16,1.25]],.3,fine?6:2),t=>.058-.02*t,n)
  m.add([[F.OWN,kit.spin([[.06,.16],[.12,.13],[.3,.02],[.31,-.03],[.28,-.03]],fine?28:10)],[F.LAMP,kit.spin([[.27,-.02],[.2,-.07],[0,-.09]],fine?24:8)]],{at:[0,4.1,1.3]})
  m.near(()=>{
    m.bolts(SIDES.flatMap(s=>SIDES.map(e=>[s*.13,.06,e*.13])),[0,1,0],.018)
    m.box(F.OWN,0,.42,.1,.1,.26,.012,.004).bolts([[0,.52,.108],[0,.32,.108]],[0,0,1],.008)
    m.add(kit.clamp({r:.065}),{at:[0,3.3,0]})
  })
  return m
}
// The winch over a gate: motor, gears and the drum with the cables that lift it. 3.6 m.
export function damHoist(fine){
  const m=new Model(fine),n=fine?30:10
  m.box(F.GREY,0,.08,0,4.2,.16,1.5,.015)
  for(const z of [-.6,.6])m.girder(F.OWN,[-1.9,.28,z],[1.9,.28,z],.16,.24)
  for(const x of [-1.55,0,1.55]){
    m.box(F.OWN,x,.62,0,.26,.5,.7,.04)
    m.bolts(SIDES.flatMap(s=>SIDES.map(e=>[x+s*.08,.87,e*.24])),[0,1,0],.022)
  }
  m.axle(F.STEEL,0,.95,0,.09,3.4,n)
  for(const s of SIDES){
    m.axle(F.OWN,s*.78,.95,0,.33,1.0,n)
    for(const e of SIDES)m.axle(F.OWN,s*.78+e*.52,.95,0,.43,.05,n)
    // Wound cable, and the two ends that go down to the gate.
    if(fine)for(let i=0;i<13;i++)m.put(F.STEEL,kit.tubeMesh(steps(0,TAU*15/16,15).map(a=>[s*.78-.42+i*.07,.95+Math.sin(a)*.35,Math.cos(a)*.35]),.03,{n:5,closed:true}))
    else m.axle(F.STEEL,s*.78,.95,0,.36,.9,n)
    m.bar(F.STEEL,[s*.78,.95,-.35],[s*.78,-3.2,-.35],.03,fine?6:3)
  }
  // The great wheel with its teeth and the pinion of the motor.
  const teeth=fine?44:0
  m.axle(F.OWN,-1.84,.95,0,.62,.09,fine?44:12).axle(F.STEEL,-1.84,.95,0,.16,.16,n)
  for(let k=0;k<teeth;k++){
    const a=k/teeth*TAU
    m.beam(F.STEEL,[-1.84,.95+Math.sin(a)*.61,Math.cos(a)*.61],[-1.84,.95+Math.sin(a)*.67,Math.cos(a)*.67],.09,.045,[0,Math.cos(a),-Math.sin(a)])
  }
  m.axle(F.STEEL,-1.84,.62,.72,.15,.12,n).axle(F.BLUE,-1.28,.62,.72,.26,.8,n).axle(F.DARK_STEEL,-.84,.62,.72,.24,.1,n).box(F.BLUE,-1.28,.92,.72,.3,.16,.26,.02)
  m.near(()=>{
    for(let i=0;i<12;i++){const a=i*TAU/12;m.beam(F.BLUE,[-1.64,.62+Math.sin(a)*.27,.72+Math.cos(a)*.27],[-.94,.62+Math.sin(a)*.27,.72+Math.cos(a)*.27],.012,.03,[0,Math.sin(a),Math.cos(a)])}
    m.add(kit.valveWheel({r:.26,spokes:5,body:false}),{at:[2.0,.95,0],out:[1,0,0]})
    m.bolts([-1.8,-1,-.2,.6,1.4].flatMap(x=>SIDES.map(z=>[x,.165,z*.68])),[0,1,0],.02)
    m.box(F.YELLOW,0,.9,.37,.34,.24,.012,.004).box(F.BLACK,0,.9,.378,.2,.05,.004,.001)
  })
  // A tin roof keeps the rain off the gears.
  for(const x of SIDES)for(const z of SIDES)m.beam(F.OWN,[x*1.95,.16,z*.68],[x*1.95,z>0?2.0:2.25,z*.68],.07)
  m.beam(F.OWN,[0,2.3,-.95],[0,1.98,.95],4.5,.03)
  m.near(()=>{for(let i=0;i<23;i++)m.beam(F.OWN,[-2.2+i*.2,2.325,-.95],[-2.2+i*.2,2.005,.95],.03,.03)})
  return m
}
// A window of the galleries inside the wall, with its hood and its iron bars. Its back
// at z=0, the middle of the opening at the origin.
export function damWindow(fine){
  const m=new Model(fine)
  for(const s of SIDES)m.box(F.CONCRETE,s*.72,0,.06,.24,1.9,.3,.02)
  m.box(F.CONCRETE,0,1.02,.16,1.9,.24,.56,.03).box(F.CONCRETE,0,-.98,.12,1.8,.2,.42,.03)
  m.slab(F.GAP,0,0,.015,1.24,1.75,.02).box(F.WINDOW,0,0,.05,1.2,1.7,.02,.004)
  for(const x of [-.58,0,.58])m.box(F.OWN,x,0,.08,.06,1.75,.05,.006)
  for(const y of [-.84,-.28,.28,.84])m.box(F.OWN,0,y,.08,1.22,.05,.05,.006)
  m.near(()=>{
    for(let i=0;i<7;i++)m.bar(F.RUSTY,[-.48+i*.16,-.88,.17],[-.48+i*.16,.88,.17],.012,6)
    for(const y of [-.6,.6])m.box(F.RUSTY,0,y,.17,1.2,.05,.014,.003)
    m.add(kit.wallLamp({kind:'bulkhead',size:.24,lit:true}),{at:[0,1.32,.02]})
  })
  return m
}
// The way into the wall: a steel door in a frame of concrete, with a lamp and steps.
// Foot at the origin, back at z=0.
export function damPortal(fine){
  const m=new Model(fine)
  for(const s of SIDES)m.box(F.CONCRETE,s*1.25,1.55,.35,.6,3.1,1.1,.03)
  m.box(F.CONCRETE,0,3.05,.45,3.5,.5,1.5,.04).slab(F.GAP,0,1.3,.02,1.9,2.6,.03)
  m.box(F.OWN,-.47,1.28,.1,.9,2.5,.07,.01).box(F.OWN,.47,1.28,.1,.9,2.5,.07,.01)
  m.near(()=>{
    for(const s of SIDES){
      for(const y of [.25,1.28,2.3])m.box(F.OWN,s*.47,y,.145,.86,.07,.03,.005)
      for(const y of [.4,1.3,2.2])m.add(kit.hinge({kind:'heavy'}),{at:[s*.93,y,.15]})
      m.bolts(steps(.2,2.35,8).map(y=>[s*.08,y,.138]),[0,0,1],.012)
    }
    m.add(kit.grabHandle({w:.4,r:.014,stand:.07}),{at:[.14,1.2,.14],roll:HALF}).add(kit.padlock({w:.07}),{at:[0,1.18,.17]})
    m.box(F.YELLOW,-.47,1.85,.142,.4,.34,.006,.002).box(F.BLACK,-.47,1.87,.147,.07,.18,.003,.001)
    m.add(kit.meterBox({kind:'electric'}),{at:[1.25,1.5,.9]})
  })
  m.add(kit.wallLamp({kind:'bulkhead',size:.34,lit:true}),{at:[0,2.72,.13]})
  for(let i=0;i<2;i++)m.box(F.CONCRETE,0,.06-i*.13,1.0+i*.34,2.2,.16,.5,.012)
  return m
}
// One link of the boom that keeps driftwood from the gates, along x. y=0 is the water.
export function damFloat(fine){
  const m=new Model(fine),n=fine?24:9
  m.axle(F.OWN,0,.05,0,.42,2.5,n)
  for(const s of SIDES){
    m.axle(F.OWN,s*1.3,.05,0,.3,.14,n).axle(F.RUSTY,s*.8,.05,0,.435,.07,n)
    m.bar(F.RUSTY,[s*1.35,.05,0],[s*1.62,-.02,0],.045,fine?8:4)
    m.near(()=>m.add(kit.chain({from:[s*1.6,-.02,0],to:[s*1.95,-.06,0],drop:.05,r:.02})).bolts(steps(0,TAU*7/8,7).map(a=>[s*1.37,.05+Math.sin(a)*.22,Math.cos(a)*.22]),[s,0,0],.018))
  }
  m.near(()=>m.box(F.WHITE,0,.47,0,1.1,.01,.18,.002).box(F.MOSS,0,-.3,0,2.2,.1,.56,.03))
  return m
}
