import {F,HALF,Mesh,Model,SIDES,kit,sheet,steps,vertex} from './west-parts.mjs'

// A cabin of the cable cars, its hanger and the carriage that runs on the rope. Metres,
// y=0 below its floor, the track along z. This is the cabin of the eastern track: its
// door looks west (-x), its hanger stands off to the east. The other one is this one
// turned round.
const W=2.7,L=4.8,R=.46,SILL=.98,HEAD=2.14,ROOF=2.5
export const HIGH=2.5,ROPE=7
const GAP=.77                      // half of the doorway

// The outline from the rear jamb of the door all around to the front one: [x,z,nx,nz].
function outline(gap,n){
  const list=[[-W/2,gap,-1,0]]
  const corner=(x,z,a)=>{for(let i=0;i<=n;i++){const t=a-i/n*HALF;list.push([x+Math.cos(t)*R,z+Math.sin(t)*R,Math.cos(t),Math.sin(t)])}}
  corner(-W/2+R,L/2-R,Math.PI)
  corner(W/2-R,L/2-R,HALF)
  corner(W/2-R,-L/2+R,0)
  corner(-W/2+R,-L/2+R,-HALF)
  list.push([-W/2,-gap,-1,0])
  return list
}
// A profile [out,y] drawn along the outline. `inward` is the face that one sees from inside.
function skin(path,profile,{inward=false,smooth=false}={}){
  const m=new Mesh(),k=inward?-1:1
  const side=i=>{const [a,b]=[profile[i-1],profile[i]],l=Math.hypot(b[0]-a[0],b[1]-a[1]);return [(b[1]-a[1])/l,-(b[0]-a[0])/l]}
  const turn=i=>{
    if(!smooth)return null
    const a=side(Math.max(1,i)),b=side(Math.min(profile.length-1,i+1)),l=Math.hypot(a[0]+b[0],a[1]+b[1])
    return [(a[0]+b[0])/l,(a[1]+b[1])/l]
  }
  for(let j=1;j<profile.length;j++){
    const flat=side(j),n0=turn(j-1)??flat,n1=turn(j)??flat
    for(let i=1;i<path.length;i++){
      const at=(p,[out,y],n)=>vertex([p[0]+p[2]*out,y,p[1]+p[3]*out],[p[2]*n[0]*k,n[1]*k,p[3]*n[0]*k],0,0)
      m.quad(at(path[i-1],profile[j-1],n0),at(path[i],profile[j-1],n0),at(path[i],profile[j],n1),at(path[i-1],profile[j],n1))
    }
  }
  return m
}
function cap(path,out,y,up=1){
  const m=new Mesh(),mid=vertex([0,y,0],[0,up,0])
  for(let i=1;i<path.length;i++){const at=p=>vertex([p[0]+p[2]*out,y,p[1]+p[3]*out],[0,up,0]);m.tri(mid,at(path[i-1]),at(path[i]))}
  return m
}
const closed=path=>[...path,path[0]]

