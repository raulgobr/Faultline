import {F,Model,SIDES,TAU,flatDisc,kit,letters,profiled,ribs,steps} from './west-parts.mjs'

// The sawmill: what holds up its hall, the machines of the saw line, and what
// becomes of the dust. Everything stands on y=0 around its own origin; the line
// runs along x and the logs pass the blade on its +z side.
export const HALL={span:16.4,rise:3,eave:9.3,bay:6}
const pitch=(HALL.rise+.35)/HALL.eave
export const SHEET={w:6.12,long:Math.hypot(HALL.eave,HALL.eave*pitch)}

// ---- the hall ----
// A king post truss of doubled planks and squared beams, along x, its bottom
// chord on y=0.
export const pineTruss=fine=>{
  const m=new Model(fine),half=HALL.span/2,top=HALL.rise,at=x=>top-Math.abs(x)*pitch+.02,A=F.WOOD_TINT
  for(const s of SIDES)m.beam(A,[-half,.11,s*.1],[half,.11,s*.1],.07,.24)
  m.twice(0,m=>{
    m.beam(A,[HALL.eave,at(HALL.eave)-.12,0],[0,top-.12,0],.12,.24)
    m.beam(A,[half*.5,.12,0],[half*.5,at(half*.5)-.2,0],.12,.16).beam(A,[half*.5,.2,0],[.1,top-.42,0],.12,.16)
    m.beam(A,[half*.5,.2,0],[half*.78,at(half*.78)-.2,0],.1,.14)
  })
  m.beam(A,[0,0,0],[0,top-.05,0],.18,.18)
  return m.near(()=>{
    // Steel plates with their bolts wherever beams meet.
    for(const [x,y,w,h] of [[0,.13,.7,.34],[0,top-.24,.62,.42],[half*.5,.14,.6,.34],[-half*.5,.14,.6,.34],[half*.95,.16,.5,.3],[-half*.95,.16,.5,.3]])for(const s of SIDES){
      m.box(F.DARK_STEEL,x,y,s*.142,w,h,.01,.003)
      for(const a of [-.36,-.12,.12,.36])for(const b of SIDES)m.axle(F.STEEL,x+a*w,y+b*h*.3,s*.152,.015,.014,6,1)
    }
    for(const x of [-half*.75,-half*.25,half*.25,half*.75])m.box(A,x,.11,0,.24,.22,.13,.004)
    // A lamp under its shade.
    m.bar(F.BLACK,[0,.02,0],[0,-.55,0],.012,6).spin(F.GREEN,[[.05,-.5],[.09,-.56],[.3,-.72],[.31,-.75],[.27,-.73],[.06,-.6]],18).drum(F.LAMP,0,-.68,0,.13,.1,12)
  }).far(()=>m.drum(F.LAMP,0,-.68,0,.2,.12,6))
}
// A bay of the roof: x along the eave, y up the slope, z out of it. Its lower
// edge is the eave. Ribbed sheets on purlins, some of them newer than others.
export const pineSheet=fine=>{
  const m=new Model(fine),{w,long}=SHEET,line=ribs(-w/2,w/2,fine?.255:.51,fine?.045:.05)
  const skin=profiled(line.map(([x,z])=>[x,.14-z]),-long/2,long/2)
  m.put(F.OWN,skin)
  // Seen from inside.
  m.put(fine?F.GALVANISED:F.GREY,profiled([[-w/2,.1],[w/2,.1]],-long/2,long/2).reversed())
  for(let i=0;i<6;i++){const y=-long/2+.25+i*(long-.5)/5;m.beam(F.WOOD,[-w/2,y,.02],[w/2,y,.02],.12,.15,[0,0,1])}
  return m.near(()=>{
    // Screws with their washers, laps of the sheets and the capping at the eave.
    for(let i=0;i<6;i++)for(let k=0;k<12;k++)m.put(F.STEEL,kit.spin([[.016,0],[.014,.008],[0,.01]],6).turned(0,Math.PI/2).moved(-w/2+.26+k*.51,-long/2+.25+i*(long-.5)/5,.14))
    for(const y of [-long/6,long/6])m.slab(F.GAP,0,y,.187,w,.01,.004)
    m.box(F.WOOD_TINT,0,-long/2-.03,.04,w,.05,.24,.004)
  })
}

