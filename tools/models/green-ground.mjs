import {FINISH as F} from '../../src/game/finishes.js'
import {block,lathe} from '../../src/game/automotive-mesh.js'
import {S,seeded,TAU,Mesh,unit,add,around,any,dice,leaf,blade,stem,floret,ball,soil,mix} from './green-parts.mjs'

// What lies and grows on the ground: tree pits with their cast-iron grates,
// fallen leaves, flower beds and rows of vegetables.
const up=[0,1,0]
// One fallen leaf, flat or curled up. Lobed like a maple's or plain.
function fallen(mesh,x,y,z,rng,k=1){
  const face=unit((rng()-.5)*.7,1,(rng()-.5)*.7),color=(rng()<.86?S.LITTER:S.DRY)+dice(rng),open=.62+.3*rng()
  if(rng()<.5)floret(mesh,[x,y+.006,z],face,(.030+.022*rng())*k,5,color,open,rng,{cup:-.14+.5*rng(),wide:1.45,waist:.6})
  else blade(mesh,[x,y+.004+.012*rng(),z],around(rng()*TAU,(rng()-.5)*.4),face,(.055+.03*rng())*k,(.032+.016*rng())*k,color,open,{rows:3,droop:.5*rng()-.1,fold:.16*rng()})
  if(rng()<.3)stem(mesh,[x,y+.006,z],add([x,y+.008,z],around(rng()*TAU),.04),.0011,.0008,S.DRY+.4,.7)
}
export function tuft(mesh,x,y,z,rng,{n=16,high=.10,color=S.LEAF}={}){
  for(let i=0;i<n;i++){
    const out=around(rng()*TAU),lean=.25+.6*rng(),tall=high*(.55+.6*rng()),root=add([x,y-.004,z],out,.012*rng()),side=[out[2]*.0024,0,-out[0]*.0024],c=(rng()<.15?S.DRY:color)+dice(rng),tip=add(add(root,out,tall*lean),up,tall)
    const mid=add(add(root,out,tall*lean*.3),up,tall*.6),n1=unit(-out[0]*.3,1,-out[2]*.3),v=(p,s,o)=>[p[0]+side[0]*s,p[1],p[2]+side[2]*s,...n1,c,o,0,0]
    const [a,b,d,e,t]=[v(root,-1,.35),v(root,1,.35),v(mid,-.8,.75),v(mid,.8,.75),v(tip,0,1)]
    mesh.v.push(a,b,e,a,e,d,d,e,t)
  }
}
// Rosette of a dandelion with a flower or two.
function dandelion(mesh,x,y,z,rng,k=1){
  for(let i=0;i<9;i++)blade(mesh,[x,y,z],around(i*2.4,.32+.3*rng()),up,(.07+.04*rng())*k,.021*k,(rng()<.3?S.YOUNG:S.LEAF)+dice(rng),.85,{rows:3,droop:.7,shape:v=>.35+.65*Math.sin(Math.PI*Math.min(1,v*.95+.08))})
  for(let i=0;i<2;i++){
    const top=[x+(rng()-.5)*.05,y+(.07+.06*rng())*k,z+(rng()-.5)*.05]
    stem(mesh,[x,y,z],top,.0017,.0015,S.STEM+.5,.9)
    floret(mesh,top,unit((rng()-.5)*.3,1,(rng()-.5)*.3),.015*k,9,S.HEART+.55+.3*rng(),1,rng,{cup:.35,wide:1.2,heart:.4})
  }
}

