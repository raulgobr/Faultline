import {F,bolt,floodlight,ladder,HALF,Mesh,Model,SIDES,TAU,kit,letters,profiled,ribs,slab,vertex} from './docks-parts.mjs'

// What the halls of the harbour wear (src/game/areas/docks-sheds.js). A bay is
// 5.2 m wide and 4 m high: x to the right, y up from its floor, z out of the wall,
// whose outer face is at z=.18. Names start with "shed".
const FACE=.18

// The curtain of a roller door, 3.9 x 3.5 m around its middle: slats that hook into
// each other, a row of small windows, a rubber lip with a handle at the foot.
export const shedCurtain=fine=>{
  const m=new Model(fine),w=3.9,h=3.5
  if(!fine)return m.slab(F.OWN,0,0,0,w,h,.16)
  m.slab(F.OWN,0,0,-.03,w,h,.08)
  const n=38,step=(h-.16)/n
  for(let i=0;i<n;i++){
    const y=-h/2+.16+i*step
    // Windows sit in the slats 15 and 16.
    if(i===15||i===16)continue
    m.put(F.TINT,slat(w,y,step))
  }
  const y=-h/2+.16+15*step
  m.box(F.TINT,0,y+step,.03,w,step*2,.05,.006)
  for(let i=0;i<5;i++)m.box(F.BLACK,(i-2)*.72,y+step,.052,.6,.155,.02,.02).box(F.WINDOW,(i-2)*.72,y+step,.06,.53,.1,.012,.01)
  m.box(F.ALUMINIUM,0,-h/2+.1,.045,w,.13,.07,.012).box(F.RUBBER,0,-h/2+.02,.04,w,.05,.06,.014)
  for(let i=0;i<12;i++)m.add(kit.place([[i%2?F.BLACK:F.YELLOW,kit.plate([[-.1,-.04],[.1,-.04],[.14,.04],[-.06,.04]],{z1:.003})]],{at:[(i-5.5)*.32,-h/2+.1,.08]}))
  m.add(kit.grabHandle({w:.18,at:[-.5,-h/2+.32,.045],out:[0,0,1]})).add(kit.grabHandle({w:.18,at:[.5,-h/2+.32,.045],out:[0,0,1]}))
  m.box(F.STEEL,w/2-.35,-h/2+.36,.055,.14,.07,.03,.006).add(kit.padlock({w:.05,at:[w/2-.35,-h/2+.33,.085]}))
  return m
}
// One slat: a shallow curve with a groove where it hooks into the next.
function slat(w,y,h){
  const line=[[0,.012],[.12,.034],[.32,.05],[.6,.05],[.84,.036],[.95,.014],[1,.012]]
  return profiled(line.map(([t,z])=>[t*h,z]),-w/2,w/2).turned(2,HALF).moved(0,y,0)
}
// Everything around that door: rails with bolts, the box of the roll with its motor,
// rubber buffers, a lamp on an arm, the switch and two posts against careless drivers.
export const shedFrame=fine=>{
  const m=new Model(fine)
  m.box(F.OWN,0,3.82,FACE+.12,4.3,.36,.34,.03)
  for(const s of SIDES){
    m.box(F.OWN,s*2.06,1.85,FACE+.08,.2,3.7,.22,.01)
    m.box(F.TYRE,s*1.98,.52,FACE+.24,.24,.72,.18,.05)
    // Post, set in concrete.
    m.drum(F.YELLOW,s*2.34,.55,FACE+.92,.085,1.1,fine?18:8)
  }
  if(!fine)return m
  for(const s of SIDES){
    m.box(F.GALVANISED,s*1.99,1.8,FACE+.2,.05,3.5,.05,.006).slab(F.GAP,s*1.955,1.8,FACE+.12,.02,3.5,.06)
    for(let i=0;i<7;i++)m.add(bolt({r:.014,at:[s*2.1,.35+i*.53,FACE+.19],out:[0,0,1],n:6}))
    for(const y of [.28,.76])m.add(bolt({r:.02,at:[s*1.98,y,FACE+.33],out:[0,0,1],n:6}))
    m.box(F.OWN,s*2.17,3.82,FACE+.13,.03,.42,.4,.005)
    m.spin(F.YELLOW,[[.085,0],[.07,.035],[0,.05]],18,s*2.34,1.1,FACE+.92)
    for(const y of [.72,.94])m.spin(F.BLACK,[[.087,0],[.087,.1]],18,s*2.34,y,FACE+.92)
    m.spin(F.CONCRETE,[[.2,0],[.2,.03],[.15,.05],[.08,.05]],14,s*2.34,0,FACE+.92)
    m.spin(F.STEEL,[[.14,.05],[.14,.062],[.09,.062]],14,s*2.34,0,FACE+.92)
  }
  // Seams of the box, its motor, the pull chain in case the power is off.
  for(const x of [-1.05,1.05])m.slab(F.GAP,x,3.82,FACE+.291,.008,.36,.003)
  m.box(F.OWN,0,3.99,FACE+.14,4.36,.03,.4,.006)
  m.box(F.GREY,2.36,3.78,FACE+.14,.32,.26,.24,.03).axle(F.GREY,2.58,3.78,FACE+.14,.1,.14,12)
  for(const d of [-.03,.03])m.bar(F.STEEL,[2.44,1.2,FACE+.14+d],[2.44,3.66,FACE+.14+d],.007,5)
  // Three buttons in a yellow housing, its pipe to the ceiling and a board.
  m.box(F.YELLOW,2.48,1.38,FACE+.06,.13,.34,.1,.02)
  for(const [i,f] of [F.GREEN,F.RED,F.BLACK].entries())m.put(f,kit.disc(.026,0,.022,12).moved(2.48,1.48-i*.1,FACE+.11))
  m.bar(F.GALVANISED,[2.48,1.55,FACE+.05],[2.48,3.66,FACE+.05],.013,7)
  for(const y of [1.9,2.7,3.4])m.box(F.GALVANISED,2.48,y,FACE+.03,.07,.03,.05,.004)
  m.box(F.WHITE,-2.44,1.86,FACE+.012,.26,.36,.012,.003).box(F.RED,-2.44,1.98,FACE+.02,.24,.1,.006,.002)
  m.add(letters('STOP',.055,F.WHITE,{at:[-2.44,1.98,FACE+.0245]}))
  for(let i=0;i<4;i++)m.slab(F.BLACK,-2.44,1.88-i*.045,FACE+.0195,.2-i%2*.06,.012,.003)
  // Housing of the lamp over the door, on two arms.
  m.box(F.BLACK,1.9,3.44,.42,.52,.09,.36,.02)
  for(const k of SIDES)m.beam(F.BLACK,[1.9+k*.16,3.46,.4],[1.9+k*.16,3.62,FACE+.28],.03)
  // Threshold of steel, dented, with the grit that collects there.
  m.box(F.STEEL,0,.012,FACE+.16,4,.024,.42,.006)
  return m
}
// Sheets on the wall, 5.2 x 4 m (at a corner 4.84). The ribs stand where the paint of
// cargo.js draws them. Rails lie behind the two rows of screws.
const sheeting=wide=>fine=>{
  const m=new Model(fine),x=wide/2
  if(!fine)return m.slab(F.OWN,0,0,0,wide,4,.36)
  m.slab(F.OWN,0,0,-.03,wide,4,.3)
  m.put(F.OWN,profiled(ribs(-x,x,.25,.032),-2,2).moved(0,0,FACE))
  // The upper row of sheets laps over the lower one.
  m.put(F.OWN,profiled(ribs(-x,x,.25,.032),.3,.36).moved(0,0,FACE+.004)).slab(F.GAP,0,.296,FACE-.012,wide,.006,.02)
  for(const y of [-1.6,-.25,1.1])for(let i=-Math.floor(x/.25);i<x/.25-.5;i++){
    const u=(i+.5)*.25
    if(Math.abs(u)<x-.03)m.put(F.GALVANISED,kit.spin([[.021,0],[.021,.003],[.011,.004],[.011,.011],[0,.012]],6).turned(0,HALF).moved(u,y,FACE-.032))
  }
  return m
}
export const shedSheet=sheeting(5.2),shedSheetEnd=sheeting(4.84)
// Foot of the wall: a plinth of concrete with a bent sheet on it, a rain pipe with its
// clips at the left edge of the bay and what grows and gathers there.
export const shedPlinth=fine=>{
  const m=new Model(fine),w=5.2
  m.box(F.CONCRETE,0,.13,FACE+.035,w,.26,.13,.012)
  if(!fine)return m
  m.box(F.OWN,0,.285,FACE+.03,w,.05,.12,.006)
  for(let i=0;i<4;i++)m.slab(F.GAP,(i-1.5)*1.3,.13,FACE+.101,.006,.24,.002)
  return m
}
export const shedPipe=fine=>{
  // Downpipe, one storey of it, its wall at z=0. The lower two metres are cast iron:
  // lorries are not kind to thin sheet.
  const m=new Model(fine)
  m.bar(F.OWN,[0,.35,.11],[0,4,.11],.055,fine?12:5)
  if(!fine)return m
  for(const y of [2.6,3.8])m.add(kit.clamp({r:.056,w:.03,stand:.11,at:[0,y,0]}))
  m.spin(F.OWN,[[.056,-.05],[.068,-.05],[.068,.05],[.056,.05]],12,0,3.1,.11)
  m.bar(F.DARK_STEEL,[0,.3,.11],[0,1.9,.11],.068,12)
  m.tube(F.DARK_STEEL,kit.bend([[0,.5,.11],[0,.22,.11],[0,.12,.34]],.09,4),.068,12)
  m.spin(F.DARK_STEEL,[[.068,0],[.086,.01],[.086,.07],[.068,.08]],12,0,1.84,.11)
  for(const y of [.7,1.6])m.box(F.DARK_STEEL,0,y,.06,.22,.05,.1,.01)
  return m
}
// The storey above, with the bend out to the gutter that hangs .55 m before the wall.
export const shedPipeTop=fine=>{
  const m=new Model(fine)
  m.tube(F.OWN,fine?kit.bend([[0,0,.11],[0,3.15,.11],[0,3.75,.64],[0,4,.64]],.16,5):[[0,0,.11],[0,3.15,.11],[0,3.75,.64],[0,4,.64]],.055,fine?12:5)
  if(!fine)return m
  for(const y of [.8,2.6])m.add(kit.clamp({r:.056,w:.03,stand:.11,at:[0,y,0]}))
  for(const y of [.2,1.9])m.spin(F.OWN,[[.056,-.05],[.068,-.05],[.068,.05],[.056,.05]],12,0,y,.11)
  return m
}
// Eaves: a half round gutter with its hooks, one bay long, its rear at z=0.
export const shedGutter=fine=>{
  const m=new Model(fine),w=5.2,r=.1
  if(!fine)return m.slab(F.OWN,0,0,.1,w,.13,.19)
  const line=[]
  for(let i=0;i<=8;i++){const a=Math.PI*(1+i/8);line.push([Math.cos(a)*r,Math.sin(a)*r])}
  const out=line.map(([a,b])=>[a+r,b])
  m.put(F.OWN,kit.plate([...out,...out.slice().reverse().map(([a,b])=>[r+(a-r)*.92,b*.92])],{z0:-w/2,z1:w/2,back:true,crease:.5}).turned(1,-HALF).moved(0,.04,0))
  m.bar(F.OWN,[-w/2,.045,2*r],[w/2,.045,2*r],.012,7)
  for(let i=0;i<6;i++){
    const x=(i-2.5)*.87
    m.put(F.GALVANISED,kit.tubeMesh(line.map(([a,b])=>[x,b*1.07+.04,a*1.07+r]),.012,{n:4,flat:.5}))
    m.box(F.GALVANISED,x,.075,.1,.03,.008,.22,.002)
  }
  m.spin(F.OWN,[[r*1.1,-.06],[r*1.1,.04]],12,0,0,0)
  return m
}
// Ventilator on the ridge: a turbine that the wind turns. Foot at y=0.
export const shedTurbine=fine=>{
  const m=new Model(fine),n=fine?24:10
  m.spin(F.GALVANISED,[[.62,0],[.5,.12],[.42,.16],[.42,.5]],n)
  if(!fine)return m.spin(F.OWN,[[.42,.42],[.68,.7],[.62,1],[.3,1.14],[0,1.16]],n)
  m.spin(F.GAP,[[.44,.5],[.44,1.05]],n).spin(F.OWN,[[.46,.46],[.5,.44],[.5,.5],[.44,.52]],n).spin(F.OWN,[[.5,1.04],[.34,1.14],[.08,1.18],[.06,1.24],[0,1.25]],n)
  for(let i=0;i<22;i++){
    // Curved blades that bulge outwards.
    const a=i/22*TAU,rows=5,mesh=[]
    for(let k=0;k<=rows;k++){
      const t=k/rows,r=.46+.24*Math.sin(t*Math.PI),b=a+t*.32,c=b+.2
      mesh.push([[Math.sin(b)*r,.5+t*.55,Math.cos(b)*r],[Math.sin(c)*(r-.09),.5+t*.55,Math.cos(c)*(r-.09)]])
    }
    for(let k=0;k<rows;k++){
      const [p,q]=mesh[k],[s,t]=mesh[k+1],mid=(a+.2)
      const nn=[Math.sin(mid),0,Math.cos(mid)],v=x=>vertex(x,nn),one=new Mesh()
      one.quad(v(p),v(q),v(t),v(s))
      m.put(F.OWN,one,one.reversed())
    }
  }
  for(let i=0;i<12;i++)m.add(kit.rivet({r:.011,at:[Math.sin(i/12*TAU)*.42,.3,Math.cos(i/12*TAU)*.42],out:[Math.sin(i/12*TAU),0,Math.cos(i/12*TAU)]}))
  return m
}
// Rooflight, 2.2 x 2.6 m, lies on the slope: frame, bars, a dome of plastic, screws.
export const shedSkylight=fine=>{
  const m=new Model(fine),w=2.2,d=2.6
  m.box(F.ALUMINIUM,0,.03,0,w+.16,.12,d+.16,.02).slab(F.WINDOW,0,.1,0,w-.06,.02,d-.06)
  if(!fine)return m
  for(const x of [-.36,.36])m.box(F.ALUMINIUM,x,.12,0,.05,.05,d,.008)
  m.box(F.ALUMINIUM,0,.12,0,w,.05,.05,.008)
  for(const s of SIDES)for(let i=0;i<6;i++)m.add(kit.screw({r:.012,at:[s*(w/2+.04),.092,(i-2.5)*.46],out:[0,1,0]}))
  for(const s of SIDES)m.box(F.RUBBER,s*(w/2-.03),.115,0,.03,.03,d-.08,.006).box(F.RUBBER,0,.115,s*(d/2-.03),w-.08,.03,.03,.006)
  return m
}
// Louvred vent beside the doors, 1.6 x 1.2 m, its rear at z=0.
export const shedVent=fine=>{
  const m=new Model(fine)
  if(!fine)return m.slab(F.OWN,0,0,.06,1.6,1.2,.2)
  m.add(kit.louvre({w:1.6,h:1.2,d:.09,blades:11,finish:F.OWN})).box(F.OWN,0,.66,.12,1.76,.03,.24,.006)
  for(const s of SIDES)for(const y of [-.5,0,.5])m.add(bolt({r:.012,at:[s*.78,y,.09],out:[0,0,1],n:6}))
  m.tube(F.GALVANISED,[[.95,-.4,.04],[.95,.9,.04]],.014,7).box(F.GREY,.95,-.5,.05,.16,.24,.1,.015)
  return m
}
// Window row under the eaves, 5.2 m wide: steel frames with small panes before the
// glass of the wall. y from the floor of the storey.
export const shedRow=fine=>{
  const m=new Model(fine),w=5.2,y0=1.6,y1=3.7
  if(!fine)return m.slab(F.OWN,0,1.62,FACE+.05,w,.12,.14)
  m.box(F.OWN,0,1.62,FACE+.07,w,.1,.2,.012).box(F.OWN,0,y1,FACE+.03,w,.1,.1,.01)
  for(let i=0;i<=8;i++)m.box(F.OWN,-w/2+i*w/8,(y0+y1)/2,FACE+.025,i%4?.045:.09,y1-y0,.06,.006)
  for(const y of [2.3,3])m.box(F.OWN,0,y,FACE+.025,w,.04,.05,.006)
  for(const x of [-1.95,.65]){
    m.box(F.OWN,x,2.65,FACE+.06,.62,.66,.03,.006).box(F.WINDOW,x,2.65,FACE+.075,.52,.56,.01,.002)
    m.tube(F.GALVANISED,[[x,2.36,FACE+.08],[x,2.3,FACE+.13],[x+.12,2.28,FACE+.13]],.009,6)
  }
  return m
}
// Roof over the doors of the brick halls, 5.2 m wide and 2.6 m deep, hung on rods. Its
// rear is at z=0, the sheet leans down to the street.
export const shedCanopy=fine=>{
  const m=new Model(fine),w=5.2,d=2.6,q=.07,y=z=>-(z-d/2)*Math.sin(q)
  if(!fine)return m.put(F.OWN,slab(0,0,0,w,.12,d).turned(0,q).moved(0,0,d/2))
  // Sheets with ribs from the wall to the gutter, seen from above and from below.
  const top=profiled(ribs(-w/2,w/2,.2,.034),-d/2,d/2).turned(0,-HALF)
  m.put(F.OWN,top.turned(0,q).moved(0,.045,d/2),top.reversed().turned(0,q).moved(0,.04,d/2))
  for(const z of [.12,1.3,2.5])m.girder(F.DARK_STEEL,[-w/2,y(z)-.06,z],[w/2,y(z)-.06,z],.07,.12,.01)
  for(const x of [-2.4,0,2.4]){
    m.girder(F.DARK_STEEL,[x,y(0)-.16,0],[x,y(d)-.16,d-.05],.08,.14,.01)
    m.bar(F.DARK_STEEL,[x,1.0,-.12],[x,y(2.2)+.02,2.2],.016,7).box(F.DARK_STEEL,x,1,-.1,.18,.18,.03,.006).box(F.DARK_STEEL,x,y(2.2)+.03,2.2,.09,.07,.09,.01)
    m.bar(F.STEEL,[x,.62,.72],[x,.5,.98],.026,8)
    for(const k of SIDES)for(const e of SIDES)m.add(bolt({r:.013,at:[x+k*.06,1+e*.06,-.085],out:[0,0,1],n:6}))
  }
  const g=y(d)-.1
  m.box(F.DARK_STEEL,0,g,d+.06,w,.13,.012,.003).box(F.DARK_STEEL,0,g-.06,d,w,.012,.13,.003)
  m.box(F.BLACK,0,y(1.3)-.17,1.05,1.3,.07,.14,.015).slab(F.LAMP,0,y(1.3)-.21,1.05,1.2,.012,.09)
  return m
}
// Trim around the porch of the halls: posts, a canopy with its lamp, a mat, a plate
// with buttons and the letter box. The glass of the door is not part of it.
export const shedPorch=fine=>{
  const m=new Model(fine)
  m.box(F.OWN,0,3.12,.6,3.7,.2,1.2,.02)
  for(const s of SIDES)m.box(F.OWN,s*1.6,1.5,.28,.16,3.05,.2,.012)
  if(!fine)return m
  m.box(F.GALVANISED,0,3.24,.6,3.76,.03,1.26,.006).slab(F.CREAM,0,3.015,.62,3.3,.012,.96).box(F.OWN,0,3.05,1.2,3.74,.1,.03,.008)
  for(const s of SIDES){
    m.beam(F.OWN,[s*1.72,2.45,.2],[s*1.72,3.04,1.05],.05,.07)
    for(const y of [.4,1.5,2.6])m.add(bolt({r:.012,at:[s*1.6,y,.38],out:[0,0,1],n:6}))
    m.spin(F.CLEAR,[[.09,-.02],[.09,.0],[.05,.03],[0,.035]],14,s*1.1,2.985,.62)
  }
  m.box(F.STEEL,1.92,1.42,.2,.16,.3,.04,.01).box(F.SCREEN,1.92,1.5,.222,.1,.05,.006,.002)
  for(let i=0;i<9;i++)m.put(F.ALUMINIUM,kit.disc(.012,0,.006,8).moved(1.92+(i%3-1)*.036,1.42-Math.floor(i/3)*.036,.22))
  m.box(F.RED,-1.96,1.3,.25,.3,.38,.14,.02).box(F.GAP,-1.96,1.41,.322,.22,.024,.004,.001).box(F.STEEL,-1.96,1.2,.322,.03,.03,.006,.002)
  m.box(F.RUBBER,0,.02,.95,2.2,.04,1.1,.012)
  for(let i=0;i<13;i++)m.slab(F.GAP,0,.041,.5+i*.075,2.06,.002,.018)
  return m
}
// Pier of brick with its stone cap that ends a stepped gable, and the ring around the
// round window there. Rear at x=0, faces +x.
export const shedRing=fine=>{
  const m=new Model(fine),r=.95,n=fine?28:12
  if(!fine)return m.put(F.STONE,kit.tubeMesh(kit.arc(r,0,TAU,n).slice(0,-1).map(([a,b])=>[.04,a,b]),.12,{n:4,closed:true}))
  for(let i=0;i<20;i++){
    const a=(i+.5)/20*TAU,w=TAU*r/20*.96
    m.add(kit.place([[i%5?F.BRICK:F.STONE,kit.plate([[-w*.46,-.13],[w*.46,-.13],[w*.54,.13],[-w*.54,.13]],{z0:-.06,z1:i%5?.09:.13,bevel:.012})]],{at:[0,Math.cos(a)*r,Math.sin(a)*r],out:[1,0,0],up:[0,Math.cos(a),Math.sin(a)]}))
  }
  for(const k of SIDES)m.bar(F.DARK_STEEL,[.06,-.8,k*.28],[.06,.8,k*.28],.022,6).bar(F.DARK_STEEL,[.06,k*.28,-.8],[.06,k*.28,.8],.022,6)
  m.put(F.DARK_STEEL,kit.tubeMesh(kit.arc(.82,0,TAU,28).slice(0,-1).map(([a,b])=>[.05,a,b]),.035,{n:6,closed:true}))
  return m
}

