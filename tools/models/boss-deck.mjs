import {Body,F,Mesh,TAU,X,Y,Z,between,face,flat,hollow,lathe,merge,oblong,on,onto,plus,sides,slab,rib} from './boss-kit.mjs'
import {boltRing,bolts,box,collar,curve,drum,handle,hatch,hazard,junction,ladder,loom,louvres,plate,railing,ram,ring,rod,rolled,soft,spun,text,tube,weld,worklight} from './boss-things.mjs'
import {BOW,FLANK,ROOF,STERN} from './boss-hull.mjs'
import {HINGES,RACKS} from '../../src/game/boss-mesh.js'

// The gun deck round its ring: the house of the great gun with its cheeks, the rocket
// racks, two funnels, a mast and whatever a crew leaves on a roof.
const RIBS=[rib(-4.5,[1.7,2.5],[2.1,2.1,1],[1.8,.75]),rib(-3.1,[2.6,3.2],[3.1,2.5,.9],[2.7,.45]),
  rib(2.4,[2.9,3.45],[3.45,2.6,.95],[2.9,.45]),rib(4.4,[2.5,3.15],[3,2.4,1.1],[2.5,.6])]
const roofAt=z=>z<-3.1?3.2+(z+3.1)*.5:3.2+(Math.min(z,2.4)+3.1)*.0455

