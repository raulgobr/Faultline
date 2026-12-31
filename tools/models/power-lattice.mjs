import {FINISH as F} from '../../src/game/finishes.js'
import {PYLON} from '../../src/game/areas/power-shapes.js'
import {Work,add,sub,mid,norm,cross,size,angleL,beamH,channelU} from './power-work.mjs'

// Lattice steel as it is built: rolled angles that lap over each other, a plate and
// its bolts wherever they meet. The corners are those of the plain shapes in
// power-shapes.js, so a close-up lies exactly over the mast that is seen from afar.
const mirrored=line=>Object.assign(line.map(([u,v])=>[-u,v]).reverse(),{pieces:line.pieces.map(p=>p.map(([u,v])=>[-u,v]).reverse())})

// A plate on a face of the lattice. `along` runs from the leg into the field, `up` along
// the leg, `out` away from the mast.
function gusset(w,p,along,up,out,wide,high,r,rows=2){
  const at=(u,v,h=0)=>add(add(add(p,along,u*wide),up,v*high),out,h)
  w.plate(F.OWN,[at(-.06,-.5),at(.42,-.5),at(1,-.2),at(1,.2),at(.42,.5),at(-.06,.5)],.014)
  for(let i=0;i<rows;i++)for(const s of [-1,1])w.bolt(F.STEEL,at(.16,s*(.14+.24*i),.007),out,r)
  for(const s of [-1,1])for(const t of rows>1?[.52,.78]:[.66])w.bolt(F.STEEL,at(t,s*(.08+.14*(t-.4)),.007),out,r)
}
const corners=[[-1,-1],[1,-1],[1,1],[-1,1]]