export function cableShell(fine){
  const m=new Model(fine),n=fine?9:4,open=outline(GAP,n),ring=closed(outline(0,n))
  // Below: a rounded sill, the painted wall, a white band, and the lining inside.
  m.put(F.DARK_STEEL,cap(ring,-.16,-.01,-1),skin(ring,[[-.16,-.01],[-.02,.02],[.012,.08],[.012,.13]],{smooth:true}))
  m.put(F.RUBBER,skin(ring,[[.012,.13],[.045,.14],[.045,.2],[.012,.21]]))
  m.put(F.OWN,skin(open,[[0,.2],[0,.63]]),skin(open,[[0,.76],[0,SILL-.04]]))
  m.put(F.WHITE,skin(open,[[.004,.63],[.004,.76]]))
  m.put(F.ALUMINIUM,skin(open,[[0,SILL-.04],[.014,SILL-.02],[.014,SILL],[-.075,SILL]]))
  m.put(F.GREY,skin(open,[[-.075,SILL],[-.075,.1]].map(([o,y])=>[o,y]),{inward:false}))
  m.put(F.RUBBER,cap(ring,-.07,.12))
  // Above: the header, the roof with its rounded edge and the ceiling.
  m.put(F.WHITE,skin(ring,[[0,HEAD],[0,HEAD+.24]]),skin(ring,[[0,HEAD+.24],[-.01,ROOF-.06],[-.05,ROOF],[-.2,ROOF+.045]],{smooth:true}),cap(ring,-.2,ROOF+.045))
  m.put(F.ALUMINIUM,skin(ring,[[-.075,HEAD],[0,HEAD]]))
  m.put(F.CREAM,skin(ring,[[-.075,2.36],[-.075,HEAD]]),cap(ring,-.07,2.36,-1))
  // Posts, and the panes that tilt at the top of the windows. The rest of the glass is
  // so clean that nobody sees it.
  const post=(x,z,w,d)=>m.box(F.ALUMINIUM,x,(SILL+HEAD)/2,z,w,HEAD-SILL,d,.012)
  for(const e of SIDES){
    post(-W/2+.035,e*(GAP+.03),.09,.07)
    for(const x of SIDES)post(x*(W/2-.035),e*(L/2-R-.02),.075,.075)
    post(0,e*(L/2-.035),.075,.075)
  }
  post(W/2-.035,0,.075,.075)
  m.put(F.WINDOW,skin(open,[[-.02,HEAD-.13],[-.02,HEAD]]),skin(open,[[-.045,HEAD],[-.045,HEAD-.13]]))
  m.put(F.ALUMINIUM,skin(open,[[-.055,HEAD-.16],[-.005,HEAD-.16],[-.005,HEAD-.125],[-.055,HEAD-.125],[-.055,HEAD-.16]]))
  // Jambs of the door and the rail that its two halves slide on.
  for(const e of SIDES)m.box(F.ALUMINIUM,-W/2+.03,.55,e*(GAP+.02),.11,.9,.06,.01)
  m.box(F.ALUMINIUM,-W/2-.045,HEAD+.05,0,.1,.13,3.24,.02)
  m.box(F.DARK_STEEL,-W/2-.045,.1,0,.08,.05,3.1,.008)
  // What the hanger is bolted to, a hatch and the walkway of the roof.
  for(const e of SIDES)m.box(F.DARK_STEEL,.1,ROOF+.08,e*.62,1.5,.1,.2,.012)
  m.box(F.GALVANISED,-.62,ROOF+.075,1.5,.72,.07,.72,.014)
  m.box(F.WHITE,-.2,ROOF+.07,-1.62,.7,.12,.95,.03)
  for(const s of SIDES)m.tube(F.GALVANISED,kit.bend([[s*1.05,ROOF+.03,-2.05],[s*1.05,ROOF+.2,-2.05],[s*1.05,ROOF+.2,2.05],[s*1.05,ROOF+.03,2.05]],.09,fine?4:1),.022)
  m.near(inside)
  m.near(outside)
  m.far(()=>{
    m.box(F.WOOD,W/2-.3,.78,0,.3,.05,3,.01)
    m.slab(F.LAMP,0,2.352,0,.16,.012,3.4)
  })
  return m
}
function inside(m){
  // Ribs of the floor.
  for(let i=-10;i<=10;i++)m.slab(F.DARK_STEEL,i*.115,.123,0,.02,.006,L-.5)
  for(const x of [-.55,.55]){
    m.box(F.WHITE,x,2.335,0,.2,.05,3.5,.02)
    m.slab(F.LAMP,x,2.307,0,.13,.008,3.3)
  }
  // Something to hold on to: poles, a rail along the windows and one under the ceiling.
  for(const z of [-1.25,1.25])for(const x of [-.5,.55]){
    m.bar(F.ALUMINIUM,[x,.12,z],[x,2.35,z],.019,12)
    for(const y of [.125,2.35])m.spin(F.ALUMINIUM,[[0,-.012],[.05,-.012],[.05,.012],[0,.012]],14,x,y,z)
  }
  const rail=outline(GAP+.12,7).map(([x,z,a,b])=>[x-a*.16,1.08,z-b*.16])
  m.tube(F.ALUMINIUM,rail,.017,8)
  for(let i=2;i<rail.length-1;i+=4){const [x,y,z]=rail[i],l=Math.hypot(x,z);m.bar(F.ALUMINIUM,[x,y,z],[x+x/l*.1,y-.1,z+z/l*.1],.009,6)}
  m.tube(F.ALUMINIUM,kit.bend([[-.5,2.12,-1.7],[-.5,2.12,1.7],[.55,2.12,1.7],[.55,2.12,-1.7],[-.5,2.12,-1.7]],.2,5),.014,8)
  for(const x of [-.5,.55])for(const z of [-.75,-.25,.25,.75]){
    // Straps with their grips.
    m.box(F.LEATHER,x,2.0,z,.03,.24,.006,.002)
    m.put(F.BLACK,kit.tubeMesh(kit.arc(.055,0,Math.PI*2,14).slice(0,-1).map(([a,b])=>[x,1.83+b,z+a]),.009,{n:6,closed:true}))
  }
  // A board to lean on, on the side of the mountain.
  for(const [y,d] of [[.8,.3],[.76,.02]])m.box(d>.1?F.WOOD:F.STEEL,W/2-.27,y,0,d>.1?.3:.05,.035,3.1,.01)
  for(const z of [-1.4,-.5,.5,1.4])m.beam(F.STEEL,[W/2-.08,.5,z],[W/2-.34,.77,z],.02,.05)
  // The box of the attendant, a telephone, an extinguisher and the first aid box.
  m.box(F.GREY,-W/2+.24,1.06,L/2-.72,.26,.36,.5,.02)
  m.add(kit.switchPanel({columns:5,rows:2,step:.045,seed:4}),{at:[-W/2+.24,1.243,L/2-.72],out:[0,1,0]})
  m.add(kit.intercom({rows:2,columns:1}),{at:[-W/2+.09,1.62,L/2-.62],out:[1,0,0],scale:.8})
  m.add(kit.extinguisher({h:.46}),{at:[W/2-.14,.14,L/2-.62],out:[-1,0,0]})
  m.box(F.RED,-W/2+.2,.6,-L/2+.66,.2,.34,.3,.03).box(F.WHITE,-W/2+.302,.6,-L/2+.66,.006,.05,.16,.001).box(F.WHITE,-W/2+.302,.6,-L/2+.66,.006,.16,.05,.001)
  // The hatch from below, with its folded ladder.
  m.box(F.GREY,-.62,2.345,1.5,.66,.03,.66,.01).box(F.YELLOW,-.62,2.32,1.22,.3,.03,.05,.01)
}
function outside(m){
  // Skis of the guests in a basket behind the cabin.
  const z=L/2+.17,x0=.35
  for(const y of [.35,.9])m.tube(F.GALVANISED,kit.bend([[x0-.42,y,L/2+.01],[x0-.42,y,z+.12],[x0+.62,y,z+.12],[x0+.62,y,L/2+.01]],.05,3),.012,6)
  for(let i=0;i<6;i++){m.bar(F.GALVANISED,[x0-.4+i*.2,.33,z+.12],[x0-.4+i*.2,.9,z+.12],.007,5);m.bar(F.GALVANISED,[x0-.4+i*.2,.35,L/2],[x0-.4+i*.2,.35,z+.12],.007,5)}
  ;[F.RED,F.YELLOW,F.BLUE,F.WHITE,F.ORANGE].forEach((f,i)=>{
    const x=x0-.31+i*.2
    for(const s of SIDES)m.put(f,sheet(steps(0,1,8),[-1,1],(t,k)=>[x+s*.024,.37+t*1.42,z+k*.04*(t>.88?1-(t-.88)*4:1)-.1*Math.max(0,t-.86)*7*Math.max(0,t-.86)],{}).moved(0,0,0))
    for(const s of SIDES)m.put(f,sheet(steps(0,1,8),[-1,1],(t,k)=>[x+s*.036,.37+t*1.42,z+k*.04*(t>.88?1-(t-.88)*4:1)-.1*Math.max(0,t-.86)*7*Math.max(0,t-.86)],{flip:true}))
    m.box(F.BLACK,x,.95,z,.1,.09,.22,.02)
  })
  // The badge of the line on the other three sides: two peaks and a rope.
  const badge=[[-.36,0],[-.12,.3],[-.02,.17],[.12,.38],[.4,0]]
  const sign=mesh=>[[F.WHITE,mesh]]
  m.add(sign(kit.plate(badge,{z1:.006})),{at:[W/2+.002,.26,0],out:[1,0,0]})
  m.add(sign(kit.plate(badge,{z1:.006})),{at:[0,.26,-L/2-.002],out:[0,0,-1]})
  for(const s of SIDES){
    m.add(kit.markerLamp({w:.12,h:.05}),{at:[s*.98,2.28,-L/2-.002],out:[0,0,-1]})
    m.add(kit.tailLamp({w:.2,h:.09}),{at:[s*.8,.42,-L/2-.01],out:[0,0,-1]})
    m.add(kit.tailLamp({w:.2,h:.09}),{at:[s*.98,.42,L/2+.01],out:[0,0,1]})
  }
  // Rollers that run in the rails of a station.
  for(const x of SIDES)for(const e of SIDES)m.drum(F.RUBBER,x*(W/2+.03),.05,e*1.7,.07,.08,14)
  m.add(kit.grabHandle({w:.3}),{at:[-.62,ROOF+.11,1.5],out:[0,1,0]})
  for(const z of [1.2,1.8])m.add(kit.hinge({kind:'heavy',h:.1}),{at:[-.98,ROOF+.09,z],out:[-1,0,0]})
  m.add(kit.louvre({w:.5,h:.09,blades:3}),{at:[-.2,ROOF+.07,-2.1],out:[0,0,-1]})
  m.bolts([-.55,-.3,.35,.7].flatMap(x=>SIDES.map(e=>[x,ROOF+.13,e*.62])),[0,1,0],.024)
}

