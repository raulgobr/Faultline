import {F,HALF,Mesh,Model,SIDES,TAU,beam,facing,flatDisc,kit,letters,merge,sheet,slab,steps} from './west-parts.mjs'
import {HANGAR} from '../../src/game/areas/fort-shapes.js'

// The halls, masts and towers of Fort Calder. Frames are those of fort-steel.js:
// y=0 is the yard, the front looks to +z. A model never leaves the member that
// carries it, so a hall still comes down bay by bay.
const {half,eaves,rise,bay,door,head,cut}=HANGAR
const arch=(a,out=0)=>{
  const c=Math.cos(a),s=Math.sin(a),l=Math.hypot(c/half,s/rise)
  return [half*c+c/half/l*out,eaves+rise*s+s/rise/l*out]
}
const roofAt=x=>eaves+rise*Math.sqrt(Math.max(0,1-(x/half)**2))
const wave=(at,pitch,high)=>high*Math.max(-.6,Math.min(.6,Math.sin(at/pitch*TAU)))/.6
// The ribs along the hall are the same forwards and backwards: its left side is the
// right one turned around, and must run on into the roof without a gap.
const rib=(z,high)=>wave(z+.35/4,.35,high)
const range=(a,b,pitch,k=4)=>steps(a,b,Math.max(1,Math.round((b-a)/pitch*k)))
// A sheet that is seen from both sides.
const skin=(m,f,mesh,t=.012)=>m.put(f,mesh,mesh.reversed().raised(t))

