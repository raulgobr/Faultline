import {K,TILE,TAU,seeded,unit,mix,add,around,leaf,blade,stem,floret,ball,up,carpet,sow,ribbon,plume,vertex} from './undergrowth-parts.mjs'

// A summer meadow: blades to the knee, grass in seed above them, and flowers.
const tufts=(rng,count,reach)=>{
  const list=Array.from({length:count},()=>[(rng()-.5)*TILE,(rng()-.5)*TILE,.6+.7*rng(),rng()*TAU])
  return {list,at:i=>{const [x,z]=list[i%count],a=rng()*TAU,r=reach*Math.sqrt(rng());return [x+Math.sin(a)*r,z+Math.cos(a)*r]}}
}
// The dense short grass below, a single triangle for each blade.
const turf=(mesh,rng,dice,far)=>{
  const long=.07+.14*rng(),out=rng()*TAU
  return ribbon(mesh,rng,{high:long,lean:long*(.2+.7*rng()),out,half:(far?.0135:.0054)*(.75+.5*rng()),color:(rng()<.13?K.DRY:K.BLADE)+dice,rows:1,open:[0,.72]})
}
const lawn=(high,wide)=>(mesh,rng,dice,far)=>{
  const long=high*(.45+.75*rng()*(.5+.5*rng())),lean=long*(.18+.75*rng()*rng()),out=rng()*TAU,dry=rng()<.11
  return ribbon(mesh,rng,{high:long,lean,out,half:(far?wide*2.7:wide)*(.75+.5*rng()),color:(dry?K.DRY:K.BLADE)+dice,rows:far?1:long>high*.62?3:2,open:[.06,1]})
}
const seedHead=(low,high)=>(mesh,rng,dice,far)=>{
  const tall=mix(low,high,rng()),out=rng()*TAU,o=around(out),lean=tall*(.05+.13*rng()),top=[o[0]*lean,tall,o[2]*lean]
  ribbon(mesh,rng,{high:tall,lean,out,half:far?.003:.0013,color:K.DRY+dice,rows:far?1:2,taper:.4,open:[.2,1]})
  const loose=rng()<.5
  if(far)leaf(mesh,add(top,up,-.09),unit(o[0]*.2,1,o[2]*.2),unit(o[2],.2,-o[0]),.15,.028,K.SEED+dice,1,{out:up})
  else plume(mesh,rng,add(top,up,-.10),unit(o[0]*.25,1,o[2]*.25),loose?.15:.11,loose?9:10,loose?.032:.022,K.SEED+dice,{wide:loose?.22:.42,spread:loose?.022:.004})
  return mesh
}
// ---- flowers ----
const stalk=(mesh,top,dice,far)=>ribbon(mesh,seeded(7),{high:top[1],lean:Math.hypot(top[0],top[2]),out:Math.atan2(top[0],top[2]),half:far?.0028:.0016,color:K.STEM+dice,rows:far?1:2,taper:.3,open:[.15,.9],bend:1.6,drop:0})
const nod=(rng,k=.35)=>unit((rng()-.5)*k,1,(rng()-.5)*k)
function daisy(mesh,rng,dice,far){
  const o=around(rng()*TAU),top=[o[0]*.06,.30+.22*rng(),o[2]*.06],r=.021+.007*rng(),face=nod(rng,.7)
  stalk(mesh,top,dice,far)
  if(far)return floret(mesh,top,face,r*1.35,4,K.WHITE+dice,1,rng,{cup:.05,wide:1.5}),mesh
  floret(mesh,top,face,r,11,K.WHITE+dice,1,rng,{cup:.12,wide:1.1,heart:.36})
  for(let i=0;i<3;i++)blade(mesh,[o[0]*.01,.05+.06*i,o[2]*.01],around(rng()*TAU,.6),up,.06,.012,K.STEM+dice,.55,{rows:2})
  return mesh
}
function buttercup(mesh,rng,dice,far){
  for(let i=0;i<(far?1:3);i++){
    const o=around(rng()*TAU),top=[o[0]*(.04+.07*rng()),.24+.20*rng(),o[2]*(.04+.07*rng())]
    stalk(mesh,top,dice,far)
    floret(mesh,top,nod(rng,.8),far?.024:.0135,far?4:5,K.YELLOW+dice,1,rng,{cup:.45,wide:1.3,heart:far?0:.25})
  }
  return mesh
}
// Yarrow and its kind: a flat plate of tiny flowers on many rays.
function umbel(mesh,rng,dice,far){
  const o=around(rng()*TAU),h=.42+.30*rng(),top=[o[0]*.05,h,o[2]*.05],r=.030+.022*rng()
  stalk(mesh,add(top,up,-.03),dice,far)
  if(far)return floret(mesh,top,nod(rng),r*1.2,5,K.WHITE+dice,.95,rng,{cup:.05,wide:1.5}),mesh
  for(let i=0;i<9;i++){
    const a=i*2.39996,q=around(a),k=Math.sqrt((i+.3)/9)*r,p=[top[0]+q[0]*k,h+.012*(1-k/r)+.006*rng(),top[2]+q[2]*k]
    if(i%2)mesh.v.push(...[add(top,up,-.035),add(p,up,-.002),add(p,q,.002)].map(c=>vertex(c,up,K.STEM+dice,.6)))
    floret(mesh,p,nod(rng,.3),.0125,5,K.WHITE+dice,.86+.14*rng(),rng,{cup:.15,wide:1.6})
  }
  for(let i=0;i<4;i++)blade(mesh,[top[0]*.3,.08+.07*i,top[2]*.3],around(rng()*TAU,.7),up,.085-.01*i,.016,K.STEM+dice,.5,{rows:2,droop:.5})
  return mesh
}
function bellflower(mesh,rng,dice,far){
  const o=around(rng()*TAU),h=.30+.24*rng(),lean=.05+.05*rng(),kind=K.BLUE+dice
  stalk(mesh,[o[0]*lean,h,o[2]*lean],dice,far)
  for(let i=0;i<(far?1:4);i++){
    const v=1-.17*i,q=around(rng()*TAU),p=add([o[0]*lean*v*v,h*v,o[2]*lean*v*v],q,.012*i),dir=unit(q[0]*.8,i?.1:.9,q[2]*.8)
    if(far){floret(mesh,p,up,.024,4,kind,1,rng,{cup:.3,wide:1.4});break}
    for(let k=0;k<5;k++){const f=around(k/5*TAU+i);leaf(mesh,p,unit(...add(dir,f,.38)),unit(...add(f,dir,-.3)),.027,.015,kind,.95,{fold:-.15,droop:-.1})}
  }
  return mesh
}
// Knapweed and clover: a round head of narrow petals.
function thistle(mesh,rng,dice,far){
  const o=around(rng()*TAU),h=.26+.30*rng(),top=[o[0]*.05,h,o[2]*.05]
  stalk(mesh,top,dice,far)
  if(far)return floret(mesh,add(top,up,.012),up,.022,5,K.ROSE+dice,1,rng,{cup:.5,wide:1.4}),mesh
  mesh.add(ball(top,.0085,1.1,K.STEM+dice,.6,5,3))
  for(let i=0;i<15;i++){const f=around(i*2.39996,.35+1.1*((i*.618)%1));leaf(mesh,add(top,up,.004),unit(...f),unit(f[0],-.2,f[2]),.021,.0062,K.ROSE+dice,.95,{fold:.05})}
  for(let i=0;i<3;i++)blade(mesh,[top[0]*.3,.05+.07*i,top[2]*.3],around(rng()*TAU,.8),up,.075,.013,K.STEM+dice,.5,{rows:2})
  return mesh
}
// Broad leaves close to the ground: plantain, dock and dandelion.
function rosette(mesh,rng,dice,far){
  if(far)return mesh
  const n=6+Math.floor(rng()*3)
  for(let i=0;i<n;i++)blade(mesh,[0,0,0],around(i/n*TAU+rng()*.6,.45+.5*rng()),up,.10+.07*rng(),.026+.012*rng(),K.LEAF+dice,.62+.2*rng(),{rows:3,droop:.7})
  return mesh
}
export function meadow(){
  const rng=seeded(4711),t=tufts(rng,46,.085),place={place:t.at}
  return carpet('meadow',[
    ...sow(rng,640,turf),
    ...sow(rng,290,lawn(.54,.0036),place),
    ...sow(rng,26,seedHead(.44,.84)),
    ...sow(rng,14,rosette),
    ...sow(rng,4,daisy),...sow(rng,3,buttercup),...sow(rng,3,umbel),...sow(rng,3,bellflower),...sow(rng,3,thistle)
  ])
}
// Heather with its flower spikes, and wiry grass between.
function heather(mesh,rng,dice,far){
  const n=far?5:13,wide=.10+.05*rng()
  for(let i=0;i<n;i++){
    const a=i*2.39996,h=Math.sqrt((i+.5)/n),o=around(a),high=(.21+.15*rng())*(1-.28*h),foot=[o[0]*wide*h*.25,-.01,o[2]*wide*h*.25],top=[o[0]*wide*h*1.45,high,o[2]*wide*h*1.45]
    const at=v=>[mix(foot[0],top[0],v),mix(foot[1],top[1],v),mix(foot[2],top[2],v)],dir=unit(top[0]-foot[0],top[1]-foot[1],top[2]-foot[2])
    if(far){
      leaf(mesh,at(.1),dir,unit(o[0],.4,o[2]),high*.6,.05,K.DEEP+dice,.5,{out:unit(o[0]*.4,1,o[2]*.4)})
      leaf(mesh,at(.5),dir,unit(o[0],.4,o[2]),high*.62,.042,K.HEATHER+dice,1,{out:unit(o[0]*.4,1,o[2]*.4)})
      continue
    }
    for(let k=0;k<3;k++){const f=around(a+k*1.9);leaf(mesh,at(.16+.17*k),unit(...add(dir,f,.45)),unit(f[0],.5,f[2]),.055,.015,(k%2?K.LEAF:K.DEEP)+dice,.3+.12*k,{out:unit(f[0]*.5,1,f[2]*.5)})}
    for(let k=0;k<6;k++){const f=around(a+k*2.4);leaf(mesh,at(.58+.075*k),unit(...add(dir,f,.6)),unit(f[0],.4,f[2]),.021,.013,K.HEATHER+dice,.72+.055*k,{out:unit(f[0]*.6,1,f[2]*.6)})}
  }
  return mesh
}
export function heath(){
  const rng=seeded(8123)
  return carpet('heath',[
    ...sow(rng,13,heather),
    ...sow(rng,110,(mesh,r,dice,far)=>{
      const long=.16+.2*r()
      return ribbon(mesh,r,{high:long,lean:long*(.2+.6*r()),out:r()*TAU,half:far?.006:.0017,color:(r()<.55?K.DRY:K.WISP)+dice,rows:far?1:2,open:[.1,1]})
    }),
    ...sow(rng,4,cushion(.09,.035)),
    ...sow(rng,3,(mesh,r,dice,far)=>bellflower(mesh,r,dice,far))
  ])
}
// Moss: a crowd of low humps that run into each other, `wide` metres across.
export function cushion(wide,high){
  return (mesh,rng,dice,far)=>{
    const humps=far?2:7
    for(let k=0;k<humps;k++){
      const b=k*2.39996+rng(),away=wide*.75*Math.sqrt(k/humps),x=Math.sin(b)*away,z=Math.cos(b)*away
      const r=wide*(far?.7:.30+.22*rng())*(1-.35*k/humps),h=high*(.6+.6*rng())*(1-.4*k/humps),n=far?5:7,m=far?1:2,turn=rng()*TAU
      const at=(i,j)=>{
        const a=i/n*TAU+turn,v=j/m,q=(1-v*v)*(1+.16*Math.sin(2*a+k)),o=[Math.sin(a),Math.cos(a)]
        return vertex([x+o[0]*q*r,h*v*(2-v)-.008,z+o[1]*q*r],unit(o[0]*(1.1-v),.25+v,o[1]*(1.1-v)),K.MOSS+dice,.12+.60*v+.25*rng()*v)
      }
      const rings=Array.from({length:m+1},(_,j)=>Array.from({length:n},(_,i)=>at(i,j)))
      for(let i=0;i<n;i++)for(let j=0;j<m;j++)mesh.quad(rings[j][i],rings[j][(i+1)%n],rings[j+1][(i+1)%n],rings[j+1][i])
    }
    return mesh
  }
}
