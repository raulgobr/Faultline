import {K,TILE,TAU,seeded,unit,mix,add,around,leaf,blade,stem,floret,ball,up,carpet,sow,ribbon,plume,vertex} from './undergrowth-parts.mjs'

// What the farms grow. A tile holds whole rows along z, so that the rows of the
// next one go on where it ends.
const rows=(rng,across,along,loose)=>i=>[((i%across+.5)/across-.5)*TILE+(rng()-.5)*loose,((Math.floor(i/across)+rng())/along-.5)*TILE]

// Ripe wheat. The ear hangs over a little; its awns catch the light.
function wheat(mesh,rng,dice,far){
  const high=.70+.17*rng(),out=.6+(rng()-.5)*2.4,o=around(out),lean=.05+.10*rng(),top=[o[0]*lean,high,o[2]*lean]
  ribbon(mesh,rng,{high,lean,out,half:far?.0072:.0025,color:K.DRY+dice,rows:far?1:2,taper:.35,open:[.04,.8]})
  const dir=unit(o[0]*(.35+.8*rng()),1,o[2]*(.35+.8*rng())),long=.082+.022*rng()
  if(far){
    for(const a of [0,TAU/4])leaf(mesh,add(top,up,-.012),dir,around(out+a),long*1.55,.032,K.EAR+dice,1,{out:unit(o[0]*.5,1,o[2]*.5)})
    return mesh
  }
  // The ear: four rows of grains, drawn as a slim body with notches.
  const n=4,m=3,side=around(out+TAU/4),deep=unit(...[dir[1]*side[2]-dir[2]*side[1],dir[2]*side[0]-dir[0]*side[2],dir[0]*side[1]-dir[1]*side[0]])
  const at=(i,j)=>{
    const a=(i+(j&1)*.5)/n*TAU,v=j/m,r=.0082*(j===m?.12:Math.sin(Math.PI*(.2+.7*v)))*(j&1?1.12:.88),q=add([side[0]*Math.cos(a),side[1]*Math.cos(a),side[2]*Math.cos(a)],deep,Math.sin(a))
    return vertex(add(add(top,dir,long*v),q,r),unit(...add(q,up,.5)),K.EAR+dice,.62+.38*v)
  }
  for(let j=0;j<m;j++)for(let i=0;i<n;i++)mesh.quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1))
  for(let i=0;i<4;i++){
    const f=around(i*2.39996+out),p=add(top,dir,long*(.25+.14*i)),tip=add(add(p,dir,.075),f,.026)
    mesh.v.push(vertex(add(p,f,.004),unit(f[0],.8,f[2]),K.EAR+dice,.85),vertex(add(add(p,f,.004),dir,.007),unit(f[0],.8,f[2]),K.EAR+dice,.85),vertex(tip,unit(f[0],.8,f[2]),K.EAR+dice,1))
  }
  // A dry leaf hangs from every stalk. They hide the ground between the rows.
  {const v=.30+.45*rng(),a=rng()*TAU;blade(mesh,[top[0]*v*v,high*v,top[2]*v*v],around(a,.9),up,.17+.10*rng(),.0145,K.DRY+dice,.5,{rows:2,droop:1.1,shape:t=>1-t*.8})}
  return mesh
}
export function wheatTiles(){
  const rng=seeded(3301)
  return carpet('wheat',[
    ...sow(rng,176,wheat,{place:rows(rng,8,22,.05)}),
    ...sow(rng,1,(mesh,r,dice,far)=>{
      // A cornflower or a poppy now and then.
      const top=[.02,.62+.1*r(),.02],kind=(r()<.5?K.BLUE:K.ROSE)+dice
      ribbon(mesh,r,{high:top[1],lean:.03,out:.8,half:far?.003:.0014,color:K.STEM+dice,rows:1,taper:.3})
      return floret(mesh,top,unit(.1,1,.1),far?.032:.026,far?4:8,kind,1,r,{cup:.4,wide:1.4}),mesh
    })
  ])
}
// Maize, taller than a man: eight arching leaves, a cob and a tassel.
function maize(mesh,rng,dice,far){
  const high=1.75+.35*rng(),turn=rng()*TAU,leaves=far?5:9
  stem(mesh,[0,-.03,0],[0,high,0],far?.02:.0135,.006,K.MAIZE+dice,.8,.06)
  for(let i=0;i<leaves;i++){
    const v=(i+.6)/leaves,a=turn+(i&1?Math.PI:0)+(rng()-.5)*.9,o=around(a,1.15+.9*v),long=(.52+.25*Math.sin(Math.PI*v))*(far?1.05:1)
    blade(mesh,[0,high*(.10+.80*v),0],unit(...o),unit(-o[0]*.5,1,-o[2]*.5),long,(far?.105:.072)*(1.05-.35*v),K.MAIZE+dice,mix(.22,1,v),{rows:far?3:6,droop:1.0+.35*rng(),fold:.16,shape:t=>Math.min(1,.55+2.2*t)*(1-Math.pow(t,3)*.96)})
  }
  if(far){leaf(mesh,[0,high-.05,0],up,around(turn),.34,.10,K.PLUME+dice,1,{out:up});return mesh}
  const c=around(turn+1),cob=[c[0]*.035,high*.52,c[2]*.035]
  for(let i=0;i<4;i++){const f=around(turn+1+i*TAU/4);leaf(mesh,add(cob,f,.012),unit(c[0]*.35,1,c[2]*.35),f,.22,.055,K.MAIZE+dice,i?.7:.9,{fold:.3,droop:.05})}
  for(let i=0;i<4;i++){const f=around(rng()*TAU);leaf(mesh,add(cob,up,.20),unit(f[0],.6,f[2]),up,.07,.008,K.PLUME+dice,.9)}
  for(let i=0;i<7;i++){const f=around(i*2.39996);ribbon(mesh,rng,{x:0,z:0,from:high-.04,high:high+.24+.06*rng(),lean:i?.05+.09*rng():.01,out:Math.atan2(f[0],f[2]),half:.0055,color:K.PLUME+dice,rows:2,taper:.6,open:[.9,1],drop:0})}
  return mesh
}
export function maizeTiles(){
  const rng=seeded(5119)
  return carpet('maize',sow(rng,12,maize,{place:rows(rng,2,6,.05)}))
}
// Sunflowers in bloom. All of them look to the south-east, as they do.
const EAST=unit(.62,.18,.70)
function sunflower(mesh,rng,dice,far){
  const high=1.42+.34*rng(),turn=rng()*TAU,face=unit(EAST[0]+(rng()-.5)*.35,EAST[1]-.1+.3*rng(),EAST[2]+(rng()-.5)*.35),r=.115+.03*rng(),back=[-face[0]*.05,0,-face[2]*.05]
  const neck=[back[0]*.8,high-.10,back[2]*.8],head=[face[0]*.045,high,face[2]*.045]
  stem(mesh,[0,-.03,0],neck,far?.02:.0145,.0095,K.MAIZE+dice,.7,.06)
  stem(mesh,neck,head,.0095,.011,K.MAIZE+dice,.8,.7)
  const leaves=far?5:10
  for(let i=0;i<leaves;i++){
    const v=(i+.5)/leaves,o=around(turn+i*2.39996,.5),size=(.27-.14*v)*(far?1.15:1)
    blade(mesh,[o[0]*.01,high*(.16+.70*v),o[2]*.01],unit(...o),unit(-o[0]*.25,1,-o[2]*.25),size,size*.86,K.LEAF+dice,mix(.3,.95,v),{rows:far?2:4,droop:.62,fold:.12,shape:t=>Math.sin(Math.PI*Math.pow(t,.62))})
  }
  const [side,over]=frameOf(face),at=(a,k,h)=>add(add(add(head,side,Math.cos(a)*k),over,Math.sin(a)*k),face,h),n=far?7:12
  for(let i=0;i<n;i++){
    const a=i/n*TAU,b=(i+1)/n*TAU
    mesh.v.push(vertex(at(0,0,.018),face,K.COB+dice,.55),vertex(at(a,r*.62,.006),face,K.COB+dice,.95),vertex(at(b,r*.62,.006),face,K.COB+dice,.95))
    mesh.v.push(vertex(at(0,0,-.03),face.map(x=>-x),K.LEAF+dice,.7),vertex(at(b,r*.66,-.004),face.map(x=>-x),K.LEAF+dice,.8),vertex(at(a,r*.66,-.004),face.map(x=>-x),K.LEAF+dice,.8))
  }
  const petals=far?9:22
  for(let i=0;i<petals;i++){
    const a=(i+.3*rng())/petals*TAU,out=unit(...[0,1,2].map(k=>side[k]*Math.cos(a)+over[k]*Math.sin(a)+face[k]*(.12+.35*rng())))
    leaf(mesh,at(a,r*.52,.002),out,face,r*(far?.95:.80+.15*rng()),far?.085:.036,K.SUN+dice,.95,{fold:.08,droop:.1,out:face,own:.3})
  }
  return mesh
}
const frameOf=n=>{const s=unit(n[2],0,-n[0]);return [s,[n[1]*s[2]-n[2]*s[1],n[2]*s[0]-n[0]*s[2],n[0]*s[1]-n[1]*s[0]]]}
export function sunflowerTiles(){
  const rng=seeded(7717)
  return carpet('sunflower',sow(rng,6,sunflower,{place:rows(rng,2,3,.06)}))
}
// White cabbage: outer leaves that lie open and a closed head.
function cabbage(mesh,rng,dice,far){
  const turn=rng()*TAU,k=.9+.35*rng(),n=far?7:15
  for(let i=0;i<n;i++){
    const v=i/n,o=around(turn+i*2.39996),rise=mix(.25,2.6,v*v)
    blade(mesh,add([0,.02+.04*v,0],o,.05*(1-v)),unit(o[0],rise,o[2]),unit(-o[0],.9,-o[2]),mix(.27,.12,v)*k,mix(.235,.15,v)*k,K.CABBAGE+dice,mix(1,.6,v),{rows:far?2:3,droop:mix(.42,-.5,v),fold:.16,out:unit(o[0]*.5,1,o[2]*.5),shape:t=>Math.min(1,.45+1.6*t)*(1-Math.pow(t,5)*.72)})
  }
  mesh.add(ball([0,.12*k,0],.085*k,.92,K.CABBAGE+dice,.95,far?6:9,far?3:6))
  return mesh
}
export function cabbageTiles(){
  const rng=seeded(9041)
  return carpet('cabbage',sow(rng,6,cabbage,{place:rows(rng,2,3,.04)}))
}
// Reeds at the edge of the lake, with brown plumes, and bulrushes among them.
function reed(mesh,rng,dice,far){
  const high=1.55+.75*rng(),out=.4+(rng()-.5)*1.6,lean=.10+.22*rng(),o=around(out),top=[o[0]*lean,high,o[2]*lean]
  ribbon(mesh,rng,{from:-.4,high,lean,out,half:far?.008:.0042,color:K.REED+dice,rows:far?1:3,taper:.5,open:[.1,.95]})
  for(let i=0;i<(far?2:4);i++){
    const v=.25+.17*i+.1*rng(),a=out+(rng()-.5)*2.6
    blade(mesh,[top[0]*v*v,high*v,top[2]*v*v],around(a,1.5+rng()),around(a,.6),.40+.25*rng(),far?.036:.021,K.REED+dice,.35+.5*v,{rows:far?2:4,droop:.75,shape:t=>Math.min(1,.5+2*t)*(1-t*.96)})
  }
  if(rng()<.34)stem(mesh,add(top,up,-.02),add(top,unit(o[0]*.2,1,o[2]*.2),.17),.013,.012,K.BARK+dice,.9,.8)
  else if(far)leaf(mesh,add(top,up,-.05),unit(o[0]*.7,1,o[2]*.7),around(out+1),.30,.075,K.PLUME+dice,1,{out:up,droop:.3})
  else plume(mesh,rng,add(top,up,-.06),unit(o[0]*.7,1,o[2]*.7),.21,14,.075,K.PLUME+dice,{wide:.20,spread:.008})
  return mesh
}
export function reedTiles(){
  const rng=seeded(1187)
  return carpet('reed',sow(rng,34,reed))
}