// The vault over one bay from angle a to b. Its ribs run around, z is along the hall.
function vault(m,a,b,n){
  if(m.fine)return skin(m,F.OWN,sheet(steps(a,b,n),range(-bay/2,bay/2,.35,6),(t,z)=>[...arch(t,rib(z,.045)),z]))
  return skin(m,F.OWN,sheet(steps(a,b,n),[-bay/2,bay/2],(t,z)=>[...arch(t,.02),z]))
}
// Half a truss: two chords and a zigzag between them, from angle a to b at z.
function truss(m,a,b,n,z){
  const p=(i,d)=>[...arch(a+(b-a)*i/n,-.08-d),z]
  for(let i=0;i<n;i++){
    const deep=m.fine?.46:.3
    m.beam(F.DARK_STEEL,p(i,0),p(i+1,0),.13,.09)
    if(!m.fine)continue
    m.beam(F.DARK_STEEL,p(i,deep),p(i+1,deep),.11,.08).beam(F.DARK_STEEL,p(i,0),p(i,deep),.05,.05)
    m.beam(F.DARK_STEEL,p(i+i%2,0),p(i+1-i%2,deep),.05,.05)
    m.box(F.DARK_STEEL,...p(i,deep*.98),.17,.17,.02,.004)
  }
  return m
}
// One side of a bay: plinth, wall, the lower part of the vault, post and half truss.
export const fortHallSide=fine=>{
  const m=new Model(fine),z0=-bay/2
  m.box(F.CONCRETE,half,.45,0,.42,.9,bay-.02,.02)
  vault(m,0,cut,fine?8:3)
  const wall=sheet(fine?range(-bay/2,bay/2,.35,6):[-bay/2,bay/2],[.86,eaves],(z,y)=>[half+(fine?rib(z,.04):0),y,z])
  skin(m,F.OWN,wall.triangles&&normalX(wall)<0?wall.reversed():wall)
  m.box(F.DARK_STEEL,half-.18,eaves/2,z0,.24,eaves,.24,.01)
  truss(m,0,cut,fine?4:2,z0)
  if(!fine)return m
  // Purlins under the sheets, a gutter at the eaves with a pipe to the ground.
  for(const t of [.18,.42,.66])m.beam(F.DARK_STEEL,[...arch(t,-.1),-bay/2],[...arch(t,-.1),bay/2],.06,.14)
  m.tube(F.GALVANISED,[[half+.12,eaves-.02,-bay/2],[half+.12,eaves-.02,bay/2]],.075,9)
  m.tube(F.GALVANISED,kit.bend([[half+.12,eaves-.04,-2.6],[half+.12,.35,-2.6],[half+.34,.12,-2.6]],.12,4),.05,10)
  for(const y of [1.2,2.4])m.add(kit.clamp({r:.05,w:.03,at:[half+.045,y,-2.6],out:[1,0,0]}))
  // A window band with bars, a lamp with a hood, a fan and a cable along the wall inside.
  m.box(F.DARK_STEEL,half+.03,2.35,1.2,.09,.86,2.3,.01)
  for(const u of [-.74,0,.74])m.slab(F.WINDOW,half+.08,2.35,1.2+u,.012,.72,.66)
  for(const s of SIDES)m.slab(F.WINDOW,half-.02,2.35,1.2+s*.55,.012,.7,1)
  m.box(F.CONCRETE,half+.07,1.88,1.2,.16,.07,2.5,.01)
  m.add(kit.wallLamp({kind:'barn',size:.3,at:[half+.05,3.05,-1.0],out:[1,0,0]}))
  m.add(kit.louvre({w:.7,h:.6,at:[half+.045,1.55,-1.7],out:[1,0,0],finish:F.GALVANISED}))
  m.add(kit.cableTray({l:bay-.3,w:.16,h:.05,cables:4,at:[half-.24,2.95,0],yaw:HALF}))
  m.box(F.GREY,half-.26,1.45,2.6,.16,.7,.5,.02).box(F.RED,half-.36,1.55,2.55,.04,.08,.08,.01)
  m.add(kit.extinguisher({h:.5,at:[half-.25,.95,-2.2],out:[-1,0,0]}))
  for(const y of [1.9,2.9])for(const z of range(-bay/2+.35,bay/2-.35,1.4,1))m.add(kit.bolt({r:.012,at:[half+.052,y,z],out:[1,0,0],n:6}))
  for(const [u,v] of [[-.16,-.16],[-.16,.16]])m.add(kit.bolt({r:.018,at:[half-.18+u,.02,z0+v],out:[0,1,0]}))
  return m.box(F.STEEL,half-.24,.015,z0,.4,.03,.4,.006).box(F.STEEL,half-.24,.92,z0,.34,.03,.34,.006)
}
const normalX=mesh=>mesh.v.slice(0,30).reduce((n,v)=>n+v[3],0)
export const fortHallCrown=fine=>{
  const m=new Model(fine),z0=-bay/2
  vault(m,cut,Math.PI-cut,fine?18:6)
  truss(m,cut,Math.PI-cut,fine?10:5,z0)
  if(!fine)return m.box(F.GALVANISED,0,eaves+rise+.12,0,1.1,.3,bay*.5)
  for(const t of [.95,1.2,1.42])for(const s of SIDES)m.beam(F.DARK_STEEL,[s*arch(t,-.1)[0],arch(t,-.1)[1],-bay/2],[s*arch(t,-.1)[0],arch(t,-.1)[1],bay/2],.06,.14)
  // Roof lights, a ridge vent with a rain hood, and a lamp on two chains.
  for(const s of SIDES){
    const [x,y]=arch(1.22,.075),tilt=-Math.atan2(rise*Math.cos(1.22),half*Math.sin(1.22))
    m.add([[F.CLEAR,slab(0,0,0,1.1,.03,2.4)],[F.ALUMINIUM,merge(slab(-.57,.0,0,.06,.07,2.46),slab(.57,0,0,.06,.07,2.46),slab(0,0,1.2,1.1,.07,.06),slab(0,0,-1.2,1.1,.07,.06),slab(0,.01,0,1.1,.05,.03))]],{at:[s*x,y,.8],roll:s*tilt})
  }
  m.box(F.GALVANISED,0,eaves+rise+.14,0,.7,.26,3.2,.02).add([[F.GALVANISED,kit.plate([[-.62,.0],[0,.2],[.62,0],[.62,-.03],[0,.16],[-.62,-.03]],{z0:-1.75,z1:1.75,back:true})]],{at:[0,eaves+rise+.3,0]})
  for(const s of SIDES)for(let i=0;i<6;i++)m.slab(F.GAP,s*.353,eaves+rise+.15,(i-2.5)*.5,.01,.12,.4)
  for(const z of [-1.1,1.1])m.bar(F.STEEL,[0,eaves+rise-.08,z],[0,eaves+rise-.5,z],.008,5)
  m.box(F.WHITE,0,eaves+rise-.5,0,.46,.09,2.7,.02).tube(F.BLACK,kit.sag([0,eaves+rise-.46,1.3],[1.2,eaves+rise-.2,2.9],.2,6),.012,5)
  m.tube(F.GALVANISED,[[1.6,eaves+rise-.42,-bay/2],[1.6,eaves+rise-.42,bay/2]],.16,14)
  for(const z of [-2,2])m.box(F.GAP,1.6,eaves+rise-.585,z,.2,.01,.6,.002)
  return m
}
// The back wall, right half. It is turned around for the left one.
// From afar its corners are those of the plain vault and the middles between them,
// or the sky would show through beside the arch.
const corners=(from,to)=>{
  const angles=[...steps(0,cut,6),...steps(cut,Math.PI-cut,12).slice(1),...steps(Math.PI-cut,Math.PI,6).slice(1)]
  return [from,...angles.map(a=>-half*Math.cos(a)).filter(x=>x>from+.05&&x<to-.05),to]
}
const gable=(m,f,from,to,low,z)=>{
  const top=m.fine?-.02:.015,wall=sheet(m.fine?range(from,to,.35,6):corners(from,to),[0,.5,1],(x,t)=>[x,low+(roofAt(x)+top-low)*t,z+wave(x,.35,m.fine?.04:0)])
  return skin(m,f,wall)
}
export const fortHallBack=fine=>{
  const m=new Model(fine)
  gable(m,F.OWN,0,half-.02,.02,0)
  m.box(F.CONCRETE,half/2,.45,0,half,.9,.36,.02)
  if(!fine)return m
  // Seen from the inside (+z) are the posts and rails, from the outside a door and a fan.
  for(const x of [.1,3.1,6.1,9.1])m.box(F.DARK_STEEL,x,roofAt(x)/2-.1,.16,.18,roofAt(x)-.3,.16,.01)
  for(const y of [2.2,4.2])m.box(F.DARK_STEEL,Math.min(half*.5,5.9),y,.1,y>4?10.4:11.6,.14,.06,.006)
  // The left half is this one turned around, so both faces get a fan and a door.
  for(const s of SIDES){
    m.add(kit.fan({r:.55,at:[4.6,5.2,s*.05],out:[0,0,s],square:true,finish:F.GALVANISED})).box(F.DARK_STEEL,7.4,1.1,s*.1,1.1,2.2,.08,.01).box(F.OWN,7.4,1.08,s*.145,.96,2.06,.03,.008)
    m.box(F.STEEL,7.02,1.05,s*.17,.05,.18,.05,.01).add(kit.wallLamp({kind:'bulkhead',size:.2,at:[7.4,2.5,s*.05],out:[0,0,s]}))
  }
  m.box(F.WOOD,2.2,1.5,.22,2.2,1.2,.04,.01)
  for(let i=0;i<7;i++)m.box(F.STEEL,1.4+i*.27,1.5+(i%3-1)*.1,.26,.05,.5-(i%3)*.1,.02,.006)
  return m
}
export const fortHallFront=fine=>{
  const m=new Model(fine)
  gable(m,F.OWN,-half+.02,-door,.02,0);gable(m,F.OWN,-door,door,head,0);gable(m,F.OWN,door,half-.02,.02,0)
  m.box(F.DARK_STEEL,0,head+.08,.12,2*door+7,.32,.34,.02)
  for(const s of SIDES)m.box(F.SAND,s*door,head/2,0,.34,head,.4,.02)
  // A coping that follows the arch.
  const n=fine?28:8
  for(let i=0;i<n;i++){const a=Math.PI*i/n,b=Math.PI*(i+1)/n;m.beam(F.SAND,[...arch(a,.05),.06],[...arch(b,.05),.06],.16,.2,[0,0,1])}
  if(!fine)return m
  // The rail with its rollers' slot, hoods for the lamps, an air intake, a clock, a hoist beam.
  m.slab(F.GAP,0,head-.085,.2,2*door+6.8,.01,.05).slab(F.GAP,0,head-.085,.4,2*door+6.8,.01,.05)
  for(let i=0;i<13;i++)m.box(F.STEEL,(i-6)*1.95,head+.08,.3,.1,.36,.03,.006).bolts([[(i-6)*1.95,head+.18,.316],[(i-6)*1.95,head-.02,.316]],[0,0,1],.014)
  for(const s of SIDES){
    m.add(kit.louvre({w:1.1,h:.8,at:[s*4.6,7.1,.05],out:[0,0,1],finish:F.GALVANISED}))
    m.beam(F.DARK_STEEL,[s*5.6,head+.7,0],[s*5.6,head+.72,.5],.05).box(F.DARK_STEEL,s*5.6,head+.74,.5,.78,.05,.4,.01)
    for(let i=0;i<5;i++)m.add([[i%2?F.BLACK:F.YELLOW,kit.plate(kit.rect(.345,.3),{z1:.006})]],{at:[s*door,.2+i*.3,.2]})
    m.box(F.YELLOW,s*(door+.02),.55,.62,.16,1.1,.16,.03).add(kit.camera({kind:'bullet',tilt:.35,at:[s*(door+.6),head-.6,.04]}))
  }
  return m.box(F.DARK_STEEL,0,roofAt(0)-.55,.5,.16,.24,1.2,.01).spin(F.STEEL,[[.04,-.3],[.04,0]],8,0,roofAt(0)-.66,.95)
}
// One leaf of the sliding doors, 3.9 by 5.6 m, its middle at the origin of x and z.
export const fortHallDoor=fine=>{
  const m=new Model(fine),w=3.9,h=head-.12
  if(!fine)return m.slab(F.OWN,0,h/2,0,w,h,.08).slab(F.DARK_STEEL,0,.16,0,w,.3,.13).slab(F.DARK_STEEL,0,h-.1,0,w,.2,.13)
  const face=sheet(range(-w/2+.05,w/2-.05,.26,6),[.1,h-.1],(x,y)=>[x,y,.03+wave(x,.26,.022)])
  m.put(F.OWN,face,face.turned(1,Math.PI))
  for(const s of SIDES){
    m.box(F.DARK_STEEL,s*(w/2-.05),h/2,0,.1,h,.13,.008).box(F.DARK_STEEL,0,s>0?h-.09:.15,0,w,s>0?.18:.3,.14,.01)
    m.beam(F.DARK_STEEL,[-w/2+.1,s>0?2.95:2.65,.045],[w/2-.1,s>0?h-.2:.32,.045],.06,.06)
    // Rollers in their forks above, wheels on the rail below.
    m.axle(F.STEEL,s*1.3,h+.07,0,.09,.05,14,1).box(F.STEEL,s*1.3,h+.0,.045,.16,.24,.02,.005).axle(F.STEEL,s*1.3,.05,0,.08,.05,14,1)
  }
  m.box(F.DARK_STEEL,0,2.8,.02,w,.16,.13,.008).box(F.YELLOW,0,.42,.078,w-.2,.18,.006,.002)
  for(let i=0;i<13;i++)m.add([[F.BLACK,kit.plate([[-.07,-.09],[.07,-.09],[.15,.09],[.01,.09]],{z1:.003})]],{at:[(i-6)*.28,.42,.081]})
  m.add(kit.grabHandle({w:.4,at:[1.72,1.2,.075],roll:HALF,finish:F.STEEL})).box(F.STEEL,1.86,1.2,.075,.08,.24,.03,.006)
  // A small door for people in the leaf, and a window in it.
  m.box(F.DARK_STEEL,-.6,1.32,.06,.96,2.0,.03,.006).box(F.OWN,-.6,1.32,.075,.86,1.9,.02,.006).slab(F.WINDOW,-.6,1.72,.088,.4,.5,.006).box(F.STEEL,-.28,1.28,.1,.04,.15,.04,.008)
  return m
}

