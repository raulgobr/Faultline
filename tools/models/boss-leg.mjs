import {Body,F,Mesh,TAU,X,Y,Z,face,flat,hollow,lathe,oblong,on,onto,sides,slab} from './boss-kit.mjs'
import {boltRing,box,curve,drum,hatch,hazard,junction,label,ladder,loom,plate,railing,ram,ring,rod,soft,spun,text,tube,worklight} from './boss-things.mjs'
import {SHIN,RAM} from '../../src/game/boss-mesh.js'

// Both limbs hang down from their joint, +z is the outside of the bend. On the walk the
// thigh lies nearly flat: its +z side is a deck to walk on, the street sees its -z side.
export const girth=(y,w,d,c=.3,z=0)=>{
  const a=w*.5,b=d*.5
  return [[a-c,y,z+b],[a,y,z+b-c],[a,y,z-b+c],[a-c,y,z-b],[c-a,y,z-b],[-a,y,z-b+c],[-a,y,z+b-c],[c-a,y,z+b]]
}
// A length of box girder between two joints, its ends turned in so that a gap stays.
const length=(b,rows)=>{
  const [first,last]=[rows[0],rows.at(-1)],lip=.07
  if(!b.fine)return b.add(F.OWN,hollow(rows.map(r=>girth(...r)),{ends:false}))
  const less=([y,w,d,c,z],dy)=>[y+dy,w-lip*2,d-lip*2,c,z]
  return b.add(F.OWN,hollow([less(first,0),[first[0]-lip,...first.slice(1)],...rows.slice(1,-1),[last[0]+lip,...last.slice(1)],less(last,0)].map(r=>girth(...r))))
}
const FRONT=(y,z,lean=0)=>face([0,y,z],X,[0,1,lean]),BACK=(y,z,lean=0)=>face([0,y,z],[-1,0,0],[0,1,lean])
const FLANK=(s,x,y,z,lean=0)=>face([s*x,y,z],[0,0,-s],[s*lean,1,0])

function bearing(b,x,r){
  // Both ends of an axle: cover, bolts, spokes, the pin in the middle with its nipple.
  b.both(k=>{
    k.add(F.DARK_STEEL,k.fine?drum([x-.3,0,0],[x,0,0],r,15,.07):rod([x-.3,0,0],[x,0,0],r,9))
    if(!k.fine)return
    const f=face([x,0,0],[0,0,-1],Y),up=m=>onto(m.turned(0,Math.PI/2),f)
    k.add(F.STEEL,up(lathe([[r*.9,.004],[r*.86,.02],[r*.82,.004]],15)))
    k.add(F.OWN,up(lathe([[r*.66,0],[r*.66,.06],[r*.62,.09],[r*.62,.09],[0,.09]],12)))
    k.add(F.STEEL,up(lathe([[r*.3,.08],[r*.3,.15],[r*.3,.15],[0,.16]],8)))
    k.add(F.BRASS,rod([x+.15,0,0],[x+.22,0,0],.028,5))
    boltRing(k,f,r*.76,12,.05)
    boltRing(k,f,r*.5,6,.034,{finish:F.STEEL,z:.09})
    for(let i=0;i<6;i++)k.add(F.OWN,onto(box([0,r*.47,.115],[.08,r*.28,.05]).turned(2,TAU*i/6),f))
  })
}

