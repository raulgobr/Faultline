import {F,SIDES,TAU,bolts,crate,facing,k,model,pipe,rod,sheet,slab,steps,stripes,axles} from './terminal-kit.mjs'
import {sort} from './terminal-front.mjs'
import {belt} from './terminal-inside.mjs'
import {beacon,lampAt,plate,seat,side,steering} from './terminal-ramp.mjs'

// More things of the apron: stairs, belt loader, freight, the power cart, and what
// stands along the kerb. Each in the frame of its prop, see airport-props.js.
const HALF=Math.PI/2

// ---- stairs on wheels, from the ground at +z up to the platform at -z ----
export function stairs(){
  const m=model()
  m.add(axles(.8,1.4,.3))
  m.slab(F.OWN,-.95,.95,.36,.62,-2.2,2.2,.03);m.slab(F.OWN,-.9,.9,.6,1.32,-2.1,-.75,.04)
  m.add(k.place(k.louvre({w:.8,h:.42,finish:F.BLACK}),{out:[0,0,-1],at:[0,.98,-2.101]}))
  for(const s of SIDES){
    m.crate(F.GAP,...sort(s*.899,s*.902),.68,1.26,-1.9,-.95);m.slab(F.OWN,...sort(s*.9,s*.912),.69,1.25,-1.89,-.96,.006);m.add(k.latch({at:[s*.912,.98,-1.02],out:[s,0,0]}),k.hinge({at:[s*.912,.85,-1.86],out:[s,0,0]}),k.hinge({at:[s*.912,1.12,-1.86],out:[s,0,0]}))
    m.add(k.headlamp({at:[s*.72,.5,-2.21],out:[0,0,-1],r:.07}),k.tailLamp({at:[s*.76,.5,2.21],w:.16,h:.08}),stripes(1.2,.12,8).at({out:[s,0,0],at:[s*.951,.44,.2]}))
    // Feet that screw down to the ground.
    for(const z of [-1.95,.55]){m.slab(F.YELLOW,s*1.02-.06,s*1.02+.06,.4,.6,z-.06,z+.06,.01);m.put(F.STEEL,rod([s*1.02,.05,z],[s*1.02,.86,z],.022,10),k.spin([[0,0],[.09,0],[.09,.02],[.03,.05],[0,.05]],16).moved(s*1.02,0,z));m.put(F.DARK_STEEL,k.tubeMesh(k.arc(.06,0,TAU,12).slice(0,-1),.009,{n:5,closed:true}).turned(0,HALF).moved(s*1.02,.86,z))}
    // The string of the flight, with the rail, a second rail and a skirt of glass-clear plastic.
    const y=z=>.62+(2.3-z)*(3-.62)/3.8
    m.put(F.OWN,side([[2.42,y(2.42)-.16],[2.42,y(2.42)+.1],[-1.5,y(-1.5)+.1],[-2.5,3.06],[-2.5,2.84],[-1.42,2.84]],.05,s*.76,.008))
    m.put(F.BLUE,k.tubeMesh(k.bend([[s*.76,.72,2.44],[s*.76,1.5,2.36],[s*.76,3.95,-1.5],[s*.76,3.98,-2.46],[s*.76,3.0,-2.48]],.09,4),.024,{n:10}))
    m.put(F.STEEL,k.tubeMesh([[s*.76,1.1,2.36],[s*.76,3.52,-1.5],[s*.76,3.54,-2.46]],.014,{n:8}))
    for(let i=0;i<8;i++){const z=2.3-i*.543;m.rod(F.STEEL,[s*.76,y(z)+.02,z],[s*.76,y(z)+.88,z],.016,8);m.add(bolts([[s*.787,y(z)-.01,z]],[s,0,0],.013))}
    for(const z of [-1.7,-2.2])m.rod(F.STEEL,[s*.76,3,z],[s*.76,3.98,z],.016,8)
    m.slab(F.DARK_STEEL,s*.7-.05,s*.7+.05,.6,2.95,-1.76,-1.64,.01);m.put(F.CHROME,rod([s*.45,1.0,-1.1],[s*.45,2.6,-1.5],.03,12));m.put(F.BLACK,rod([s*.45,.7,-1.02],[s*.45,1.7,-1.27],.05,12))
  }
  for(let i=0;i<13;i++){
    const y=.42+i*.2,z=2.2-i*.3
    m.crate(F.GALVANISED,-.73,.73,y-.012,y+.012,z-.15,z+.15);m.crate(F.YELLOW,-.73,.73,y-.03,y+.016,z+.142,z+.16)
    for(let j=0;j<5;j++)m.crate(F.STEEL,-.71,.71,y+.012,y+.019,z-.13+j*.052,z-.112+j*.052,'y-')
  }
  // The platform with its bumper and a gate.
  m.slab(F.GALVANISED,-.86,.86,2.93,3.02,-2.5,-1.4,.012);for(let i=0;i<20;i++)m.crate(F.STEEL,-.84,.84,3.02,3.027,-2.46+i*.053,-2.44+i*.053,'y-')
  for(let i=0;i<6;i++)m.put(F.RUBBER,k.spin([[0,-.13],[.07,-.13],[.07,.13],[0,.13]],14).turned(2,HALF).moved(-.7+i*.28,2.92,-2.56))
  m.add(k.place(k.towHook({kind:'eye'}),{at:[0,.48,2.21]}),k.beacon({at:[.5,1.32,-1.6],r:.05,h:.12}),lampAt(0,3.95,-2.47,[0,-.6,1],{lit:true}))
  return m
}

