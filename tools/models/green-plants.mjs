import {S,seeded,TAU,Mesh,unit,add,around,any,dice,leaf,blade,stem,floret,core,ball,soil,mix} from './green-parts.mjs'

// Shrubs and flowers, each a clump about half a metre across that stands on the
// soil at y=0. `far` gives the same plant with a tenth of the leaves, larger.
const clump=(name,wide,high,make)=>({name,wide,high,make})
const BUSH={box:[.56,.52],hydrangea:[.62,.58],oat:[.7,.78],lavender:[.6,.5],geranium:[.5,.4]}

// A box shrub clipped to a ball.
function boxBall(rng,far){
  const mesh=new Mesh(),r=.25,n=far?70:1500,k=far?3.4:1
  mesh.add(ball([0,.26,0],r-.035,1,S.DEEP+.3,.12,far?7:12,far?4:8))
  for(let i=0;i<n;i++){
    const out=any(rng)
    if(out[1]<-.8)continue
    const deep=rng()<.3?rng():0,at=add([0,.26,0],out,r+(rng()-.5)*.022-deep*.05),young=rng()<.16
    leaf(mesh,at,unit(...add(any(rng,.2),out,.55)),unit(...add(out,any(rng),.7)),.026*k,.015*k,(young&&!deep?S.YOUNG:deep>.5?S.DEEP:S.LEAF)+dice(rng),mix(1,.3,deep)*mix(.55,1,(out[1]+1)/2),{out,own:.35})
  }
  stem(mesh,[0,-.02,0],[0,.1,0],.02,.018,S.TWIG+.4,.3)
  return mesh
}
// Large toothed leaves and heads of many small flowers.
function hydrangea(rng,far){
  const mesh=new Mesh(),leaves=far?24:165,heads=far?7:9
  mesh.add(ball([0,.2,0],.135,1,S.DEEP+.2,.1,7,4))
  for(let i=0;i<leaves;i++){
    const a=i*2.39996,h=Math.sqrt((i+.5)/leaves),out=unit(Math.sin(a)*h,1.0-1.5*h*h,Math.cos(a)*h),r=.10+.13*rng()
    const at=add([0,.18+.08*(1-h)+.05*rng(),0],out,r),dir=unit(...add(out,[0,.25,0]))
    blade(mesh,at,dir,unit(...add([0,1,0],out,.35)),(far?.20:.125)*(.8+.4*rng()),(far?.14:.082)*(.8+.4*rng()),(rng()<.2?S.YOUNG:S.LEAF)+dice(rng),mix(.5,.95,at[1]/.45),{rows:far?2:4,droop:.45,fold:.12,out:unit(...add(out,[0,.6,0]))})
  }
  for(let i=0;i<heads;i++){
    const a=i*2.39996+.4,h=Math.sqrt((i+.4)/heads),r=.052+.026*rng(),c=[Math.sin(a)*h*.24,.44-.13*h*h+.05*rng(),Math.cos(a)*h*.24]
    stem(mesh,[c[0]*.3,.1,c[2]*.3],c,.005,.004,S.STEM+dice(rng),.6)
    if(far){mesh.add(ball(c,r,.8,S.BLOOM+dice(rng),.85,6,3));continue}
    mesh.add(ball(c,r*.78,.8,S.BLOOM+.05,.35,7,4))
    const n=46
    for(let k=0;k<n;k++){
      const y=1-1.62*(k+.5)/n,b=k*2.39996,f=Math.sqrt(1-y*y),out=[Math.sin(b)*f,y,Math.cos(b)*f]
      floret(mesh,add(c,[out[0],out[1]*.82,out[2]],r),unit(...add(out,any(rng),.25)),.0155+.004*rng(),4,S.BLOOM+dice(rng),.62+.38*(y+1)/2,rng,{cup:.12,wide:1.25})
    }
  }
  return mesh
}
// Fountain of long arching blades with feathery plumes.
function oat(rng,far){
  const mesh=new Mesh(),n=far?34:210
  for(let i=0;i<n;i++){
    const a=rng()*TAU,out=around(a),lean=.12+.5*rng(),high=(.36+.24*rng())*(1-.35*lean),reach=high*lean*1.15,w=(far?.010:.0042)*(.7+.6*rng())
    const root=add([0,-.01,0],out,.05*rng()),side=[out[2],0,-out[0]],color=(rng()<.17?S.DRY:rng()<.4?S.REED:S.LEAF)+dice(rng),rows=far?2:4
    let last=null
    for(let j=0;j<=rows;j++){
      const v=j/rows,p=add(add(root,out,reach*v*v),[0,1,0],high*(v*1.18-.18*v*v*(1+2.2*lean*v))),half=w*(1-v*v*.92),up=unit(out[0]*-.4+.0,1,out[2]*-.4)
      const pair=[-1,1].map(s=>[...add(p,side,half*s),...up,color,mix(.22,1,v),0,0])
      if(last)mesh.v.push(last[0],last[1],pair[1],last[0],pair[1],pair[0])
      last=pair
    }
  }
  for(let i=0;i<(far?6:13);i++){
    const a=i*2.39996,out=around(a),lean=.10+.16*rng(),high=.58+.17*rng(),top=[out[0]*lean,high,out[2]*lean]
    stem(mesh,[out[0]*.03,0,out[2]*.03],top,.0022,.0014,S.DRY+dice(rng),.9)
    for(let k=0;k<(far?3:22);k++){
      const v=k/(far?3:22),at=add([out[0]*lean*(.8+.2*v),high*(.8+.24*v),out[2]*lean*(.8+.2*v)],any(rng),.012*(1-v*.6))
      leaf(mesh,at,unit(...add(any(rng),[0,1,0],1.2)),any(rng),far?.09:.026,far?.03:.006,(rng()<.5?S.DRY:S.PALE)+dice(rng),1,{out:[0,1,0]})
    }
  }
  return mesh
}
// Grey-green needles below, spikes of small flowers above.
function lavender(rng,far){
  const mesh=new Mesh(),n=far?22:84
  mesh.add(ball([0,.07,0],.115,.6,S.SILVER+.2,.16,7,4))
  for(let i=0;i<(far?26:230);i++){
    const out=any(rng,.35),at=add([0,.05,0],[out[0],Math.abs(out[1]),out[2]],.10+.09*rng())
    leaf(mesh,at,unit(...add(out,[0,1,0],.7)),any(rng,.4),far?.10:.045,far?.022:.0055,S.SILVER+dice(rng),mix(.4,.9,at[1]/.22),{out:unit(out[0],.8,out[2])})
  }
  for(let i=0;i<n;i++){
    const a=i*2.39996,h=Math.sqrt((i+.5)/n),out=around(a),high=(.30+.13*rng())*(1-.16*h),lean=h*(.17+.06*rng()),top=[out[0]*lean,high,out[2]*lean],low=[out[0]*lean*.45,.12,out[2]*lean*.45]
    stem(mesh,low,top,far?.004:.0016,far?.003:.0012,S.STEM+dice(rng),.85,.4)
    const whorls=far?1:6
    for(let k=0;k<whorls;k++){
      const v=k/whorls,p=add(top,[out[0]*.12,1,out[2]*.12],v*.062-.006),m=far?2:4
      for(let j=0;j<m;j++){
        const b=j/m*TAU+k*.8+i,o=around(b)
        leaf(mesh,add(p,o,.002),unit(o[0]*.55,1,o[2]*.55),unit(o[0],.2,o[2]),far?.085:.0165,far?.026:.0092*(1-v*.35),S.BLOOM+dice(rng),mix(.62,1,v),{out:unit(o[0],.6,o[2]),fold:.2})
      }
    }
  }
  return mesh
}
// Round scalloped leaves and umbels on stalks.
function geranium(rng,far){
  const mesh=new Mesh(),leaves=far?18:105,heads=far?6:11
  mesh.add(ball([0,.1,0],.10,.8,S.DEEP+.2,.12,7,4))
  for(let i=0;i<leaves;i++){
    const a=i*2.39996,h=Math.sqrt((i+.5)/leaves),out=unit(Math.sin(a)*h,1.0-1.35*h*h,Math.cos(a)*h),at=add([0,.09+.08*(1-h),0],out,.09+.12*rng()),face=unit(...add(add([0,1,0],out,.5),any(rng),.35))
    floret(mesh,at,face,(far?.07:.034)*(.75+.5*rng()),far?4:6,(rng()<.18?S.YOUNG:S.LEAF)+dice(rng),mix(.5,.95,at[1]/.3),rng,{cup:.18,wide:1.35})
  }
  for(let i=0;i<heads;i++){
    const a=i*2.39996+1,h=Math.sqrt((i+.5)/heads),c=[Math.sin(a)*h*.21,.31+.08*rng()-.07*h*h,Math.cos(a)*h*.21]
    stem(mesh,[c[0]*.35,.08,c[2]*.35],c,.0032,.0026,S.STEM+dice(rng),.85,.4)
    if(far){mesh.add(ball(c,.034,.75,S.BLOOM+dice(rng),.9,5,3));continue}
    for(let k=0;k<17;k++){
      const y=1-1.35*(k+.5)/17,b=k*2.39996,f=Math.sqrt(Math.max(0,1-y*y)),out=[Math.sin(b)*f,y,Math.cos(b)*f],p=add(c,[out[0],out[1]*.8,out[2]],.034)
      floret(mesh,p,unit(...add(out,any(rng),.3)),.0135+.004*rng(),5,S.BLOOM+dice(rng),.66+.34*(y+1)/2,rng,{cup:.2,wide:1.15,heart:.2})
    }
  }
  return mesh
}
// Shoots with heart-shaped leaves that hang over a rim, for the edge of a box.
function trailing(rng,far){
  const mesh=new Mesh(),n=far?4:10
  for(let i=0;i<n;i++){
    const z=((i+.5)/n-.5)*.5+(rng()-.5)*.03,long=.18+.26*rng(),steps=far?3:13
    let p=[-.07,.0,z],dir=unit(.8,.55,(rng()-.5)*.8)
    for(let k=0;k<steps;k++){
      const q=add(p,dir,long*1.25/steps)
      if(!far)stem(mesh,p,q,.0017,.0016,S.STEM+.4,.7,.5)
      for(const s of [-1,1])if(rng()<.86){
        const out=unit(.8,.45,s*.7+(rng()-.5))
        blade(mesh,q,unit(.35+.5*rng(),-.15-.5*rng(),s*(.5+.6*rng())),out,(far?.085:.036)*(.7+.6*rng()),(far?.07:.031)*(.7+.5*rng()),(rng()<.3?S.PALE:S.LEAF)+dice(rng),.75+.25*rng(),{rows:2,droop:.3,out:unit(.7,.6,0)})
      }
      if(!far&&rng()<.13)floret(mesh,add(q,[.02,.012,0]),unit(.7,.7,(rng()-.5)),.019,5,S.BLOOM+dice(rng),.95,rng,{cup:.5,heart:.22,wide:1.2})
      p=q
      // Over the rim the shoot hangs straight down.
      dir=unit(p[0]>.045?.03:dir[0]*.9,p[0]>.0?dir[1]-.62:dir[1]-.12,dir[2]*.8+(rng()-.5)*.3)
    }
  }
  return mesh
}

