// The needle of Meridian: the pieces of its shaft with the slots of the lifts, a fin,
// the pod, the mast and the cabin of the lift outside.
import {F,Mesh,TAU,bar,box,build,count,crisp,mix,rod,turned,two} from './east-core.mjs'
import {vertex,unit,cross} from '../../src/game/automotive-mesh.js'
import {FIN,STEP,radius} from '../../src/game/areas/meridian-models.js'

const THIRD=TAU/3,SLOT=.78,DEPTH=.5
const minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
// Four corners, seen from the side from which they run to the left.
export function face(m,a,b,c,d,n=unit(...cross(minus(b,a),minus(d,a)))){
  m.quad(vertex(a,n,0,0),vertex(b,n,1,0),vertex(c,n,1,1),vertex(d,n,0,1))
}

// ---- shaft
// Three walls between three slots. Where two pieces meet the edge is broken, so a
// joint runs round the shaft. The slots are open to the lift and glazed behind.
export const shaft=i=>fine=>build(b=>{
  const wall=new Mesh(),glass=new Mesh(),n=fine?18:7,rows=fine?6:i<5?3:2
  const heights=[0,.16,...count(rows-1).map(k=>(k+1)/rows*STEP),STEP-.16,STEP]
  const at=(y,inset)=>radius(i*STEP+y)-inset,ends=heights.length-1
  const ring=heights.map((y,k)=>({y,r:at(y,k&&k<ends?0:.13)}))
  const on=(r,a,y)=>[Math.sin(a)*r,y,Math.cos(a)*r]
  for(let s=0;s<3;s++){
    const middle=(s+1)*THIRD
    for(let k=0;k<ends;k++){
      const lo=ring[k],hi=ring[k+1],lean=(lo.r-hi.r)/(hi.y-lo.y)
      const corner=({r,y},u)=>{const half=THIRD/2-Math.asin(SLOT/r),a=middle+u*half,c=unit(Math.sin(a),lean,Math.cos(a));return vertex(on(r,a,y),c,a*r,y)}
      for(let j=0;j<n;j++){
        const u=j/n*2-1,v=(j+1)/n*2-1
        wall.quad(corner(lo,u),corner(lo,v),corner(hi,v),corner(hi,u))
      }
      // The cheeks of the slot and the glass at its back.
      const a=middle+THIRD/2,out=[Math.sin(a),0,Math.cos(a)],side=[Math.cos(a),0,-Math.sin(a)]
      const edge=({r,y},e,deep)=>{const d=Math.sqrt(r*r-SLOT*SLOT)-deep;return [out[0]*d+side[0]*e*SLOT,y,out[2]*d+side[2]*e*SLOT]}
      face(wall,edge(lo,-1,0),edge(lo,-1,DEPTH),edge(hi,-1,DEPTH),edge(hi,-1,0))
      face(wall,edge(lo,1,DEPTH),edge(lo,1,0),edge(hi,1,0),edge(hi,1,DEPTH))
      face(glass,edge(lo,-1,DEPTH-.02),edge(lo,1,DEPTH-.02),edge(hi,1,DEPTH-.02),edge(hi,-1,DEPTH-.02))
    }
    const a=middle+THIRD/2,levels=fine?8:4
    for(let k=0;k<levels;k++){
      const y=(k+.5)*STEP/levels,d=at(y,0)-DEPTH+.07,c=[Math.sin(a)*d,y,Math.cos(a)*d],w=[Math.cos(a)*SLOT,0,-Math.sin(a)*SLOT]
      b.add(F.DARK_STEEL,bar([c[0]-w[0],y,c[2]-w[2]],[c[0]+w[0],y,c[2]+w[2]],k%2?.1:.2,.16,{caps:false}))
    }
  }
  b.add(F.OWN,wall)
  b.add(F.WINDOW,glass)
})

