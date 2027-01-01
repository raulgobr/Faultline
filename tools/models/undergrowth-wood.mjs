import {K,TAU,seeded,unit,mix,add,around,leaf,blade,stem,floret,up,carpet,sow,ribbon,rock} from './undergrowth-parts.mjs'
import {cushion} from './undergrowth-meadow.mjs'

// The floor of a spruce wood: blueberries, moss, twigs, cones and small herbs.
function blueberry(mesh,rng,dice,far){
  const n=far?3:6,high=.17+.13*rng()
  for(let i=0;i<n;i++){
    const o=around(rng()*TAU),lean=.05+.09*rng(),top=[o[0]*lean,high*(.75+.4*rng()),o[2]*lean]
    if(!far)stem(mesh,[o[0]*.01,-.02,o[2]*.01],top,.0022,.0012,K.DEEP+dice,.4,.15)
    const leaves=far?4:10
    for(let k=0;k<leaves;k++){
      const v=.28+.72*(k+.6)/leaves,a=k*2.39996+i,f=around(a),p=[top[0]*v,top[1]*v,top[2]*v],size=(far?.075:.029)*(.75+.5*rng())
      const q=add(p,f,(far?.035:.022)*(1.25-v)),color=(v>.86&&rng()<.55?K.YOUNG:v<.5?K.DEEP:K.LEAF)+dice
      leaf(mesh,q,unit(f[0],.35+.5*rng(),f[2]),unit(f[0]*.5+(rng()-.5)*.6,1,f[2]*.5+(rng()-.5)*.6),size,size*.62,color,mix(.34,1,v),{out:unit(f[0]*.45,1,f[2]*.45),fold:.14})
    }
  }
  return mesh
}
// Wood sorrel: three heart-shaped leaves on a thread, in little flocks.
function sorrel(mesh,rng,dice,far){
  const n=far?2:7
  for(let i=0;i<n;i++){
    const a=rng()*TAU,r=.075*Math.sqrt(rng()),p=[Math.sin(a)*r,.035+.035*rng(),Math.cos(a)*r]
    floret(mesh,p,unit((rng()-.5)*.5,1,(rng()-.5)*.5),far?.035:.021,3,K.YOUNG+dice,.8+.2*rng(),rng,{cup:-.22,wide:1.75,waist:.8})
  }
  return mesh
}
function twig(mesh,rng,dice,far){
  const o=around(rng()*TAU),long=.12+.34*rng()*rng(),side=[o[2],0,-o[0]],bend=(rng()-.5)*.25*long
  const a=add([0,.006,0],o,-long/2),b=add(add([0,.012+.02*rng(),0],side,bend),up,.004),c=add([0,.008+.03*rng(),0],o,long/2),r=.0022+.0045*rng()
  if(far){stem(mesh,a,c,r*1.4,r,K.TWIG+dice,.8,.6);return mesh}
  stem(mesh,a,b,r,r*.85,K.TWIG+dice,.8,.6)
  stem(mesh,b,c,r*.85,r*.4,K.TWIG+dice,.85,.7)
  if(long>.2)stem(mesh,b,add(add(b,side,.09*(rng()<.5?-1:1)),o,.06),r*.6,r*.25,K.TWIG+dice,.85,.7)
  return mesh
}
function cone(mesh,rng,dice,far){
  if(far)return mesh
  const o=around(rng()*TAU),long=.045+.045*rng(),r=.013+.005*rng(),rows=5,n=6,side=[o[2],0,-o[0]]
  for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
    const v=(j+.4)/rows,a=(i+(j&1)*.5)/n*TAU,k=r*Math.sin(Math.PI*(.12+.8*v)),out=add([side[0]*Math.cos(a),Math.sin(a),side[2]*Math.cos(a)],[0,0,0]),p=add(add([0,r*.8,0],o,(v-.5)*long),out,k)
    if(p[1]<.002)continue
    leaf(mesh,p,unit(...add(o,out,.75)),unit(...add(out,o,-.4)),.016,.017,K.LITTER+dice,.55+.4*Math.max(0,out[1]),{out,fold:-.1})
  }
  return mesh
}
function fallen(mesh,rng,dice,far){
  const face=unit((rng()-.5)*.8,1,(rng()-.5)*.8),k=far?1.6:1
  blade(mesh,[0,.004+.014*rng(),0],around(rng()*TAU,(rng()-.5)*.4),face,(.05+.035*rng())*k,(.026+.016*rng())*k,K.LITTER+dice,.6+.35*rng(),{rows:far?2:3,droop:.5*rng()-.1,fold:.18*rng()})
  return mesh
}
const wisp=(mesh,rng,dice,far)=>{
  const long=.14+.26*rng()
  return ribbon(mesh,rng,{high:long,lean:long*(.3+.8*rng()),out:rng()*TAU,half:far?.0062:.0021,color:K.WISP+dice,rows:far?1:3,open:[.15,.9]})
}
export function wood(){
  const rng=seeded(2203)
  return carpet('wood',[
    ...sow(rng,14,blueberry),
    ...sow(rng,46,wisp),...sow(rng,16,sorrel),
    ...sow(rng,6,cushion(.15,.05)),...sow(rng,24,twig),...sow(rng,6,cone),...sow(rng,44,fallen)
  ])
}
// ---- stones ----
// Scree and shingle. The largest ones have the lowest dice: they stay from afar.
const stone=(low,high,flat)=>(mesh,rng,dice,far)=>{
  const s=mix(high,low,Math.pow(dice,.42))*(.8+.4*rng()),size=[s*(.8+.5*rng()),s*flat*(.6+.5*rng()),s*(.8+.5*rng())]
  const m=rock(rng,size,{detail:far||s<.07?0:1,cuts:7,rough:0,deep:.66,color:K.STONE+dice}).turned(1,rng()*TAU)
  for(const v of m.v)v[7]=mix(.35,1,Math.min(1,Math.max(0,.5+v[1]/size[1]*.5)))
  return mesh.add(m.moved(0,size[1]*.34,0))
}
export function scree(){
  const rng=seeded(6301)
  return carpet('scree',[
    ...sow(rng,66,stone(.014,.135,.62)),
    ...sow(rng,40,(mesh,r,dice,far)=>{
      const long=.06+.12*r()
      return ribbon(mesh,r,{high:long,lean:long*(.3+.6*r()),out:r()*TAU,half:far?.005:.0018,color:K.WISP+dice,rows:far?1:2,open:[.15,1]})
    })
  ])
}