export function thigh(fine){
  const b=new Body(fine)
  // The ball in the hip, and two lengths of girder with their machinery between them.
  b.add(F.DARK_STEEL,lathe([[.7,1.05],[1.22,.45],[1.3,0],[1.22,-.45],[.95,-.85]],fine?16:9))
  b.add(F.DARK_STEEL,hollow([girth(-.5,1.5,1.7,.3),girth(-7,1.3,1.5,.3)],{ends:false}))
  length(b,[[-.95,1.96,2.2,.36],[-2.2,2.14,2.66,.4],[-3.55,2.11,2.6,.4]])
  length(b,[[-3.78,2.1,2.58,.4],[-5.4,2,2.42,.4],[-6.5,1.78,2,.38]])
  // Two forks hold the axle of the knee.
  b.both(k=>k.add(F.OWN,onto(slab([[-.72,-1.05],[.72,-1.05],[.86,.55],[.6,.95],[-.6,.95],[-.86,.55]],.18,{bevel:.05,from:-.18,closed:true}),face([.86,-7.1,0],[0,0,-1],Y))))
  if(!fine){
    b.add(F.DARK_STEEL,box([0,-2.35,-1.42],[1,.8,.6]))
    b.both(k=>k.add(F.DARK_STEEL,rod([.92,-1.4,-1.2],[.92,-6.4,-1.1],.1,5,false)))
    railing(b,[[.86,-1.5,1.3],[.86,-6,1.16]],{up:Z,pitch:2.2})
    railing(b,[[-.86,-1.5,1.3],[-.86,-6,1.16]],{up:Z,pitch:2.2})
    return b
  }
  // What shows in the gap: rings of pipe, valves and a row of studs.
  for(const y of [-3.62,-3.71])b.add(F.COPPER,tube(girth(y,1.86,2.3,.3).concat([girth(y,1.86,2.3,.3)[0]]),.03,4))
  // The deck on top: rough strips, eyes to lift it by, rails on both sides.
  on(b,FRONT(-2.4,1.32,.012),k=>{
    k.add(F.BLACK,flat(oblong(.6,2.1),.004))
    for(let i=0;i<8;i++)k.add(F.STEEL,box([0,-.92+i*.26,.006],[.56,.03,.014]))
  })
  on(b,FRONT(-5.15,1.24,.07),k=>{
    k.add(F.BLACK,flat(oblong(.56,2.2),.006))
    for(let i=0;i<8;i++)k.add(F.STEEL,box([0,-.96+i*.27,.008],[.52,.03,.014]))
  })
  for(const s of sides){
    railing(b,[[s*.86,-1.5,1.24],[s*.88,-3.4,1.32],[s*.86,-6.1,1.1]],{up:Z,pitch:1.15,h:.95})
    b.add(F.STEEL,onto(ring([0,.09,0],.09,.026,8,4),face([s*.62,-1.2,1.18],Y,Z)),onto(ring([0,.09,0],.09,.026,8,4),face([s*.62,-6.2,1.08],Y,Z)))
  }
  // The street sees the lines to the knee: pipes in brackets, a manifold, cables.
  for(const [x,r] of [[.62,.08],[.82,.055],[-.62,.08],[-.82,.055]]){
    b.add(r<.06?F.COPPER:F.STEEL,tube([[x,-1.3,-1.18],[x,-2.2,-1.42],[x,-5.4,-1.3],[x,-6.6,-1.04]],r,7))
    for(const [y,z] of [[-2.9,-1.394],[-4.4,-1.34],[-5.7,-1.24]])b.add(F.DARK_STEEL,box([x,y,z],[r*2.9,.1,r*2.9]))
  }
  for(const y of [-3.05,-4.45])b.add(F.OWN,box([0,y,-1.33],[1.9,.12,.12]))
  b.add(F.GREY,soft([0,-4.95,-1.38],[.5,.7,.24],.03))
  b.add(F.BRASS,...[-.14,.14].flatMap(x=>[-.18,.04,.24].map(y=>rod([x,-4.95+y,-1.5],[x,-4.95+y,-1.58],.05,6))))
  for(const [i,x] of [-.17,0,.17].entries())b.add(F.RUBBER,tube(curve([[x,-5.3,-1.38],[x*1.3,-5.55,-1.46],[x*1.8,-6.2,-1.32],[x*2.4,-6.75,-1.14+i*.04]],3),.038,5))
  b.add(F.DARK_STEEL,...sides.map(s=>soft([s*.44,-2.3,-1.36],[.2,.9,.72],.05)),rod([-.64,RAM.from[1],RAM.from[2]],[.64,RAM.from[1],RAM.from[2]],.16,10))
  worklight(b,BACK(-6.15,-1.16,-.1),.2)
  // Flanks: a door, a loom that runs to the knee, labels.
  on(b,FLANK(1,1.06,-5.05,0,-.03),k=>{hatch(k,face([.25,.1,.06],X,Y),.52,.78)})
  loom(b,[[-1.0,-1.1,.55],[-1.09,-2.2,.72],[-1.06,-4.4,.75],[-1.0,-6.1,.55],[-1.08,-6.9,.2]],{n:4,r:.032,across:Z,out:[-1,0,0],clamp:1.1})
  return b
}
// The thick plates in their lighter colour, bolted over the girders.
export function thighPlates(fine){
  const b=new Body(fine)
  b.both(k=>{
    plate(k,FLANK(1,1.09,-2.4,.0,.02),[[-1,-1],[1,-1],[1,.85],[.62,1.12],[-.62,1.12],[-1,.85]],{thick:.15,pitch:.56,inset:.12,r:.042})
    plate(k,FLANK(1,1.065,-5.02,0,-.045),[[-.72,-1.18],[.72,-1.18],[.9,1.08],[-.9,1.08]],{thick:.13,pitch:.6,inset:.11,r:.038})
    if(!k.fine)return
    // A second layer on the first, and the marks where rounds have hit it.
    plate(k,FLANK(1,1.24,-2.48,.0,.02),oblong(1.24,1.2,.16),{thick:.06,bevel:.03,pitch:.7,inset:.1,r:.029,gap:.03})
  })
  if(fine){
    on(b,FLANK(1,1.31,-2.48,0,.02),k=>k.add(F.WHITE,text('NO STEP',.13,{y:-.42})).add(F.RED,flat([[-.1,-.02],[.1,-.02],[0,.16]],.004)))
    on(b,FLANK(-1,1.31,-2.48,0,.02),k=>k.add(F.WHITE,text('07',.62,{bold:1})))
    for(const s of sides)on(b,FLANK(s,1.2,-5.02,0,-.045),k=>hazard(k,face([0,-1.02,0],X,Y),1.36,.16,.12,.006))
  }
  for(const s of sides)plate(b,face([s*.62,-2.4,1.33],X,[0,1,.02]),oblong(.44,2.1,.08),{thick:.09,bevel:.03,pitch:.8,inset:.08,r:.03})
  for(const s of sides)plate(b,face([s*.6,-5.1,1.23],X,[0,1,.075]),oblong(.4,2.2,.08),{thick:.09,bevel:.03,pitch:.8,inset:.08,r:.03})
  return b
}