// ---- the band saw ----
export const SAW={r:.65,low:.62,high:3.02,deep:.17}
export const pineSaw=fine=>{
  const m=new Model(fine),{r,low,high}=SAW
  m.box(F.CONCRETE,.35,.1,0,3,.2,1.7,.02)
  // The frame stands behind both wheels and reaches over them like a C.
  m.box(F.OWN,.98,1.9,-.34,.5,3.5,.44,.05).box(F.OWN,.35,.42,-.36,1.9,.46,.4,.04).box(F.OWN,.4,3.02,-.36,1.5,.36,.34,.04)
  m.axle(F.STEEL,0,low,-.2,.09,.5,fine?14:6,1).axle(F.STEEL,0,high,-.2,.09,.5,fine?14:6,1)
  // Guards: half a drum over the upper wheel, a box around the lower one, in yellow.
  const hood=(y0,from,to)=>{
    const n=fine?16:7,line=steps(from,to,n).map(a=>[Math.cos(a)*(r+.09),y0+Math.sin(a)*(r+.09)])
    for(let i=1;i<line.length;i++){
      const [a,b]=[line[i-1],line[i]]
      m.beam(F.YELLOW,[a[0],a[1],.02],[b[0],b[1],.02],.02,.36,[0,0,1])
    }
    m.put(F.OWN,flatDisc(r+.08,fine?22:9).moved(0,y0,-.155))
  }
  hood(high,-.15,Math.PI+.15)
  hood(low,Math.PI+.1,TAU-.1)
  m.box(F.YELLOW,.66,1.84,.02,.03,1.3,.34,.006)
  // The guide that holds the blade right over the log, and its arm.
  m.box(F.DARK_STEEL,-.52,2.06,-.06,.34,.16,.2,.02).beam(F.OWN,[-.4,2.06,-.3],[.9,2.3,-.34],.12,.14)
  // The motor behind it with the belts.
  m.axle(F.BLUE,1.0,.62,-1.05,.34,.85,fine?20:8,1).box(F.OWN,.75,.62,-.72,1.5,.86,.16,.03)
  return m.near(()=>{
    for(let i=0;i<14;i++){const a=i/14*TAU;m.slab(F.BLUE,1+Math.cos(a)*.35,.62+Math.sin(a)*.35,-1.05,.03,.03,.7)}
    m.drum(F.BLUE,1,.98,-1.05,.09,.16,12).add(kit.fan({r:.26,blades:6,guard:'rings',at:[1,.62,-1.49],out:[0,0,-1]}))
    // Desk of the switches, lamp, warning plates, water for the blade.
    m.box(F.GREY,.98,1.5,-.02,.34,.5,.2,.02).add(kit.switchPanel({columns:4,rows:3,step:.055,seed:4}),{at:[.98,1.56,.085]}).add(kit.gauge({r:.05,value:.6,ticks:9,at:[.98,1.34,.085]}))
    m.add(kit.workLamp({w:.16,h:.12,d:.08,cells:[3,2],bracket:true}),{at:[.62,2.62,.14],out:[-.7,-.7,.2]})
    m.slab(F.YELLOW,.98,2.5,-.115,.3,.2,.004).add(letters('SAW',.09,F.BLACK,{at:[.98,2.5,-.112]}))
    m.tube(F.RUBBER,kit.curve([[.9,2.9,-.12],[.4,2.75,.02],[-.2,2.5,.03],[-.5,2.2,.04]],6),.014,6)
    m.add(kit.valveWheel({r:.16,spokes:5,body:false,at:[1.26,2.7,-.34],out:[1,0,0]})).bolts([[-.9,.21,.7],[1.7,.21,.7],[-.9,.21,-.7],[1.7,.21,-.7]],[0,1,0],.03)
    for(const y of [.95,1.45,1.95,2.45,2.95])for(const s of SIDES)m.add(kit.bolt({r:.018,at:[.98+s*.18,y,-.12],out:[0,0,1]}))
    m.add(kit.louvre({w:.8,h:.4,blades:7,at:[.75,.62,-.638]}))
  })
}
// One of its two wheels, turning around z.
export const pineBandWheel=fine=>{
  const m=new Model(fine),{r,deep}=SAW,n=fine?36:14
  m.put(F.STEEL,kit.turn([[r-.07,-deep/2],[r,-deep/2],[r,deep/2],[r-.07,deep/2],[r-.07,-deep/2]],n))
  m.axle(F.OWN,0,0,0,.13,.2,fine?16:7,1)
  for(let i=0;i<6;i++){const a=i/6*TAU;m.beam(F.OWN,[Math.cos(a)*.1,Math.sin(a)*.1,0],[Math.cos(a)*(r-.05),Math.sin(a)*(r-.05),0],.05,.11,[0,0,1])}
  return m.near(()=>{for(let i=0;i<6;i++){const a=(i+.5)/6*TAU;m.add(kit.bolt({r:.014,at:[Math.cos(a)*.09,Math.sin(a)*.09,.1],out:[0,0,1]}))}})
}