// ---- quay furniture and the gate of the lorries ----
// Mooring bollard of cast iron, foot at y=0, with the worn paint of its head.
export const quayBollard=fine=>{
  const m=new Model(fine),n=fine?26:12
  m.spin(F.OWN,[[.42,0],[.42,.05],[.34,.07],[.25,.12],[.21,.24],[.2,.4],[.23,.5],[.33,.56],[.36,.63],[.33,.7],[.2,.75],[0,.765]],n)
  if(!fine)return m
  for(let i=0;i<8;i++)m.add(bolt({r:.028,at:[Math.cos(i/8*TAU+.2)*.37,.05,Math.sin(i/8*TAU+.2)*.37],out:[0,1,0],n:6}))
  // A line lies around it in three turns, its end coiled on the ground.
  for(let i=0;i<3;i++)m.put(F.ROPE,kit.tubeMesh(kit.arc(.235,0,TAU,18).slice(0,-1).map(([a,b])=>[a,.26+i*.062+a*.03,b]),.031,{n:6,closed:true}))
  const coil=[]
  for(let i=0;i<=70;i++){const a=i/70*TAU*4,r=.2+i/70*.32;coil.push([.95+Math.cos(a)*r,.035+(i%18)/18*.012,.3+Math.sin(a)*r])}
  m.tube(F.ROPE,coil,.03,6)
  return m
}
// Lane of the gate: island with its booth, barrier, camera and lamps. Along z, 5 m.
export const gateIsland=fine=>{
  const m=new Model(fine)
  m.box(F.CONCRETE,0,.45,0,1,.9,5,.05).box(F.OWN,0,2.9,0,.46,5.8,.46,.02)
  if(!fine){
    for(const s of SIDES)for(let i=0;i<5;i++)m.slab(i%2?F.BLACK:F.YELLOW,(i-2)*.17,.5,s*2.505,.17,.6,.02)
    return m
  }
  for(const s of SIDES){
    // Hazard stripes at both ends, posts of rubber, a steel edge.
    for(let i=0;i<6;i++)m.add(kit.place([[i%2?F.BLACK:F.YELLOW,kit.plate([[-.12,-.3],[.06,-.3],[.18,.3],[0,.3]],{z1:.008})]],{at:[(i-2.5)*.155-.03,.5,s*2.5],yaw:s>0?0:Math.PI}))
    m.box(F.STEEL,s*.5,.86,0,.03,.08,4.9,.006)
    for(const z of [-2.2,2.2])m.drum(F.YELLOW,s*.36,1.25,z,.06,.72,14).spin(F.WHITE,[[.062,1.35],[.062,1.47]],14,s*.36,0,z)
  }
  m.box(F.OWN,0,.95,0,.8,.1,.8,.012)
  for(const i of SIDES)for(const k of SIDES)m.add(bolt({r:.026,at:[i*.32,1,k*.32],out:[0,1,0],n:6}))
  // Ticket machine with a screen, a slot, a keypad and a small roof.
  m.box(F.GREY,-.18,1.42,-1.25,.42,1.04,.46,.04).box(F.YELLOW,-.18,1.98,-1.25,.56,.05,.62,.015).box(F.SCREEN,-.395,1.7,-1.25,.01,.16,.24,.004)
  m.box(F.GAP,-.395,1.52,-1.25,.008,.03,.18,.002).box(F.BLACK,-.395,1.34,-1.25,.012,.14,.16,.004)
  for(let i=0;i<9;i++)m.box(F.ALUMINIUM,-.405,1.38-Math.floor(i/3)*.04,-1.29+(i%3)*.04,.01,.024,.024,.003)
  // The barrier: a motor in a red housing and an arm that stands open.
  m.box(F.RED,.12,1.42,1.3,.36,1.04,.36,.05).axle(F.DARK_STEEL,-.1,1.78,1.3,.07,.1,14)
  for(let i=0;i<8;i++){const t=i/8,u=(i+1)/8,p=k=>[-.17-k*.55,1.78+k*3.1,1.3];m.beam(i%2?F.WHITE:F.RED,p(t),p(u),.05,.09)}
  m.add(kit.camera({kind:'bullet',tilt:.3,at:[.3,3.9,.24],out:[0,0,1]})).add(kit.camera({kind:'bullet',tilt:.3,at:[-.3,3.9,-.24],out:[0,0,-1]}))
  m.tube(F.GALVANISED,[[.25,1,.25],[.25,5.6,.25]],.018,7).box(F.GREY,.27,2.2,.05,.08,.4,.26,.012)
  return m
}
// Lamps, beams and drains below the roof of the gate, one field of 7 m by 9.4.
export const gateCeiling=fine=>{
  const m=new Model(fine)
  if(!fine)return m.slab(F.OWN,-2.6,-.2,0,.14,.3,9.2).slab(F.OWN,2.6,-.2,0,.14,.3,9.2).slab(F.BLACK,0,-.3,0,.52,.14,5.6)
  for(const x of [-2.6,0,2.6])m.girder(F.OWN,[x,-.2,-4.6],[x,-.2,4.6],.16,.3,.018)
  for(const z of [-3.6,-1.2,1.2,3.6])m.girder(F.OWN,[-3.5,-.06,z],[3.5,-.06,z],.09,.14,.012)
  m.put(F.OWN,profiled(ribs(-3.5,3.5,.25,.03),-4.6,4.6).turned(0,HALF))
  m.bar(F.GALVANISED,[-3.5,-.14,1.9],[3.5,-.14,1.9],.022,7).box(F.BLACK,0,-.33,0,.52,.08,5.6,.02)
  return m
}
// The door of the light mast: a base with bolts, a hatch, the winch for its ring.
export const quayMast=fine=>{
  const m=new Model(fine),n=fine?28:10
  m.box(F.CONCRETE,0,.4,0,1.5,.8,1.5,.05).spin(F.OWN,[[.52,.8],[.52,.85],[.38,.86],[.36,1.0],[.345,5.6]],n)
  if(!fine)return m
  for(let i=0;i<12;i++){
    const a=i/12*TAU
    m.add(bolt({r:.03,at:[Math.cos(a)*.45,.85,Math.sin(a)*.45],out:[0,1,0],n:6}))
    if(i%2)m.put(F.OWN,kit.plate([[0,0],[.13,0],[0,.32]],{z0:-.008,z1:.008,back:true}).turned(1,-a).moved(Math.cos(a)*.35,.86,Math.sin(a)*.35))
  }
  m.add(kit.place([[F.OWN,kit.plate(kit.rect(.34,.9,.06),{z0:0,z1:.03,bevel:.008})]],{at:[0,1.75,.335]}))
  m.add(kit.hinge({kind:'heavy',h:.1,at:[-.17,2.02,.36]})).add(kit.hinge({kind:'heavy',h:.1,at:[-.17,1.5,.36]})).add(kit.padlock({w:.05,at:[.12,1.74,.38]}))
  m.add(kit.place([[F.YELLOW,kit.plate([[-.09,-.08],[.09,-.08],[0,.09]],{z1:.004})]],{at:[0,2.42,.352]}))
  m.spin(F.OWN,[[.36,3.2],[.4,3.21],[.4,3.27],[.36,3.28]],n).tube(F.GALVANISED,[[.37,.86,0],[.37,5.4,0]],.02,7)
  for(const y of [.1,.42,.7])m.slab(F.YELLOW,0,y,.752,1.5,.1,.004)
  return m
}
// Staging beside the hull on the slip: tubes, clamps, boards, 8.6 m along z, the
// open side with its rails towards +x.
export const steelStaging=fine=>{
  const m=new Model(fine),floors=[2.6,5,7.4],r=.03,n=fine?7:4
  for(const x of SIDES)for(const z of [-4,0,4])m.bar(F.OWN,[x*.6,.05,z],[x*.6,9.2,z],fine?r:.045,n)
  for(const y of floors){
    if(!fine){m.slab(F.WOOD,0,y,0,1.35,.08,8.6).beam(F.OWN,[.6,y+1,-4.2],[.6,y+1,4.2],.05);continue}
    for(let i=0;i<5;i++){
      const x=(i-2)*.24,off=(i*7%3-1)*.07
      m.box(F.WOOD,x,y+.02+(i%2)*.004,off,.225,.042,8.5,.006)
      for(const e of SIDES)m.slab(F.GALVANISED,x,y+.02+(i%2)*.004,off+e*4.22,.229,.047,.05)
    }
    for(const x of SIDES)m.bar(F.OWN,[x*.6,y-.06,-4.3],[x*.6,y-.06,4.3],r,7)
    for(const h of [.55,1.05])m.bar(F.OWN,[.63,y+h,-4.3],[.63,y+h,4.3],r,7)
    m.box(F.WOOD,.57,y+.14,0,.035,.2,8.4,.005)
    for(const z of [-4,-2,0,2,4]){
      m.bar(F.OWN,[-.8,y-.03,z+.06],[.8,y-.03,z+.06],r,7)
      if(z%4)continue
      // Clamps where two tubes cross, each with its bolt.
      for(const [x,h] of [[-.6,-.05],[.6,-.05],[.6,.55],[.6,1.05]])m.box(F.STEEL,x+.02,y+h,z+.02,.1,.085,.1,.012).bar(F.STEEL,[x+.09,y+h-.05,z+.05],[x+.09,y+h+.06,z+.05],.009,5)
    }
  }
  m.bar(F.OWN,[.64,.2,-4],[.64,7.4,4],fine?r:.035,n)
  if(!fine)return m
  m.bar(F.OWN,[.66,.2,4],[.66,7.4,-4],r,7)
  for(const x of SIDES)for(const z of [-4,0,4])m.box(F.STEEL,x*.6,.012,z,.17,.024,.17,.004).bar(F.STEEL,[x*.6,.02,z],[x*.6,.3,z],.018,6).box(F.STEEL,x*.6,.2,z,.12,.025,.03,.004)
  // Ladders from board to board, a pot of paint and a lamp that somebody left there.
  for(const [y,z] of [[.02,3.2],[2.64,-3.2],[5.04,3.2]])m.add(ladder({h:3.4,w:.4,step:.28,stand:0,n:5,at:[-.42,y,z],out:[1,0,0],pitch:-.09}))
  m.spin(F.GREY,[[.1,0],[.1,.2],[.108,.2],[.108,.215],[.095,.215],[.095,.17],[0,.17]],16,.1,5.05,-1.4).spin(F.RED,[[0,.172],[.095,.172]],16,.1,5.05,-1.4)
  m.box(F.YELLOW,-.2,2.72,1.4,.3,.16,.2,.03).add(floodlight({w:.24,h:.2,lit:true,at:[.55,6.1,.4],out:[-1,-.4,0]}))
  return m
}
