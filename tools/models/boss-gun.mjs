import {Body,F,Mesh,TAU,X,Y,Z,between,face,flat,lathe,oblong,on,onto,plus,sides} from './boss-kit.mjs'
import {bolt,boltRing,bolts,box,curve,drum,handle,hatch,hazard,label,plate,ring,rod,rolled,soft,spun,text,tube} from './boss-things.mjs'
import {BOW,FLANK,ROOF} from './boss-hull.mjs'

// The great gun round its trunnions, the barrel points to -z. The five coils that glow
// before it fires are parts of their own.
const ALONG=(z0,z1,rows,n)=>spun([0,0,z0],[0,0,z1],rows,n)
const COIL=i=>-7.65-i*.7

export function gun(fine){
  const b=new Body(fine),n=fine?22:12
  // Breech, sleeve, barrel.
  if(fine){
    b.add(F.OWN,soft([0,0,.25],[1.96,1.86,2],.14),soft([0,0,-2.05],[1.5,1.46,2.6],.12))
    b.add(F.DARK_STEEL,ALONG(-3.3,-3.6,[[.62,0],[.78,0],[.78,0],[.78,.14],[.78,.14],[.66,.3]],n))
  }else b.add(F.OWN,box([0,0,.2],[2,1.9,2.1]),box([0,0,-2.1],[1.55,1.5,2.6]))
  b.add(F.DARK_STEEL,ALONG(-3.2,-12.72,[[.5,0],[.5,7.6],[.5,7.6],[.42,7.7],[.42,9.5],[.42,9.5],[.34,9.52],[.34,9.52],[.34,8.3]],n))
  b.add(F.BLACK,onto(lathe([[0,0],[.35,0]],n).turned(0,Math.PI/2),BOW(0,0,-11.6)))
  jacket(b,n)
  muzzle(b,n)
  recoil(b)
  if(fine)breech(b)
  return b
}
// A sleeve with slots round the hot part, held by bands. The air goes through it.
function jacket(b,n){
  b.add(F.OWN,ALONG(-3.5,-6.35,[[.6,0],[.6,2.85]],n))
  b.add(F.DARK_STEEL,ALONG(-6.35,-7.05,[[.6,0],[.74,.03],[.74,.03],[.74,.6],[.74,.6],[.58,.7]],n))
  if(!b.fine)return
  const slots=new Mesh()
  for(let i=0;i<12;i++)for(let j=0;j<4;j++)slots.add(rolled(flat(oblong(.1,.46),.004),.6).turned(1,TAU*(i+(j&1)*.5)/12).turned(0,-Math.PI/2).moved(0,0,-3.98-j*.62))
  b.add(F.GAP,slots)
  for(const z of [-3.66,-4.29,-4.91,-5.53,-6.18])b.add(F.STEEL,rod([0,0,z-.035],[0,0,z+.035],.635,20))
  boltRing(b,BOW(0,0,-7.0),.66,16,.032)
  // Between the coils: windings of copper, the bus bar over them and its boxes.
  for(let i=0;i<5;i++){
    const z=COIL(i)
    b.add(F.STEEL,rod([0,0,z-.2],[0,0,z+.2],.6,16))
    if(i<4)b.add(F.COPPER,ALONG(z-.21,z-.49,Array.from({length:7},(_,k)=>[k&1?.565:.525,.28*k/6]),14))
    b.add(F.GREY,soft([0,.74,z],[.34,.16,.36],.03))
    b.add(F.RUBBER,tube(curve([[.15,.78,z+.1],[.4,.72,z+.2],[.55,.42,z+.24],[.62,.12,z+.12]],2),.036,4))
  }
  for(const s of sides)b.add(F.COPPER,box([s*.1,.85,-9.05],[.07,.03,3.5]))
  b.add(F.RUBBER,...[-.24,.24].map(x=>tube(curve([[x,.8,-10.6],[x,.86,-9],[x,.82,-7.4],[x*1.2,.86,-6.4],[x*1.4,.9,-5],[x*1.4,.95,-3.2]],2),.038,4)))
}
function muzzle(b,n){
  // The brake: a block with three ports a side, thick edges and a lip that has seen much.
  const w=1.72,h=1.22,z=-11.62
  if(!b.fine){
    b.add(F.OWN,box([0,0,z],[w,h,1.5]),box([0,.72,z],[.5,.26,1.3]))
    for(const s of sides)b.add(F.GAP,onto(flat(oblong(1,.7),.01),FLANK(s,w*.5,0,z)))
    return
  }
  for(const y of sides)b.add(F.OWN,soft([0,y*(h*.5-.13),z],[w,.26,1.5],.06))
  for(const d of [-.64,-.22,.22,.64])b.add(F.OWN,...sides.map(s=>box([s*.6,0,z+d],[.52,h-.3,.2])))
  b.add(F.GAP,box([0,0,z],[.86,h-.4,1.3]))
  b.add(F.STEEL,ALONG(-12.36,-12.5,[[.44,0],[.6,0],[.6,0],[.6,.1],[.6,.1],[.34,.14]],20))
  b.add(F.BLACK,...sides.flatMap(s=>[-.43,0,.43].map(d=>onto(flat(oblong(.22,.7),.002),FLANK(s,.44,0,z+d)))))
  b.add(F.OWN,soft([0,.72,z],[.46,.24,1.24],.05))
  for(const y of sides)b.add(F.DARK_STEEL,...sides.flatMap(s=>[-.6,0,.6].map(d=>onto(bolt(s*.66,d,0,.046),face([0,y*h*.5,z],X,[0,0,-y])))))
  hazard(b,FLANK(1,.862,.47,z),1.36,.14,.13,.003)
  hazard(b,FLANK(-1,.862,.47,z),1.36,.14,.13,.003)
  // A mirror to check the bend of the barrel, as on every long gun.
  b.add(F.GREY,soft([.36,.7,-12.1],[.2,.16,.24],.025))
  b.add(F.WINDOW,onto(flat(oblong(.13,.09),.002),face([.36,.7,-11.98],X,Y)))
}
function recoil(b){
  b.both(k=>{
    const x=.8,y=.62
    if(!k.fine){
      k.add(F.DARK_STEEL,rod([x,y,-.5],[x,y,-4.4],.2,7),box([x*.5,y,-6.1],[.9,.3,.36]))
      k.add(F.CHROME,rod([x,y,-4.4],[x,y,-6.1],.11,6,false))
      return
    }
    k.add(F.DARK_STEEL,spun([x,y,-.5],[x,y,-4.45],[[0,0],[.17,0],[.17,0],[.2,.04],[.2,.04],[.2,3.8],[.2,3.8],[.24,3.8],[.24,3.8],[.24,3.95],[.24,3.95],[.11,3.95]],11))
    for(const z of [-1.3,-2.5,-3.7])k.add(F.OWN,box([x-.06,y,z],[.62,.5,.16]),box([x*.75,y-.2,z],[.5,.3,.16]))
    k.add(F.CHROME,rod([x,y,-4.4],[x,y,-6.1],.11,10,false))
    k.add(F.RUBBER,rod([x,y,-4.44],[x,y,-4.52],.17,10))
    k.add(F.STEEL,drum([x,y,-6.22],[x,y,-6.4],.17,12,.03),bolt(0,0,0,.09).turned(0,Math.PI).moved(x,y,-6.4))
    k.add(F.RUBBER,tube(curve([[x,y+.2,-1],[x+.1,y+.34,-1.2],[x+.08,y+.3,-2.4],[x,y+.32,-3.6],[x,y+.2,-3.9]],2),.036,4))
  })
  if(b.fine)b.add(F.OWN,soft([0,.62,-6.1],[1.98,.34,.4],.06))
}
function breech(b){
  // Plates on the mantlet, the breech block behind it and the lines that move.
  b.both(k=>{
    plate(k,FLANK(1,.98,-.02,.3),oblong(1.5,1.3,.18),{thick:.07,bevel:.025,pitch:.46,inset:.09,r:.033})
    plate(k,FLANK(1,.75,-.12,-2.1),oblong(2.1,.8,.14),{thick:.05,bevel:.02,pitch:.5,inset:.07,r:.028})
    k.add(F.STEEL,onto(ring([0,.08,0],.08,.026,8,4),ROOF(.62,.93,.9)))
    k.add(F.RUBBER,tube(curve([[.5,-.7,1.2],[.7,-.86,.6],[.6,-.95,-.4],[.5,-.84,-1.4]],3),.055,6))
  })
  b.add(F.DARK_STEEL,soft([0,0,1.36],[1.2,1.2,.3],.05),soft([0,-.1,1.56],[.8,.7,.2],.04))
  b.add(F.STEEL,handle(.0,.36,.5,{out:.12,r:.022,z:1.5}),rod([.7,.3,1.3],[.7,.3,1.62],.07,10))
  hatch(b,ROOF(0,.93,.2),.56,.7)
  b.add(F.WHITE,onto(text('270 MM',.13,{z:.055,y:.02}),FLANK(1,.75,-.12,-2.1)),onto(text('270 MM',.13,{z:.055,y:.02}),FLANK(-1,.75,-.12,-2.1)))
  label(b,FLANK(1,1.055,.3,.62),.3,.2,F.RED)
  label(b,FLANK(-1,1.055,.3,.62),.3,.2,F.RED)
  // The eye of the range finder beside the barrel.
  b.add(F.OWN,soft([-.42,.95,-1.6],[.42,.36,1.0],.05))
  b.add(F.WINDOW,onto(flat(oblong(.3,.22,.03),.002),BOW(-.42,.96,-2.1)))
  b.add(F.DARK_STEEL,box([-.42,1.15,-2.16],[.44,.02,.2]))
}