// ---- the carriage: it takes the log past the blade ----
export const CARRIAGE={long:5.4,seat:.74}
export const pineCarriage=fine=>{
  const m=new Model(fine),{long,seat}=CARRIAGE
  for(const z of [-.12,.62])m.box(F.OWN,0,.42,z+.34,long,.2,.12,.012)
  m.box(F.WOOD,0,.5,.95,long-.1,.05,.6,.006)
  for(const x of [-2.1,-.7,.7,2.1])m.box(F.OWN,x,.42,.6,.14,.14,.9,.01)
  for(const x of [-2.2,2.2])for(const z of [.22,.96])m.axle(F.STEEL,x,.2,z,.19,.07,fine?20:8,1)
  // Three headblocks: a foot under the log, a knee behind it and the dogs that bite.
  for(const x of [-1.9,0,1.9]){
    m.box(F.DARK_STEEL,x,seat-.06,.42,.26,.12,.86,.012).box(F.RED,x,1.15,.74,.22,.82,.16,.02)
    m.beam(F.STEEL,[x,1.5,.7],[x,1.24,.38],.05,.07).beam(F.STEEL,[x,.92,.7],[x,1.0,.4],.05,.06)
  }
  return m.near(()=>{
    for(const x of [-1.9,0,1.9]){
      m.axle(F.CHROME,x,1.62,.8,.045,.24,12,1).tube(F.RUBBER,kit.sag([x,1.6,.86],[x+.95,.55,1.1],.2,8),.012,6)
      for(const s of SIDES)m.add(kit.bolt({r:.016,at:[x+s*.07,1.42,.66],out:[0,0,-1]}))
      m.spin(F.STEEL,[[.02,0],[.0,.12]],6,x,.94,.36)
    }
    m.add(kit.valveWheel({r:.24,spokes:6,body:false,at:[2.5,1.15,.96],out:[1,0,0]})).bar(F.STEEL,[-2.4,.66,.98],[2.5,.66,.98],.022,8)
    for(const x of [-2.5,2.5])m.box(F.RUBBER,x+Math.sign(x)*.24,.42,.58,.08,.2,.4,.02)
    m.tube(F.DARK_STEEL,kit.sag([-2.6,.3,.58],[2.6,.3,.58],.04,6),.014,5)
  })
}
// Six metres of rollers that carry boards away.
export const pineRollers=fine=>{
  const m=new Model(fine),long=6,y=.86
  for(const s of SIDES)m.box(F.OWN,0,y-.06,s*.5,long,.18,.06,.006)
  for(const x of [-2.4,0,2.4])for(const s of SIDES)m.box(F.OWN,x,.4,s*.5,.09,.8,.08,.006).box(F.STEEL,x,.012,s*.5,.2,.024,.2,.003)
  for(const x of [-2.4,0,2.4])m.box(F.OWN,x,.3,0,.06,.06,1,.004)
  for(let i=0;i<12;i++)m.axle(F.STEEL,-2.75+i*.5,y,0,.062,.94,fine?12:5,1)
  return m.near(()=>{
    m.box(F.YELLOW,0,y-.05,.6,long-.05,.2,.1,.02)
    for(let i=0;i<12;i++)m.axle(F.DARK_STEEL,-2.75+i*.5,y,-.545,.03,.05,8,1).add(kit.bolt({r:.012,at:[-2.75+i*.5,y,-.57],out:[0,0,-1]}))
    m.axle(F.BLUE,2.1,.45,.72,.13,.34,14,1).box(F.GREY,-2.4,.72,.68,.2,.28,.12,.01)
  })
}
// The edger: a green box with rollers on both sides and a hood for the dust.
export const pineEdger=fine=>{
  const m=new Model(fine)
  m.box(F.OWN,0,.72,0,1.9,1.44,1.8,.05).box(F.YELLOW,0,1.53,0,1.5,.2,1.5,.04).box(F.GAP,-.955,1.0,0,.01,.18,1.3).box(F.GAP,.955,1.0,0,.01,.18,1.3)
  m.spin(F.GALVANISED,[[.32,1.6],[.2,1.95],[.2,3.4]],fine?18:8)
  for(const s of SIDES)m.axle(F.STEEL,s*1.12,.92,0,.08,1.5,fine?14:6,1)
  return m.near(()=>{
    m.add(kit.accessPanel({w:.8,h:.6,r:.04,at:[0,.62,.902]})).add(kit.switchPanel({columns:3,rows:2,step:.06,seed:9}),{at:[.62,1.16,.904]})
    m.add(kit.louvre({w:.7,h:.36,blades:6,at:[0,.55,-.902],out:[0,0,-1]})).slab(F.YELLOW,-.6,1.2,.903,.2,.17,.004)
    for(const y of [2.0,2.7,3.38])m.add(kit.flange({r:.2,R:.25,t:.02,bolts:8}),{at:[0,y,0],out:[0,1,0]})
  })
}
// The place of the sawyer: a glazed box on four legs beside the line.
export const pineBooth=fine=>{
  const m=new Model(fine),y=1.5,w=2.6,h=2.3,d=2
  for(const a of SIDES)for(const b of SIDES)m.box(F.OWN,a*(w/2-.08),y/2,b*(d/2-.08),.12,y,.12,.01)
  m.box(F.WOOD,0,y+.05,0,w,.1,d,.01).box(F.OWN,0,y+.55,0,w-.02,.9,d-.02,.01).box(F.OWN,0,y+h-.02,0,w+.2,.12,d+.2,.02)
  m.box(F.WINDOW,0,y+1.5,0,w-.1,1.0,d-.1,.004)
  for(const a of SIDES)for(const b of SIDES)m.box(F.OWN,a*(w/2-.05),y+1.5,b*(d/2-.05),.1,1.05,.1,.004)
  m.stair(F.STEEL,[-w/2-1.2,0,-.4],[-w/2,y+.1,-.4],.7,[0,0,1])
  return m.near(()=>{
    for(const s of SIDES)m.box(F.OWN,-.3,y+1.5,s*(d/2-.04),.05,1.0,.08,.003)
    m.rail(F.YELLOW,[[-w/2-1.2,0,-.02],[-w/2,y+.1,-.02]],{kick:false}).add(kit.wallLamp({kind:'bulkhead',size:.14,at:[.9,y+2.12,d/2]}))
    m.add(kit.roofFan({kind:'mushroom',r:.2,at:[.5,y+h+.04,0]})).slab(F.WHITE,0,y+.62,d/2,.9,.24,.006).add(letters('SAWYER',.13,F.BLACK,{at:[0,y+.62,d/2+.005]}))
  })
}