// ---- the belt loader: the band climbs towards +z ----
export function loader(){
  const m=model(),lean=.2,x=-.3
  m.add(axles(.76,1.5,.34))
  m.put(F.OWN,side([[-1.78,.42],[-1.82,.62],[-1.7,.86],[-1.0,.9],[2.2,.9],[2.42,.76],[2.42,.42]],1.24,0,.03))
  for(const s of SIDES){
    m.put(F.OWN,side([[-1.8,.6],[-1.72,.88],[-.95,.9],[-.9,.42],[-1.02,.42],[-1.14,.72],[-1.32,.8],[-1.68,.8]],.28,s*.76,.015),side([[1.0,.42],[1.02,.9],[2.2,.9],[2.4,.76],[2.4,.6],[2.0,.72],[1.84,.8],[1.3,.8],[1.12,.66],[1.08,.42]],.28,s*.76,.015),side([[-.9,.4],[-.9,.9],[1.02,.9],[1.02,.4]],.28,s*.76,.015))
    m.add(k.headlamp({at:[s*.7,.68,2.43],r:.06,n:16}),k.headlamp({at:[s*.7,.68,-1.83],out:[0,0,-1],r:.06,n:16}),stripes(.42,.13,4).at({at:[s*.4,.52,2.424]}),stripes(.42,.13,4).at({out:[0,0,-1],at:[s*.4,.52,-1.824]}))
    m.crate(F.GAP,...sort(s*.9,s*.902),.46,.84,-.1,.8);m.slab(F.OWN,...sort(s*.9,s*.911),.47,.83,-.09,.79,.006);m.add(k.latch({at:[s*.911,.64,.68],out:[s,0,0]}),k.place(k.louvre({w:.42,h:.2,blades:5,finish:F.BLACK}),{out:[s,0,0],at:[s*.912,.64,.26]}))
    m.add(k.markerLamp({at:[s*.901,.74,-.55],out:[s,0,0]}))
  }
  // The driver sits beside the band.
  m.put(F.OWN,side([[1.62,.9],[1.6,1.42],[1.44,1.46],[1.32,1.0],[1.28,.9]],.6,.55,.03));m.add(steering(.55,1.52,1.3,.9,.16),seat(.55,1.02,.72))
  m.put(F.BLACK,slab(.32,.78,.9,.97,.45,1.0,.01));for(const a of [.38,.46,.64,.72])m.add(k.place([[F.CHROME,rod([0,0,0],[0,.12,0],.007,6)],[F.BLACK,k.pod([0,.13,0],[.03,.04,.03],1,8,5)]],{at:[a,1.45,1.52]}))
  m.put(F.BLACK,pipe([[.28,.9,.42],[.28,1.75,.36],[.82,1.75,.36],[.82,.9,.42]],.022,8,.08));m.add(k.beacon({at:[.55,1.77,.36],r:.05,h:.12}))
  // The band in its frame, laid out flat and then leaned back.
  const b=model(),half=3.28
  for(const s of SIDES){
    b.slab(F.OWN,...sort(s*.37,s*.42),-.11,.1,-half,half,.01);b.slab(F.ALUMINIUM,...sort(s*.345,s*.43),.1,.125,-half,half,.006)
    for(let i=0;i<9;i++){b.crate(F.DARK_STEEL,...sort(s*.42,s*.432),-.09,.09,-half+.4+i*.8-.02,-half+.4+i*.8+.02);b.add(k.bolt({at:[s*.432,0,-half+.4+i*.8],out:[s,0,0],r:.013,n:6}))}
    b.put(F.STEEL,k.tubeMesh(k.bend([[s*.41,.1,-2.6],[s*.41,.42,-2.5],[s*.41,.42,2.5],[s*.41,.1,2.6]],.1,4),.017,{n:8}));for(const z of [-1.2,0,1.2])b.rod(F.STEEL,[s*.41,.1,z],[s*.41,.42,z],.013,6)
    b.put(F.RED,k.disc(.032,.0,.03,14).turned(1,s*HALF).moved(s*.432,.02,-half+.2),k.disc(.032,.0,.03,14).turned(1,s*HALF).moved(s*.432,.02,half-.2))
    b.put(F.RUBBER,k.pod([s*.38,0,half+.06],[.13,.24,.14],.5,12,6))
  }
  b.add(belt(.7,2*half-.1,{pitch:.16}).at({at:[0,.085,0]}));b.crate(F.DARK_STEEL,-.37,.37,-.1,-.08,-half,half)
  for(let i=0;i<20;i++)b.put(F.STEEL,k.spin([[.03,-.36],[.03,.36]],8).turned(2,HALF).moved(0,-.05,-half+.25+i*.325))
  b.put(F.RUBBER,k.spin([[0,-.36],[.085,-.36],[.085,.36],[0,.36]],16).turned(2,HALF).moved(0,.0,half),k.spin([[0,-.36],[.085,-.36],[.085,.36],[0,.36]],16).turned(2,HALF).moved(0,.0,-half))
  m.add(b.at({pitch:-lean,at:[x,1.5,-.4]}))
  // What lifts it: a pair of arms, two pistons and their hoses.
  for(const s of SIDES){
    m.put(F.DARK_STEEL,k.plate([[-.06,0],[.06,0],[.05,.9],[-.05,.9]],{z0:-.015,z1:.015,back:true}).turned(1,HALF).turned(0,.35).moved(x+s*.33,.88,1.1),k.plate([[-.06,0],[.06,0],[.05,.42],[-.05,.42]],{z0:-.015,z1:.015,back:true}).turned(1,HALF).moved(x+s*.33,.86,-1.3))
    m.put(F.BLACK,rod([x+s*.25,.9,.2],[x+s*.25,1.3,.9],.042,12));m.put(F.CHROME,rod([x+s*.25,1.28,.87],[x+s*.25,1.62,1.45],.024,12))
    m.add(k.hose({from:[x+s*.25,.95,.24],to:[x+s*.1,.92,-.5],drop:-.12,r:.014,fitting:F.STEEL}))
  }
  m.add(plate(0,.62,-1.822,[0,0,-1]),k.place(k.towHook({kind:'eye'}),{out:[0,0,-1],at:[0,.48,-1.82]}))
  return m
}

