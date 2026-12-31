import {Body,F,X,Y,face,flat,hollow,lathe,oblong,on,onto,sides,rib} from './boss-kit.mjs'
import {bolt,boltRing,bolts,box,collar,curve,drum,junction,loom,louvres,plate,ram,ring,rod,rolled,soft,spun,text,tube} from './boss-things.mjs'
import {BELLY,BOW,FLANK,ROOF} from './boss-hull.mjs'
import {LENS} from '../../src/game/boss-mesh.js'

// The head round its neck, it looks to -z: a searchlight under a heavy lid, two slits
// that glow above it, and clusters of lenses that never look the same way twice.
const RIBS=[rib(-4.1,[.95,.55],[1.15,.35,-.75],[.8,-1]),rib(-3.2,[1.35,1.05],[1.6,.6,-.8],[1.15,-1.2]),
  rib(-1.1,[1.45,1.2],[1.75,.7,-.7],[1.25,-1.15]),rib(-.3,[1,.8],[1.2,.5,-.5],[.9,-.8])]
const lens=(b,f,r,{long=.2,tint=F.WINDOW,rim=F.ALUMINIUM}={})=>{
  // A lens in its tube, with a rim, a hood and the dark glass set back a little.
  const up=m=>onto(m.turned(0,Math.PI/2),f)
  b.add(F.DARK_STEEL,up(lathe([[r*1.3,-.05],[r*1.3,long],[r*1.3,long],[r*1.06,long],[r*1.06,long],[r*1.02,long-.07]],12)))
  b.add(rim,up(lathe([[r*1.06,long-.05],[r*.94,long-.06]],12)))
  b.add(tint,up(lathe([[r*.96,long-.075],[0,long-.03]],12)))
}
export function head(fine){
  const b=new Body(fine),n=fine?26:14,[lx,ly,lz]=LENS,ahead=m=>m.turned(0,-Math.PI/2)
  b.add(F.OWN,hollow(RIBS))
  // Neck, with its boot.
  b.add(F.DARK_STEEL,spun([0,0,.95],[0,0,-.75],[[0,0],[.72,0],[.72,0],[.72,1.7]],fine?18:9))
  if(fine)b.add(F.RUBBER,spun([0,0,.35],[0,0,-.32],Array.from({length:9},(_,i)=>[i&1?.92:.78,.084*i]),18))
  // The lamp: fins behind, a bezel with its bolts, the lid above.
  b.add(F.DARK_STEEL,ahead(lathe([[.8,3.6],[.86,3.75],[.86,4.3],[.86,4.3],[.98,4.34],[.98,4.34],[.98,4.66],[.98,4.66],[.94,4.7],[.94,4.7],[.79,4.7],[.79,4.7],[.77,4.45]],n)).moved(lx,ly,0))
  b.add(F.OWN,ahead(lathe([[1.0,4.18],[1.09,4.24],[1.09,4.24],[1.09,5.02],[1.09,5.02],[1.04,5.02],[1.04,5.02],[1.02,4.4]],fine?16:8,{from:Math.PI-1.5,to:Math.PI+1.5})).moved(lx,ly,0))
  b.both(k=>{
    // Slits that glow, each in a frame of its own under a brow.
    k.add(F.DARK_STEEL,k.fine?soft([.72,.36,-4.06],[.78,.32,.3],.05):box([.72,.36,-4.06],[.78,.32,.3]))
    k.add(F.OWN,box([.74,.55,-4.2],[.86,.05,.34]))
    k.add(F.DARK_STEEL,drum([1.68,.35,-1.2],[2,.35,-1.2],.42,k.fine?14:8,.04))
    k.add(F.DARK_STEEL,rod([1.4,1,-1],[1.4,2.9,-1],.035,k.fine?6:4))
  })
  if(!fine){
    b.add(F.WINDOW,box([1.36,-.35,-3.86],[.34,.6,.4]),box([-1.36,-.3,-3.86],[.34,.5,.4]))
    return b
  }
  for(let i=0;i<5;i++)b.add(F.DARK_STEEL,rod([lx,ly,-3.8-i*.1],[lx,ly,-3.825-i*.1],.97,20))
  boltRing(b,BOW(lx,ly,lz-.15),.885,20,.028,{finish:F.STEEL,washer:true})
  // Bars that keep stones off the glass, and the pivots of the lid.
  b.add(F.STEEL,...[-.4,0,.4].map(x=>rod([x,ly-Math.sqrt(.62-x*x)-.04,-4.74],[x,ly+Math.sqrt(.62-x*x)+.04,-4.74],.018,4,false)),...[-.26,.26].map(y=>rod([-.76,ly+y,-4.755],[.76,ly+y,-4.755],.018,4,false)))
  b.both(k=>{
    k.add(F.STEEL,drum([1.05,ly,-4.42],[1.2,ly,-4.42],.13,14,.02),bolt(0,0,0,.05).turned(1,Math.PI/2).moved(1.2,ly,-4.42))
    k.add(F.OWN,box([1.1,ly+.12,-4.42],[.05,.5,.18]))
    ram(k,[1.18,ly+.62,-3.6],[1.12,ly+.42,-4.36],.05,{share:.6,hoses:false})
    k.add(F.STEEL,onto(ring([0,.09,0],.09,.028,8,4),face([.7,1.12,-2.7],X,Y)))
    boltRing(k,face([2,.35,-1.2],[0,0,-1],Y),.31,8,.034,{finish:F.STEEL})
    k.add(F.STEEL,drum([2,.35,-1.2],[2.06,.35,-1.2],.14,12,.02))
    k.add(F.RUBBER,spun([1.4,.95,-1],[1.4,1.3,-1],[[.08,0],[.035,.35]],7))
    k.add(F.BLACK,rod([1.28,1.05,-.72],[1.34,2.2,-.68],.012,5))
    // Its cables run back along the neck.
    k.add(F.RUBBER,...[0,1,2].map(i=>tube(curve([[1.0-i*.07,.72-i*.2,-.5],[1.02-i*.05,.78-i*.2,.0],[.98-i*.05,.6-i*.2,.5],[.9-i*.04,.45-i*.2,.95]],2),.045-.006*i,5)))
    louvres(k,FLANK(1,1.74,-.42,-1.62,.0),.62,.36,5,{deep:.06})
  })
  // Right: three lenses of three sizes on one plate. Left: an eye that turns.
  b.add(F.OWN,soft([1.3,-.42,-3.78],[.62,.98,.5],.06))
  for(const [x,y,r,tint] of [[1.32,-.14,.15,F.WINDOW],[1.18,-.52,.1,F.RED_LENS],[1.43,-.52,.085,F.WINDOW],[1.3,-.76,.06,F.AMBER_LENS]])lens(b,BOW(x,y,-4.02),r,{tint})
  on(b,BOW(1.3,-.42,-4.03),k=>bolts(k,oblong(.6,.95,.06),0,{pitch:.34,inset:.05,r:.02}))
  b.add(F.OWN,soft([-1.3,-.3,-3.7],[.5,.7,.44],.05))
  b.add(F.GREY,drum([-1.34,-.92,-3.86],[-1.34,.06,-3.86],.26,20,.05))
  b.add(F.GAP,rolled(flat(oblong(.36,.5,.05),.004),.26).turned(1,Math.PI).moved(-1.34,-.43,-3.86))
  lens(b,BOW(-1.34,-.32,-4.06),.095,{long:.1})
  lens(b,BOW(-1.34,-.56,-4.06),.07,{long:.09,tint:F.RED_LENS})
  // Below the chin: a grille, a ball with a camera, a wiper for the glass.
  louvres(b,BOW(0,-1.02,-3.9,.6),1.2,.26,4,{deep:.08})
  b.add(F.DARK_STEEL,collar([0,-1.1,-2.6],[0,-1.32,-2.6],.1,.26,18))
  b.add(F.GLOSS_BLACK,lathe([[.22,0],[.2,-.1],[.12,-.19],[0,-.22]],12).moved(0,-1.32,-2.6))
  boltRing(b,BELLY(0,-1.21,-1.6),.42,12,.028)
  b.add(F.OWN,lathe([[.5,-1.14],[.5,-1.2],[.5,-1.2],[0,-1.2]],14).moved(0,0,-1.6))
  // On top a flat radome, a box with its cable and a small dish.
  b.add(F.WHITE,lathe([[.3,1.24],[.3,1.36],[.26,1.42],[0,1.46]],14).moved(-.62,0,-1.5))
  junction(b,ROOF(.55,1.18,-1.35),.34,.3)
  loom(b,[[.2,1.24,-2.6],[.16,1.27,-1.8],[.1,1.27,-1.1],[.06,1,-.35],[.02,.84,.2]],{n:4,r:.026,across:X,out:Y,clamp:.55})
  b.add(F.WHITE,onto(text('UNIT 7',.13,{z:.006}),FLANK(1,1.76,.3,-2.05)),onto(text('UNIT 7',.13,{z:.006}),FLANK(-1,1.76,.3,-2.05)))
  return b
}
export function headPlates(fine){
  const b=new Body(fine)
  b.both(k=>{
    plate(k,face([1.68,-.05,-2.15],[-.15,0,-2.1],Y),oblong(1.9,1.1,.2),{thick:.12,bevel:.04,pitch:.46,inset:.1,r:.036})
    if(k.fine)plate(k,face([1.68,-.05,-2.15],[-.15,0,-2.1],Y),oblong(1.1,.6,.12,.22,.12),{z:.11,thick:.05,bevel:.02,pitch:.42,inset:.08,r:.027,gap:.02})
  })
  // The brow in two halves with the joint between them.
  for(const s of sides)plate(b,face([s*.64,.86,-3.72],X,[0,-.5,-.95]),oblong(1.2,1,.16),{thick:.13,bevel:.045,pitch:.44,inset:.1,r:.036})
  plate(b,ROOF(0,1.14,-2.1,.066),oblong(2.3,1.3,.24,0,.3),{thick:.08,bevel:.03,pitch:.46,inset:.11,r:.03})
  if(fine)on(b,ROOF(0,1.14,-2.1,.066),k=>k.add(F.WHITE,text('07',.5,{z:.086,y:.3})))
  return b
}
// The glass of the lamp, in rings like that of a lighthouse. Dark lines are where the
// texture coordinate comes to the edge.
export function lensGlass(){
  const b=new Body(true),rows=[]
  for(let i=0;i<=6;i++){
    const r=.78*(1-i/6)
    rows.push([r,.0+.05*i/6])
    if(i&&i<6)rows.push([r,.03+.05*i/6])
  }
  const m=lathe(rows,18).turned(0,-Math.PI/2)
  b.add(F.OWN,m.map(v=>{const r=Math.hypot(v[0],v[1]);v[6]=.06+.44*Math.min(1,((r/.13)%1)*2.4);v[7]=.5}).moved(...LENS))
  return b
}
export function visor(){
  const b=new Body(true)
  for(const s of sides)b.add(F.OWN,soft([s*.72,.36,-4.21],[.56,.12,.06],.02))
  return b
}
