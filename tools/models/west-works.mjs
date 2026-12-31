import {F,HALF,Model,SIDES,TAU,facing,flatDisc,kit,letters,merge,slab} from './west-parts.mjs'
import {BUNKER} from '../../src/game/areas/fort-shapes.js'

// The works of Fort Calder that are cast in concrete, see fort-works.js: the
// magazines, the fuel point, the main gate and the old battery.
const {half,high,run}=BUNKER

// The marks that boards have left in concrete: thin joints on a face to +z.
function boards(m,x0,x1,y0,y1,z,step=.24){
  if(!m.fine)return m
  for(let y=y0+step;y<y1-.05;y+=step)m.slab(F.CONCRETE,(x0+x1)/2,y,z,x1-x0-.02,.012,.012)
  // Holes of the anchors that held the boards together.
  for(let x=x0+.45;x<x1-.2;x+=1.1)for(let y=y0+.6;y<y1-.2;y+=1.2)m.put(F.GAP,flatDisc(.022,8).moved(x,y,z+.0015)).put(F.CONCRETE,kit.spin([[.036,0],[.03,.008],[.024,.002]],10).turned(0,HALF).moved(x,y,z))
  return m
}
const DOOR=1.5
// The front of a magazine, its face at z=.25. The wings slope down with the earth.
export const fortBunkerFront=fine=>{
  const m=new Model(fine),top=high+.5
  for(const s of SIDES)m.box(F.OWN,s*(half+DOOR)/2,top/2,0,half-DOOR,top,.5,.02)
  m.box(F.OWN,0,high-.35,0,2*DOOR,1.7,.5,.02).box(F.SAND,0,high+.62,0,2*half+.5,.26,.9,.03)
  const wing=[[half,0],[half+run+.3,0],[half+run+.3,.34],[half+run*.8,.34+high*.13],[half+run*.6,.34+high*.36],[half+run*.4,.34+high*.65],[half+run*.2,.34+high*.9],[half,.34+high]]
  for(const s of SIDES){
    const line=s>0?wing:wing.map(([x,y])=>[-x,y]).reverse()
    m.add([[F.OWN,kit.plate(line,{z0:-.2,z1:.2,bevel:fine?.02:0,back:true,crease:.4})]])
    m.slab(F.CONCRETE,s*(half-.04),high/2+.2,.255,.05,high+.2,.02)
  }
  m.box(F.DARK_STEEL,0,high-.99,.45,.72,.12,.5,.02)
  if(!fine)return m.slab(F.WHITE,0,high-.35,.262,2.6,1.05,.02)
  for(const s of SIDES)boards(m,s>0?DOOR:-half,s>0?half:-DOOR,0,top,.252)
  boards(m,-DOOR,DOOR,high-1.2,top,.252)
  // A steel frame around the doorway, a drip edge, stains under the coping.
  for(const s of SIDES)m.box(F.DARK_STEEL,s*(DOOR+.05),1.4,.27,.14,2.8,.07,.01).box(F.STEEL,s*(DOOR+.18),1.0,.3,.22,.05,.1,.01)
  m.box(F.DARK_STEEL,0,2.8,.27,2*DOOR+.24,.14,.07,.01).slab(F.GAP,0,high+.485,.36,2*half+.3,.012,.02)
  // The board for the number, on four bolts, and louvres on both sides of it.
  m.box(F.WHITE,0,high-.35,.264,2.6,1.05,.025,.006).put(F.OLIVE,kit.border(kit.rect(2.5,.95),kit.rect(2.4,.85),{z1:.003}).moved(0,high-.35,.2765))
  for(const s of SIDES){
    for(const e of SIDES)m.add(kit.bolt({r:.016,at:[s*1.22,high-.35+e*.45,.277],out:[0,0,1]}))
    m.add(kit.louvre({w:.72,h:.5,at:[s*2.6,high-.3,.25],out:[0,0,1],finish:F.GALVANISED}))
    // Lightning rods with their strap, a hydrant and a fire point.
    m.bar(F.STEEL,[s*(half-.2),high+.75,0],[s*(half-.2),high+2.3,0],.016,7).tube(F.COPPER,kit.bend([[s*(half-.2),high+.75,.1],[s*(half-.2),high+.76,.47],[s*(half-.2),high+.46,.47],[s*(half-.2),high+.46,.27],[s*(half-.2),0,.27]],.04,3),.01,5)
  }
  // Placards: explosives, no fire, no smoking.
  m.add([[F.ORANGE,kit.plate(kit.rect(.44,.44,.03),{z1:.012})]],{at:[-half+.75,1.75,.252],roll:Math.PI/4}).add(letters('1.1',.17,F.BLACK,{at:[-half+.75,1.79,.266]})).add(letters('D',.1,F.BLACK,{at:[-half+.75,1.6,.266]}))
  m.box(F.WHITE,-half+.75,1.12,.256,.5,.34,.012,.004).add(letters('NO',.075,F.RED,{at:[-half+.75,1.19,.264]})).add(letters('SMOKING',.075,F.RED,{at:[-half+.75,1.07,.264]}))
  m.box(F.RED,half-.75,1.5,.3,.62,.62,.12,.01).add(letters('FIRE POINT',.07,F.WHITE,{at:[half-.75,1.74,.362]})).add(kit.extinguisher({h:.5,at:[half-.75,.62,.25],finish:F.RED}))
  for(const u of [-.18,.18])m.spin(F.RED,[[.0,0],[.09,.03],[.12,.24],[.11,.24],[.085,.05],[0,.05]],14,half-.75+u,.32,.4)
  m.add(kit.pipe({path:[[half-.35,0,.33],[half-.35,1.2,.33],[half-.1,1.2,.33]],r:.03,flanges:false})).add(kit.valveWheel({r:.07,at:[half-.35,.9,.36],out:[0,0,1]}))
  m.tube(F.GREY,kit.bend([[.2,high-.99,.3],[.75,high-.99,.27],[.75,high+.44,.27],[1.6,high+.44,.27]],.05,3),.014,6)
  // The hood of the lamp: a steel cage around the glass.
  for(let i=0;i<5;i++)m.tube(F.STEEL,kit.bend([[(i-2)*.12,high-1.04,.24],[(i-2)*.12,high-1.13,.28],[(i-2)*.12,high-1.13,.62],[(i-2)*.12,high-1.04,.66]],.03,2),.006,5)
  return m
}
// Two leaves of plate steel, 2.94 by 2.7 m, hung on heavy hinges.
export const fortBunkerDoor=fine=>{
  const m=new Model(fine)
  for(const s of SIDES){
    m.box(F.OWN,s*.735,1.35,0,1.45,2.7,.16,.02)
    if(!fine){m.slab(F.DARK_STEEL,s*.74,1.35,.1,1.2,.12,.05);continue}
    // A raised frame with ribs, rivets, three hinges and a hand wheel.
    m.put(F.OWN,kit.border(kit.rect(1.4,2.64),kit.rect(1.14,2.38),{z1:.035,bevel:.01}).moved(s*.735,1.35,.08))
    for(const y of [.62,1.35,2.08])m.box(F.OWN,s*.735,y,.092,1.14,.12,.03,.006)
    for(let i=0;i<10;i++)for(const e of SIDES)m.add(kit.rivet({r:.014,at:[s*.735+e*.635,.16+i*.264,.115],out:[0,0,1]}))
    for(let i=0;i<5;i++)for(const e of SIDES)m.add(kit.rivet({r:.014,at:[s*.735+(i-2)*.25,1.35+e*1.255,.115],out:[0,0,1]}))
    for(const y of [.4,1.35,2.3]){
      m.bar(F.STEEL,[s*1.47,y-.17,.13],[s*1.47,y+.17,.13],.045,12,true).box(F.DARK_STEEL,s*1.16,y,.128,.62,.13,.028,.01)
      m.bolts([[s*.95,y,.144],[s*1.12,y,.144],[s*1.29,y,.144]],[0,0,1],.017)
    }
    m.put(F.STEEL,kit.tubeMesh(kit.arc(.2,0,TAU,24).slice(0,-1).map(([a,b])=>[s*.38+a,1.2+b,.24]),.017,{n:8,closed:true})).add(kit.valveWheel({r:.2,body:false,at:[s*.38,1.2,.225],out:[0,0,1]}))
    m.bar(F.STEEL,[s*.38,1.2,.08],[s*.38,1.2,.25],.03,10,true)
    for(const e of SIDES)m.bar(F.STEEL,[s*.38,1.2+e*.12,.15],[s*.38,1.35+e*1.2,.15],.017,8).box(F.DARK_STEEL,s*.38,1.35+e*.95,.14,.1,.07,.06,.008)
    m.add(kit.grabHandle({w:.36,at:[s*.16,1.62,.09],roll:HALF,finish:F.STEEL}))
    m.box(F.YELLOW,s*.735,.2,.118,1.1,.16,.004,.001)
    for(let i=0;i<7;i++)m.add([[F.BLACK,kit.plate([[-.045,-.08],[.045,-.08],[.12,.08],[.03,.08]],{z1:.003})]],{at:[s*.735+(i-3)*.155,.2,.1195]})
  }
  if(!fine)return m.slab(F.STEEL,0,1.35,.12,.1,2.4,.05)
  // The bar across both leaves with its padlock, a peephole, the rubber in the gap.
  m.slab(F.RUBBER,0,1.35,.082,.03,2.66,.02).box(F.STEEL,0,1.72,.2,1.1,.11,.045,.01)
  for(const s of SIDES)m.box(F.DARK_STEEL,s*.42,1.72,.17,.09,.22,.12,.01)
  ;['AUTHORIZED','PERSONNEL','ONLY'].forEach((word,i)=>m.add(letters(word,.062,F.WHITE,{at:[-.93,1.95-i*.1,.0815]})))
  return m.add(kit.padlock({w:.09,at:[0,1.68,.24]}))
}
// A ventilator on the roof of a magazine, its foot at y=0.
export const fortVent=fine=>{
  const m=new Model(fine),n=fine?22:9
  m.spin(F.CONCRETE,[[.32,-.2],[.32,.1],[.29,.13],[.19,.13]],n).spin(F.GALVANISED,[[.17,.05],[.17,.92]],n)
  m.spin(F.GALVANISED,[[.17,.92],[.2,.94],[.38,.98],[.39,1.0],[.3,1.12],[.1,1.22],[0,1.23]],n)
  return m.near(()=>{
    for(let i=0;i<4;i++)m.spin(F.GALVANISED,[[.18,.66+i*.06],[.25,.64+i*.06],[.255,.645+i*.06],[.18,.68+i*.06]],n)
    for(const y of [.2,.55])m.spin(F.GALVANISED,[[.17,y-.015],[.178,y-.01],[.178,y+.01],[.17,y+.015]],n)
    for(let i=0;i<6;i++){const a=i/6*TAU;m.add(kit.bolt({r:.012,at:[Math.sin(a)*.25,.12,Math.cos(a)*.25],out:[0,1,0]}))}
  })
}
// One bay of the stock: three layers of chests and a rack of shells, along z.
export const fortStock=fine=>{
  const m=new Model(fine)
  for(const u of [-.42,.42])m.box(F.WOOD,u,.06,0,.12,.12,2.2,.01)
  for(let k=0;k<3;k++)for(const z of [-.52,.52]){
    m.box(k%2?F.DARK_STEEL:F.OWN,-.02,.4+k*.56,z,1.44-.08*k,.5,.98,.02)
    m.near(()=>{
      for(const u of [-.42,.42])m.box(F.OLIVE,u,.4+k*.56,z,.09,.52,1.0,.006)
      m.box(F.STEEL,-.0,.62+k*.56,z+.5*Math.sign(z),.1,.08,.02,.004).tube(F.ROPE,kit.sag([-.14,.5+k*.56,z*1.0+.5*Math.sign(z)],[.14,.5+k*.56,z+.5*Math.sign(z)],.08,6),.011,5)
      m.add(letters('105 MM',.075,F.YELLOW,{at:[-.42*0,.36+k*.56,z+.4925*Math.sign(z)],yaw:z>0?0:Math.PI}))
    })
  }
  return m
}
export const fortShell=fine=>{
  // One shell on its base, 1.45 m high.
  const m=new Model(fine),n=fine?20:7
  return m.spin(F.BRASS,[[.135,0],[.135,.03],[.12,.04],[.12,.62],[.1,.68]],n).spin(F.OWN,[[.1,.68],[.105,.7],[.105,1.05]],n).spin(F.COPPER,[[.107,.74],[.107,.79]],n)
    .spin(F.YELLOW,[[.106,.98],[.106,1.02]],n).spin(F.OWN,[[.105,1.05],[.085,1.22],[.05,1.36]],n).spin(F.STEEL,[[.05,1.36],[.035,1.42],[.02,1.47],[0,1.48]],n)
}