// One half of the door, seen from outside at -x. It slides along the wall.
export function cableLeaf(fine){
  const m=new Model(fine),w=.78,h=2.02
  const frame=[[0,.24,.52,w],[0,h-.09,.18,w],[-w/2+.045,1.1,1.2,.09],[w/2-.045,1.1,1.2,.09]]
  frame.forEach(([z,y,high,wide],i)=>m.box(i?F.ALUMINIUM:F.OWN,0,y,z,.045,high,wide,.01))
  m.box(F.OWN,0,.68,0,.045,.4,w,.01)
  m.box(F.RUBBER,0,h/2,-w/2-.004,.05,h-.02,.014,.004)
  m.slab(F.WINDOW,0,h-.2,0,.014,.12,w-.17)
  m.near(()=>{
    m.box(F.ALUMINIUM,-.03,1.12,.2,.03,.4,.03,.01)
    m.box(F.YELLOW,-.024,.92,-.02,.004,.05,.6,.001)
    for(const z of [-.25,.25])m.axle(F.DARK_STEEL,-.01,h+.03,z,.045,.03,14)
  })
  return m
}

// From the roof up to the pin on which everything swings.
export function cableHanger(fine){
  const m=new Model(fine),n=fine?12:5
  const line=kit.bend([[.1,3.25,0],[.66,4.1,0],[.66,6.1,0],[.22,6.86,0],[0,ROPE,0]],.5,fine?6:2)
  // A box beam with rounded edges, wider at its foot.
  m.put(F.OWN,kit.tubeMesh(line,t=>.15-.045*t,{n,caps:false,flat:.72}))
  for(const e of SIDES){
    m.tube(F.OWN,[[-.5,ROOF+.12,e*.62],[.02,3.2,e*.1]],.06,n)
    m.tube(F.OWN,[[.68,ROOF+.12,e*.62],[.2,3.32,e*.1]],.06,n)
  }
  m.box(F.DARK_STEEL,.1,3.26,0,.42,.3,.34,.04)
  m.box(F.DARK_STEEL,.02,ROPE-.05,0,.34,.36,.26,.04)
  // A ladder on the outer side leads to a place to stand by the wheels.
  for(const e of SIDES)m.tube(F.GALVANISED,kit.bend([[.98,2.7,e*.19],[.98,5.72,e*.19],[.8,6.5,e*.19]],.2,3),.017,6)
  for(let y=2.95;y<5.7;y+=fine?.28:.7)m.bar(F.GALVANISED,[.98,y,-.19],[.98,y,.19],.012,5)
  m.box(F.GALVANISED,1.0,5.62,0,.6,.04,1.5,.008)
  m.rail(F.YELLOW,[[.72,5.64,.74],[1.28,5.64,.74],[1.28,5.64,-.74],[.72,5.64,-.74]],{high:.9,gap:.8,kick:false,r:.016})
  m.near(()=>{
    for(const y of [3.6,4.6,5.6])m.beam(F.GALVANISED,[.8,y,0],[.98,y,0],.05,.05)
    // The damper that calms the swing, and the cables down to the cabin.
    m.tube(F.STEEL,[[.55,ROOF+.16,.3],[.6,3.15,.24]],.045,12).tube(F.CHROME,[[.6,3.15,.24],[.64,3.75,.2]],.022,10)
    m.tube(F.RUBBER,kit.bend([[.5,ROOF+.05,-.4],[.42,2.9,-.4],[.52,3.6,-.16],[.52,6.1,-.14],[.1,6.8,-.14]],.12,4),.013,6)
    for(const y of [4.2,5,5.8])m.box(F.STEEL,.56,y,-.13,.05,.05,.06,.006)
    m.bolts([[-.06,3.41,.1],[.26,3.41,.1],[-.06,3.41,-.1],[.26,3.41,-.1]],[0,1,0],.024)
    m.box(F.YELLOW,.66,4.9,.105,.13,.3,.006,.001)
  })
  return m
}