export function mast(w,{from=0,to,low,high,panels,leg=.3,brace=.13,top=true}){
  const wide=v=>low+(high-low)*v
  const at=(k,v)=>{const [i,j]=corners[k&3],h=wide(v);return [i*h,from+(to-from)*v,j*h]}
  for(let k=0;k<4;k++){
    const [i,j]=corners[k],heel=v=>add(at(k,v),[i*leg*.5,0,j*leg*.5]),profile=angleL(leg*.94,leg*.94,Math.max(.012,leg*.075))
    w.bar(F.OWN,i===j?mirrored(profile):profile,heel(0),heel(1),{up:[0,0,-j]})
    const [i2,j2]=corners[(k+1)&3],along=norm([i2-i,0,j2-j]),out=[(i+i2)/2,0,(j+j2)/2],stem=norm(sub(at(k,1),at(k,0))),stem2=norm(sub(at(k+1,1),at(k+1,0)))
    const skin=add([0,0,0],out,leg*.5+.004),deep=add([0,0,0],out,leg*.5-Math.max(.012,leg*.075)-.006)
    const L=angleL(brace*.8,brace*.7,Math.max(.008,brace*.09)),r=Math.max(.011,brace*.13)
    for(let n=0;n<panels;n++){
      const a=n/panels,b=(n+1)/panels
      w.bar(F.OWN,L,add(at(k,a),skin),add(at(k+1,b),skin),{up:out})
      w.bar(F.OWN,L,add(at(k+1,a),deep),add(at(k,b),deep),{up:out.map(v=>-v)})
      if(top||n<panels-1)w.bar(F.OWN,L,add(at(k,b),skin),add(at(k+1,b),skin),{up:out})
      // Where the two cross, a bolt through a washer plate.
      const t=wide(a)/(wide(a)+wide(b)),c=mid(at(k,a),at(k+1,b),t)
      w.box(F.OWN,add(c,out,leg*.5+.01),[Math.abs(along[0])*brace*1.5+.012,brace*1.5,Math.abs(along[2])*brace*1.5+.012])
      w.bolt(F.STEEL,add(c,out,leg*.5+.018),out,r*1.25)
    }
    for(let n=0;n<=panels;n++){
      const v=n/panels,s=Math.max(.17,leg*1.5),lift=n?n===panels?-.3:0:.3
      const p=add(at(k,v),skin),q=add(at(k+1,v),skin)
      gusset(w,add(p,stem,lift*s),along,stem,out,s,s*1.25,r)
      gusset(w,add(q,stem2,lift*s),along.map(v=>-v),stem2,out,s,s*1.25,r)
    }
  }
  return at
}
// Bolts to climb on, left and right of one leg in turn.
export function stepBolts(w,at,k,from,to,leg,step=.36){
  const [i,j]=corners[k],n=Math.floor((to-from)/step)
  for(let s=0;s<n;s++){
    const t=(from+s*step),p=add(at(t),[i*leg*.5,0,j*leg*.5]),out=s%2?[i,0,0]:[0,0,j],b=add(p,s%2?[0,0,-j*leg*.5]:[-i*leg*.5,0,0])
    w.tube(F.GALVANISED,b,add(b,out,.17),.0095,{n:6})
    w.bolt(F.STEEL,add(b,out,.165),out,.019,.012)
    w.bolt(F.STEEL,b,out,.018,.014)
  }
}
const DARK=F.DARK_STEEL
export function pylonFoot(){
  const w=new Work(),at=mast(w,{to:16,low:PYLON.foot,high:1.95,panels:3,leg:.34,brace:.15})
  corners.forEach(([i,j],k)=>{
    const p=at(k,.046)
    // The shoe on its foundation, with anchor bolts and grout.
    w.plinth(F.CONCRETE,[p[0],.74,p[2]],[.78,.05,.78],.02)
    w.box(F.OWN,[p[0],.81,p[2]],[.66,.045,.66],{skip:'-y'})
    for(const [a,b] of corners){
      w.tube(F.STEEL,[p[0]+a*.26,.83,p[2]+b*.26],[p[0]+a*.26,.95,p[2]+b*.26],.02,{n:6,caps:'b'})
      w.bolt(F.STEEL,[p[0]+a*.26,.834,p[2]+b*.26],[0,1,0],.04,.034)
      w.bolt(F.STEEL,[p[0]+a*.26,.868,p[2]+b*.26],[0,1,0],.036,.018)
    }
    for(const [x,z] of [[1,0],[0,1]])w.plate(F.OWN,[[p[0]+i*x*.17,.83,p[2]+j*z*.17],[p[0]+i*x*.32,.83,p[2]+j*z*.32],[p[0]+i*x*.17,1.2,p[2]+j*z*.17]],.016)
    // Copper to earth.
    w.pipe(F.COPPER,[[p[0]-i*.1,1.25,p[2]+j*.185],[p[0]-i*.1,.86,p[2]+j*.2],[p[0]-i*.1,.8,p[2]+j*.42],[p[0]-i*.1,-.1,p[2]+j*.46]],.012,{n:5,bend:.06})
    w.bolt(F.BRASS,[p[0]-i*.1,1.22,p[2]+j*.19],[0,0,j],.024)
  })
  stepBolts(w,t=>at(1,t/16),1,3.4,15.8,.34)
  // Nobody climbs further than this: arms with barbed wire all around.
  const y=3.25,h=PYLON.foot+(1.95-PYLON.foot)*y/16
  corners.forEach(([i,j],k)=>{
    const p=[i*h,y,j*h],tip=[i*(h+.52),y+.4,j*(h+.52)],[i2,j2]=corners[(k+1)&3]
    w.bar(F.OWN,angleL(.05,.05,.006),p,tip)
    w.bolt(F.STEEL,add(p,[i*.18,.05,j*.18]),[i,0,0],.02)
    for(let n=0;n<4;n++){
      const t=(n+.7)/4,a=add(mid(p,tip,t),[0,.03,0]),b=[a[0]+(i2-i)*Math.abs(a[0]),a[1],a[2]+(j2-j)*Math.abs(a[2])],L=size(sub(b,a)),d=norm(sub(b,a))
      w.tube(F.GALVANISED,a,b,.004,{n:3})
      for(let s=.12;s<L;s+=.14){
        const c=add(a,d,s),x=cross(d,[0,1,0])
        for(const [u,v] of [[1,1],[-1,1]])w.tube(F.GALVANISED,add(add(c,x,-.022*u),[0,1,0],-.022*v),add(add(c,x,.022*u),[0,1,0],.022*v),.0022,{n:3})
      }
    }
  })
  // The sign of the grid, two languages of the same warning, on two sides.
  for(const s of [-1,1]){
    const v=2.15/16,z=s*(PYLON.foot+(1.95-PYLON.foot)*v+.2)
    w.box(F.YELLOW,[0,2.55,z+s*.12],[.62,.46,.006])
    w.plate(F.BLACK,[[-.17,2.43,z+s*.126],[.17,2.43,z+s*.126],[0,2.72,z+s*.126]],.003)
    w.plate(F.YELLOW,[[-.115,2.46,z+s*.128],[.115,2.46,z+s*.128],[0,2.665,z+s*.128]],.004)
    w.plate(F.BLACK,[[.02,2.64,z+s*.131],[-.035,2.555,z+s*.131],[.0,2.555,z+s*.131],[-.015,2.48,z+s*.131],[.04,2.57,z+s*.131],[.005,2.57,z+s*.131]],.003)
    w.box(F.WHITE,[0,2.22,z+s*.12],[.62,.16,.006])
    for(const x of [-.24,-.14,-.02,.08,.2])w.box(F.BLACK,[x,2.22,z+s*.124],[.07,.07,.003])
    for(const x of [-.28,.28])for(const y of [2.36,2.74])w.bolt(F.STEEL,[x,y,z+s*.124],[0,0,s],.011)
    w.bar(F.OWN,angleL(.05,.05,.006),[-1.6,2.78,z+s*.09],[1.6,2.78,z+s*.09],{up:[0,0,s]})
    w.bar(F.OWN,angleL(.05,.05,.006),[-1.6,2.3,z+s*.09],[1.6,2.3,z+s*.09],{up:[0,0,s]})
  }
  return w.parts()
}
export function pylonWaist(){
  const w=new Work(),at=mast(w,{from:16,to:30,low:1.95,high:1.05,panels:5,leg:.27,brace:.12})
  stepBolts(w,t=>at(1,t/14),1,.1,13.8,.27)
  return w.parts()
}
export function pylonHead(){
  const w=new Work(),at=mast(w,{from:30,to:41.4,low:1.05,high:.8,panels:4,leg:.22,brace:.1}),peak=[0,PYLON.peak,0]
  for(const [i,j] of corners)w.bar(F.OWN,angleL(.16,.16,.014),[i*.8,41.4,j*.8],peak,{up:[i,0,0]})
  w.box(F.OWN,[0,PYLON.peak+.05,0],[.34,.03,.34]);w.tube(F.GALVANISED,[0,PYLON.peak,0],[0,PYLON.peak+1.5,0],.014,{n:6,caps:'b'})
  stepBolts(w,t=>at(1,t/11.4),1,.1,11.2,.22)
  for(const [y,long] of PYLON.arms)for(const s of [-1,1]){
    const tip=[s*long,y+.15,0],W=.98,at2=(t,z,up)=>[s*(W+(long-W)*t),y+.1+(up?1.75*(1-t):0),z*W*(1-t)]
    for(const z of [-1,1]){
      w.bar(F.OWN,angleL(.14,.14,.014),[s*W,y,z*W],tip,{up:[0,0,z]})
      w.bar(F.OWN,angleL(.11,.11,.012),[s*W,y+1.9,z*W*.95],tip,{up:[0,0,z]})
      const ts=[0,.15,.3,.45,.6,.75]
      ts.forEach((t,n)=>{
        if(n)w.bar(F.OWN,angleL(.065,.065,.007),at2(t,z,false),at2(t,z,true),{up:[0,0,z]})
        if(n<ts.length-1)w.bar(F.OWN,angleL(.065,.065,.007),at2(t,z,false),at2(ts[n+1],z,true),{up:[0,0,z]})
        for(const up of [false,true]){
          const p=add(at2(t,z,up),[0,0,z*.012])
          w.box(F.OWN,p,[.2,.17,.012]);for(const q of [-.055,.055])w.bolt(F.STEEL,add(p,[q,0,z*.006]),[0,0,z],.013)
        }
      })
    }
    for(const t of [.15,.3,.45,.6,.75])w.bar(F.OWN,angleL(.06,.06,.007),at2(t,-1),at2(t,1))
    ;[0,.15,.3,.45,.6].forEach((t,n)=>w.bar(F.OWN,angleL(.055,.055,.006),at2(t,n%2?1:-1),at2(t+.15,n%2?-1:1)))
    // The hanger plate at the tip, with shackle, and rings against the corona.
    w.box(F.OWN,add(tip,[0,-.02,0]),[.42,.34,.02]);for(const x of [-.13,0,.13])for(const h of [-.09,.09])w.bolt(F.STEEL,add(tip,[x,h-.02,.01]),[0,0,1],.017)
    w.wheel(DARK,[s*long,y-.1,0],[0,0,1],.075,{n:10,spokes:0,rim:.017})
  }
  return w.parts()
}
export function yardColumn(){
  const w=new Work(),at=mast(w,{to:11,low:.62,high:.42,panels:8,leg:.15,brace:.07})
  corners.forEach(([i,j],k)=>{
    const p=at(k,.058)
    w.box(F.OWN,[p[0],.635,p[2]],[.36,.03,.36],{skip:'-y'})
    for(const [a,b] of corners){w.bolt(F.STEEL,[p[0]+a*.13,.65,p[2]+b*.13],[0,1,0],.024,.03);w.tube(F.STEEL,[p[0]+a*.13,.66,p[2]+b*.13],[p[0]+a*.13,.72,p[2]+b*.13],.012,{n:5,caps:'b'})}
    for(const [x,z] of [[1,0],[0,1]])w.plate(F.OWN,[[p[0]+i*x*.07,.65,p[2]+j*z*.07],[p[0]+i*x*.17,.65,p[2]+j*z*.17],[p[0]+i*x*.07,.86,p[2]+j*z*.07]],.01)
  })
  stepBolts(w,t=>at(2,t/11),2,2.6,10.8,.15,.32)
  // The cap plate that carries the girder, a flat copper strap to earth, a number.
  w.box(F.OWN,[0,11.02,0],[1.08,.03,1.08])
  for(const i of [-1,1])for(const j of [-1,1])w.bolt(F.STEEL,[i*.43,11.035,j*.43],[0,1,0],.026,.03)
  w.box(F.COPPER,[-.4,1.9,.755],[.05,2.7,.005]);for(const y of [.8,1.6,2.4,3.1])w.bolt(F.BRASS,[-.4,y,.757-.014*0],[0,0,1],.014)
  w.box(F.YELLOW,[0,2.05,.71],[.42,.3,.005]);w.plate(F.BLACK,[[-.1,1.96,.716],[.1,1.96,.716],[0,2.14,.716]],.003)
  w.plate(F.YELLOW,[[-.062,1.98,.719],[.062,1.98,.719],[0,2.1,.719]],.003);w.box(F.BLACK,[0,2.035,.722],[.012,.06,.003])
  return w.parts()
}
export function yardBeam(){
  const w=new Work(),long=8.2,high=.8,deep=.8,fields=14
  const at=(v,i,j)=>[(v*2-1)*long,i*high/2,j*deep/2]
  for(const i of [-1,1])for(const j of [-1,1]){
    const L=angleL(.12,.12,.012),heel=v=>add(at(v,i,j),[0,i*.062,j*.062])
    w.bar(F.OWN,i===j?mirrored(L):L,heel(0),heel(1),{up:[0,-i,0]})
  }
  const S=angleL(.052,.05,.006)
  for(let n=0;n<=fields;n++){
    const a=n/fields,b=(n+1)/fields
    for(const j of [-1,1]){
      const o=[0,0,j*.066]
      if(n<fields)w.bar(F.OWN,S,add(at(a,n%2?1:-1,j),o),add(at(b,n%2?-1:1,j),o),{up:[0,0,j]})
      w.bar(F.OWN,S,add(at(a,-1,j),o),add(at(a,1,j),o),{up:[0,0,-j]})
      for(const i of [-1,1])node(w,add(at(a,i,j),[0,-i*.02,j*.07]),[0,0,j])
    }
    for(const i of [-1,1]){
      const o=[0,i*.066,0]
      if(n<fields)w.bar(F.OWN,S,add(at(a,i,n%2?1:-1),o),add(at(b,i,n%2?-1:1),o),{up:[0,i,0]})
      w.bar(F.OWN,S,add(at(a,i,-1),o),add(at(a,i,1),o),{up:[0,-i,0]})
    }
  }
  // Hanger plates where the strings are, see yardRow().
  for(const x of [-4.6,0,4.6])for(const s of [-1,1]){
    w.box(F.OWN,[x,-.46,s*.42],[.2,.16,.016]);w.wheel(F.STEEL,[x,-.5,s*.48],[1,0,0],.05,{n:9,spokes:0,rim:.012})
    w.bar(F.OWN,channelU(.06,.12,.008),[x,-.44,-.4],[x,-.44,.4])
  }
  return w.parts()
}
function node(w,p,out,s=.17,r=.0125){
  w.box(F.OWN,p,[out[0]?.01:s,out[1]?.01:s,out[2]?.01:s])
  for(const i of [-1,1])for(const j of [-1,1])w.bolt(F.STEEL,add(p,[out[0]?.005*out[0]:i*s*.28,out[0]?i*s*.28:out[1]?.005*out[1]:j*s*.28,out[2]?.005*out[2]:j*s*.28]),out,r)
}
// Legs of a conveyor bridge: H beams, crossed with angles.
export function trestle(){
  const w=new Work(),W=y=>2.5-y*.1
  for(const x of [-1,1])for(const z of [-1,1]){
    w.bar(F.OWN,beamH(.32,.34,.028,.018),[x*2.5,0,z*.9],[x*1.5,10,z*.9],{up:[0,0,1]})
    w.box(F.OWN,[x*2.46,.63,z*.9],[.52,.04,.5]);for(const [a,b] of corners){w.bolt(F.STEEL,[x*2.46+a*.2,.65,z*.9+b*.19],[0,1,0],.034,.04);w.tube(F.STEEL,[x*2.46+a*.2,.68,z*.9+b*.19],[x*2.46+a*.2,.76,z*.9+b*.19],.017,{n:6,caps:'b'})}
    for(const s of [-1,1])w.plate(F.OWN,[[x*2.44+s*.16,.65,z*.9],[x*2.44+s*.26,.65,z*.9],[x*2.42+s*.16,.98,z*.9]],.014)
    w.box(F.OWN,[x*1.5,10,z*.9],[.46,.04,.46])
  }
  const L=angleL(.13,.12,.012)
  for(let n=0;n<3;n++){
    const y=n*10/3,up=y+10/3
    for(const z of [-1,1]){
      const o=z*1.08,a=[-W(y),y,o],b=[W(up),up,o],c=[W(y),y,o],d=[-W(up),up,o]
      w.bar(F.OWN,L,a,b,{up:[0,0,z]});w.bar(F.OWN,L,[c[0],c[1],z*1.02],[d[0],d[1],z*1.02],{up:[0,0,-z]})
      w.bar(F.OWN,channelU(.07,.16,.01),[-W(up),up,o],[W(up),up,o],{up:[0,1,0]})
      const m=mid(a,b,W(y)/(W(y)+W(up)));w.box(F.OWN,[0,m[1],z*1.09],[.36,.36,.014]);for(const [i,j] of corners)w.bolt(F.STEEL,[i*.11,m[1]+j*.11,z*1.097],[0,0,z],.022)
      for(const s of [-1,1])for(const [v,k] of [[y,1],[up,-1]]){
        const p=[s*W(v)-s*.02,v+k*.24,z*1.085],q=(u,h)=>[p[0]-s*u,p[1]+h,p[2]]
        w.plate(F.OWN,[q(-.12,-.26),q(.2,-.26),q(.5,k*.02+.06),q(.3,.28),q(-.12,.28)],.016)
        for(const [u,h] of [[-.04,-.16],[-.04,0],[-.04,.16],[.16,-.1],[.16,.1],[.33,.08]])w.bolt(F.STEEL,add(q(u,h),[0,0,z*.008]),[0,0,z],.02)
      }
    }
    for(const x of [-1,1]){w.bar(F.OWN,channelU(.07,.15,.01),[x*W(up),up,-.75],[x*W(up),up,.75]);w.bar(F.OWN,L,[x*W(y),y+.2,-.74],[x*W(up),up-.2,.74],{up:[x,0,0]})}
  }
  // A caged ladder and the conduits of the lamps go up here.
  for(const z of [.55,1.0])w.pipe(F.GALVANISED,[[-W(.6)-.2,.6,z-.75],[-W(9.8)-.2,9.8,z-.75]],.024,{n:6})
  for(let y=1.4;y<9.6;y+=1.35)w.box(F.STEEL,[-W(y)-.19,y,0],[.05,.04,.62])
  return w.parts()
}
// The boom of the stacker and of the crane, 30 m of it, along x.
export function boom(){
  const w=new Work(),long=15,high=2.4,deep=2,fields=14,at=(v,i,j)=>[(v*2-1)*long,i*high/2,j*deep/2]
  for(const i of [-1,1])for(const j of [-1,1])w.bar(F.OWN,beamH(.24,.26,.024,.016),at(0,i,j),at(1,i,j))
  const L=channelU(.06,.13,.01)
  for(let n=0;n<=fields;n++){
    const a=n/fields,b=(n+1)/fields
    for(const j of [-1,1]){
      if(n<fields)w.bar(F.OWN,L,at(a,n%2?1:-1,j),at(b,n%2?-1:1,j),{up:[0,0,j]})
      w.bar(F.OWN,L,at(a,-1,j),at(a,1,j),{up:[0,0,j]})
      for(const i of [-1,1]){
        const p=add(at(a,i,j),[0,-i*.26,j*.075]),q=(u,h)=>add(p,[u,h*i,0])
        w.plate(F.OWN,[q(-.34,.14),q(.34,.14),q(.24,-.2),q(-.24,-.2)],.016)
        for(const [u,h] of [[-.22,.05],[-.08,.05],[.08,.05],[.22,.05],[-.12,-.11],[.12,-.11]])w.bolt(F.STEEL,add(q(u,h),[0,0,j*.008]),[0,0,j],.02)
      }
    }
    for(const i of [-1,1]){
      if(n<fields)w.bar(F.OWN,L,at(a,i,n%2?1:-1),at(b,i,n%2?-1:1),{up:[0,i,0]})
      w.bar(F.OWN,L,at(a,i,-1),at(a,i,1),{up:[0,i,0]})
    }
  }
  // A walkway beside the belt: grating, posts and two rails, with a cable tray below.
  const z=1.55
  w.box(F.GALVANISED,[0,-1.08,z],[29.4,.03,.74])
  for(let x=-14.6;x<=14.6;x+=.3)w.box(F.DARK_STEEL,[x,-1.06,z],[.012,.03,.72])
  for(let x=-14.4;x<=14.5;x+=1.8){w.tube(F.YELLOW,[x,-1.08,z+.35],[x,.02,z+.35],.021,{n:6});w.box(F.OWN,[x,-1.13,1.3],[.07,.09,1.1])}
  for(const y of [-.52,.02])w.tube(F.YELLOW,[-14.4,y,z+.35],[14.4,y,z+.35],.021,{n:6,caps:'ab'})
  w.box(F.YELLOW,[0,-1.01,z+.36],[28.8,.1,.008])
  for(const y of [-1.24,-1.3,-1.36])w.tube(F.RUBBER,[-14.4,y,1.2],[14.4,y,1.2],.024,{n:5})
  return w.parts()
}