function knee(b){
  bearing(b,1.44,.92)
  // The drum turns between two seals, with ribs round it.
  const ribs=[-.78,0,.78].flatMap(x=>[[1.26,x+1],[1.33,x+1.05],[1.26,x+1.1]])
  b.add(F.OWN,spun([-1.05,0,0],[1.05,0,0],b.fine?[[0,0],[1.14,0],[1.14,0],[1.26,.1],...ribs,[1.26,2],[1.14,2.1],[1.14,2.1],[0,2.1]]:[[0,0],[1.14,0],[1.26,.1],[1.26,2],[1.14,2.1],[0,2.1]],b.fine?17:10))
  if(!b.fine)return
  b.both(k=>{
    k.add(F.RUBBER,onto(lathe([[1.08,0],[1.02,.05],[.9,.05]],16).turned(0,Math.PI/2),face([1.05,0,0],[0,0,-1],Y)))
    // Hoses come to the axle, where the bend does not pull at them.
    for(const [r,z] of [[.052,-.44],[.04,-.6]])k.add(F.RUBBER,tube(curve([[1.5,-.1,z*.5],[1.68,-.34,z*.8],[1.58,-1,z*1.5],[1.24,-1.7,z*1.7],[1.03,-2.3,z*1.6]],2),r,5))
    k.add(F.STEEL,rod([1.4,-.1,-.24],[1.62,-.1,-.24],.14,8))
  })
}
export function shin(fine){
  const b=new Body(fine)
  knee(b)
  b.add(F.DARK_STEEL,hollow([girth(-.8,1.25,1.4,.3),girth(-5,1.4,1.5,.3),girth(-11.5,.8,.86,.2)],{ends:false}))
  length(b,[[-1.02,1.62,1.86,.36,.02],[-2.4,1.94,2.28,.42,.08],[-3.9,1.86,2.14,.4,.07]])
  length(b,[[-4.1,1.84,2.12,.4,.07],[-6.6,1.58,1.8,.36,.03]])
  length(b,[[-6.8,1.55,1.77,.35,.03],[-9.2,1.27,1.42,.3,.01]])
  length(b,[[-9.4,1.24,1.4,.3,.01],[-11.35,1.05,1.16,.26,0]])
  // The ball of the ankle between its two lugs.
  b.add(F.STEEL,lathe([[.2,.72],[.5,.56],[.72,.22],[.75,0],[.7,-.28],[.5,-.56],[.2,-.72]],fine?14:7).moved(0,-SHIN,0))
  b.add(F.DARK_STEEL,hollow([girth(-11.3,.98,1.08,.24),girth(-11.9,1.1,1.1,.24),girth(-12.25,.9,.9,.24)]))
  // Twin struts behind it, each with its rod down to the ankle.
  for(const s of sides)ram(b,[s*.5,-3.05,-1.3],[s*.44,-11.25,-1.02],.225,{share:.53,finish:F.DARK_STEEL,bore:.52,side:X})
  if(!fine){
    b.add(F.DARK_STEEL,box([0,-3.1,-1.12],[1.5,.4,.6]),box([0,-7.45,-1.02],[1.44,.3,.5]),box([0,-11.25,-.76],[1.3,.4,.6]))
    b.add(F.RUBBER,rod([.74,-2.2,-.95],[.55,-11,-.55],.09,4,false))
    return b
  }
  shinDetail(b)
  return b
}
function shinDetail(b){
  // Brackets of the struts with their pins.
  for(const [y,z,w] of [[-3.08,-1.12,1.62],[-7.42,-1.0,1.5],[-11.25,-.74,1.36]]){
    b.add(F.OWN,soft([0,y,z],[w,.34,.52],.06))
    b.add(F.STEEL,rod([-w*.5-.06,y,z-.16],[w*.5+.06,y,z-.16],.085,8))
  }
  // Between them an accumulator, a manifold and what leads there.
  b.add(F.GREY,spun([0,-3.6,-1.22],[0,-5.1,-1.22],[[0,0],[.12,.03],[.17,.12],[.17,1.36],[.12,1.46],[0,1.48]],9))
  b.add(F.STEEL,...[-3.95,-4.75].map(y=>rod([0,y-.03,-1.22],[0,y+.03,-1.22],.19,9)))
  b.add(F.GREY,soft([0,-5.72,-1.05],[.44,.5,.3],.03))
  b.add(F.BRASS,...sides.flatMap(s=>[-5.6,-5.82].map(y=>rod([s*.11,y,-1.2],[s*.11,y,-1.27],.045,6))))
  for(const s of sides){
    b.add(F.RUBBER,tube(curve([[s*.12,-5.95,-1.1],[s*.16,-6.2,-1.24],[s*.34,-6.7,-1.3],[s*.42,-7.1,-1.44]],2),.036,5))
    b.add(F.RUBBER,tube(curve([[s*.1,-7.6,-1.02],[s*.14,-8.6,-1.06],[s*.12,-9.9,-.92],[s*.2,-10.9,-.8],[s*.34,-11.6,-.62],[s*.42,-12.1,-.66]],2),.042,5))
  }
  // The rungs that the crew climbs, on the right flank, with a small landing on the way.
  ladder(b,face([.97,-6.5,.02],[0,0,-1],[.045,1,0]),4.4)
  ladder(b,face([.66,-11.2,0],[0,0,-1],[.062,1,0]),4.4)
  b.add(F.GALVANISED,box([1.1,-6.62,0],[.44,.03,.72]),...sides.map(s=>rod([.86,-6.95,s*.3],[1.28,-6.63,s*.3],.02,4,false)))
  // On the left one its lines, a box and a door.
  loom(b,[[-.98,-1.4,-.3],[-1,-2.6,-.3],[-.97,-4.2,-.3],[-.83,-6.7,-.24],[-.68,-9.2,-.2],[-.57,-11.2,-.16]],{n:4,r:.036,across:Z,out:[-1,0,0],clamp:1})
  on(b,FLANK(-1,.94,-5.2,.1,-.05),k=>hatch(k,face([-.24,.2,.0],X,Y),.46,.72))
  junction(b,FLANK(-1,.76,-8.25,.25,-.055),.32,.44)
  junction(b,FLANK(-1,.64,-10.3,.2,-.055),.26,.34)
  worklight(b,FRONT(-11.0,.6,-.05),.2)
  worklight(b,face([.98,-4.55,-.72],[0,0,-1],Y),.17)
  // What shows in the gaps: pipes round the core, and the posts between two lengths.
  for(const [y,w,d,x] of [[-4,1.66,1.94,.93],[-6.7,1.4,1.62,.77],[-9.3,1.1,1.26,.62]]){
    const g=girth(y,w,d,.3,.03)
    b.add(F.COPPER,tube(g.concat([g[0]]),.032,4))
    for(const s of sides)b.add(F.STEEL,...[-.35,.35].map(z=>rod([s*(x-.12),y-.16,z],[s*(x-.12),y+.16,z],.05,5,false)))
  }
}
export function shinPlates(fine){
  const b=new Body(fine)
  // The cap of the knee in three folds.
  for(const [y,z,lean,h] of [[.62,1.12,-.95,.62],[.06,1.31,-.12,.66],[-.6,1.2,.52,.7]])plate(b,FRONT(y,z,lean),oblong(1.9,h,.14),{thick:.17,bevel:.055,pitch:.62,inset:.11,r:.044})
  // Greaves that overlap like shingles, wider at the top.
  for(const [y,z,lean,w,h,t] of [[-2.5,1.27,.03,1.72,2.05,.2],[-4.95,1.12,.075,1.56,2.3,.19],[-7.4,.92,.085,1.34,2.2,.17],[-9.75,.7,.09,1.1,2.1,.15]]){
    plate(b,FRONT(y,z,lean),[[-w*.42,-h*.5],[w*.42,-h*.5],[w*.5,-h*.32],[w*.5,h*.4],[w*.4,h*.5],[-w*.4,h*.5],[-w*.5,h*.4],[-w*.5,-h*.32]],{thick:t,pitch:.7,inset:.12,r:.038})
    if(!fine)continue
    // A rib down the middle and the studs that keep the next one off it.
    on(b,FRONT(y,z,lean),k=>k.add(F.OWN,slab(oblong(w*.34,h*.72,.08),t+.05,{bevel:.03,from:t-.02})))
    b.add(F.DARK_STEEL,...sides.map(s=>onto(box([s*w*.33,h*.5+.03,.04],[.16,.12,.16]),FRONT(y,z,lean))))
  }
  b.both(k=>{
    plate(k,FLANK(1,.975,-2.5,.38,.0),oblong(.86,2.1,.18),{thick:.1,bevel:.035,pitch:1,inset:.1,r:.032})
    plate(k,FLANK(1,.9,-5.35,.4,-.05),oblong(.66,2.1,.14),{thick:.09,bevel:.03,pitch:1,inset:.09,r:.029})
    plate(k,FLANK(1,.74,-8,.36,-.055),oblong(.5,1.9,.12),{thick:.08,bevel:.03,pitch:1,inset:.08,r:.028})
  })
  if(!fine)return b
  on(b,FRONT(-2.5,1.27,.03),k=>k.add(F.WHITE,text('07',.44,{z:.253,bold:1,y:.5})))
  on(b,FRONT(-4.95,1.12,.075),k=>hazard(k,face([0,-.93,.19],X,Y),1.2,.2,.13,.006))
  on(b,FRONT(-9.75,.7,.09),k=>k.add(F.WHITE,text('KEEP CLEAR',.1,{z:.204,y:-.1}).turned(2,0)).add(F.WHITE,text('8 M',.14,{z:.204,y:-.32})))
  on(b,FLANK(-1,.975,-2.5,.38),k=>k.add(F.WHITE,text('GREASE 40 H',.07,{z:.104,y:.5})))
  label(b,FLANK(1,1.077,-2.0,.38),.3,.2,F.RED)
  label(b,FLANK(1,.99,-5.0,.4,-.05),.24,.16)
  return b
}

