import {F,Model,SIDES,TAU,flatDisc,kit,letters,steps} from './west-parts.mjs'
import {dice,stem} from './pinewood-logs.mjs'

// The rest of the town: the board with the map, the siren, the pump, the school
// bus, the trailer that carries trunks, the harvester, and the cabin of the fire
// watch. Everything stands on y=0 around its own origin, its front at +z.
const W=F.WOOD_TINT

export const pineMapBoard=fine=>{
  const m=new Model(fine),w=2.6
  for(const s of SIDES)m.put(W,stem({r:.1,long:2.5,n:fine?12:6,taper:.06,seed:s+4}).moved(s*(w/2+.02),1.25,0))
  m.box(F.WOOD,0,1.4,0,w-.1,1.45,.08,.01).box(F.CREAM,0,1.42,.045,w-.3,1.24,.01,.002)
  for(const s of SIDES)m.beam(F.OWN,[0,2.86,s*.0],[0,2.46,s*.62],w+.6,.05,[0,1,0])
  // The map: wood, lake, paths, a red point where one stands.
  const sheet=(f,line,z)=>m.put(f,kit.plate(line,{z0:.05,z1:z}))
  sheet(F.OLIVE,[[-1.1,.86],[1.1,.86],[1.1,1.98],[-1.1,1.98]],.053)
  sheet(F.GREEN,[[-1,.95],[-.1,.9],[.1,1.3],[-.3,1.75],[-1,1.8]],.056)
  sheet(F.BLUE,kit.oval(.62,.5,1,16,.55,1.5),.057)
  return m.near(()=>{
    m.tube(F.CREAM,kit.curve([[-1,1.1,.06],[-.4,1.3,.06],[.1,1.05,.06],[.6,1.12,.06],[1.05,.95,.06]],6),.009,4).tube(F.ORANGE,kit.curve([[-.4,1.3,.06],[-.5,1.6,.06],[-.1,1.86,.06],[.4,1.88,.06]],6),.007,4)
    m.put(F.RED,flatDisc(.035,14).moved(.1,1.05,.064)).add(letters('PINEWOOD TRAILS',.1,F.WHITE,{at:[0,2.05,.06]})).add(letters('LAKE',.06,F.WHITE,{at:[.55,1.5,.063]})).add(letters('YOU ARE HERE',.035,F.WHITE,{at:[.1,.97,.063]}))
    for(const [x,y] of [[-.8,1.6],[-.6,1.2],[-.2,1.5],[-.86,1.05]])m.put(F.GREEN,kit.plate([[-.05,0],[.05,0],[0,.13]],{z0:.056,z1:.06}).moved(x,y,0))
    for(const s of SIDES)m.box(F.WOOD,s*(w/2-.08),1.4,.06,.07,1.45,.04,.006).box(F.WOOD,0,1.4+s*.69,.06,w-.1,.07,.04,.006)
    m.box(F.WOOD,.95,.6,.12,.34,.24,.16,.01).slab(F.WHITE,.95,.74,.12,.24,.02,.1)
  })
}
// A post with boards that point to the paths.
export const pineSignpost=fine=>{
  const m=new Model(fine)
  m.put(W,stem({r:.085,long:2.7,n:fine?12:6,taper:.08,seed:7}).moved(0,1.35,0))
  for(const [y,s,f,text] of [[2.4,1,W,'LAKE 1 KM'],[2.05,-1,W,'WATCH TOWER'],[1.7,1,W,'CAMP']]){
    const line=[[-.32,-.12],[.62,-.12],[.76,0],[.62,.12],[-.32,.12]].map(([x,v])=>[x*s,v])
    m.put(f,kit.plate(line,{z0:.08,z1:.12,back:true,bevel:fine?.006:0}).moved(0,y,0))
    if(fine)m.add(letters(text,.09,F.WHITE,{at:[s*.17,y,.124]}))
  }
  return m
}
// The head of a siren: a drum with louvres between two horns.
export const pineSiren=fine=>{
  const m=new Model(fine),n=fine?24:10
  m.drum(F.OWN,0,.3,0,.34,.5,n).spin(F.OWN,[[.52,.6],[.5,.66],[.06,.86],[0,.86]],n).box(F.DARK_STEEL,0,.0,0,.5,.1,.5,.01)
  for(const s of SIDES)m.put(F.OWN,kit.turn([[.16,.2],[.2,.45],[.34,.72],[.44,.8],[.42,.8],[.18,.45]],n).turned(1,s>0?0:Math.PI).moved(0,.3,0)).put(F.GAP,flatDisc(.3,n).moved(0,.3,.6).turned(1,s>0?0:Math.PI))
  return m.near(()=>{for(let i=0;i<20;i++){const a=i/20*TAU;m.beam(F.BLACK,[Math.sin(a)*.345,.12,Math.cos(a)*.345],[Math.sin(a)*.345,.48,Math.cos(a)*.345],.03,.012)}})
}
// A pump from another time, with a glass globe on top.
export const pinePump=fine=>{
  const m=new Model(fine),n=fine?20:8
  m.box(F.CONCRETE,0,.09,0,1.5,.18,1,.02).box(F.TINT,0,.98,0,.62,1.6,.46,.05).box(F.TINT,0,1.86,0,.54,.2,.4,.06)
  m.spin(F.CHROME,[[.1,1.95],[.12,2.0],[.08,2.03]],n).put(F.LAMP,kit.ball(.19,n,fine?12:5).moved(0,2.2,0))
  m.box(F.CREAM,0,1.42,.235,.42,.42,.02,.01)
  return m.near(()=>{
    m.box(F.WINDOW,0,1.44,.248,.36,.3,.01,.004).add(kit.gauge({r:.11,value:.3,ticks:12,at:[0,1.46,.254]})).add(letters('TIDEFUEL',.055,F.WHITE,{at:[0,1.02,.236]}))
    m.tube(F.RUBBER,kit.curve([[.33,1.55,0],[.5,1.2,.1],[.46,.45,.16],[.4,.6,.2],[.36,1.0,.16]],4),.018,7).box(F.CHROME,.36,1.08,.16,.05,.22,.07,.012).box(F.CHROME,0,.3,.236,.6,.05,.01,.003)
    for(const s of SIDES)m.box(F.CHROME,s*.31,.98,.0,.012,1.5,.05,.004).add(kit.bollard({kind:'street',h:.8,at:[s*.95,0,.2]}))
  })
}
// ---- the school bus ----
// Drawn along x with its nose at -x and turned at the end: like all that drives it
// looks to -z. Its wheels are those of the game, see pinewood-machines.js.
export const BUS={long:10.4,wide:2.46,high:3.05}
const busBody=fine=>{
  const m=new Model(fine),{wide:w}=BUS,A=F.YELLOW,x0=-3.55,x1=5.2
  const body=kit.curve([[-w/2,.75],[-w/2,1.7],[-w/2+.06,2.5],[-w/2+.32,2.92],[0,3.03],[w/2-.32,2.92],[w/2-.06,2.5],[w/2,1.7],[w/2,.75]],fine?4:1).map(p=>p.slice(0,2))
  m.put(A,kit.plate(body,{z0:x0,z1:x1,back:true,bevel:fine?.05:0,crease:1}).turned(1,Math.PI/2))
  // The hood with its round shoulders, wings and the radiator.
  const hood=[[-.82,.8],[-.82,1.45],[-.66,1.68],[.66,1.68],[.82,1.45],[.82,.8]]
  m.put(A,kit.plate(hood,{z0:-5.15,z1:x0+.02,back:true,bevel:0}).turned(1,Math.PI/2)).box(F.BLACK,-5.17,1.18,0,.06,.62,1.2,.02).box(F.BLACK,-5.24,.66,0,.16,.26,w,.03).box(F.BLACK,5.26,.66,0,.14,.26,w,.03)
  for(const s of SIDES){
    m.box(A,-4.4,1.02,s*(w/2-.22),1.3,.3,.44,.08)
    // Dark arches over the wheels.
    for(const x of [-4.4,3.0])m.put(F.GAP,kit.plate(steps(0,Math.PI,fine?12:5).map(a=>[x+Math.cos(a)*.64,.56+Math.sin(a)*.64]),{z0:0,z1:.008}).moved(0,0,w/2+.002).turned(1,s>0?0:Math.PI).moved(s>0?0:2*x,0,0))
    // Rub rails, the row of windows, the black line below it.
    for(const y of [.95,1.3,1.66])m.slab(F.BLACK,.82,y,s*(w/2+.012),8.7,.05,.025)
    const n=11
    for(let i=0;i<n;i++)if(!(s>0&&i===0))m.box(F.WINDOW,x0+.42+i*.77,2.1,s*(w/2-.005),.64,.62,.05,.02)
    m.box(F.WHITE,-5.2,1.02,s*.62,.06,.22,.22,.04)
  }
  m.box(F.WINDOW,x0-.01,2.18,0,.05,.82,w-.36,.03).box(F.WINDOW,x1+.02,2.2,0,.05,.6,1.5,.03).box(F.BLACK,x1+.02,1.4,0,.04,1.1,.9,.02)
  // Its door is on the right-hand side.
  m.box(F.BLACK,x0+.52,1.55,w/2+.004,.86,1.9,.05,.02).box(F.WINDOW,x0+.3,1.6,w/2+.026,.32,1.6,.02,.01).box(F.WINDOW,x0+.74,1.6,w/2+.026,.32,1.6,.02,.01)
  return m.near(()=>{
    for(const x of [x0+.06,x1-.06])for(const s of SIDES)for(const d of [.62,.9])m.add(kit.beacon({r:.075,h:.06,finish:Math.abs(d)>.7?F.RED_LENS:F.AMBER_LENS}),{at:[x+(x<0?-.08:.08),2.76,s*d],out:[Math.sign(x),0,0],pitch:Math.PI/2})
    for(const [x,s] of [[x0-.03,-1],[x1+.04,1]])m.slab(F.BLACK,x,2.76,0,.02,.22,1.04).add(letters('SCHOOL BUS',.13,F.YELLOW,{at:[x+s*.012,2.76,0],yaw:s*Math.PI/2}))
    for(const s of SIDES)m.add(letters('PINEWOOD SCHOOL',.2,F.BLACK,{at:[.9,1.48,s*(w/2+.008)],yaw:s>0?0:Math.PI}))
    for(const s of SIDES)m.add(kit.headlamp({r:.12}),{at:[-5.22,1.02,s*.62],out:[-1,0,0]}).add(kit.tailLamp({w:.24,h:.16}),{at:[x1+.05,1.1,s*.95],out:[1,0,0]})
    for(const s of SIDES)m.tube(F.BLACK,[[-4.9,1.6,s*.7],[-5.1,2.0,s*1.2],[-5.06,2.3,s*1.36]],.014,6).box(F.BLACK,-5.06,2.4,s*1.36,.05,.32,.2,.03)
    for(let i=0;i<6;i++)m.slab(F.GAP,-5.205,.96+i*.09,0,.01,.03,1.1)
    // The sign that swings out when children get off, and mud up to the first rail.
    m.put(F.RED,kit.plate(kit.circle(.24,8,0,0,Math.PI/8),{z0:0,z1:.03,back:true}).moved(-2.4,1.62,-w/2-.05)).add(letters('STOP',.13,F.WHITE,{at:[-2.4,1.62,-w/2-.054],yaw:Math.PI}))
    m.slab(F.SOIL,.8,.79,w/2+.004,8.6,.09,.006).slab(F.SOIL,.8,.79,-w/2-.004,8.6,.09,.006)
  })
}
export const pineBus=fine=>new Model(fine).add(busBody(fine).parts,{yaw:-Math.PI/2})
// ---- the trailer of the timber trucks, along x: a long frame with four bunks ----
export const TRAILER={long:11.4,bed:1.32,wide:2.5,bunks:[-4.4,-1.4,1.4,4.4],stake:2.1}
export const pineTrailer=fine=>{
  const m=new Model(fine),{long,bed,wide,bunks,stake}=TRAILER
  for(const s of SIDES)m.girder(F.OWN,[-long/2,bed-.3,s*.46],[long/2,bed-.3,s*.46],.16,.34,.016)
  for(const x of [-5.4,-3,0,3,5.4])m.box(F.OWN,x,bed-.3,0,.12,.2,.94,.01)
  for(const x of bunks){
    m.box(F.OWN,x,bed-.08,0,.2,.18,wide,.015)
    for(const s of SIDES)m.beam(F.OWN,[x,bed,s*(wide/2-.06)],[x,bed+stake,s*(wide/2-.0)],.1,.1)
  }
  for(const x of [2.2,3.5,4.8])for(const s of SIDES)m.axle(F.TYRE,x,.52,s*(wide/2-.32),.52,.58,fine?22:9,1).axle(F.GREY,x,.52,s*(wide/2-.025),.27,.03,fine?18:7,1)
  m.box(F.DARK_STEEL,-3.4,.5,-.5,.14,1.0,.14,.01).box(F.DARK_STEEL,-3.4,.5,.5,.14,1.0,.14,.01)
  return m.near(()=>{
    for(const x of [2.2,3.5,4.8])for(const s of SIDES)for(let i=0;i<8;i++){const a=i/8*TAU;m.axle(F.STEEL,x+Math.cos(a)*.17,.52+Math.sin(a)*.17,s*(wide/2-.002),.019,.02,6,1)}
    m.box(F.RED,long/2+.02,bed-.55,0,.04,.12,2.3,.01)
    for(const s of SIDES)m.add(kit.tailLamp({w:.34,h:.12}),{at:[long/2+.045,bed-.55,s*.86],out:[1,0,0]}).add(kit.mudFlap({w:.6,h:.5}),{at:[5.45,.95,s*(wide/2-.32)],out:[1,0,0]})
    for(const x of bunks)for(const s of SIDES)m.tube(F.STEEL,[[x,bed+stake-.02,s*(wide/2-.02)],[x+.02,bed+stake+.12,s*(wide/2-.02)]],.012,5)
    m.add(kit.toolBox({w:.8,h:.4,d:.4}),{at:[-1.6,.5,.48]}).add(kit.towCable({from:[-5.5,bed-.2,.3],to:[-4.5,bed-.2,.3],drop:.12,r:.014}))
  })
}
// ---- the harvester: a cab that looks at the trees, along z, front at -z ----
// Six wheels of the game carry it, its arm is folded before the cab.
export const pineHarvester=fine=>folded(harvesterBody(fine))
const harvesterBody=fine=>{
  const m=new Model(fine),A=F.OWN
  // The rear body with the engine, the joint and the front frame.
  m.box(A,0,1.62,2.1,2.3,1.1,2.9,.12).box(A,0,2.2,2.5,2.0,.3,1.9,.1).box(F.DARK_STEEL,0,1.05,2.1,1.2,.5,3.2,.04).box(F.DARK_STEEL,0,1.1,-1.6,1.1,.5,3.0,.04)
  m.axle(F.DARK_STEEL,0,1.1,.36,.32,.7,fine?16:7,1)
  // The cab: glass all around under a solid roof.
  m.box(F.WINDOW,.0,2.45,-.72,1.5,1.3,1.62,.05).box(A,0,3.2,-.72,1.72,.2,1.86,.06).box(A,0,1.62,-.72,1.72,.5,1.8,.05)
  for(const a of SIDES)for(const b of SIDES)m.beam(F.BLACK,[a*.75,1.8,-.72+b*.8],[a*.7,3.15,-.72+b*.74],.09,.09)
  for(const s of SIDES){
    m.box(A,s*1.1,1.42,-1.78,.62,.1,2.9,.03)
  }
  return m.near(()=>{
    // Grilles, lamps, a ladder, hoses.
    m.add(kit.louvre({w:1.5,h:.7,blades:9}),{at:[0,1.7,3.56]})
    for(const s of SIDES)m.add(kit.louvre({w:1.1,h:.5,blades:7}),{at:[s*1.155,1.75,2.4],out:[s,0,0]}).add(kit.tailLamp({w:.2,h:.12}),{at:[s*.95,1.3,3.56]})
    for(const x of [-.6,-.2,.2,.6])m.add(kit.workLamp({w:.16,h:.12,d:.08,cells:[2,1],bracket:false}),{at:[x,3.36,-1.6],out:[0,-.2,-1]})
    m.add(kit.beacon({r:.07,h:.14,finish:F.AMBER_LENS,at:[.6,3.3,.1]})).add(kit.exhaustStack({h:.7,r:.05,at:[.7,2.3,1.7]})).add(kit.ladder({h:1.3,w:.4,step:.28,stand:.1}),{at:[1.14,.6,-.7],out:[1,0,0]})
    m.add(kit.wingMirror({kind:'truck',w:.2,h:.34}),{at:[.86,2.7,-1.6]}).slab(F.BLACK,0,2.3,-1.56,.03,1.0,.02)
  })
}
// Its arm in two pieces, each along +y from its joint, and the head that cuts.
const armOf=fine=>{
  const m=new Model(fine),long=4
  m.box(F.OWN,0,long/2,0,.3,long,.42,.04).axle(F.DARK_STEEL,0,0,0,.24,.46,fine?16:7).axle(F.DARK_STEEL,0,long,0,.2,.42,fine?16:7).bar(F.CHROME,[0,.6,-.42],[0,2.0,-.34],.045,fine?10:5).bar(F.DARK_STEEL,[0,1.6,-.36],[0,3,-.24],.075,fine?10:5)
  return m.near(()=>{for(const s of SIDES)m.tube(F.RUBBER,[[s*.18,.2,.1],[s*.2,1.4,.24],[s*.2,2.6,.24],[s*.18,3.8,.1]],.022,6)})
}
const headOf=fine=>{
  const m=new Model(fine)
  m.box(F.OWN,0,0,0,.62,1.5,.5,.05).axle(F.STEEL,0,.88,0,.2,.2,fine?18:8).box(F.OWN,0,-.86,-.2,.7,.26,.8,.04)
  for(const s of SIDES){m.axle(F.TYRE,s*.42,.1,-.42,.26,.3,fine?16:7);for(const y of [.6,-.4])m.put(F.DARK_STEEL,kit.tubeMesh(steps(.2,2.4,fine?9:4).map(a=>[s*(.18+.42*Math.sin(a)),y,-.16-.46*(1-Math.cos(a))*.62]),fine?.05:.06,{n:fine?6:4}))}
  return m.near(()=>m.box(F.STEEL,0,-.94,-.62,.66,.03,.3,.01).add(kit.gauge({r:.05,at:[.2,.3,.255]})).slab(F.YELLOW,0,.3,.252,.24,.1,.004))
}
// Both pieces of the arm and the head, which hangs a hand above the ground. A
// negative pitch takes +y towards the front.
function folded(m){
  const LONG=4,[lower,upper]=[-.5,-2.45],foot=[1.95,-2]
  const tip=([y,z],pitch)=>[y+LONG*Math.cos(pitch),z+LONG*Math.sin(pitch)]
  const at=(list,[y,z],pitch)=>m.add(list.parts,{at:[0,y,z],pitch})
  const elbow=tip(foot,lower),end=tip(elbow,upper)
  m.axle(F.DARK_STEEL,0,1.55,-2,.3,.7,m.fine?16:7,1)
  at(armOf(m.fine),foot,lower)
  at(armOf(m.fine),elbow,upper)
  at(headOf(m.fine),[end[0]-.95,end[1]],0)
  return m
}
// ---- the cabin of the fire watch: 4.6 m square on its deck, floor at y=0 ----
export const WATCH={w:4.6,h:2.5,deck:7.2}
export const pineWatchCabin=fine=>{
  const m=new Model(fine),{w,h}=WATCH,half=w/2
  for(let k=0;k<4;k++){
    const side=new Model(fine)
    if(fine)for(let i=0;i<5;i++)side.box(W,0,.11+i*.2,half,w,.196,.07,.012)
    else side.slab(W,0,.5,half,w,1,.07)
    side.box(F.TINT,0,1.03,half,w+.1,.07,.16,.01).box(F.TINT,0,h-.06,half,w+.1,.14,.12,.01)
    for(const x of k?[-half,-half/2,0,half/2]:[-half,-half/2,half/2])side.box(F.TINT,x,1.72,half,.1,1.4,.1,.006)
    if(!k){
      side.box(F.GAP,0,1.05,half+.045,.86,2.02,.01).box(F.TINT,0,1.05,half+.06,.82,1.98,.04,.008).box(F.WINDOW,0,1.62,half+.085,.6,.7,.01)
      for(const s of SIDES)side.slab(F.WINDOW,s*half*.75,1.72,half,half*.5-.1,1.32,.02)
    }else for(let i=0;i<4;i++)side.slab(F.WINDOW,(i-1.5)*half/2,1.72,half,half/2-.1,1.32,.02)
    m.add(side.parts,{yaw:k*TAU/4})
  }
  return m
}
// What is inside: the round table with the sights, a bed, a stove, a radio.
export const pineWatchRoom=fine=>{
  const m=new Model(fine)
  m.box(F.WOOD,0,.42,0,.6,.84,.6,.02).spin(F.BRASS,[[0,.88],[.46,.88],[.46,.93],[.4,.95],[0,.95]],fine?32:12).box(F.STEEL,0,1.0,0,.88,.05,.05,.004)
  m.box(F.WOOD,-1.55,.3,-1.4,1.1,.3,.8,.02).box(F.RED,-1.55,.52,-1.4,1.05,.14,.76,.05).box(F.WOOD,1.6,.42,-1.7,1,.84,.6,.02).box(F.OLIVE,1.5,1.0,-1.75,.42,.3,.28,.02)
  return m.near(()=>{
    m.put(F.CREAM,flatDisc(.38,32).turned(0,-Math.PI/2).moved(0,.953,0)).box(F.BRASS,0,1.12,.4,.04,.2,.03,.004).box(F.BRASS,0,1.12,-.4,.04,.2,.03,.004)
    m.add(kit.switchPanel({columns:4,rows:1,step:.05,seed:3}),{at:[1.5,1.0,-1.605]}).add(kit.antenna({kind:'radio',h:.7,at:[1.66,1.15,-1.75]})).spin(F.BLUE,[[.03,.85],[.045,.855],[.045,.95]],12,1.9,0,-1.6)
    m.tube(F.BLACK,[[1.75,.86,-1.55],[1.85,.88,-1.45],[1.7,.9,-1.4]],.03,8).box(F.WHITE,-1.05,.62,-1.4,.3,.1,.5,.04)
  })
}
// A place for a dog: a small house of boards, its bowl, a chewed stick.
export const pineKennel=fine=>{
  const m=new Model(fine)
  m.box(W,0,.42,0,.9,.72,1.1,.012).put(W,kit.plate([[-.45,.78],[.45,.78],[0,1.16]],{z0:-.55,z1:.55,back:true}))
  for(const s of SIDES)m.beam(F.OWN,[0,1.2,0],[s*.58,.74,0],1.3,.04,[0,0,1])
  m.put(F.GAP,kit.plate([[-.2,.1],[.2,.1],[.2,.42],[.1,.58],[-.1,.58],[-.2,.42]],{z0:0,z1:.004}).moved(0,0,.555))
  return m.near(()=>m.spin(F.STEEL,[[.12,.0],[.15,.07],[.13,.075],[.1,.02],[0,.02]],20,.62,0,.8).box(F.WHITE,0,.7,.562,.36,.12,.012,.004).add(letters('BARK',.075,F.BLACK,{at:[0,.7,.57]})).box(F.CARPET,0,.02,.9,.7,.03,.5,.01).add(kit.chain({from:[.4,.3,.56],to:[.3,.03,1.1],drop:.1,r:.005})))
}
export {dice}