// ---- the pit of a street tree: y=0 is the foot of the grate ----
const ring=(r0,r1,y0,y1,n=56)=>lathe([[r0,y0],[r0,y1],[r0,y1],[r1,y1],[r1,y1],[r1,y0]],n)
function grate(){
  const iron=new Mesh(),y0=.022,y1=.054,mid=(y0+y1)/2,h=y1-y0
  for(const s of [-1,1]){
    iron.add(block([s*.705,.028,0],[.09,.058,1.5],.006),block([0,.028,s*.705],[1.32,.058,.09],.006))
    // The seam between the two halves, with the lugs that bolt them together.
    iron.add(block([s*.51,mid,0],[.29,h*.9,.034],.004))
    for(const t of [-1,1])iron.add(block([s*.58,y1+.004,t*.032],[.034,.012,.034],.005))
  }
  iron.add(ring(.335,.372,y0,y1+.004),ring(.500,.522,y0,y1),ring(.640,.662,y0,y1))
  const n=40
  for(let i=0;i<n;i++){
    const a=(i+.5)/n*TAU,far=.655
    const bar=block([0,mid,(.37+far)/2],[.021+(i%2)*.004,h*.96,far-.37],.004).turned(1,a)
    iron.add(bar)
  }
  // Corners outside the last ring.
  for(const s of [-1,1])for(const t of [-1,1]){
    iron.add(block([s*.60,mid,t*.60],[.16,h*.9,.022],.004).turned(1,0),block([s*.60,mid,t*.60],[.022,h*.9,.16],.004))
    iron.add(block([s*.545,mid,t*.63],[.022,h*.9,.07],.004),block([s*.63,mid,t*.545],[.07,h*.9,.022],.004))
  }
  return iron
}
function pit(rng){
  const green=new Mesh()
  soil(green,1.34,1.34,.031,rng,{nx:16,nz:16,rise:.004,open:.7})
  // Bark mulch, heaped round the trunk.
  for(let i=0;i<330;i++){
    const a=rng()*TAU,r=i<190?.12+.22*Math.sqrt(rng()):.64*Math.sqrt(rng()),y=.036+(r<.34?.022*(1-r/.36):0)+.008*rng()
    leaf(green,[Math.sin(a)*r,y,Math.cos(a)*r],around(rng()*TAU,(rng()-.5)*.5),unit(...any(rng,1.2)),.030+.032*rng(),.012+.010*rng(),(rng()<.82?S.MULCH:S.TWIG)+dice(rng),.55+.4*rng(),{fold:.03,droop:.02})
  }
  for(let i=0;i<34;i++){const a=rng()*TAU,r=.62*Math.sqrt(rng());fallen(green,Math.sin(a)*r,r<.34?.058:.050,Math.cos(a)*r,rng)}
  // Round the pit on the paving, thinner with the distance.
  for(let i=0;i<58;i++){const a=rng()*TAU,r=.8+.8*rng()*rng();fallen(green,Math.sin(a)*r*1.02,.006,Math.cos(a)*r*1.02,rng)}
  for(const [x,z,n,high] of [[.26,.17,22,.12],[-.29,.05,14,.09],[.05,-.30,18,.13],[-.43,-.42,16,.10],[.57,.34,12,.09],[-.745,.40,13,.08],[.30,.752,15,.10],[.76,-.52,12,.09]])tuft(green,x,.034-(Math.abs(x)>.7||Math.abs(z)>.7?.03:0),z,rng,{n,high})
  dandelion(green,-.20,.05,.24,rng,.9)
  dandelion(green,.47,.045,-.40,rng,.75)
  return [[0,green],[F.DARK_STEEL,grate()]]
}