// The ram that bends the knee is drawn three metres long and set to its length by the
// game. The cylinder and its rod are two pieces.
export function cylinder(fine){
  const b=new Body(fine)
  b.add(F.OWN,rod([0,-1.4,0],[0,1.3,0],.33,fine?16:8,!fine))
  if(!fine)return b
  const cap=(from,to)=>spun([0,from,0],[0,to,0],[[0,0],[.39,0],[.39,0],[.39,to-from],[.39,to-from],[.19,to-from]],16)
  b.add(F.DARK_STEEL,cap(-1.34,-1.14),cap(1.16,1.4),rod([-.3,-1.42,0],[.3,-1.42,0],.3,12))
  b.add(F.RUBBER,rod([0,1.4,0],[0,1.5,0],.26,12))
  const ties=new Mesh()
  for(let i=0;i<6;i++){
    const a=TAU*(i+.5)/6,x=Math.cos(a)*.365,z=Math.sin(a)*.365
    ties.add(rod([x,-1.14,z],[x,1.16,z],.022,4,false),rod([x,1.4,z],[x,1.45,z],.045,5))
  }
  b.add(F.STEEL,ties)
  b.add(F.RUBBER,tube(curve([[.12,-1.2,-.36],[.12,-1.1,-.52],[.1,-.3,-.44],[.12,.6,-.44],[.12,1.1,-.54],[.12,1.28,-.36]],2),.05,6))
  b.add(F.YELLOW,rod([0,.2,0],[0,.34,0],.336,16,false))
  return b
}
export function piston(fine){
  const b=new Body(fine)
  b.add(F.CHROME,rod([0,-1.5,0],[0,1.42,0],.18,fine?14:6,false))
  if(fine)b.add(F.DARK_STEEL,rod([0,1.22,0],[0,1.34,0],.24,10),rod([-.26,1.42,0],[.26,1.42,0],.24,10))
  return b
}
