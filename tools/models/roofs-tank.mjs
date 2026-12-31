// The water tank of an old house: staves held by hoops, a boarded lid, and a
// steel stand on piers. Everything is measured from the roof below its middle.
import {F,TAU,pair,crate,aim,rod,vertex,Mesh,extrude,face} from './roofs-kit.mjs'

const R=2.07,FOOT=2.5,HEAD=7.08
const around=(a,r,y)=>[Math.sin(a)*r,y,Math.cos(a)*r]

// Planks stand side by side with a dark joint between them. Each one swelled a
// little differently.
function staves(k,fine){
  const n=fine?88:44,m=new Mesh(),gap=fine?.07:.05
  for(let i=0;i<n;i++){
    const a=TAU*i/n,b=TAU*(i+1)/n,w=b-a,r=R-.012+.014*Math.abs(Math.sin(i*7.13)),low=FOOT-.05*(i%3===0)
    const rim=[[a,r-.03],[a+w*gap,r],[b-w*gap,r],[b,r-.03]]
    for(let j=0;j<3;j++){
      if(!fine&&j===2)continue
      const [[p,q],[u,v]]=[rim[j],rim[j+1]],mid=(p+u)/2+(j-1)*-.55,d=[Math.sin(mid),0,Math.cos(mid)]
      m.quad(vertex(around(p,q,low),d,p*R,0),vertex(around(u,v,low),d,u*R,0),vertex(around(u,v*.985,HEAD),d,u*R,HEAD-low),vertex(around(p,q*.985,HEAD),d,p*R,HEAD-low))
    }
  }
  k.put(F.OWN,m)
}
function hoops(k,fine){
  const n=fine?11:9
  for(let i=0;i<n;i++){
    const t=(i/(n-1))**1.28,y=FOOT+.13+t*4.28,r=(R+.006)*(1-.015*(y-FOOT)/(HEAD-FOOT))
    if(fine)k.hoop(F.TINT,0,y,0,r+.014,.0135,52,3)
    else k.lathe(F.TINT,0,y,0,[[r+.02,-.022],[r+.02,.022]],48)
    // The lug where both ends of the hoop are bolted together.
    const a=.7+i*.83,p=around(a,r+.045,y),side=[Math.cos(a),0,-Math.sin(a)],at=t2=>p.map((v,j)=>v+side[j]*t2)
    k.beam(F.RUSTY,at(-.09),at(.09),.05,.075)
    if(fine)for(const e of [-1,1])k.rod(F.RUSTY,at(e*.09),at(e*.17),.012,6,true)
  }
}
export function ladder(k,x,z,y0,y1,{w=.21,step=.3,r=.019,f=F.TINT}={}){
  for(const s of [-1,1])k.rod(f,[x+s*w,y0,z],[x+s*w,y1,z],r,6)
  const n=Math.floor((y1-y0)/step)
  for(let i=1;i<=n;i++)k.rod(f,[x-w,y0+i*step-.1,z],[x+w,y0+i*step-.1,z],r*.62,6)
}
function access(k,fine){
  const z=2.5
  ladder(k,0,z,.02,7.1)
  for(const s of [-1,1]){
    // The rails bend over the eaves and lie down on the lid.
    k.tube(F.TINT,[[s*.21,7.08,z],[s*.21,7.42,z-.02],[s*.21,7.95,1.35]],.019,{n:6,bend:.16})
    for(const y of [.6,2.75,4.6,6.5])k.beam(F.TINT,[s*.21,y,z],[s*.21,y,R-.03],.03,.012)
  }
  for(let i=0;i<4;i++){const t=i/3.2;k.rod(F.TINT,[-.21,7.47+t*.45,2.3-t*.92],[.21,7.47+t*.45,2.3-t*.92],.012,6)}
  const arc=(y,n)=>Array.from({length:n+1},(_,i)=>{const a=-1.95+3.9*i/n;return [Math.sin(a)*.39,y,z+.08+Math.cos(a)*.43]})
  for(let i=0;i<5;i++)k.put(F.TINT,...arc(2.9+i*1.02,fine?10:5).flatMap((p,j,l)=>j?[aim(crate([0,0,0],[.006,Math.hypot(p[0]-l[j-1][0],p[2]-l[j-1][2]),.045]),l[j-1],p,[0,1,0])]:[]))
  for(let i=0;i<5;i++){const a=-1.6+.8*i,x=Math.sin(a)*.39,q=z+.08+Math.cos(a)*.43;k.crate(F.TINT,x,4.94,q,.03,4.1,.012)}
}
function pipes(k,fine){
  // Overflow, and the board that shows how full the tank is.
  const a=2.35,at=(r,y)=>around(a,r,y)
  k.tube(F.GALVANISED,[at(R-.1,6.72),at(R+.16,6.72),at(R+.16,.35),at(R+.55,.12)],.045,{n:10,bend:.12})
  for(const y of [3.1,4.7,6.2])k.beam(F.RUSTY,at(R-.02,y),at(R+.2,y),.02,.05)
  const g=around(1.15,R+.03,4.85),q=[Math.sin(1.15),0,Math.cos(1.15)]
  k.put(F.WHITE,aim(crate([0,0,0],[.16,3.3,.02]),[g[0],3.2,g[2]],[g[0],6.5,g[2]],[-q[2],0,q[0]]))
  if(!fine)return
  for(let i=0;i<=16;i++){
    const y=3.35+i*.19,l=i%4?.05:.1
    k.put(F.BLACK,aim(crate([0,0,0],[l,.012,.004]),[g[0]+q[0]*.013,y-.006,g[2]+q[2]*.013],[g[0]+q[0]*.013,y+.006,g[2]+q[2]*.013],[-q[2],0,q[0]]))
  }
  k.put(F.RED,aim(crate([0,0,0],[.12,.05,.02]),[g[0]+q[0]*.02,5.72,g[2]+q[2]*.02],[g[0]+q[0]*.02,5.77,g[2]+q[2]*.02],[-q[2],0,q[0]]))
}
function lid(k,fine){
  const n=24,y0=7.05,y1=8.1,r=2.4,m=new Mesh(),slope=Math.atan2(y1-y0,r)
  for(let i=0;i<n;i++){
    const a=TAU*i/n,b=TAU*(i+1)/n,c=(a+b)/2,up=[Math.sin(c)*Math.sin(slope),Math.cos(slope),Math.cos(c)*Math.sin(slope)]
    const lift=.012*(i%2)
    m.quad(vertex(around(a,r,y0+lift),up,0,0),vertex(around(b,r,y0+lift),up,.6,0),vertex(around(b,.1,y1+lift),up,.35,2.6),vertex(around(a,.1,y1+lift),up,.25,2.6))
    // Battens over the joints, and rafter ends under the eaves.
    if(fine||i%2)k.beam(F.OWN,around(a,r-.01,y0+.02),around(a,.16,y1+.015),fine?.05:.07,.03)
    if(fine){const d=[Math.cos(a),0,-Math.sin(a)];k.put(F.WOOD,aim(crate([0,0,0],[.06,.42,.09]),around(a,r-.45,y0-.045),around(a,r-.03,y0-.045),d))}
  }
  k.put(F.OWN,m)
  k.lathe(F.OWN,0,0,0,[[r,y0-.075],[r+.012,y0-.07],[r+.012,y0+.012]],48)
  k.put(F.WOOD,face(Array.from({length:24},(_,i)=>around(-TAU*i/24,r,y0-.01)),[0,-1,0]))
  k.lathe(F.GALVANISED,0,y1-.06,0,[[.13,0],[.13,.16],[.22,.16],[.2,.2],[.02,.27]],16)
  // The hatch lies on the slope in front of the ladder.
  const p=[0,7.62,1.1],tilt=mesh=>mesh.turned(0,slope).moved(...p)
  k.put(F.OWN,tilt(crate([0,.05,0],[.78,.1,.72])),tilt(crate([0,.115,0],[.84,.035,.78])))
  if(fine)k.put(F.STEEL,tilt(rod([-.1,.17,.28],[.1,.17,.28],.012,6)),...[-.1,.1].map(x=>tilt(rod([x,.13,.28],[x,.17,.28],.012,6))),...[-.25,.25].map(x=>tilt(crate([x,.14,-.36],[.09,.02,.1]))))
}
const H_BEAM=(w,h,t)=>[[-w,-h],[w,-h],[w,-h+t],[t/2,-h+t],[t/2,h-t],[w,h-t],[w,h],[-w,h],[-w,h-t],[-t/2,h-t],[-t/2,-h+t],[-w,-h+t]]
function stand(k,fine){
  const e=1.22,ends=[[-e,-e],[e,-e],[e,e],[-e,e]]
  for(const [x,z] of ends){
    k.box(F.CONCRETE,x,.1,z,.52,.2,.52,.03)
    k.box(F.RUSTY,x,.215,z,.36,.03,.36,.006)
    if(fine)k.put(F.TINT,extrude(H_BEAM(.11,.11,.022),.23,2.02,1).moved(x,0,z))
    else k.crate(F.TINT,x,1.12,z,.2,1.8,.2,'tb')
    k.bolts(F.RUSTY,[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[x+a*.14,.23,z+b*.14]),[0,1,0],.02)
  }
  ends.forEach(([x,z],i)=>{
    const [u,v]=ends[(i+1)%4],put=(a,b,w,h)=>k.beam(F.TINT,a,b,w,h)
    put([x,1.2,z],[u,1.2,v],.07,.07)
    for(const [lo,hi] of [[.3,1.14],[1.26,1.96]]){
      k.rod(F.TINT,[x,lo,z],[u,hi,v],.015,6);k.rod(F.TINT,[x,hi,z],[u,lo,v],.015,6)
      const c=[(x+u)/2,(lo+hi)/2,(z+v)/2]
      if(fine)k.put(F.RUSTY,rod([c[0]-(v-z)*.012,c[1],c[2]-(u-x)*.012],[c[0]+(v-z)*.012,c[1],c[2]+(u-x)*.012],.075,10,true))
    }
  })
  // Two girders carry seven joists, and those the floor of the tank.
  for(const z of [-e,e]){
    if(fine)k.put(F.TINT,extrude(H_BEAM(.11,.13,.022),-2.1,2.1,0).moved(0,2.07,z))
    else k.crate(F.TINT,0,2.07,z,4.2,.26,.2)
  }
  for(let i=-3;i<=3;i++){const l=2*Math.sqrt(R*R-(i*.6)**2);k.crate(F.WOOD,i*.6,2.26,0,.12,.13,l)}
  // The riser in its insulation, a valve, and the supply along the roof.
  k.lathe(F.GALVANISED,0,0,0,[[.24,0],[.24,.06],[.19,.07],[.19,2.25]],18)
  if(fine)for(const y of [.5,1.05,1.6,2.1])k.lathe(F.STEEL,0,y,0,[[.196,-.015],[.196,.015]],20)
  k.tube(F.TINT,[[.19,.55,.2],[.6,.55,.2],[.6,.55,.7],[.6,.12,.7],[2.3,.12,.7]],.05,{n:10,bend:.09})
  k.box(F.RED,.6,.55,.45,.15,.17,.15,.03)
  k.wheel(F.RED,[.6,.62,.45],[0,1,0],.1)
  k.box(F.GREY,-e+.02,1.25,e+.19,.34,.46,.16,.015)
  k.rod(F.GALVANISED,[-e+.02,.02,e+.19],[-e+.02,1.03,e+.19],.018,6)
  if(fine){k.box(F.YELLOW,-e+.02,1.3,e+.273,.13,.13,.004,0);k.crate(F.STEEL,-e+.15,1.2,e+.28,.02,.09,.02)}
}
export function* tanks(){
  yield* pair('roofBarrel',[0,4.79,0],[4.14,4.58,4.14],(k,fine)=>{staves(k,fine);hoops(k,fine);access(k,fine);pipes(k,fine)},{reach:.5})
  yield* pair('roofLid',[0,7.61,0],[4.8,1.15,4.8],lid,{reach:.4})
  yield* pair('roofStand',[0,1.15,0],[3,2.3,3],stand,{reach:.7})
}