// ---- beds: a section is a metre along the bed and 1.2 m across ----
const spots=(rng,nx,nz,make)=>{
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)make(((i+.5)/nx-.5)+(rng()-.5)*.07,(((j+.5)/nz)-.5)*1.27+(rng()-.5)*.07,i*nz+j)
}
const crumbs=rng=>{
  const mesh=new Mesh()
  for(let i=0;i<60;i++)leaf(mesh,[rng()-.5,.004+.008*rng(),(rng()-.5)*1.16],around(rng()*TAU,.3),unit(...any(rng,1)),.018+.022*rng(),.012+.01*rng(),(rng()<.6?S.SOIL:S.MULCH)+dice(rng),.8,{fold:-.2})
  return mesh
}
function tulips(rng){
  const mesh=crumbs(rng)
  spots(rng,5,6,(x,z)=>{
    const high=.27+.09*rng(),lean=around(rng()*TAU),top=add([x,high,z],lean,.025),turn=rng()*TAU
    stem(mesh,[x,0,z],top,.0034,.0028,S.STEM+dice(rng),.9,.4)
    for(let i=0;i<3;i++){const out=around(turn+i*2.1,1.5+rng()*.8);blade(mesh,[x,.0,z],unit(...out),around(turn+i*2.1+Math.PI,.5),.17+.07*rng(),.036+.012*rng(),(rng()<.4?S.SILVER:S.LEAF)+dice(rng),.85,{rows:4,droop:.32,fold:.26,shape:v=>Math.sin(Math.PI*Math.pow(Math.min(1,v*.97+.03),.62))})}
    const color=S.BLOOM+dice(rng)
    for(let i=0;i<6;i++){
      const out=around(turn+i/6*TAU),p=add(top,out,.011),wide=i%2?.030:.034
      blade(mesh,p,unit(out[0]*.32,1,out[2]*.32),out,.056+.006*rng(),wide,color,.9,{rows:3,droop:-.10,fold:-.22,out:unit(out[0],.35,out[2]),shape:v=>Math.sin(Math.PI*Math.pow(Math.min(1,v*.90+.1),1.05))})
    }
  })
  return mesh
}
function marigolds(rng){
  const mesh=crumbs(rng)
  spots(rng,4,5,(x,z)=>{
    mesh.add(ball([x,.05,z],.042,.8,S.DEEP+.4,.16,6,3))
    for(let i=0;i<46;i++){const out=any(rng,.5);leaf(mesh,add([x,.055,z],out,.035+.04*rng()),unit(...add(out,any(rng),.6)),unit(...add(out,up,.8)),.046,.016,(rng()<.25?S.YOUNG:S.LEAF)+dice(rng),mix(.5,.95,Math.max(0,out[1])),{out:unit(out[0],.6,out[2])})}
    for(let k=0;k<4;k++){
      const o=around(k*1.7+x*20),r=k?.055+.02*rng():.01,c=[x+o[0]*r,.155+.035*rng()-(k?.015:0),z+o[2]*r],face=unit(o[0]*.4*(k?1:0),1,o[2]*.4*(k?1:0))
      stem(mesh,[x+o[0]*r*.4,.06,z+o[2]*r*.4],c,.0022,.002,S.STEM+.4,.7)
      for(let l=0;l<3;l++)floret(mesh,add(c,face,.004+l*.006),face,.030-.007*l,9-l,S.BLOOM+Math.min(.95,dice(rng)*.6+l*.17),.74+l*.12,rng,{cup:.18+.25*l,wide:1.25})
    }
  })
  return mesh
}
function salvia(rng){
  const mesh=crumbs(rng)
  spots(rng,4,5,(x,z)=>{
    for(let i=0;i<30;i++){const out=any(rng,.55);blade(mesh,add([x,.05,z],out,.05+.03*rng()),unit(out[0],.35,out[2]),unit(...add(out,up,1.1)),.062,.027,(rng()<.2?S.YOUNG:S.LEAF)+dice(rng),mix(.5,.95,Math.max(0,out[1])),{rows:2,droop:.4,out:unit(out[0],.7,out[2])})}
    for(let k=0;k<5;k++){
      const o=around(k*2.4+z*9),r=k?.05+.02*rng():0,high=.23+.09*rng(),low=[x+o[0]*r*.5,.05,z+o[2]*r*.5],top=[x+o[0]*r*1.25,high,z+o[2]*r*1.25]
      stem(mesh,low,top,.0022,.0012,S.STEM+.3,.7,.4)
      for(let i=0;i<20;i++){
        const v=.38+.62*i/20,b=i*2.39996,f=around(b),p=[mix(low[0],top[0],v),mix(low[1],top[1],v),mix(low[2],top[2],v)]
        leaf(mesh,p,unit(f[0],.75,f[2]),unit(f[0]*-.4,1,f[2]*-.4),.026*(1.25-v*.6),.0165*(1.25-v*.5),S.BLOOM+dice(rng),mix(.7,1,v),{out:unit(f[0],.5,f[2]),fold:.2})
      }
    }
  })
  return mesh
}
// Heads of lettuce and cabbage in the colour of the bed.
function heads(rng){
  const mesh=crumbs(rng)
  spots(rng,3,3,(x,z)=>{
    const turn=rng()*TAU,k=.85+.35*rng()
    for(let i=0;i<17;i++){
      const v=i/17,out=around(turn+i*2.39996),rise=mix(.42,3.2,v*v)
      blade(mesh,add([x,.008+.03*v,z],out,.03*(1-v)),unit(out[0],rise,out[2]),unit(-out[0],.9,-out[2]),mix(.155,.075,v)*k,mix(.135,.080,v)*k,S.BLOOM+dice(rng),mix(.98,.55,v),{rows:3,droop:mix(.35,-.45,v),fold:.2,out:unit(out[0]*.5,1,out[2]*.5),shape:t=>Math.min(1,.32+1.5*t)*Math.sqrt(Math.max(0,1-Math.pow(t,5)))})
    }
  })
  return mesh
}
function carrots(rng){
  const mesh=crumbs(rng)
  spots(rng,9,3,(x,z)=>{
    for(let i=0;i<5;i++){
      const out=around(rng()*TAU),tip=[x+out[0]*.10*rng(),.16+.13*rng(),z+out[2]*.10*rng()]
      stem(mesh,[x,0,z],tip,.0018,.001,S.STEM+dice(rng),.9,.4)
      for(let k=0;k<7;k++){const v=.42+.58*k/7,f=any(rng,.5);leaf(mesh,[mix(x,tip[0],v),tip[1]*v,mix(z,tip[2],v)],f,unit(...add(f,up,1)),.05*(1.3-v*.6),.011,S.BLOOM+dice(rng),mix(.55,1,v),{out:unit(f[0],1,f[2]),fold:.2})}
    }
  })
  return mesh
}

export function* grounds(){
  yield {name:'pit+',box:{p:[0,.05,0],s:[1.5,.1,1.5]},open:true,shade:{reach:.12,strength:.75},parts:pit(seeded(5021))}
  const rng=seeded(6043),leaves=new Mesh()
  for(let i=0;i<150;i++){const a=rng()*TAU,r=.35+1.95*Math.sqrt(rng());fallen(leaves,Math.sin(a)*r,.004+.010*rng(),Math.cos(a)*r,rng,1.05)}
  yield {name:'litter+',box:{p:[0,.03,0],s:[4.6,.06,4.6]},open:true,shade:false,parts:[[0,leaves]]}
  const bed={p:[0,.2,0],s:[1,.4,1.2]}
  let seed=7001
  for(const [name,make] of Object.entries({bedTulip:tulips,bedMarigold:marigolds,bedSalvia:salvia,cropHead:heads,cropCarrot:carrots}))
    yield {name:name+'+',box:bed,open:true,shade:false,parts:[[0,make(seeded(seed+=97))]]}
}