// ---- dust ----
// The dust falls out of the air in the cone and the clean air leaves on top.
export const pineCyclone=fine=>{
  const m=new Model(fine),n=fine?28:11
  m.spin(F.OWN,[[.22,0],[.24,.12],[1.05,2.6],[1.05,4.3],[.98,4.36],[.42,4.42]],n).spin(F.OWN,[[.42,4.3],[.42,5.1]],fine?20:8).spin(F.OWN,[[.75,5.18],[.72,5.24],[.05,5.55],[0,5.55]],fine?20:8)
  m.beam(F.OWN,[.72,3.7,-.4],[.72,3.7,-1.9],.55,.8)
  return m.near(()=>{
    for(const [y,r] of [[2.6,1.06],[4.3,1.06],[1.3,.66]])m.put(F.OWN,kit.spin([[r,-.04],[r+.05,-.04],[r+.05,.04],[r,.04]],n).moved(0,y,0))
    for(let i=0;i<4;i++){const a=i/4*TAU+.4;m.bar(F.STEEL,[Math.cos(a)*.42,5.05,Math.sin(a)*.42],[Math.cos(a)*.6,5.22,Math.sin(a)*.6],.014,5)}
    m.add(kit.ladder({h:4.2,w:.4,step:.3,stand:.14}),{at:[0,.1,1.02]}).slab(F.YELLOW,-.4,3.4,1.0,.24,.2,.02)
  })
}
export const SILO={r:2.5,foot:3.1,high:7.6}
export const pineSilo=fine=>{
  const m=new Model(fine),{r,foot,high}=SILO,n=fine?40:14
  m.spin(F.OWN,[[.45,foot-2],[.5,foot-1.9],[r,foot],[r,foot+high],[r+.08,foot+high+.06],[.6,foot+high+1],[.6,foot+high+1.1],[0,foot+high+1.12]],n)
  for(let i=0;i<(fine?6:3);i++){const y=foot+(i+.5)*high/(fine?6:3);m.spin(F.OWN,[[r,y-.07],[r+.07,y-.05],[r+.07,y+.05],[r,y+.07]],n)}
  return m.near(()=>{
    m.add(kit.ladder({h:high+.8,w:.44,step:.3,stand:.18,cage:true}),{at:[0,foot,r]})
    // Panels that are meant to give way first when the dust goes off.
    for(let i=0;i<4;i+=2){const a=(i+.5)/4*TAU;m.add(kit.hatch({kind:'square',r:.42,dogs:4}),{at:[Math.sin(a)*(r+.02),foot+high*.72,Math.cos(a)*(r+.02)],out:[Math.sin(a),0,Math.cos(a)]})}
    for(let k=0;k<12;k++){const a=k/12*TAU;m.beam(F.OWN,[Math.sin(a)*(r+.03),foot+.05,Math.cos(a)*(r+.03)],[Math.sin(a)*(r+.03),foot+high-.05,Math.cos(a)*(r+.03)],.05,.03)}
    m.box(F.DARK_STEEL,0,foot-2.1,0,1.1,.16,.8,.02).box(F.RED,.72,foot-2.1,0,.34,.22,.22,.02)
    m.rail(F.YELLOW,Array.from({length:17},(_,i)=>{const a=i/16*TAU;return [Math.sin(a)*(r-.1),foot+high+.12,Math.cos(a)*(r-.1)]}),{gap:1.2,kick:false})
  })
}
// The old burner of the offcuts: a cone of sheet steel, open below, a cage on top.
export const BURNER={r:4.3,top:1.9,high:9.6}
export const pineBurner=fine=>{
  const m=new Model(fine),{r,top,high}=BURNER,n=fine?28:14,at=(i,y)=>{const a=i/n*TAU,q=r+(top-r)*(y/high);return [Math.sin(a)*q,y,Math.cos(a)*q]}
  m.put(F.OWN,kit.spin([[r,.7],[top,high]],n)).put(F.RUSTY,kit.spin([[r,.7],[top,high]],n).reversed())
  for(let i=0;i<n;i+=fine?1:2)m.beam(F.RUSTY,at(i,0),at(i,high),.08,.1)
  for(const y of fine?[.7,2.5,4.3,6.1,7.9,high]:[.7,5,high]){const q=r+(top-r)*(y/high);m.put(F.RUSTY,kit.spin([[q,y-.06],[q+.08,y-.06],[q+.08,y+.06],[q,y+.06]],n))}
  // The dome that catches the sparks.
  const dome=(a,b)=>[Math.sin(a)*Math.cos(b)*top,high+Math.sin(b)*top*.72,Math.cos(a)*Math.cos(b)*top]
  for(let i=0;i<(fine?18:8);i++){const a=i/(fine?18:8)*TAU;m.tube(F.RUSTY,steps(0,Math.PI/2,fine?6:3).map(b=>dome(a,b)),fine?.02:.035,fine?5:3)}
  for(const b of fine?[.25,.5,.75,1,1.25]:[.4,.9])m.tube(F.RUSTY,Array.from({length:n},(_,i)=>dome(i/n*TAU,b)),fine?.016:.03,fine?5:3,{closed:true})
  m.spin(F.STONE,[[r+.3,0],[r+.3,.22],[r-.35,.24],[r-.4,0]],n)
  // The door for the ash.
  m.box(F.RUSTY,0,1.25,r-.3,1.7,2.1,.12,.02)
  return m.near(()=>{
    for(const s of SIDES)m.add(kit.hinge({kind:'heavy',h:.3,at:[-.88,1.25+s*.7,r-.2]}))
    m.add(kit.grabHandle({w:.4,at:[.6,1.25,r-.22],roll:Math.PI/2})).slab(F.YELLOW,0,1.7,r-.236,.5,.3,.004).add(letters('HOT',.16,F.BLACK,{at:[0,1.7,r-.232]}))
    m.add(kit.ladder({h:high-1,w:.4,step:.32,stand:.2}),{at:[-r*.96,.7,0],out:[-1,0,0],pitch:.24})
  })
}
// The claw of the crane: two pairs of tines that close around a bundle.
export const pineGrapple=fine=>{
  const m=new Model(fine)
  m.box(F.OWN,0,0,0,.5,.34,.9,.03).axle(F.STEEL,0,.28,0,.16,.12,fine?16:8).drum(F.DARK_STEEL,0,.5,0,.12,.4,fine?14:6)
  for(const s of SIDES)for(const z of [-.34,.34]){
    const line=[[.2,-.1],[.86,-.5],[1.0,-1.15],[.66,-1.72],[.2,-1.92]]
    for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i];m.beam(F.OWN,[s*a[0],a[1],z],[s*b[0],b[1],z],.07,.2-.03*i,[0,0,1])}
  }
  return m.near(()=>{
    for(const s of SIDES)m.axle(F.STEEL,s*.2,-.1,0,.05,.95,12,1).bar(F.CHROME,[s*.1,.05,0],[s*.72,-.38,0],.035,10).bar(F.OWN,[s*.1,.05,0],[s*.4,-.16,0],.06,10)
    m.tube(F.RUBBER,kit.sag([.1,.7,0],[.24,.1,.3],.1,8),.016,6)
  })
}