// ---- fuel ----
// A lying tank of 8.4 m along z, its middle at the origin.
export const fortFuelTank=fine=>{
  const m=new Model(fine),n=fine?40:16,r=1.5,e=4.2
  const line=[[0,-e-.45],[.5,-e-.42],[1,-e-.3],[1.35,-e-.12],[r,-e+.05],[r,e-.05],[1.35,e+.12],[1,e+.3],[.5,e+.42],[0,e+.45]]
  m.put(F.OWN,kit.spin(line,n).turned(0,HALF))
  for(const z of [-2.5,0,2.5])m.put(F.DARK_STEEL,kit.spin([[r,-.07],[r+.03,-.07],[r+.03,.07],[r,.07]],n).turned(0,HALF).moved(0,0,z))
  m.spin(F.GALVANISED,[[.45,1.42],[.45,1.7],[0,1.74]],fine?22:9).box(F.GALVANISED,0,1.76,0,1.5,.05,5,.008)
  if(!fine)return m
  // Weld seams, manhole with bolts, walkway with rails, ladder, gauge and pipes.
  for(const z of [-3.75,-1.25,1.25,3.75])m.put(F.STEEL,kit.spin([[r+.001,-.009],[r+.007,0],[r+.001,.009]],n).turned(0,HALF).moved(0,0,z))
  for(let i=0;i<10;i++){const a=i/10*TAU;m.add(kit.bolt({r:.022,at:[Math.sin(a)*.37,1.72,Math.cos(a)*.37],out:[0,1,0]}))}
  m.spin(F.STEEL,[[.32,1.735],[.3,1.79],[0,1.83]],20).bar(F.STEEL,[-.25,1.85,0],[.25,1.85,0],.018,7,true)
  for(const s of SIDES)m.rail(F.YELLOW,[[s*.74,1.78,-2.5],[s*.74,1.78,2.5]],{high:.95,gap:1.25})
  for(let i=0;i<24;i++)m.slab(F.GAP,0,1.786,(i-11.5)*.205,1.4,.002,.03)
  m.add(kit.ladder({h:3.9,w:.42,step:.29,stand:.1,at:[0,-2.05,e+.5],out:[0,0,1],finish:F.YELLOW}))
  m.box(F.WHITE,.75,.5,e+.32,.5,.36,.012,.004).add(letters('DIESEL',.1,F.BLACK,{at:[.75,.56,e+.327]})).add(letters('20 000 L',.065,F.BLACK,{at:[.75,.42,e+.327]}))
  m.add([[F.RED,kit.plate(kit.rect(.3,.3,.02),{z1:.006})],...letters('3',.14,F.WHITE,{at:[0,0,.0075]})],{at:[-.72,.5,e+.31],roll:0})
  for(const z of [-3.2,3.2])m.tube(F.GALVANISED,kit.bend([[0,1.45,z],[0,2.05,z],[0,2.05,z+.22],[0,1.85,z+.22]],.07,4),.035,9).put(F.STEEL,kit.spin([[.05,0],[.05,.1],[.035,.12]],12).moved(0,1.76,z+.22))
  m.add(kit.pipe({path:[[0,-1.2,e+.2],[0,-1.75,e+.2],[0,-1.75,e+1.0]],r:.055})).add(kit.valveWheel({r:.13,at:[0,-1.55,e+.28],out:[0,0,1]}))
  return m.bar(F.CLEAR,[-1.1,-.75,e+.2],[-1.1,.85,e+.2],.02,8).bar(F.RED,[-1.1,-.75,e+.2],[-1.1,.15,e+.2],.012,7)
}
export const fortPump=fine=>{
  // A pump of the fuel point on its island.
  const m=new Model(fine)
  m.box(F.CONCRETE,0,.12,0,1.3,.24,1.4,.03).box(F.OWN,0,.95,0,.8,1.46,.56,.05).box(F.OLIVE,0,1.7,0,.86,.22,.62,.04)
  m.slab(F.BLACK,0,1.33,.285,.56,.42,.014)
  if(!fine)return m.bar(F.RUBBER,[.42,1.3,.1],[.5,.4,.2],.025)
  for(const e of SIDES){
    const side=new Model(true)
    side.box(F.BLACK,0,1.33,.287,.6,.46,.016,.006).box(F.SCREEN,0,1.42,.297,.46,.1,.006,.002).box(F.SCREEN,0,1.26,.297,.46,.1,.006,.002).add(letters('0048.6',.06,F.LAMP,{at:[.06,1.42,.302]})).add(letters('LITRES',.03,F.WHITE,{at:[-.18,1.15,.298]}))
    side.box(F.OWN,0,.62,.286,.68,.72,.016,.006).add(kit.louvre({w:.5,h:.2,at:[0,.42,.292],finish:F.OLIVE,screws:false})).box(F.STEEL,.28,.72,.3,.03,.1,.02,.005).add(letters('DIESEL',.075,F.OLIVE,{at:[0,1.7,.3115]}))
    m.add(side.parts,{yaw:e>0?0:Math.PI})
    // Nozzle in its holster, and the hose in a loop.
    m.box(F.BLACK,e*.42,1.22,.02,.06,.34,.18,.02).tube(F.STEEL,[[e*.46,1.08,.0],[e*.47,1.26,.04],[e*.5,1.34,.12],[e*.5,1.32,.2]],.017,7).box(F.GREEN,e*.47,1.2,.02,.05,.2,.06,.015)
    m.tube(F.RUBBER,kit.curve([[e*.42,1.62,-.1],[e*.6,1.5,-.12],[e*.66,.85,-.1],[e*.6,.36,.0],[e*.52,.5,.1],[e*.47,1.08,.0]],6),.02,7)
  }
  for(const u of SIDES)for(const w of SIDES)m.spin(F.YELLOW,[[.06,0],[.06,.7],[.04,.76],[0,.77]],12,u*.56,.24,w*.6).spin(F.BLACK,[[.061,.4],[.061,.52]],12,u*.56,.24,w*.6)
  return m
}
export const fortCanopy=fine=>{
  // The roof over the pumps, 9.6 by 5.2 m, middle at the origin.
  const m=new Model(fine)
  m.box(F.OWN,0,.02,0,9.6,.36,5.2,.03).slab(F.WHITE,0,-.0,0,9.66,.12,5.26)
  if(!fine)return m
  for(let i=0;i<24;i++)m.slab(F.GREY,(i-11.5)*.4,-.166,0,.38,.012,5.1)
  for(const s of SIDES){
    m.box(F.GALVANISED,0,.215,s*2.55,9.6,.05,.08,.01).box(F.ALUMINIUM,s*2.4,-.19,0,1.76,.04,.64,.01)
    m.tube(F.GALVANISED,kit.bend([[s*3.1,-.16,-2.3],[s*3.1,-.4,-2.3],[s*3.4,-.6,-.21],[s*3.4,-3.9,-.21]],.1,3),.04,9)
    for(let i=0;i<8;i++)m.add([[F.BLACK,kit.plate([[-.08,-.055],[.08,-.055],[.14,.055],[-.02,.055]],{z1:.004})]],{at:[s*(3.0+i*.22),0,2.633]})
  }
  return m.box(F.RED,-4.0,-.3,1.6,.12,.2,.12,.02).add(kit.beacon({r:.05,h:.1,at:[4.5,.2,2.3]}))
}