// A radiator of the right side: its armour faces out, the slats face the deck until it
// swings open. Turned upside down it is the left one, so nothing on it can be read.
export function wing(fine){
  const b=new Body(fine)
  const f=face([.24,0,-2.4],[0,0,-1],Y)
  plate(b,f,oblong(4.6,2.6,.42),{thick:.24,bevel:.08,pitch:.6,inset:.16,r:.048,gap:0})
  b.add(F.GAP,box([.19,0,-2.4],[.06,2.3,4.3]))
  b.add(F.DARK_STEEL,...sides.map(s=>box([.12,s*1.21,-2.4],[.24,.18,4.56])),box([.12,0,-.2],[.24,2.3,.2]),box([.12,0,-4.58],[.24,2.3,.2]),box([.1,0,-2.4],[.2,2.3,.12]))
  const slats=new Mesh(),n=fine?13:6
  for(let i=0;i<n;i++)slats.add(box([0,0,0],[.2,fine?.022:.04,4.24]).turned(2,-.55).moved(.09,-1.05+2.1*i/(n-1),-2.4))
  b.add(F.STEEL,slats)
  if(!fine)return b
  for(const s of sides){
    plate(b,f,oblong(1.9,2,.2,s*1.12),{z:.23,thick:.05,bevel:.02,pitch:.7,inset:.1,r:.034,gap:.02})
    // Headers with their pipes, the knuckles of the hinge.
    b.add(F.COPPER,rod([.05,s*1.02,-.32],[.05,s*1.02,-4.46],.055,7),...[-1.2,-2.4,-3.6].map(z=>rod([.05,s*1.02,z-.05],[.05,s*1.02,z+.05],.085,7)))
    b.add(F.OWN,soft([.12,s*.9,-.06],[.34,.3,.3],.05),soft([.12,s*.3,-.06],[.34,.24,.3],.05))
    b.add(F.STEEL,onto(ring([1.9,s*1.0,.27],.08,.026,8,4),f))
    hazard(b,face([.482,s*1.14,-2.4],[0,0,-1],Y),3.4,.12,.14,.003)
  }
  for(let i=0;i<11;i++)b.add(F.ALUMINIUM,box([.13,0,-.5-i*.38],[.1,2.1,.016]))
  return b
}