// ---- fins: a tapering blade with broken edges, in lengths as it was cast
export const fin=fine=>build(b=>{
  const n=fine?24:9,m=new Mesh(),section=t=>{
    const y=FIN.high*t,z=FIN.out(t),e=.01,up=unit(0,FIN.high*2*e,FIN.out(Math.min(1,t+e))-FIN.out(Math.max(0,t-e))),across=[0,-up[2],up[1]]
    const d=FIN.deep(t)*.5,w=mix(.95,.62,t),c=.16
    return [[-w,-d+c],[-w,d-c],[-w+c,d],[w-c,d],[w,d-c],[w,-d+c],[w-c,-d],[-w+c,-d]].map(([x,o])=>[x,y+across[1]*o,z+across[2]*o])
  }
  const rings=count(n+1).map(i=>section(i/n))
  for(let i=0;i<n;i++)for(let k=0;k<8;k++){const j=(k+1)%8;face(m,rings[i][k],rings[i][j],rings[i+1][j],rings[i+1][k])}
  b.add(F.OWN,m)
  if(!fine)return
  // Sockets at the foot and a lamp that washes the blade with light.
  b.add(F.STONE,box(0,.3,21.4,2.9,.6,8,{bevel:.08}))
  for(const s of two)b.add(F.DARK_STEEL,box(s*1.9,.3,18.6,.5,.5,.5,{bevel:.05}))
})

// ---- pod
const CUP=count(13).map(i=>{const t=i/12;return [4.32+10.2*t**1.9,-5.5+6.1*t**.9]})
export const cup=fine=>build(b=>{
  b.add(F.OWN,turned([...CUP,...crisp([[14.66,.62],[14.66,.94],[13.6,.94]])],fine?64:28))
  b.add(F.GLOW,turned([[9.45,-1.79],[9.62,-1.72],[9.78,-1.6]],fine?64:28))
  if(!fine)return
  // Ribs on the underside, and the joints of its plates.
  for(let k=0;k<32;k++){
    const a=(k+.5)/32*TAU,p=([r,y],o)=>[Math.sin(a)*(r+o),y-o*.6,Math.cos(a)*(r+o)]
    for(let i=2;i<12;i++)b.add(F.OWN,bar(p(CUP[i],0),p(CUP[i+1],0),.13,.3,{caps:false}))
  }
  for(const i of [4,8])b.add(F.DARK_STEEL,turned([[CUP[i][0]+.03,CUP[i][1]-.05],[CUP[i][0]+.05,CUP[i][1]+.03]],64))
})
// A sector of the octagon: a profile of [radius, height], as wide as the octagon there.
const SIDE=Math.tan(TAU/16)
function sector(profile,wide=1){
  const m=new Mesh()
  for(let i=0;i<profile.length-1;i++){
    const [r0,y0]=profile[i],[r1,y1]=profile[i+1],w0=r0*SIDE*wide,w1=r1*SIDE*wide
    face(m,[-w0,y0,r0],[w0,y0,r0],[w1,y1,r1],[-w1,y1,r1])
  }
  return m
}
export const roof=fine=>build(b=>{
  const top=[[15.7,10.5],[15.7,10.74],[14.6,11.02],[12.4,11.38],[9.4,11.72],[5.2,11.98]]
  b.add(F.OWN,sector(top),sector([[5.2,10.16],[14.4,10.16],[15.2,10.3],[15.7,10.5]]))
  b.add(F.GLOW,sector([[13.72,10.14],[13.9,10.14]]))
  if(!fine)return
  for(let k=-5;k<=5;k++)for(let i=1;i<top.length-1;i++){
    const at=([r,y])=>[k/5.5*r*SIDE,y+.03,r]
    b.add(F.OWN,bar(at(top[i]),at(top[i+1]),.05,.09,{caps:false}))
  }
  b.add(F.DARK_STEEL,box(0,10.62,15.74,12.9,.05,.04))
  for(let k=-2;k<=2;k++)b.add(F.LAMP,turned([[0,0],[.13,0]],10).moved(k*1.9,10.13,11.4))
})
// The edge of the deck: a beam, brackets under the glass floor, posts with a rail.
export const deck=fine=>build(b=>{
  const R=16.78,half=R*SIDE
  b.add(F.OWN,box(0,1.5,R,2*half+.1,.42,.36,fine?{bevel:.05}:{}))
  b.add(F.STEEL,rod([-half,3.18,R],[half,3.18,R],.045,fine?10:5))
  const n=fine?9:5
  for(let i=0;i<n;i++){
    const x=(i/(n-1)-.5)*2*(half-.12)
    b.add(F.STEEL,box(x,2.44,R+.06,.05,1.5,.09))
  }
  for(let i=0;i<5;i++){
    const u=(i-2)/2*.92,x0=13.9*SIDE*u,x1=R*SIDE*u
    b.add(F.OWN,bar([x0,.72,13.9],[x1,1.36,R-.1],.16,.34,{caps:false}))
    if(fine)b.add(F.OWN,bar([x0,1.42,13.9],[x1,1.42,R-.1],.12,.1,{caps:false}))
  }
  if(!fine)return
  b.add(F.STEEL,rod([-half,2.2,R+.05],[half,2.2,R+.05],.018,6))
  for(let i=0;i<8;i++)b.add(F.LAMP,box((i-3.5)*1.6,1.27,R,.5,.03,.08))
})