export function deck(fine){
  const b=new Body(fine)
  b.add(F.OWN,hollow(RIBS))
  if(fine){
    for(let k=0;k<8;k++)b.add(F.OWN,tube(RIBS.map(r=>r[k]),.03,4))
    for(const r of RIBS.slice(1,-1))b.add(F.OWN,tube([...r,r[0]],.025,3))
  }
  ringGear(b)
  mounting(b)
  funnels(b)
  mast(b)
  if(fine)roof(b)
  else{
    b.add(F.OWN,rod([1.5,3.35,-1.6],[1.5,3.8,-1.6],.5,8))
    railing(b,[[-2.7,3.42,-1.2],[-2.75,3.44,2.3]],{pitch:1.7})
    railing(b,[[2.7,3.42,-1.2],[2.75,3.44,2.3]],{pitch:1.7})
  }
  return b
}
function ringGear(b){
  const n=b.fine?30:14
  b.add(F.DARK_STEEL,lathe([[3.0,.05],[3.28,.05],[3.28,.05],[3.28,.24],[3.28,.24],[3.4,.28],[3.4,.28],[3.4,.4],[3.4,.4],[3.05,.56],[3.05,.56],[2.6,.56]],n))
  if(!b.fine)return
  // Teeth that the motors of the ring bite into, greasy and bright.
  const teeth=new Mesh()
  for(let i=0;i<60;i++)teeth.add(box([0,.145,3.32],[.16,.17,.09]).turned(1,TAU*i/60))
  b.add(F.STEEL,teeth)
  boltRing(b,face([0,.42,0],X,[0,0,-1]),3.28,40,.034)
  for(const s of sides)b.add(F.GREY,soft([s*2.2,.34,-2.9],[.5,.5,.44],.05),drum([s*2.2,.55,-2.9],[s*2.2,.8,-2.9],.17,12,.03))
}
// Two cheeks hold the trunnions of the gun, its motors and hoses beside them.
function mounting(b){
  const cheek=[[-1,-.85],[.75,-.85],[.75,.72],[.3,.95],[-.55,.95],[-1,.45]]
  b.both(k=>{
    k.add(F.OWN,onto(slab(cheek,.22,{bevel:.05,from:-.24,closed:true}),face([1.2,1.88,-4.55],[0,0,-1],Y)))
    k.add(F.DARK_STEEL,drum([1.35,1.9,-4.4],[1.74,1.9,-4.4],.6,k.fine?18:10,.05))
    k.add(F.DARK_STEEL,rod([HINGES[1][0],HINGES[1][1]-1.42,HINGES[1][2]],[HINGES[1][0],HINGES[1][1]+1.42,HINGES[1][2]],.19,k.fine?9:6))
    k.add(F.OWN,k.fine?soft([2.3,3.62,1.9],[1.5,.42,1.6],.06):box([2.3,3.62,1.9],[1.5,.42,1.6]))
    if(!k.fine)return
    k.add(F.STEEL,rod([1.72,1.9,-4.4],[1.8,1.9,-4.4],.28,12))
    boltRing(k,face([1.74,1.9,-4.4],[0,0,-1],Y),.42,12,.042)
    on(k,face([1.42,1.88,-4.55],[0,0,-1],Y),c=>bolts(c,cheek,0,{pitch:.46,inset:.1,r:.034}))
    // Knuckles of the radiators and the hoses that feed them.
    for(const y of [.72,1.6,2.4,3.2])k.add(F.OWN,rod([3.62,y-.11,4.3],[3.62,y+.11,4.3],.3,10),box([3.35,y,4.24],[.5,.2,.16]))
    for(const [i,y] of [.95,1.15,2.75,2.95].entries())k.add(i&1?F.RUBBER:F.COPPER,tube(curve([[2.86,y,4.36],[3.1,y-.03,4.62],[3.5,y-.05,4.72],[3.78,y,4.5]],2),.05,5))
    // Smoke dischargers on the corners, six to a side.
    on(k,face([2.86,2.72,-3.18],[-.5,0,-.86],Y),c=>{
      c.add(F.DARK_STEEL,soft([0,0,.05],[.9,.16,.1],.02))
      for(let i=0;i<6;i++){
        const x=(i%3-1)*.29,y=i<3?-.1:.12,f=face([x,y,.08],X,[0,.86,-.5])
        c.add(F.OWN,onto(lathe([[.1,0],[.1,.34],[.1,.34],[.07,.34]],8).turned(0,Math.PI/2),f))
        c.add(F.BLACK,onto(flat(oblong(.13,.13),.341),f))
      }
    })
    weldLine(k,[1.42,1.05,-3.8],[1.42,1.05,-5.5])
  })
  for(const s of sides)hazard(b,FLANK(s,3.04,.66,-.3,.9),5.4,.3,b.fine?.26:.6,.012)
}
const weldLine=(b,p,q)=>b.add(F.OWN,weld(p,q))
function funnels(b){
  const n=b.fine?15:9
  for(const x of [-.72,.72]){
    b.add(F.DARK_STEEL,lathe([[.5,3.1],[.5,5.9],[.5,5.9],[.62,6],[.62,6]],n).moved(x,0,3.55))
    // Soot has blackened the top.
    b.add(F.BLACK,lathe([[.62,6],[.62,6.9],[.62,6.9],[.54,7],[.54,7],[.4,7],[.4,7],[.36,6.5]],n).moved(x,0,3.55))
    if(!b.fine)continue
    for(const y of [3.5,4.4,5.3])b.add(F.STEEL,rod([x,y,3.55],[x,y+.07,3.55],.535,16))
    // A jacket with slots keeps hands off the heat.
    b.add(F.GALVANISED,lathe([[.56,4.52],[.56,5.22]],24,{from:-1.9,to:1.9}).moved(x,0,3.55))
    const slots=new Mesh()
    for(let i=0;i<11;i++)for(let j=0;j<3;j++)slots.add(rolled(flat(oblong(.055,.16),.004),.56).turned(1,-1.7+i*.34).moved(x,4.65+j*.22,3.55))
    b.add(F.GAP,slots)
    boltRing(b,face([x,6.0,3.55],X,Z),.57,14,.022)
  }
  b.add(F.OWN,box([0,4.45,3.55],[2.1,.16,.42]),box([0,5.6,3.55],[2.1,.16,.42]))
  if(!b.fine)return
  for(const s of sides)b.add(F.STEEL,rod([s*1.2,5.6,3.5],[s*2.35,3.35,2.6],.026,6,false),rod([s*1.2,5.6,3.6],[s*1.9,3.2,4.35],.026,6,false))
  // The drum of the hoist with its cable, and the arm over the stern.
  b.add(F.DARK_STEEL,collar([-.72,3.72,4.35],[-.64,3.72,4.35],.05,.44,20),collar([.64,3.72,4.35],[.72,3.72,4.35],.05,.44,20))
  b.add(F.STEEL,spun([-.64,3.72,4.35],[.64,3.72,4.35],Array.from({length:15},(_,i)=>[i&1?.33:.29,1.28*i/14]),12))
  b.add(F.GREY,soft([.98,3.66,4.35],[.42,.42,.5],.05))
  b.add(F.YELLOW,tube([[0,3.3,3.95],[0,4.6,4.5],[0,5.1,5.4]],.09,8))
  b.add(F.STEEL,rod([0,3.98,4.52],[0,5.06,5.3],.014,5,false),rod([0,5.0,5.4],[0,3.5,5.4],.014,5,false),collar([-.05,5.04,5.4],[.05,5.04,5.4],.02,.15,14))
  b.add(F.YELLOW,soft([0,3.42,5.4],[.16,.24,.12],.03))
  b.add(F.STEEL,tube(curve([[0,3.32,5.4],[0,3.2,5.4],[.09,3.1,5.4],[.02,3.0,5.4],[-.09,3.06,5.4]],2),.03,4))
}
function mast(b){
  const [x,z]=[-1.9,3.5]
  if(!b.fine){
    b.add(F.DARK_STEEL,rod([x,3.1,z],[x,7.9,z],.12,5,false),box([x,6.5,z],[1.5,.08,.08]),box([x,7.2,z],[1,.08,.08]),box([x+.05,5.9,z-.1],[.7,.5,.34]))
    return
  }
  // A lattice of three posts, the arms, and everything that listens.
  const feet=[[.2,.14],[-.2,.14],[0,-.2]]
  for(const [u,v] of feet)b.add(F.GALVANISED,rod([x+u,3.1,z+v],[x+u*.45,7.8,z+v*.45],.032,6))
  for(let i=0;i<8;i++){
    const at=(k,t)=>{const [u,v]=feet[k%3],w=1-.55*t;return [x+u*w,3.1+4.7*t,z+v*w]}
    for(let k=0;k<3;k++)b.add(F.GALVANISED,rod(at(k,i/8),at(k+1,(i+1)/8),.016,3,false))
  }
  b.add(F.DARK_STEEL,box([x,6.5,z],[1.7,.06,.06]),box([x,7.2,z],[1.1,.05,.05]))
  for(const u of [-.8,-.45,.5,.8])b.add(F.BLACK,rod([x+u,6.5,z],[x+u,7.15+.3*Math.abs(u),z],.014,5))
  for(const u of [-.5,.5])b.add(F.WHITE,drum([x+u,7.2,z],[x+u,7.42,z],.085,12,.02))
  // A turning eye: a drum with a window, and a flat dish beside it.
  b.add(F.GREY,drum([x,7.8,z],[x,7.88,z],.2,16,.02))
  b.add(F.OWN,soft([x+.02,5.75,z-.36],[.52,.5,.42],.06))
  b.add(F.WINDOW,onto(lathe([[0,.0],[.15,.0]],14).turned(0,Math.PI/2),BOW(x-.08,5.8,z-.575)))
  b.add(F.STEEL,onto(lathe([[.15,.02],[.2,.02]],14).turned(0,Math.PI/2),BOW(x-.08,5.8,z-.57)))
  b.add(F.RED_LENS,rod([x+.17,5.68,z-.57],[x+.17,5.68,z-.59],.05,12))
  b.add(F.WHITE,onto(lathe([[0,.06],[.22,.1],[.4,.2],[.4,.2],[.42,.2],[.24,.02],[0,-.02]],14).turned(0,Math.PI/2),face([x+.62,5.1,z-.2],[-1,0,-.5],[0,1,.3])))
  b.add(F.DARK_STEEL,rod([x+.1,5.1,z],[x+.6,5.1,z-.18],.03,6),rod([x+.62,5.1,z-.2],[x+.45,5.2,z-.52],.012,5))
  loom(b,[[x-.05,7.6,z-.1],[x-.04,6,z-.14],[x-.02,4.5,z-.2],[x,3.3,z-.26]],{n:3,r:.02,across:X,out:[0,0,-1],clamp:.6})
  ladder(b,face([x-.02,3.2,z+.2],X,[0,1,-.03]),3.1,{w:.34,out:.1})
}
function racks(b){
  const tilt=m=>m.moved(0,-4.35,-1.3).turned(0,.24).moved(0,4.35,1.3)
  const k=new Body(b.fine),up=m=>m.turned(0,Math.PI/2)
  for(const [i,[x,y,z]] of RACKS.entries()){
    k.add(F.OWN,b.fine?soft([x,y,z+.06],[1.86,1.32,2.9],.07):box([x,y,z],[1.9,1.36,3.06]))
    if(!b.fine){
      for(const u of [-1,0,1])for(const v of [-.5,.5])k.add(F.BLACK,onto(flat(oblong(.42,.42,.12),.02),BOW(x+u*.58,y+v*.62,z-1.54)))
      continue
    }
    // The frame of the front with six tubes. Lids hang open or are still shut.
    k.add(F.OWN,...[-.66,0,.66].map(d=>box([x,y+d,z-1.46],[1.98,d?.1:.06,.2])),...sides.map(s=>box([x+s*.95,y,z-1.46],[.1,1.3,.2])))
    k.add(F.GAP,onto(flat(oblong(1.8,1.26),0),BOW(x,y,z-1.4)))
    for(const u of [-1,0,1])for(const v of [-.5,.5]){
      const f=BOW(x+u*.58,y+v*.62,z-1.4),shut=(u+v*2+i*3+4)%3===0
      k.add(F.STEEL,onto(up(lathe([[.255,0],[.255,.16],[.255,.16],[.215,.16],[.215,.16],[.2,-.2]],14)),f))
      if(shut)k.add(F.RED,onto(up(lathe([[.215,.13],[0,.16]],14)),f)).add(F.BLACK,onto(merge(box([0,0,.15],[.36,.024,.03]),box([0,0,.15],[.024,.36,.03])),f))
      else k.add(F.GREY,onto(up(lathe([[0,-.02],[.06,-.05],[.14,-.16],[.19,-.2]],12)),f)).add(F.OWN,onto(box([0,0,0],[.44,.44,.025]),face([x+u*.58,y+v*.62+(v>0?.4:-.4),z-1.62],[-1,0,0],[0,v>0?.55:-.55,-.84])))
    }
    // Ribs, a cable tray and what a crew paints on it.
    for(const dz of [-.8,0,.8])k.add(F.OWN,box([x,y+.68,z+dz],[1.92,.06,.09]),...sides.map(s=>box([x+s*.95,y,z+dz],[.05,1.3,.09])))
    for(const s of sides){
      on(k,face([x+s*.935,y,z],[0,0,-s],Y),c=>c.add(F.WHITE,text('CELL '+(i+1),.17,{z:.006,x:-.4,y:.25})).add(F.STEEL,handle(1.16,-.2,.3)))
      hazard(k,face([x+s*.935,y-.48,z-.4],[0,0,-s],Y),.7,.14,.12,.006)
    }
    louvres(k,STERN(x,y,z+1.51),1.5,.9,6,{deep:.07})
    loom(k,[[x-.5,y-.7,z+1.3],[x-.5,y-.74,z+1.62],[x-.5,y-.98,z+1.7],[x-.5,y-1.35,z+1.45]],{n:3,r:.032,across:X,out:Z,clamp:.5})
  }
  b.put(k,tilt)
  if(b.fine)for(const [x,,z] of RACKS)ram(b,[x,3.5,z-.3],[x,4.05,z-1.1],.1,{share:.55,hoses:false})
}
function roof(b){
  // The hatch of the commander with its ring of periscopes, a second one beside it.
  const [cx,cz]=[1.35,-1.75],y=roofAt(cz)
  b.add(F.OWN,lathe([[.7,0],[.66,.3],[.66,.3],[.6,.36],[.6,.36],[0,.38]],16).moved(cx,y,cz))
  b.add(F.DARK_STEEL,lathe([[.48,.36],[.48,.42],[.48,.42],[.42,.46],[0,.47]],12).moved(cx,y,cz))
  for(let i=0;i<8;i++){
    const a=TAU*(i+.5)/8,at=m=>m.turned(1,a).moved(cx,y,cz)
    b.add(F.OWN,at(box([0,.2,.66],[.3,.2,.16])))
    b.add(F.WINDOW,at(flat(oblong(.24,.1),.745).moved(0,.21,0)))
  }
  b.add(F.STEEL,handle(0,0,.26).turned(0,-Math.PI/2).moved(cx,y+.47,cz+.16),rod([cx-.2,y+.42,cz+.5],[cx+.2,y+.42,cz+.5],.05,8))
  hatch(b,ROOF(-1.3,roofAt(-1.6),-1.6,.045),.8,.8,{wheel:true})
  hatch(b,ROOF(-1.2,roofAt(.9),.9,.045),.62,.62)
  // Rails round the back, boxes strapped down, rough strips to walk on.
  for(const s of sides)railing(b,[[s*2.62,roofAt(-.9),-.9],[s*2.8,3.4,2.2]],{h:.95})
  railing(b,[[-2.35,3.2,4.25],[-1.3,3.2,4.3]],{h:.95})
  b.add(F.BLACK,onto(flat(oblong(.6,3.6),.005),ROOF(0,3.36,.9,.045)))
  for(let i=0;i<11;i++)b.add(F.STEEL,box([0,3.29+i*.0148,-.8+i*.33],[.56,.014,.03]))
  b.add(F.OLIVE,soft([-.75,3.6,-.4],[.7,.42,.5],.05),soft([.95,3.6,.3],[.5,.4,.9],.05))
  b.add(F.CANVAS,box([.95,3.61,.05],[.53,.44,.05]),box([.95,3.61,.55],[.53,.44,.05]),box([-.95,3.61,-.4],[.05,.45,.53]),box([-.55,3.61,-.4],[.05,.45,.53]))
  // Whips of the radios.
  for(const [x,z,h,lean] of [[2.5,2.9,3.4,.12],[2.2,3.3,2.7,.1],[-2.4,2.75,3.1,-.1],[1.7,3.8,2.2,.05]]){
    b.add(F.RUBBER,spun([x,3.2,z],[x,3.52,z],[[.075,0],[.03,.32]],6))
    b.add(F.BLACK,tube([[x,3.5,z],[x+lean*.4,3.5+h*.5,z+.03],[x+lean*1.4,3.5+h,z+.12]],.014,3))
  }
  junction(b,FLANK(1,2.95,3.0,1.0,-.6),.4,.4)
  loom(b,[[-.4,3.2,-2.9],[-.42,3.32,-1.4],[-.42,3.4,.2],[-.5,3.42,2.2],[-.6,3.4,3]],{n:5,r:.028,across:X,out:Y,clamp:.7})
  // The chute that feeds the gun, link by link.
  const chute=curve([[.95,3.1,-2.9],[.95,3.34,-3.4],[.8,3.2,-4],[.62,2.75,-4.3],[.6,2.5,-4.4]],4)
  for(let i=1;i<chute.length;i++){
    const f=face(between(chute[i-1],chute[i],.5),X,plus(chute[i],chute[i-1],-1))
    b.add(i&1?F.DARK_STEEL:F.STEEL,onto(box([0,0,0],[.5,.15,.24-(i&1)*.03]),f))
  }
  // A door in each flank behind the radiators, a ladder up to the roof at the stern.
  ladder(b,face([1.9,1.0,4.42],X,[0,1,.0]),2.6)
  hatch(b,STERN(0,1.75,4.42),.76,1.3)
  worklight(b,STERN(0,2.72,4.36,-.2),.22)
  for(const s of sides)worklight(b,BOW(s*1.75,2.86,-4.0,.7),.2)
}
// The lighter plates on it.
export function deckPlates(fine){
  const b=new Body(fine)
  b.both(k=>{
    const cheek=face([2.62,1.72,-3.86],[-1,0,-1.42],[.14,1,0]),side=face([3.28,1.72,-1.55],[-.17,0,-2.75],Y)
    plate(k,cheek,oblong(1.55,1.5,.18),{thick:.2,bevel:.06,pitch:.64,inset:.12,r:.044})
    plate(k,side,oblong(2.7,1.6,.24),{thick:.2,bevel:.06,pitch:.7,inset:.13,r:.044})
    if(!k.fine)return
    // A second skin at some distance from the first, on posts.
    for(const [f,w,h] of [[cheek,1.24,1.16],[side,2.3,1.2]]){
      plate(k,f,oblong(w,h,.16),{z:.34,thick:.07,bevel:.025,pitch:.8,inset:.08,r:.029,gap:0})
      k.add(F.DARK_STEEL,...sides.flatMap(i=>sides.map(j=>onto(rod([i*w*.38,j*h*.36,.18],[i*w*.38,j*h*.36,.36],.05,6,false),f))))
    }
    for(const x of [-.75,0,.75])k.add(F.STEEL,onto(ring([x,.86,.1],.08,.024,8,4),side))
  })
  plate(b,ROOF(0,3.34,-1.2,.045),oblong(4.4,1.1,.2,0,-.9),{thick:.09,bevel:.03,pitch:.6,inset:.12,r:.034})
  plate(b,face([0,2.86,-3.85],X,[0,-.72,-1.36]),oblong(3.2,1.2,.25),{thick:.14,bevel:.05,pitch:.66,inset:.12,r:.042})
  racks(b)
  plate(b,ROOF(0,3.42,1.3,.045),oblong(1.6,1.5,.2,-1.6,.2),{thick:.05,bevel:.02,pitch:.5,inset:.1,r:.028})
  if(fine)for(const s of sides)on(b,FLANK(s,3.28,1.72,-1.55,0,-s*.062),k=>k.add(F.WHITE,text('07',.72,{z:.418,bold:1})))
  return b
}
export function funnelGlow(){
  const b=new Body(true)
  for(const x of [-.72,.72])b.add(F.OWN,lathe([[.37,6.88],[.1,6.92],[0,6.92]],12).moved(x,0,3.55))
  return b
}
