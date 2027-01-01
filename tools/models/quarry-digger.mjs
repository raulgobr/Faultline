import {F,HALF,Model,SIDES,TAU,floodlight,kit,ladder,letters} from './docks-parts.mjs'
import {cab,hazard} from './docks-machines.mjs'
import {beacon,cover,fan,mirror} from './quarry-bits.mjs'

// The mining excavator, 120 tonnes. Four pieces that move: the house turns over its
// tracks, the boom on the house, the stick on the boom and the bucket on the stick. Each
// has its pin at the origin, and the arm runs along -z.
//   DIG  where the pins are, as x, y, z in the frame of the piece before
export const DIG={turn:[0,1.9,0],boom:[0,1.35,-1.5],stick:[0,0,-7.6],bucket:[0,0,-4.1],reach:2.3}

export function track(m,x,long,r,wide,links=m.fine?58:0){
  const s=Math.sign(x),half=long/2-r
  // The belt as one band, with its shoes when it is near.
  const path=[]
  for(let i=0;i<=8;i++){const a=HALF+i/8*Math.PI;path.push([x,r+Math.sin(a)*r,-half+Math.cos(a)*r])}
  for(let i=0;i<=8;i++){const a=-HALF+i/8*Math.PI;path.push([x,r+Math.sin(a)*r,half+Math.cos(a)*r])}
  for(let i=0;i<path.length;i++){
    const a=path[i],b=path[(i+1)%path.length]
    m.beam(F.DARK_STEEL,a,b,wide,.12,[0,a[2]===b[2]?0:1,a[2]===b[2]?1:0])
  }
  const total=2*Math.PI*r+4*half
  for(let i=0;i<links;i++){
    let d=i/links*total,y,z,a
    if(d<2*half){z=half-d;y=2*r;a=0}
    else if((d-=2*half)<Math.PI*r){const t=HALF+d/r;z=-half+Math.cos(t)*r;y=r+Math.sin(t)*r;a=t-HALF}
    else if((d-=Math.PI*r)<2*half){z=-half+d;y=0;a=Math.PI}
    else{d-=2*half;const t=-HALF+d/r;z=half+Math.cos(t)*r;y=r+Math.sin(t)*r;a=t-HALF}
    m.add([[F.STEEL,kit.box(wide+.04,.07,.2,[0,.075,0],.01)],[F.STEEL,kit.box(wide,.09,.035,[0,.13,0],.008)]],{at:[x,y,z],pitch:a})
  }
  m.box(F.OWN,x,r,0,wide*.55,r*1.05,long-2.4*r,.06)
  for(const z of [-half,half])m.axle(F.DARK_STEEL,x,r,z,r*.86,wide*.42,m.fine?22:10)
  const n=Math.floor((2*half-.6)/.62)
  for(let i=0;i<n;i++)m.axle(F.DARK_STEEL,x,.36,-half+.6+i*(2*half-1.2)/(n-1),.27,wide*.5,m.fine?14:6)
  m.near(()=>{for(const z of [-half*.4,half*.4])m.axle(F.DARK_STEEL,x,2*r-.2,z,.17,wide*.4,12);m.box(F.OWN,x+s*wide*.33,r*1.2,0,.08,.5,long*.5,.02)})
}
export const qrDigTracks=fine=>{
  const m=new Model(fine)
  for(const s of SIDES)track(m,s*2.35,7.4,.8,.8)
  m.box(F.OWN,0,1.15,0,3.9,.7,2.7,.12).drum(F.DARK_STEEL,0,1.68,0,1.55,.42,fine?36:14)
  for(const s of SIDES)for(const t of SIDES)m.beam(F.OWN,[s*.9,1.1,t*.9],[s*2.2,.95,t*1.9],.8,.6)
  m.near(()=>{for(let i=0;i<24;i++)m.bolts([[Math.cos(i/24*TAU)*1.6,1.8,Math.sin(i/24*TAU)*1.6]],[0,1,0],.05);m.stair(F.GALVANISED,[-2.35,.5,-1.2],[-2.35,1.65,-.1],.7,[1,0,0],.3)})
  return m
}
export const qrDigHouse=fine=>{
  const m=new Model(fine)
  m.box(F.DARK_STEEL,0,.2,.6,4.9,.4,6.6,.05)
  // Engine house behind, counterweight at the end, the feet of the boom in front.
  m.box(F.OWN,0,1.6,2.35,4.9,2.4,2.9,.1).box(F.OWN,0,1.25,4.45,5,2,1.4,.25).box(F.OWN,1.75,1.35,-.8,1.4,1.9,3.1,.08).box(F.OWN,-1.85,.85,-.7,1.3,.9,2.9,.06)
  for(const s of SIDES)m.box(F.OWN,s*.62,1.15,-1.3,.22,1.7,1.7,.05)
  m.axle(F.STEEL,0,1.35,-1.5,.2,1.7,fine?16:8)
  cab(m,-1.75,2.5,-1.7,1.55,2.35,2.1)
  // Grilles, doors, a dark band and the name are seen from across the pit.
  for(const s of SIDES){
    m.slab(F.GAP,s*2.452,1.72,2.42,.014,1.28,2.06).slab(F.BLACK,s*2.507,.62,4.45,.014,.5,1.1).slab(F.DARK_STEEL,s*2.455,.52,2.35,.03,.1,2.8)
    for(const z of [3.72,1.08])m.slab(F.BLACK,s*2.455,1.55,z,.014,1.9,.035)
    m.add(letters('GREY',.36,F.BLACK,{at:[s*2.515,1.55,4.45],yaw:s*HALF}))
  }
  m.drum(F.DARK_STEEL,1.3,3.25,2.3,.17,1,8).slab(F.DARK_STEEL,-.9,2.82,2.6,1.7,.05,1.7)
  m.rail(F.YELLOW,[[-2.4,2.8,.95],[-2.4,2.8,3.7],[2.4,2.8,3.7],[2.4,2.8,.95]],{gap:1.4,kick:false})
  m.near(()=>{
    for(const s of SIDES){
      m.add(kit.louvre({w:2.1,h:1.3,blades:11,at:[s*2.455,1.7,2.4],out:[s,0,0]}))
      for(const z of [1.3,3.4])cover(m,s,2.46,1.2,z)
      hazard(m,s*1.5,1.25,5.16,1.6,1.1,6,0)
      m.add(floodlight({w:.34,h:.24,at:[s*1.1,3.82,-2.75],out:[0,-.4,-1]}))
    }
    m.add(ladder({h:2.5,w:.42,stand:.08,at:[-2.5,.3,-.1],out:[-1,0,0]}))
    fan(m,-.9,2.86,2.6)
    beacon(m,-1.2,3.95,-1)
    mirror(m,-2.7,2.8,-2.6)
    m.rail(F.YELLOW,[[-2.45,.4,-2],[-2.45,.4,.1]],{gap:1,kick:false})
    m.box(F.GALVANISED,0,2.83,1.2,4.6,.04,.7,.01).tube(F.RUBBER,kit.curve([[.3,1.7,-.4],[.35,2.4,-1.1],[.3,2.5,-1.9]],6),.07,8).tube(F.RUBBER,kit.curve([[-.3,1.7,-.4],[-.35,2.4,-1.1],[-.3,2.5,-1.9]],6),.07,8)
  })
  return m
}
// A bent box girder. Its pins: foot at the origin, the stick 7.6 m on.
const bent=(m,points,wide)=>{
  const top=points.map(([z,y,h])=>[z,y+h/2]),low=points.map(([z,y,h])=>[z,y-h/2]).reverse()
  m.add(kit.place([[F.OWN,kit.plate([...top,...low],{z0:-wide/2,z1:wide/2,bevel:m.fine?.03:0,back:true})]],{yaw:HALF}))
}
export const qrDigBoom=fine=>{
  const m=new Model(fine)
  bent(m,[[0,0,.55],[1.2,.62,1.05],[3.3,1.55,1.35],[4.4,1.55,1.2],[6.4,.55,.8],[7.6,0,.5]],.78)
  // Rams from the house, and the one of the stick along the back.
  for(const s of SIDES){
    m.bar(F.OWN,[s*.62,-.75,-.75],[s*.6,.35,-2.6],.19,fine?14:6).bar(F.CHROME,[s*.6,.35,-2.6],[s*.58,1.2,-3.9],.115,fine?12:6)
    m.axle(F.STEEL,s*.45,1.25,-3.95,.16,.5,fine?12:6)
  }
  m.bar(F.OWN,[0,2.5,-3.7],[0,1.85,-5.9],.18,fine?14:6).bar(F.CHROME,[0,1.85,-5.9],[0,1.15,-7.9],.11,fine?12:6)
  m.box(F.DARK_STEEL,0,2.25,-3.7,.5,.6,.5,.05).axle(F.STEEL,0,0,-7.6,.17,1.1,fine?14:6)
  m.near(()=>{
    for(const s of SIDES){
      m.tube(F.RUBBER,kit.curve([[s*.26,.95,-.9],[s*.26,2.15,-2.9],[s*.26,2.3,-4.4],[s*.24,1.2,-6.6],[s*.24,.5,-7.8]],8),.045,7)
      m.add(floodlight({w:.32,h:.22,at:[s*.45,2.1,-4.6],out:[s*.3,-.7,-1]}))
      for(let i=0;i<5;i++)m.box(F.STEEL,s*.26,2.32-Math.abs(i-1.6)*.3,-2.6-i*.95,.2,.1,.09,.01)
    }
    m.box(F.WHITE,.395,1.6,-3.6,.012,.34,1.5,.002)
  })
  return m
}
export const qrDigStick=fine=>{
  const m=new Model(fine)
  bent(m,[[-1.25,.35,.4],[-.5,.3,.95],[.3,.12,1.1],[2.2,.05,.72],[4.1,0,.44]],.56)
  m.axle(F.STEEL,0,0,0,.2,.95,fine?14:6).axle(F.STEEL,0,0,-4.1,.13,.9,fine?12:6)
  m.bar(F.OWN,[0,.85,-.2],[0,.72,-2],.16,fine?14:6).bar(F.CHROME,[0,.72,-2],[0,.62,-3.3],.1,fine?12:6)
  for(const s of SIDES)m.beam(F.DARK_STEEL,[s*.36,.1,-3.35],[s*.36,.66,-3.4],.08,.2).beam(F.DARK_STEEL,[s*.3,.62,-3.35],[s*.3,.55,-4.3],.08,.18)
  m.near(()=>{for(const s of SIDES)m.tube(F.RUBBER,kit.curve([[s*.2,.8,-.1],[s*.24,.95,-1],[s*.2,.8,-2]],6),.035,6)})
  return m
}
// It opens towards the machine: the lip with its teeth points to -y when it hangs down.
export const qrDigBucket=fine=>{
  const m=new Model(fine),wide=2.1,n=fine?9:5,path=[]
  // The shell curls from the pin over the back to the lip.
  for(let i=0;i<=n;i++){
    const a=-.35+i/n*3.35
    path.push([-Math.sin(a)*1.05-.55,Math.cos(a)*.85-.85])
  }
  for(let i=0;i<n;i++)m.beam(F.OWN,[0,path[i][1],path[i][0]],[0,path[i+1][1],path[i+1][0]],wide,.09,[0,0,1])
  for(const s of SIDES)m.put(F.OWN,kit.place([[0,kit.plate(path.map(([z,y])=>[z*-1*s,y]),{z0:-.05,z1:.05,back:true})]],{at:[s*wide/2,0,0],yaw:HALF*s})[0][1])
  for(const s of SIDES)m.beam(F.OWN,[s*.42,.05,.05],[s*.42,-.35,-.75],.12,.5)
  const [z,y]=path.at(-1)
  m.box(F.DARK_STEEL,0,y,z,wide+.1,.14,.3,.03)
  for(let i=0;i<5;i++){const x=(i-2)*.46;m.beam(F.DARK_STEEL,[x,y,z],[x,y-.12,z+.55],.17,.13)}
  return m
}