// ---- mast, one metre high and wide, and the aerials round it
export const mast=fine=>build(b=>{
  b.add(F.OWN,turned([[.5,0],[.5,1]],fine?24:10))
  if(!fine)return
  for(const y of [0,.985])b.add(F.GALVANISED,turned(crisp([[.5,y],[.62,y],[.62,y+.015],[.5,y+.015]]),24))
  for(const s of two)b.add(F.GALVANISED,box(s*.13,.5,.6,.025,1,.03))
  for(let i=0;i<26;i++)b.add(F.GALVANISED,box(0,(i+.5)/26,.6,.26,.0022,.022))
})
export const panels=fine=>build(b=>{
  for(let k=0;k<4;k++){
    const c=build(p=>{
      for(const y of [-.86,.86]){
        p.add(F.OWN,box(0,y,1.42,.62,1.56,.2,fine?{bevel:.04}:{}))
        for(const e of two)p.add(F.GALVANISED,box(0,y+e*.5,1.1,.08,.08,.5))
        if(fine)for(let i=0;i<4;i++)p.add(F.GREY,box(0,y-.56+i*.37,1.53,.5,.03,.02))
      }
      if(fine)p.add(F.BLACK,rod([.12,-1.6,1.18],[.12,1.6,1.18],.025,5))
    })
    b.put(c,{yaw:k*TAU/4})
  }
  for(const y of [-1.36,1.36])b.add(F.GALVANISED,turned(crisp([[.98,y-.04],[1.06,y-.04],[1.06,y+.04],[.98,y+.04]]),fine?24:8))
})

// ---- the cabin of the lift, without its glass. The door is at +z, the rail at -z.
export const cabin=fine=>build(b=>{
  const W=2.5,D=2.3,H=2.7,O=F.DARK_STEEL,opt=fine?{bevel:.02}:{}
  b.add(O,box(0,-.12,0,W+.06,.16,D+.06,opt),box(0,H+.06,0,W+.1,.2,D+.1,opt))
  for(const x of two)for(const z of two)b.add(O,box(x*W/2,H/2,z*D/2,.1,H,.1,opt))
  b.add(F.WOOD,box(0,-.02,0,W-.1,.04,D-.1))
  b.add(F.LAMP,box(0,H-.06,0,1.5,.03,.09),box(0,H-.06,-.6,1.5,.03,.09))
  b.add(F.ALUMINIUM,box(.5,1.25,-D/2+.07,.34,1.5,.05,opt))
  // The shoes that run on the rails.
  for(const s of two)b.add(O,box(s*.62,H*.5,-D/2-.2,.16,2,.3,opt))
  if(!fine)return
  b.add(F.SCREEN,box(.5,1.74,-D/2+.1,.22,.16,.01))
  for(let i=0;i<4;i++)b.add(F.LAMP,turned([[0,0],[.022,0]],10).turned(0,Math.PI/2).moved(.5,1.5-i*.11,-D/2+.103))
  for(const s of two)b.add(F.STEEL,rod([s*(W/2-.1),1,-D/2+.12],[s*(W/2-.1),1,D/2-.3],.022,8),rod([s*(W/2-.1),1,-D/2+.12],[s*(W/2),1,-D/2+.12],.012,6),rod([s*(W/2-.1),1,D/2-.3],[s*W/2,1,D/2-.3],.012,6))
  b.add(F.STEEL,box(0,.01,D/2-.04,W-.2,.02,.08),box(0,H-.02,D/2-.04,W-.2,.06,.1))
  for(const s of two)for(const y of [.4,2.3]){
    const wheel=turned(crisp([[0,-.05],[.11,-.05],[.11,.05],[0,.05]]),14).turned(2,Math.PI/2)
    b.add(F.RUBBER,wheel.moved(s*.62-.12,y,-D/2-.36),wheel.moved(s*.62+.12,y,-D/2-.36))
  }
})