// ---- the main gate ----
// A pylon of blocks with corner stones, 6.7 m high, seen from both roads.
export const fortPylon=fine=>{
  const m=new Model(fine),w=2.2,d=2.6
  m.box(F.OWN,0,3.3,0,w-.06,6.6,d-.06,.02).box(F.SAND,0,.35,0,2.6,.7,3,.04).box(F.SAND,0,6.72,0,2.7,.3,3.1,.04)
  if(!fine)return m.slab(F.OLIVE,0,4,0,1.5,2.6,2.68).box(F.DARK_STEEL,0,7.05,0,.6,.4,.6)
  m.box(F.STONE,0,.74,0,2.4,.1,2.8,.03).box(F.STONE,0,6.5,0,2.42,.14,2.82,.03).box(F.SAND,0,6.92,0,2.2,.12,2.6,.03)
  // Courses of stone with dressed corners.
  for(let i=0;i<14;i++){
    const y=.99+i*.4,long=i%2
    for(const u of SIDES)for(const v of SIDES)m.box(F.OWN,u*(w/2-(long?.3:.18)),y,v*(d/2-(long?.18:.3)),long?.62:.38,.37,long?.38:.62,.025)
    if(i)for(const s of SIDES)m.slab(F.GAP,0,y-.2,s*(d/2-.0285),w-.9,.014,.004).slab(F.GAP,s*(w/2-.0285),y-.2,0,.004,.014,d-.9)
  }
  for(const e of SIDES){
    m.box(F.OLIVE,0,4,e*(d/2+.0),1.5,2.6,.06,.012)
    m.put(F.BRASS,facing(kit.border(kit.rect(1.42,2.52,.03),kit.rect(1.34,2.44,.02),{z1:.006}),e>0?0:2).moved(0,4,e*(d/2+.03)))
    m.add(letters('1911',.2,F.BRASS,{at:[0,0,0]}),{at:[0,3.0,e*(d/2+.032)],yaw:e>0?0:Math.PI})
    m.add(kit.wallLamp({kind:'lantern',size:.4,at:[0,2.3,e*(d/2-.03)],out:[0,0,e]}))
    m.add(kit.camera({kind:'dome',at:[e*.8,6.42,d/2+.1],out:[0,0,1]}))
  }
  // A lantern on top, a box with buttons at the height of a driver.
  m.box(F.DARK_STEEL,0,7.02,0,.6,.1,.6,.02)
  for(const u of SIDES)for(const v of SIDES)m.bar(F.DARK_STEEL,[u*.24,7.05,v*.24],[u*.24,7.48,v*.24],.018,7)
  m.spin(F.DARK_STEEL,[[.42,7.48],[.4,7.52],[.12,7.7],[.06,7.72],[.06,7.8],[0,7.84]],4).box(F.GREY,0,1.35,d/2+.04,.34,.5,.14,.02).box(F.BLACK,0,1.45,d/2+.114,.24,.14,.01,.004)
  for(let i=0;i<9;i++)m.box(F.STEEL,(i%3-1)*.07,1.3-Math.floor(i/3)*.06,d/2+.114,.05,.04,.01,.004)
  return m
}
// The beam between the pylons, 13 m along x. Letters and lamps are parts of the fort.
export const fortGateBeam=fine=>{
  const m=new Model(fine),w=13
  m.box(F.OLIVE,0,0,0,w,1.5,.6,.02).box(F.SAND,0,.8,0,w,.14,.9,.02).box(F.SAND,0,-.79,0,w,.12,.9,.02)
  if(!fine)return m
  for(const e of SIDES){
    m.put(F.BRASS,facing(kit.border(kit.rect(w-.2,1.34,.03),kit.rect(w-.3,1.24,.02),{z1:.012}),e>0?0:2).moved(0,0,e*.3))
    for(let i=0;i<14;i++)for(const v of SIDES)m.add(kit.rivet({r:.018,at:[(i-6.5)*.95,v*.71,e*.301],out:[0,0,e]}))
    // Spot lamps on arms that light the name.
    for(const u of [-3.4,0,3.4])m.tube(F.DARK_STEEL,kit.bend([[u,.87,e*.3],[u,1.12,e*.5],[u,1.05,e*.95]],.1,3),.018,7).add([[F.DARK_STEEL,kit.box(.5,.09,.16,[0,0,0],.02)],[F.LAMP,slab(0,-.048,0,.42,.008,.1)]],{at:[u,1.02,e*.98],pitch:e*.5})
    for(const u of [-5.2,5.2])m.add(kit.camera({kind:'bullet',tilt:.4,at:[u,-.5,e*.3],out:[0,0,e]}))
  }
  // The clearance: chevrons along the lower edge.
  for(const e of SIDES)for(let i=0;i<26;i++)m.add([[i%2?F.BLACK:F.YELLOW,kit.plate([[-.25,-.055],[.25,-.055],[.3,.055],[-.2,.055]],{z1:.004})]],{at:[(i-12.5)*.48,-.79,e*.4505],yaw:e>0?0:Math.PI})
  for(const u of [-3.6,3.6])m.box(F.ALUMINIUM,u,-.855,0,1.52,.03,.5,.008)
  return m
}
// The guard's house on its island, 2 by 3.6 m, glass on all sides.
export const fortBooth=fine=>{
  const m=new Model(fine),h=1.05
  m.box(F.CONCRETE,0,.2,0,2.5,.4,6.4,.04).box(F.OWN,0,h,0,2,1.3,3.6,.02).box(F.DARK_STEEL,0,3.05,0,2.7,.28,4.5,.04)
  for(const u of SIDES){
    for(const w of [-1.74,0,1.74])m.box(F.WHITE,u*.95,2.3,w,.1,1.24,.1,.01)
    m.slab(F.WINDOW,u*.945,2.3,0,.02,1.2,3.44).slab(F.WINDOW,0,2.3,u*1.735,1.84,1.2,.02)
  }
  if(!fine)return m
  // The island: kerb with stripes, bollards, a plate on the road side.
  for(const e of SIDES){
    for(let i=0;i<8;i++)m.box(i%2?F.BLACK:F.YELLOW,(i-3.5)*.31,.24,e*3.205,.3,.28,.012,.003)
    for(const u of SIDES){
      m.spin(F.YELLOW,[[.085,.4],[.085,1.2],[.06,1.27],[0,1.28]],16,u*.9,0,e*2.75).spin(F.REFLECTOR,[[.0865,.98],[.0865,1.08]],16,u*.9,0,e*2.75).spin(F.DARK_STEEL,[[.13,.4],[.13,.42],[.09,.43]],14,u*.9,0,e*2.75)
      m.box(F.WHITE,u*.95,2.3,e*.87,.06,1.24,.05,.006)
    }
    m.box(F.WHITE,0,2.3,e*1.74,.07,1.24,.08,.008).box(F.SAND,0,1.73,e*1.86,2.12,.07,.18,.012)
    // Sills, brick courses below them, sliding window with a shelf for papers.
    m.box(F.SAND,e*1.04,1.73,0,.18,.07,3.76,.012).box(F.STEEL,e*1.16,1.72,-.45,.3,.03,.7,.008).slab(F.BLACK,e*.958,2.3,-.45,.012,1.16,.03)
    for(let i=0;i<5;i++)m.slab(F.GAP,e*1.0005,.5+i*.22,0,.003,.012,3.56).slab(F.GAP,0,.5+i*.22,e*1.8005,1.96,.012,.003)
    for(let i=0;i<4;i++)m.box(F.DARK_STEEL,e*.68,2.9,(i-1.5)*.9,.05,.05,.05,.01)
    m.tube(F.GALVANISED,[[-1.36,2.98,e*2.26],[1.36,2.98,e*2.26]],.05,8)
  }
  // The door on the inner side with handle and closer, a heater, a phone, a lamp over it.
  m.box(F.OLIVE,1.005,1.5,1.2,.05,2.2,.86,.01).slab(F.WINDOW,1.035,2.1,1.2,.01,.7,.6).box(F.STEEL,1.05,1.4,.88,.05,.05,.14,.01).box(F.STEEL,1.04,.5,1.2,.012,.2,.8,.003)
  m.add(kit.wallLamp({kind:'bulkhead',size:.18,at:[1.03,2.78,1.2],out:[1,0,0]})).box(F.WHITE,-1.03,1.3,.9,.05,.36,.5,.01).add(letters('HALT',.13,F.RED,{at:[-1.056,1.36,.9],yaw:-HALF}))
  m.box(F.WOOD,0,1.68,-1.2,1.7,.05,.6,.01).box(F.BLACK,-.3,1.88,-1.25,.5,.32,.04,.01).box(F.SCREEN,-.3,1.88,-1.225,.45,.27,.006,.002).box(F.BLACK,.35,1.73,-1.15,.2,.06,.22,.02)
  m.box(F.BLACK,.1,1.45,-.4,.46,.08,.46,.03).box(F.BLACK,.1,1.85,-.16,.44,.55,.07,.03)
  // On the roof: climate box, aerial, siren and a rotating lamp.
  m.box(F.DARK_STEEL,0,3.2,0,2.4,.05,4.2,.01).box(F.WHITE,-.4,3.42,.8,.9,.4,.6,.03).add(kit.fan({r:.22,at:[-.4,3.42,1.105],out:[0,0,1]})).add(kit.beacon({r:.08,h:.16,at:[.8,3.22,-1.6]}))
  return m.bar(F.BLACK,[.9,3.2,1.8],[.95,5.4,1.85],.009,5).add(kit.camera({kind:'bullet',tilt:.3,at:[-1.2,3.1,-2.25],out:[0,0,-1]}))
}