// ---- a freight container with its net and straps ----
export function freight(){
  const m=model(),w=1.13,d=.74,y0=.14,y1=1.72
  m.slab(F.ALUMINIUM,-1.22,1.22,.05,.1,-.81,.81,.012);m.slab(F.ALUMINIUM,-1.2,1.2,.1,.145,-.79,.79,.006);for(const s of SIDES)for(const e of SIDES){m.crate(F.GAP,s*.6-.16,s*.6+.16,.055,.095,e*.812-.003,e*.812+.003);m.put(F.STEEL,k.tubeMesh(k.arc(.035,0,TAU,10).slice(0,-1),.008,{n:5,closed:true}).moved(s*1.0,.13,e*.8))}
  const wall=(n,span,place)=>{for(let i=0;i<n;i++)place(-span+(i+.5)*2*span/n,span/n)}
  // Folded panels between posts with rows of rivets, a door of cloth in front.
  for(const s of SIDES){
    wall(5,d-.05,(z,h)=>m.slab(F.OWN,...sort(s*(w-.03),s*w),y0+.05,y1-.05,z-h+.008,z+h-.008,.014));m.crate(F.OWN,...sort(s*(w-.04),s*(w-.02)),y0,y1,-d,d)
    for(const e of SIDES)m.slab(F.ALUMINIUM,...sort(s*(w-.06),s*(w+.022)),y0,y1,...sort(e*(d-.05),e*(d+.022)),.01)
    for(const y of [y0+.03,y1-.02])m.slab(F.ALUMINIUM,...sort(s*(w-.02),s*(w+.02)),y-.035,y+.035,-d,d,.008)
    m.add(k.rivetRow({from:[s*(w+.022),y0+.1,d-.01],to:[s*(w+.022),y1-.1,d-.01],step:.11,r:.008,out:[s,0,0]}),k.rivetRow({from:[s*(w+.022),y0+.1,-d+.01],to:[s*(w+.022),y1-.1,-d+.01],step:.11,r:.008,out:[s,0,0]}))
    m.add(k.grabHandle({at:[s*w,1.05,0],out:[s,0,0],w:.22}))
  }
  wall(8,w-.05,(x,h)=>m.slab(F.OWN,x-h+.008,x+h-.008,y0+.05,y1-.05,-d,-d+.03,.014));m.crate(F.OWN,-w,w,y0,y1,-d+.02,-d+.04)
  for(const e of SIDES)for(const y of [y0+.03,y1-.02])m.slab(F.ALUMINIUM,-w,w,y-.035,y+.035,...sort(e*(d-.02),e*(d+.02)),.008)
  m.slab(F.OWN,-w,w,y1-.02,y1+.025,-d,d,.012);for(let i=0;i<6;i++)m.crate(F.OWN,-w+.1,w-.1,y1+.025,y1+.037,-d+.12+i*.24,-d+.18+i*.24,'y-')
  const cloth=(x,y)=>d-.02+.022*Math.sin(x*7+y*2)*Math.sin(y*3+1)+.012*Math.sin(x*19)
  m.put(F.CANVAS,facing(sheet(steps(-w+.05,w-.05,26),steps(y0+.03,y1-.05,16),(x,y)=>[x,y,cloth(x,y)]),[0,0,1]))
  for(const x of [-.72,-.24,.24,.72]){m.put(F.ORANGE,facing(sheet([x-.022,x+.022],steps(y0+.02,y1-.03,14),(u,y)=>[u,y,cloth(x,y)+.014]),[0,0,1]));m.add(k.place([[F.STEEL,k.border(k.rect(.075,.06,.01),k.rect(.05,.022),{z0:0,z1:.012})]],{at:[x,.62,cloth(x,.62)+.014]}))}
  for(const y of [.55,.98,1.4])m.put(F.ORANGE,facing(sheet(steps(-w+.03,w-.03,24),[y-.02,y+.02],(x,v)=>[x,v,cloth(x,y)+.018]),[0,0,1]))
  m.put(F.WHITE,k.plate(k.rect(.34,.22,.01),{z0:0,z1:.004}).moved(-.48,1.2,d+.032),k.plate(k.rect(.24,.16,.01),{z0:0,z1:.004}).turned(1,HALF).moved(w+.004,1.36,.3));m.put(F.BLACK,crate(-.62,-.36,1.2,1.27,d+.036,d+.037),crate(-.62,-.45,1.13,1.16,d+.036,d+.037))
  return m
}