const kinds=[clump('buxus',.56,.52,boxBall),clump('hydrangea',.62,.58,hydrangea),clump('oat',.8,.8,oat),clump('lavender',.6,.5,lavender),clump('geranium',.56,.44,geranium),clump('trailing',.3,.5,trailing)]
export function* shrubs(){
  let seed=1207
  for(const {name,wide,high,make} of kinds){
    const box={p:[0,high/2,0],s:[wide,high,wide]}
    seed+=61
    yield {name,box,open:true,shade:false,parts:[[0,make(seeded(seed),true)]]}
    yield {name:name+'+',box,open:true,shade:false,parts:[[0,make(seeded(seed+7),false)]]}
  }
  const rng=seeded(77),earth=new Mesh()
  soil(earth,1,1,0,rng,{nx:14,nz:14,rise:.02,open:.75})
  for(let i=0;i<46;i++)leaf(earth,[(rng()-.5)*.96,.02+.01*rng(),(rng()-.5)*.96],around(rng()*TAU,.15),unit(...any(rng,1.4)),.03+.02*rng(),.014,(rng()<.75?S.MULCH:S.LITTER)+dice(rng),.8,{fold:.05})
  const plain=new Mesh()
  soil(plain,1,1,0,rng,{nx:1,nz:1,open:.7})
  yield {name:'potsoil',box:{p:[0,.02,0],s:[1,.04,1]},open:true,shade:false,parts:[[0,plain]]}
  yield {name:'potsoil+',box:{p:[0,.02,0],s:[1,.04,1]},open:true,shade:false,parts:[[0,earth]]}
}
void core;void BUSH