// ---- towers ----
// One leg of a watchtower with its half of the bracing, for the corner (1,1).
export const fortTowerLeg=fine=>{
  const m=new Model(fine),y=6.2,a=[1.75,.1,1.75],b=[1.4,y,1.4]
  m.spin(F.CONCRETE,[[.36,0],[.36,.24],[.3,.3],[0,.3]],4,1.75,0,1.75)
  if(fine){
    // An angle section: two plates that meet in the corner.
    m.beam(F.OWN,[a[0]+.02,a[1],a[2]-.1],[b[0]+.02,b[1],b[2]-.1],.025,.22,[0,0,1]).beam(F.OWN,[a[0]-.09,a[1],a[2]+.02],[b[0]-.09,b[1],b[2]+.02],.22,.025,[0,0,1])
    m.box(F.STEEL,1.75,.32,1.75,.42,.03,.42,.006).bolts([[1.6,.335,1.6],[1.9,.335,1.6],[1.6,.335,1.9],[1.9,.335,1.9]],[0,1,0],.018)
  }else m.beam(F.OWN,a,b,.2)
  for(const swap of [0,1]){
    const at=(u,v,w)=>swap?[w,v,u]:[u,v,w]
    m.beam(F.DARK_STEEL,at(1.7,.45,1.72),at(-1.45,5.6,1.44),.06).beam(F.DARK_STEEL,at(1.58,3.2,1.58),at(0,3.2,1.58),.07)
    m.near(()=>m.box(F.DARK_STEEL,...at(1.6,2.9,1.62),swap?.02:.34,.4,swap?.34:.02,.004).bolts([at(1.5,2.8,1.632),at(1.68,2.8,1.632),at(1.58,3.05,1.632)],swap?[1,0,0]:[0,0,1],.014))
  }
  return m
}
// The hut: planks, parapet of steel with sandbags before it, posts, shutters, gear.
export const fortTowerHut=fine=>{
  const m=new Model(fine),y=6.2,r=1.42
  if(fine)for(let i=0;i<13;i++)m.box(F.WOOD,(i-6)*.285,y+.1,0,.27,.07,3.7,.008)
  else m.slab(F.WOOD,0,y+.1,0,3.7,.08,3.7)
  for(const s of SIDES)m.box(F.DARK_STEEL,s*1.3,y-.0,0,.12,.16,3.6,.01).box(F.DARK_STEEL,0,y-.06,s*1.3,3.6,.12,.1,.01)
  m.four(k=>{
    if(fine){const wall=sheet(range(-1.42,1.42,.2,6),[y+.16,y+1.26],(x,v)=>[x,v,r+wave(x,.2,.018)]);k.put(F.OWN,wall,wall.reversed().moved(0,0,-.012))}
    else k.slab(F.OWN,0,y+.72,r,2.84,1.1,.04)
    k.box(F.SAND,0,y+1.3,r,3,.07,.14,.012).box(F.DARK_STEEL,r,y+1.42,r,.1,2.5,.1,.01)
    k.tube(F.DARK_STEEL,[[-1.82,y+1.1,1.82],[1.82,y+1.1,1.82]],.022,fine?7:3)
    k.near(()=>{
      for(const u of [-1.82,-.6,.6])k.bar(F.DARK_STEEL,[u,y+.1,1.82],[u,y+1.1,1.82],.02,7)
      k.tube(F.DARK_STEEL,[[-1.82,y+.6,1.82],[1.82,y+.6,1.82]],.016,6).box(F.DARK_STEEL,0,y+.2,1.83,3.66,.13,.012,.003)
      // Two courses of sandbags lean against the parapet, a shutter hangs above.
      for(let c=0;c<2;c++)for(let i=0;i<5-c;i++)k.add([[(i+c)%3?F.SAND:F.CANVAS,kit.box(.5,.17,.3,[0,0,0],.075)]],{at:[(i-(4-c)/2)*.52,y+.225+c*.16,1.61-c*.015],yaw:((i*5+c)%3-1)*.05})
      k.add([[F.OWN,kit.box(2.5,.03,.55,[0,0,.27],.008)],[F.STEEL,merge(beam([-.9,-.0,.02],[-.9,-.5,-.02],.02),beam([.9,0,.02],[.9,-.5,-.02],.02))]],{at:[0,y+2.55,r+.05],pitch:.42})
    })
  })
  return m.near(()=>{
    m.box(F.OLIVE,-.85,y+.55,-.95,.7,.5,.4,.03).box(F.STEEL,-.85,y+.81,-.95,.72,.03,.42,.006).add(kit.jerryCan({h:.44,finish:F.OLIVE,at:[.95,y+.14,-1.1]}))
    m.box(F.WOOD,.2,y+.5,.95,1.4,.04,.4,.008).box(F.BLACK,.5,y+.6,.95,.28,.16,.2,.02).bar(F.BLACK,[.6,y+.68,.95],[.6,y+1.15,.95],.006,5)
    m.spin(F.GALVANISED,[[.1,0],[.13,.24],[.12,.24],[.095,.02],[0,.02]],14,-.4,y+.14,-1.1)
  })
}
// Roof of steel sheets with the searchlight on it. The lit pane is a part of its own.
export const fortTowerRoof=fine=>{
  const m=new Model(fine),y=6.2,lx=1.05,ly=y+3.44,lz=-1.05
  for(const s of SIDES){
    if(fine){
      const roof=sheet(range(-2.08,2.08,.2,6),[0,1],(x,t)=>[x,y+2.98-.42*t+wave(x,.2,.02),s*t*2.02],{up:true})
      m.put(F.OWN,roof,roof.reversed().moved(0,-.014,0))
      for(const t of [.25,.6,.95])m.box(F.WOOD,0,y+2.9-.42*t,s*t*2.02,4.0,.07,.06,.006)
      m.tube(F.GALVANISED,[[-2.08,y+2.55,s*2.06],[2.08,y+2.55,s*2.06]],.045,8)
    }else m.beam(F.OWN,[0,y+2.96,0],[0,y+2.55,s*2.02],4.16,.05,[1,0,0])
  }
  m.box(F.DARK_STEEL,0,y+3.0,0,4.16,.05,.26,.01).bar(F.DARK_STEEL,[lx,y+2.7,lz],[lx,ly-.36,lz],.05,fine?10:4)
  // A searchlight in a fork: drum, cooling hood, bowl and rim.
  const at=mesh=>mesh.turned(0,-HALF).moved(lx,ly,lz),n=fine?26:10
  m.put(F.DARK_STEEL,at(kit.spin([[0,-.3],[.16,-.3],[.24,-.24],[.3,-.12],[.3,.24],[.33,.25],[.33,.3],[.29,.3],[.27,.2]],n)))
  m.near(()=>{
    m.put(F.REFLECTOR,at(kit.spin([[.27,.22],[.2,.08],[.1,-.02],[0,-.05]],n))).put(F.LAMP,at(kit.spin([[.045,-.02],[.045,.08],[0,.1]],10)))
    for(const s of SIDES){
      m.beam(F.DARK_STEEL,[lx+s*.36,ly-.34,lz],[lx+s*.36,ly+.04,lz],.05,.03).axle(F.STEEL,lx+s*.37,ly,lz,.06,.08,12)
      m.add(kit.grabHandle({w:.22,at:[lx+s*.2,ly+.12,lz+.27],out:[0,0,1],roll:HALF}))
    }
    m.box(F.DARK_STEEL,lx,ly-.35,lz,.78,.05,.08,.01).tube(F.RUBBER,kit.curve([[lx,ly-.1,lz+.3],[lx+.05,ly-.5,lz+.4],[lx+.1,y+2.98,lz+.5],[lx+.5,y+2.8,lz+1.2]],5),.014,6)
    for(let i=0;i<5;i++)m.put(F.GAP,at(kit.spin([[.302,-.1+i*.05],[.302,-.085+i*.05]],n)))
    // Whip aerial, lamp under the roof, lightning rod.
    m.bar(F.BLACK,[-1.7,y+2.6,1.6],[-1.75,y+5.3,1.66],.009,5).spin(F.BLACK,[[.03,0],[.03,.12],[.012,.14]],10,-1.7,y+2.6,1.6)
    m.tube(F.BLACK,[[0,y+2.9,0],[0,y+2.62,0]],.006,5).spin(F.GALVANISED,[[.16,0],[.06,.09],[.02,.12]],16,0,y+2.5,0).spin(F.LAMP,[[0,-.04],[.035,0],[.03,.05]],10,0,y+2.52,0)
  })
  return m
}
export const fortTowerLadder=fine=>{
  const m=new Model(fine),y=6.2
  if(fine)return m.add(kit.ladder({h:y+1.2,w:.5,step:.3,stand:.14,cage:true,at:[0,0,1.84],finish:F.YELLOW})).box(F.CONCRETE,0,.03,1.98,.8,.06,.5,.01)
  for(const s of SIDES)m.slab(F.YELLOW,s*.26,y/2+.4,1.98,.05,y+.8,.05)
  for(let i=0;i<10;i++)m.slab(F.YELLOW,0,.4+i*.66,1.98,.5,.04,.04)
  return m
}
// The head of a floodlight mast: platform, frame and six lamps that shine to +z.
export const fortLamps=fine=>{
  const m=new Model(fine)
  m.box(F.GALVANISED,0,0,0,3.6,.07,1.1,.008).box(F.DARK_STEEL,0,.7,.2,3.6,.1,.1,.01).box(F.DARK_STEEL,0,1.45,.12,3.6,.08,.08,.01)
  for(const u of [-1.6,0,1.6])m.box(F.DARK_STEEL,u,.75,.1,.09,1.5,.09,.01)
  for(let i=0;i<6;i++){
    const at=[(i%3-1)*1.15,.45+(i>2?.75:0),.3]
    const lamp=[[F.DARK_STEEL,fine?kit.box(.86,.22,.62,[0,.04,0],.05):slab(0,.03,0,.86,.24,.62)]]
    if(fine){
      lamp.push([F.ALUMINIUM,kit.border(kit.rect(.88,.64,.04),kit.rect(.76,.52,.03),{z1:.03}).turned(0,HALF).moved(0,-.075,0)])
      for(let k=0;k<7;k++)lamp.push([F.DARK_STEEL,slab((k-3)*.11,.185,0,.02,.08,.5)])
      for(const s of SIDES)lamp.push([F.STEEL,kit.bar([s*.46,-.02,0],[s*.46,.3,-.05],.018,7)],[F.STEEL,flatDisc(.045,10).turned(1,s*HALF).moved(s*.475,0,0)])
      lamp.push([F.STEEL,kit.bar([-.46,.3,-.05],[.46,.3,-.05],.018,7)])
    }
    m.add(lamp,{at,pitch:-1.05})
    m.near(()=>m.tube(F.RUBBER,kit.curve([[at[0],at[1]+.05,at[2]-.25],[at[0]+.1,at[1]-.18,.18],[at[0]+.02,at[1]-.35,.12]],4),.012,5))
  }
  return m.near(()=>{
    m.rail(F.YELLOW,[[-1.8,.04,.52],[-1.8,.04,-.52],[1.8,.04,-.52],[1.8,.04,.52]],{gap:1.2})
    for(let i=0;i<14;i++)m.slab(F.GAP,(i-6.5)*.25,.0365,0,.17,.002,1)
    m.box(F.GREY,-.7,.36,-.3,.5,.6,.24,.02).add(kit.beacon({r:.06,h:.13,at:[0,1.5,.1]})).bar(F.STEEL,[1.55,1.4,.1],[1.55,2.6,.1],.012,6)
  })
}