// ---- the ground power unit ----
export function power(){
  const m=model()
  m.add(axles(.6,.9,.24))
  m.slab(F.DARK_STEEL,-.68,.68,.36,.46,-1.2,1.2,.012);m.slab(F.OWN,-.725,.725,.45,1.5,-1.2,1.2,.05);m.slab(F.OWN,-.73,.73,1.44,1.53,-1.22,1.22,.03)
  for(const s of SIDES){
    for(const z of [-.75,0,.75]){m.crate(F.GAP,...sort(s*.7245,s*.727),.54,1.4,z-.35,z+.35);m.slab(F.OWN,...sort(s*.725,s*.738),.55,1.39,z-.34,z+.34,.008);m.add(k.latch({at:[s*.738,.98,z+.27],out:[s,0,0]}),k.hinge({at:[s*.738,.7,z-.33],out:[s,0,0]}),k.hinge({at:[s*.738,1.24,z-.33],out:[s,0,0]}));if(z)m.add(k.place(k.louvre({w:.42,h:.34,blades:8,finish:F.BLACK}),{out:[s,0,0],at:[s*.739,1.12,z]}))}
    m.crate(F.WHITE,...sort(s*.738,s*.7395),.62,.7,-.24,.24);m.add(k.tailLamp({at:[s*.56,.58,-1.21],out:[0,0,-1],w:.14,h:.07}),stripes(.36,.1,4).at({at:[s*.5,.41,1.202]}))
  }
  // The end with the grille, the dials under a lid, and the thick yellow cable on its hooks.
  m.add(k.place(k.louvre({w:1.0,h:.5,blades:11,finish:F.BLACK}),{at:[0,1.1,1.202]}),k.place(k.fan({r:.24,guard:'rings'}),{out:[0,1,0],at:[.3,1.531,.5]}))
  m.slab(F.BLACK,-.5,.1,.92,1.34,-1.225,-1.2,.01);for(let i=0;i<4;i++)m.add(k.place([[F.CHROME,k.turn([[.052,0],[.052,.012],[.044,.016]],18)],[F.WHITE,k.disc(.044,0,.008,16)],[F.RED,crate(-.003,.003,0,.034,.009,.011).turned(2,.6-i*.5)]],{out:[0,0,-1],at:[-.4+i*.14,1.22,-1.225]}))
  for(const [x,c] of [[-.42,F.GREEN],[-.33,F.RED],[-.24,F.AMBER_LENS],[-.15,F.WHITE],[-.06,F.BLUE]])m.put(c,k.disc(.018,1.225,1.243,12).turned(1,Math.PI).moved(x,1.03,0))
  for(const [r,y] of [[.21,.94],[.235,.92],[.26,.9]])m.put(F.YELLOW,k.tubeMesh(k.curve([[.42+r*.8,y,-1.28-(r-.21)],[.42,y+r*.95,-1.27],[.42-r*.8,y,-1.29-(r-.21)],[.42,y-r*1.15,-1.31]],6,true),.021,{n:8,closed:true}))
  m.put(F.STEEL,pipe([[.42,1.16,-1.2],[.42,1.16,-1.36],[.42,1.22,-1.36]],.014,8));m.put(F.YELLOW,k.tubeMesh(k.curve([[.62,.75,-1.3],[.72,.3,-1.45],[.5,.05,-1.8],[0,.03,-2.1],[-.5,.03,-1.9],[-.9,.03,-2.3]],8),.022,{n:8}));m.put(F.BLACK,k.pod([-.95,.05,-2.36],[.13,.1,.26],.5,14,8))
  m.put(F.DARK_STEEL,k.spin([[.2,1.5],[.25,1.52],[.25,1.6],[.24,1.62],[0,1.62]],22).moved(0,0,-.6),pipe([[-.42,1.5,-.4],[-.42,1.78,-.4],[-.42,1.84,-.5]],.032,10,.06))
  m.put(F.YELLOW,pipe([[-.3,.4,1.2],[0,.36,1.72],[.3,.4,1.2]],.024,8));m.add(k.place(k.towHook({kind:'eye'}),{at:[0,.36,1.7]}),k.beacon({at:[.55,1.53,-.9],r:.045,h:.1}))
  return m
}