// ---- the old battery at the water ----
// One of the nine blocks of the round wall: 2.86 wide, 2.1 high, facing +z.
export const fortRampart=fine=>{
  const m=new Model(fine)
  m.box(F.OWN,0,-.0,0,2.86,2.1,1.5,.03).box(F.SAND,0,1.11,0,2.9,.16,1.8,.03)
  if(!fine)return m
  boards(m,-1.4,1.4,-1.05,1.0,.753,.26)
  // Inside: a niche with shells ready, an iron step and rings.
  m.slab(F.GAP,0,-.2,-.748,1.2,.9,.008).put(F.CONCRETE,facing(kit.border(kit.rect(1.36,1.06),kit.rect(1.2,.9),{z1:.05,bevel:.01}),2).moved(0,-.2,-.75))
  for(const s of SIDES)m.spin(F.RUSTY,[[.05,-.02],[.05,.02]],10,s*1.1,.55,-.77).put(F.RUSTY,kit.tubeMesh(kit.arc(.09,0,TAU,14).slice(0,-1).map(([a,b])=>[s*1.1+a,.47+b,-.78]),.012,{n:6,closed:true}))
  for(let i=0;i<4;i++)m.spin(F.OLIVE,[[.09,0],[.09,.5],[.05,.68],[0,.72]],12,(i-1.5)*.27,-.64,-.8)
  return m
}
export const fortMount=fine=>{
  const m=new Model(fine),n=fine?44:16
  m.spin(F.CONCRETE,[[2.5,0],[2.5,.56],[2.46,.6],[0,.6]],n).spin(F.STEEL,[[1.7,.6],[1.7,.66],[1.6,.66],[1.6,.6]],n).spin(F.OWN,[[1.3,.6],[1.3,1.4],[1.24,1.46],[0,1.46]],n)
  for(const s of SIDES)m.add([[F.OWN,facing(kit.plate([[-.95,-.7],[.95,-.7],[.62,.55],[.32,.85],[-.32,.85],[-.62,.55]],{z0:-.14,z1:.14,bevel:fine?.02:0,back:true}),1)]],{at:[s*.85,2.1,0]})
  return m.near(()=>{
    for(let i=0;i<24;i++){const a=i/24*TAU;m.add(kit.bolt({r:.03,at:[Math.sin(a)*1.5,.6,Math.cos(a)*1.5],out:[0,1,0],n:6}))}
    for(let i=0;i<16;i++){const a=i/16*TAU;m.add(kit.rivet({r:.025,at:[Math.sin(a)*1.3,1.3,Math.cos(a)*1.3],out:[Math.sin(a),0,Math.cos(a)]}))}
    for(const s of SIDES){
      m.axle(F.STEEL,s*1.0,2.55,0,.24,.1,20).add(kit.valveWheel({r:.24,body:false,at:[s*1.08,1.85,-.45],out:[s,0,0]})).box(F.OWN,s*1.5,1.5,-.9,.7,.05,1.1,.01).beam(F.OWN,[s*1.2,1.0,-.9],[s*1.7,1.47,-.9],.05)
      for(let i=0;i<5;i++)m.add(kit.rivet({r:.022,at:[s*.995,1.55,(i-2)*.32],out:[s,0,0]}))
    }
    // The toothed ring that turned the gun.
    for(let i=0;i<72;i++){const a=i/72*TAU;m.beam(F.STEEL,[Math.sin(a)*1.7,.63,Math.cos(a)*1.7],[Math.sin(a)*1.76,.63,Math.cos(a)*1.76],.07,.05)}
  })
}
// The barrel along +y from the trunnion at the origin, tilted by the fort.
export const fortBarrel=fine=>{
  const m=new Model(fine),n=fine?34:12
  m.spin(F.OWN,[[0,-2.05],[.3,-2.05],[.46,-1.95],[.51,-1.75],[.51,.5],[.47,.56],[.47,1.35],[.38,1.42],[.36,4.36],[.28,4.44],[.235,9.05],[.3,9.15],[.31,9.46],[.2,9.5],[.2,8.9],[0,8.9]],n)
  for(const y of [-1.3,-.4,2.8])m.spin(F.OWN,[[y<1?.51:.37,y-.08],[y<1?.545:.405,y-.06],[y<1?.545:.405,y+.06],[y<1?.51:.37,y+.08]],n)
  return m.near(()=>{
    // Breech block with its lever, rust runs, a tompion on a chain.
    m.spin(F.STEEL,[[0,-2.3],[.3,-2.3],[.36,-2.24],[.36,-2.05]],24).bar(F.STEEL,[.1,-2.28,.0],[.62,-2.36,.0],.035,9,true).spin(F.STEEL,[[.05,-.06],[.05,.06]],10,.62,-2.36,0)
    for(let i=0;i<10;i++){const a=i/10*TAU;m.add(kit.bolt({r:.03,at:[Math.sin(a)*.27,-2.3,Math.cos(a)*.27],out:[0,-1,0]}))}
    m.box(F.BRASS,0,-1.1,.515,.34,.24,.02,.006).box(F.STEEL,.36,.3,.38,.1,.5,.1,.02).spin(F.STEEL,[[.03,.3],[.03,.75]],10,.36,0,.46)
  })
}
// The badge of the fort: a beacon that throws two beams, over a wave. One metre
// is its radius, the face looks to +z.
export const fortCrest=fine=>{
  const m=new Model(fine),cut=(f,line)=>m.add([[f,kit.plate(line,{z0:-.02,z1:.045,bevel:fine?.012:0,crease:.4})]])
  cut(F.TINT,[[-.15,-.54],[.15,-.54],[.095,.26],[-.095,.26]])
  cut(F.TINT,[[-.17,.26],[.17,.26],[.17,.31],[-.17,.31]]);cut(F.BRASS,[[-.12,.32],[.12,.32],[.12,.5],[-.12,.5]]);cut(F.TINT,[[-.18,.51],[.18,.51],[0,.66]])
  for(const s of SIDES)for(const [a,b,c,d] of [[.36,.46,.56,.78],[.32,.38,.22,.4]]){
    const line=[[s*.2,a],[s*.92,c],[s*.92,d],[s*.2,b]]
    cut(F.TINT,s>0?line:line.reverse())
  }
  for(const y of [-.68,-.86]){
    const top=Array.from({length:fine?25:9},(_,i,n=fine?24:8)=>[(i/n-.5)*1.7,y+.055*Math.sin(i/n*TAU*2.5)])
    cut(F.TINT,[...top.map(([x,v])=>[x,v-.045]),...top.reverse().map(([x,v])=>[x,v+.045])])
  }
  return m
}