// Twin cannons in their ball under the bow, round the middle of the ball.
export function chin(fine){
  const b=new Body(fine),n=fine?16:9
  b.add(F.DARK_STEEL,lathe(fine?[[0,-.55],[.3,-.49],[.52,-.3],[.64,0],[.58,.24],[.5,.36],[.5,.36],[.4,.42],[0,.42]]:[[0,-.55],[.5,-.32],[.64,0],[.5,.38],[0,.42]],n))
  b.add(F.OWN,fine?soft([0,.04,-.42],[1.02,.68,1.2],.09):box([0,.05,-.4],[1,.7,1.25]))
  for(const s of sides){
    const x=s*.26,y=-.05
    b.add(F.DARK_STEEL,spun([x,y,-.9],[x,y,-2.98],fine?[[.13,0],[.13,.55],[.13,.55],[.085,.6],[.075,1.62],[.075,1.62],[.12,1.66],[.12,1.66],[.12,2.06],[.12,2.06],[.05,2.08],[.05,2.08],[.05,1.9]]:[[.13,0],[.1,.6],[.08,1.6],[.12,1.7],[.12,2.08],[0,2.08]],fine?9:5))
    if(!fine)continue
    // Jackets with holes, brakes with slots, a feed from the magazine behind.
    const holes=new Mesh()
    for(let i=0;i<6;i++)for(let j=0;j<3;j++)holes.add(rolled(flat(oblong(.05,.09),.002),.13).turned(1,TAU*(i+j*.5)/6).turned(0,-Math.PI/2).moved(x,y,-1.02-j*.15))
    b.add(F.GAP,holes)
    for(let k=0;k<3;k++)for(const e of sides)b.add(F.GAP,onto(flat(oblong(.06,.13),.002),face([x+e*.12,y,-2.62-k*.1],[0,0,-e],Y)))
    const feed=curve([[s*.5,.0,-.35],[s*.74,.04,-.3],[s*.8,.22,-.05],[s*.66,.4,.1]],3)
    for(let i=1;i<feed.length;i++)b.add(i&1?F.BRASS:F.DARK_STEEL,onto(box([0,0,0],[.26,.08,.1]),face(between(feed[i-1],feed[i],.5),Z,plus(feed[i],feed[i-1],-1))))
  }
  if(!fine)return b
  on(b,ROOF(0,.38,-.42),k=>{plate(k,face([0,0,0],X,Y),oblong(.7,.8,.1),{thick:.03,bevel:.01,pitch:.34,inset:.07,r:.024,gap:.02})})
  for(const s of sides)on(b,FLANK(s,.51,.05,-.42),k=>bolts(k,oblong(1,.56,.08),0,{pitch:.34,inset:.07,r:.026}))
  b.add(F.OWN,soft([0,.28,-1.05],[.3,.24,.24],.04))
  b.add(F.WINDOW,rod([0,.28,-1.17],[0,.28,-1.18],.08,14))
  b.add(F.RUBBER,tube(curve([[.12,.4,-.1],[.14,.56,.06],[.1,.6,.24]],4),.03,6),tube(curve([[-.12,.4,-.1],[-.14,.56,.06],[-.1,.6,.24]],4),.03,6))
  return b
}