// Eight wheels on the rope, the jaws of the brake, and the clamp of the haul rope below.
// The rope runs through the origin.
export function cableCarriage(fine){
  const m=new Model(fine),wheel=.15,y=wheel+.026
  for(const z of [-1.47,-1.09,-.69,-.31,.31,.69,1.09,1.47]){
    m.axle(F.DARK_STEEL,0,y,z,wheel,.075,fine?22:9)
    m.near(()=>{
      for(const s of SIDES)m.put(F.RUBBER,kit.tubeMesh(kit.arc(wheel,0,Math.PI*2,22).slice(0,-1).map(([a,b])=>[s*.034,y+b,z+a]),.012,{n:6,closed:true}))
      m.axle(F.CHROME,0,y,z,.035,.2,12)
    })
  }
  for(const z of [-1.28,-.5,.5,1.28]){
    const l=.4
    m.beam(F.OWN,[.085,y,z-l/2],[.085,y,z+l/2],.03,.12).beam(F.OWN,[-.085,y,z-l/2],[-.085,y,z+l/2],.03,.12)
    m.beam(F.OWN,[.085,y,z],[.085,.52,z+(z>0?-.2:.2)],.035,.11).beam(F.OWN,[-.085,y,z],[-.085,.52,z+(z>0?-.2:.2)],.035,.11)
  }
  m.box(F.OWN,0,.55,0,.26,.18,2.5,.03)
  m.box(F.OWN,.2,.22,0,.1,.75,.5,.03)
  m.axle(F.CHROME,.1,0,0,.1,.42,fine?20:8)
  m.box(F.RED,0,.05,0,.17,.16,.44,.03)
  for(const e of SIDES){
    m.box(F.YELLOW,0,.24,e*1.75,.24,.34,.1,.03)
    m.beam(F.OWN,[.17,.5,e*.95],[.17,-.55,e*.95],.05,.14)
    m.box(F.GALVANISED,.09,-.6,e*.95,.2,.1,.34,.02)
  }
  m.near(()=>{
    for(const e of SIDES){
      m.axle(F.RUBBER,0,.1,e*1.82,.05,.2,12)
      m.bolts([[.2,-.6,e*.86],[.2,-.6,e*1.04],[.2,.42,e*.95]],[1,0,0],.02)
      m.tube(F.STEEL,[[-.05,.12,e*.3],[-.05,.5,e*.3]],.03,10)
      m.box(F.AMBER_LENS,0,.68,e*1.1,.09,.08,.09,.02)
    }
    m.bolts([-.8,-.3,.3,.8].map(z=>[.135,.55,z]),[1,0,0],.02)
    m.add(kit.hose({from:[-.1,.5,.3],to:[-.1,.1,.6],drop:.1,r:.012,ends:false}))
  })
  return m
}
