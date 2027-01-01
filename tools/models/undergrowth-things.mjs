import {FINISH as F} from '../../src/game/finishes.js'
import {BOXES} from '../../src/game/country-cover-kinds.js'
import {K,TAU,seeded,Mesh,unit,mix,add,around,any,leaf,blade,stem,floret,ball,up,vertex,rock} from './undergrowth-parts.mjs'

// Single things: ferns and shrubs, rocks, fallen trunks and what else lies about.
// Green ones wear the colours of K, wood and stone the shared finishes.
const thing=(name,parts,{shade=false,open=true}={})=>{
  const [w,h,d,below]=BOXES[name]
  return {name,box:{p:[0,h/2-below,0],s:[w,h,d]},parts:parts.v?[[F.OWN,parts]]:parts,shade,open}
}

// A shuttlecock of fronds. Every frond is a midrib with pairs of leaflets that
// grow shorter towards the tip.
function fern(rng){
  const mesh=new Mesh(),n=9
  for(let i=0;i<n;i++){
    const a=i/n*TAU+rng()*.4,o=around(a),side=[o[2],0,-o[0]],long=.62+.24*rng(),rise=.50+.2*rng(),dice=.1+.8*rng()
    const at=v=>add(add([0,0,0],o,.04+long*(v-.12*v*v)),up,rise*(1.55*v-1.28*v*v))
    const pairs=9
    let last=null
    for(let k=0;k<=5;k++){
      const v=k/5,p=at(v),w=.0045*(1-v*.8),row=[-1,1].map(s=>vertex(add(p,side,w*s),unit(-o[0]*.4,1,-o[2]*.4),K.STEM+dice,.3+.5*v))
      if(last)mesh.v.push(last[0],last[1],row[1],last[0],row[1],row[0])
      last=row
    }
    for(let k=0;k<pairs;k++){
      const v=.16+.80*k/(pairs-1),p=at(v),q=at(v+.03),dir=unit(q[0]-p[0],q[1]-p[1],q[2]-p[2]),size=(.205*Math.sin(Math.PI*Math.min(1,.16+.80*v))+.02)*(1-.3*v)
      for(const s of [-1,1]){
        const way=unit(side[0]*s+dir[0]*.42,dir[1]*.42-.18,side[2]*s+dir[2]*.42),face=unit(-o[0]*.35,1,-o[2]*.35)
        leaf(mesh,p,way,face,size,.052*(1.15-.55*v),K.FERN+dice,mix(.45,1,v),{out:unit(o[0]*.35,1,o[2]*.35),fold:.10,droop:.16,own:.6})
      }
    }
  }
  return mesh
}
// Juniper: a dense upright bush of short needles, blue-green.
function juniper(rng){
  const mesh=new Mesh(),n=26
  mesh.add(ball([0,.42,0],.30,1.5,K.DEEP+.5,.08,7,5))
  for(let i=0;i<n;i++){
    const h=(i+.5)/n,a=i*2.39996,o=around(a),r=.42*Math.pow(Math.sin(Math.PI*(.16+.72*h)),.8),foot=[o[0]*r*.45,.06+h*.95,o[2]*r*.45],tip=[o[0]*r*1.15,.30+h*1.12+.10*rng(),o[2]*r*1.15]
    for(let k=0;k<12;k++){
      const v=(k+.4)/12,f=any(rng,.35),p=[mix(foot[0],tip[0],v),mix(foot[1],tip[1],v),mix(foot[2],tip[2],v)]
      leaf(mesh,add(p,f,.02),unit(...add(add(f,o,.7),up,.9)),unit(...add(f,o,.6)),.135*(1.15-v*.5),.042,(k>10&&rng()<.5?K.YOUNG:k<5?K.DEEP:K.LEAF)+rng()*.9,mix(.28,1,v),{out:unit(o[0],.55,o[2]),own:.35})
    }
  }
  return mesh
}
// A round-leaved shrub of the edge of the wood: hazel, dogwood, sloe.
function shrub(rng){
  const mesh=new Mesh()
  for(let i=0;i<8;i++){
    const o=around(rng()*TAU),r=.25+.42*rng(),high=.75+.65*rng(),mid=[o[0]*r*.45,high*.55,o[2]*r*.45],top=[o[0]*r,high,o[2]*r]
    stem(mesh,[o[0]*.05,-.03,o[2]*.05],mid,.012,.008,K.TWIG+.3,.4,.2);stem(mesh,mid,top,.008,.003,K.TWIG+.5,.7,.4)
    for(let k=0;k<26;k++){
      const v=.24+.8*rng(),f=any(rng,.25),p=v<.55?[mid[0]*v/.55,mid[1]*v/.55,mid[2]*v/.55]:[mix(mid[0],top[0],(v-.55)/.45),mix(mid[1],top[1],(v-.55)/.45),mix(mid[2],top[2],(v-.55)/.45)]
      const q=add(p,f,.09+.13*rng()),depth=Math.min(1,Math.hypot(q[0],q[2])/.62)
      blade(mesh,q,unit(...add(f,o,.4)),unit(f[0]*.5,1,f[2]*.5),.085+.05*rng(),.058+.03*rng(),(rng()<.2?K.YOUNG:depth<.45?K.DEEP:K.LEAF)+rng()*.9,mix(.32,1,Math.min(1,depth*.6+q[1]*.45)),{rows:2,droop:.35,fold:.12,out:unit(q[0]*1.2,.9,q[2]*1.2),own:.5})
    }
  }
  return mesh
}
// ---- mushrooms: a ring of red caps with white warts, and brown ones beside it ----
function cap(mesh,p,r,high,kind,rng,warts){
  const n=10,rows=3,lean=unit((rng()-.5)*.3,1,(rng()-.5)*.3)
  const at=(i,j)=>{
    const a=i/n*TAU,v=j/rows,k=Math.sin(v*TAU/4),q=[p[0]+Math.sin(a)*r*k+lean[0]*high*.2,p[1]+high*Math.cos(v*TAU/4)-r*.05,p[2]+Math.cos(a)*r*k+lean[2]*high*.2]
    return vertex(q,unit(Math.sin(a)*k,.25+Math.cos(v*TAU/4),Math.cos(a)*k),kind,mix(1,.82,v))
  }
  for(let i=0;i<n;i++)for(let j=0;j<rows;j++)mesh.quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1))
  // Gills below: a pale ring that runs in to the stalk.
  for(let i=0;i<n;i++){
    const a=i/n*TAU,b=(i+1)/n*TAU,rim=t=>vertex([p[0]+Math.sin(t)*r+lean[0]*high*.2,p[1]-r*.05,p[2]+Math.cos(t)*r+lean[2]*high*.2],[0,-1,0],K.CUT+.9,.5),mid=vertex([p[0],p[1]+r*.12,p[2]],[0,-1,0],K.CUT+.9,.2)
    mesh.v.push(mid,rim(b),rim(a))
  }
  for(let i=0;i<warts;i++){
    const a=i*2.39996,v=Math.sqrt((i+.5)/warts)*.92,k=Math.sin(v*TAU/4),q=[p[0]+Math.sin(a)*r*k,p[1]+high*Math.cos(v*TAU/4)-r*.03,p[2]+Math.cos(a)*r*k]
    floret(mesh,q,unit(Math.sin(a)*k,.3+Math.cos(v*TAU/4),Math.cos(a)*k),r*.13,3,K.CUT+.95,1,rng,{cup:-.2,wide:1.9})
  }
}
function mushrooms(rng,red){
  const mesh=new Mesh(),n=red?5:6
  for(let i=0;i<n;i++){
    const a=i*2.39996+rng(),r=.05+.17*Math.sqrt((i+.2)/n),x=Math.sin(a)*r,z=Math.cos(a)*r,size=(red?.052:.045)*(.55+.7*rng()),h=size*(red?1.9:1.35)
    stem(mesh,[x,-.02,z],[x,h,z],size*(red?.20:.36),size*(red?.17:.27),K.CUT+.9,.8,.4)
    if(red)floret(mesh,[x,h*.72,z],[0,-1,0],size*.42,7,K.CUT+.92,.7,rng,{cup:.3,wide:1.6})
    cap(mesh,[x,h,z],size,size*(red?.62:.72),K.CAP+(red?.2:.8),rng,red?8:0)
  }
  return mesh
}
// ---- wood ----
// A trunk along x, from thick to thin, with knots, stubs and broken ends. The
// longer axis of its texture runs along it, which is how the grain of BARK goes.
function trunk(rng,{long=5,r0=.21,r1=.13,stubs=7,sag=0,n=11,rows=12,broken=[true,true],bark=F.BARK,core=F.WOOD_TINT}={}){
  const mesh=new Mesh(),cut=new Mesh(),wob=Array.from({length:4},()=>[1+Math.floor(rng()*4),rng()*TAU,rng()*TAU]),mid=v=>[(v-.5)*long,sag*Math.sin(v*Math.PI),.05*Math.sin(v*5+wob[0][1])]
  const radius=(v,a)=>mix(r0,r1,v)*(1+wob.reduce((s,[k,p,q])=>s+.035*Math.sin(k*a+p+v*3+q),0))
  const at=(i,j)=>{const a=i/n*TAU,v=j/rows,r=radius(v,a),c=mid(v);return vertex([c[0],c[1]+Math.sin(a)*r,c[2]+Math.cos(a)*r],unit(0,Math.sin(a),Math.cos(a)),i/n,v)}
  for(let j=0;j<rows;j++)for(let i=0;i<n;i++)mesh.quad(at(i,j),at(i,j+1),at(i+1,j+1),at(i+1,j))
  // Torn ends: splinters of pale wood round a hollow.
  for(const s of [0,1]){
    const c=mid(s),way=s?1:-1,face=[way,0,0]
    for(let i=0;i<n;i++){
      const a=i/n*TAU,b=(i+1)/n*TAU,jag=broken[s]?(.03+.16*rng())*way:0,r=radius(s,(a+b)/2)
      const p=(t,k,x)=>[c[0]+x,c[1]+Math.sin(t)*r*k,c[2]+Math.cos(t)*r*k],side=t=>unit(way*.3,Math.sin(t),Math.cos(t))
      cut.tri(vertex(p(a,1,0),face,0,0),vertex(p(b,1,0),face,.2,0),vertex([c[0]-way*.05,c[1],c[2]],face,.1,1))
      if(broken[s])cut.tri(vertex(p(a,.98,0),side(a),0,0),vertex(p(b,.98,0),side(b),.2,0),vertex(p((a+b)/2,.86,jag),side(a),.1,1))
    }
  }
  for(let i=0;i<stubs;i++){
    const v=.12+.8*(i+rng()*.6)/stubs,a=(i*2.39996+.4)%TAU,c=mid(v),r=radius(v,a),d=[.25+.3*rng(),Math.sin(a),Math.cos(a)],l=.08+.34*rng()*rng(),foot=[c[0],c[1]+Math.sin(a)*r*.85,c[2]+Math.cos(a)*r*.85]
    if(foot[1]<c[1]-r0*.5)continue
    stem(mesh,foot,add(foot,unit(...d),r*.2+l),.028+.012*rng(),.014,.5,1,0)
  }
  // The core is grey like all wood that has lain in the rain for years.
  return [[bark,mesh],[core,cut]]
}
function stump(rng){
  const mesh=new Mesh(),cut=new Mesh(),fungus=new Mesh(),n=16,rows=6,high=.42,wob=Array.from({length:3},()=>rng()*TAU)
  const radius=(a,v)=>(.20+.17*Math.pow(1-v,3))*(1+(1-v)*.22*Math.cos(5*a+wob[0])+.04*Math.sin(3*a+wob[1]))
  const rim=a=>high+.05*Math.sin(a+wob[2])+.03*Math.sin(3*a)
  const at=(i,j)=>{const a=i/n*TAU,v=j/rows,r=radius(a,v);return vertex([Math.sin(a)*r,mix(-.12,rim(a),v),Math.cos(a)*r],unit(Math.sin(a),.35*(1-v),Math.cos(a)),i/n*4,v)}
  for(let i=0;i<n;i++){
    for(let j=0;j<rows;j++)mesh.quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1))
    const a=i/n*TAU,b=(i+1)/n*TAU,top=t=>vertex([Math.sin(t)*radius(t,1),rim(t),Math.cos(t)*radius(t,1)],up,Math.sin(t)*.2,Math.cos(t)*.2)
    cut.tri(vertex([0,high,0],up,0,0),top(a),top(b))
  }
  // Roots run out and a bracket fungus sits at the side.
  for(let i=0;i<5;i++){const o=around(i/5*TAU-wob[0]*.2+.3*rng());stem(mesh,[o[0]*.24,.10,o[2]*.24],[o[0]*(.40+.14*rng()),-.06,o[2]*(.40+.14*rng())],.07,.02,.5,1,0)}
  for(let i=0;i<3;i++){
    const o=around(1.2+i*.35),y=.13+.09*i,r=.075-.012*i,side=[o[2],0,-o[0]],p=t=>vertex(add(add([o[0]*.235,y,o[2]*.235],o,Math.cos(t)*r),side,Math.sin(t)*r),up,0,1)
    for(let k=0;k<5;k++)fungus.tri(vertex([o[0]*.22,y+.03,o[2]*.22],up,0,1),p((k/5-.5)*3.4),p(((k+1)/5-.5)*3.4))
  }
  return [[F.BARK,mesh],[F.WOOD,cut],[F.SAND,fungus]]
}
// A round bale of straw, lying on its side along x. It was rolled up, so the
// stalks run around it, and at its ends as well.
function bale(rng){
  const mesh=new Mesh(),n=26,r=.72,long=1.22,rows=5,middle=r*.97
  const at=(i,j)=>{const a=i/n*TAU,v=j/rows,k=r*(1-.035*Math.pow(Math.abs(2*v-1),6))*(1+.008*Math.sin(a*9+j));return vertex([(v-.5)*long,middle+Math.sin(a)*k,Math.cos(a)*k],unit(.25*Math.pow(2*v-1,5),Math.sin(a),Math.cos(a)),i/n,v)}
  for(let j=0;j<rows;j++)for(let i=0;i<n;i++)mesh.quad(at(i,j),at(i,j+1),at(i+1,j+1),at(i+1,j))
  for(const s of [-1,1])for(let i=0;i<n;i++)for(let j=0;j<3;j++){
    const p=(m,k)=>{const t=m/n*TAU;return vertex([s*(long/2+.012*Math.sin(k*9+t)-.05*(1-k)),middle+Math.sin(t)*r*k*.99,Math.cos(t)*r*k*.99],unit(s,.15*Math.sin(t*3+k*20),.15*Math.cos(t*5+k*13)),m/n,k)}
    mesh.quad(p(i,j/3),p(i+1,j/3),p(i+1,(j+1)/3),p(i,(j+1)/3))
  }
  for(let i=0;i<100;i++){
    const a=rng()*TAU,o=[0,Math.sin(a),Math.cos(a)],p=add([(rng()-.5)*long,middle,0],o,r*.985)
    leaf(mesh,p,unit(rng()-.5,o[1]*.5+(rng()-.5)*1.4,o[2]*.5+(rng()-.5)*1.4),o,.10+.10*rng(),.006,.5,.95,{out:o})
  }
  return [[F.STRAW,mesh]]
}
// Water lilies: round leaves with a cut, and two white flowers.
function lilies(rng){
  const mesh=new Mesh()
  for(let i=0;i<13;i++){
    const a=i*2.39996,d=1.05*Math.sqrt((i+.3)/13),x=Math.sin(a)*d+(rng()-.5)*.1,z=Math.cos(a)*d+(rng()-.5)*.1,r=.12+.09*rng(),turn=rng()*TAU,n=9,y=.004+.004*rng(),dice=.1+.8*rng()
    const at=k=>{const t=turn+.22+k/n*(TAU-.44);return vertex([x+Math.sin(t)*r,y+.010*Math.sin(t*3+i),z+Math.cos(t)*r],unit(Math.sin(t)*.12,1,Math.cos(t)*.12),K.LILY+dice,1)}
    for(let k=0;k<n;k++)mesh.tri(vertex([x,y,z],up,K.LILY+dice,.82),at(k),at(k+1))
  }
  for(let i=0;i<2;i++){
    const x=(i?.42:-.35),z=(i?-.2:.38)
    for(let k=0;k<3;k++)floret(mesh,[x,.02+.014*k,z],up,.085-.018*k,9,K.WHITE+.5,.85+.07*k,rng,{cup:.30+.40*k,wide:1.2,heart:k===2?.5:0})
  }
  return mesh
}
export function* things(){
  yield thing('fern',fern(seeded(311)))
  yield thing('juniper',juniper(seeded(523)))
  yield thing('thicket',shrub(seeded(619)))
  yield thing('toadstools',mushrooms(seeded(727),true))
  yield thing('ceps',mushrooms(seeded(733),false))
  let seed=900
  for(const [name,flat,detail] of [['crag',.92,3],['slabstone',.55,3],['cobble',.75,2]])
    yield thing(name,[[F.ROCK,rock(seeded(seed+=37),[.5,.5*flat,.5],{detail,cuts:detail>2?15:10,rough:.05})]],{shade:{reach:.35,strength:.7},open:false})
  yield thing('windfall',trunk(seeded(1013),{long:5.4,r0:.22,r1:.12,stubs:11}),{shade:{reach:.2,strength:.7}})
  yield thing('billet',trunk(seeded(1021),{long:2.6,r0:.25,r1:.21,stubs:3,rows:7,broken:[false,true],core:F.WOOD}),{shade:{reach:.2,strength:.7}})
  yield thing('driftwood',trunk(seeded(1033),{long:3.1,r0:.10,r1:.035,stubs:6,sag:.16,n:8,rows:9,bark:F.BARK_SMOOTH}),{shade:{reach:.12,strength:.6}})
  yield thing('stub',stump(seeded(1049)),{shade:{reach:.25,strength:.8}})
  yield thing('bale',bale(seeded(1061)),{shade:{reach:.3,strength:.5}})
  yield thing('lilies',lilies(seeded(1087)))
}
