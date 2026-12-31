import {Body,F,Mesh,TAU,X,Y,Z,face,flat,hollow,lathe,merge,oblong,on,onto,plus,sides,slab,rib} from './boss-kit.mjs'
import {bolt,boltRing,box,collar,curve,drum,handle,hatch,hazard,label,ladder,loom,louvres,plate,railing,ring,rod,rolled,rungs,soft,spun,text,tube,worklight} from './boss-things.mjs'
import {HIPS,CHIN,NECK} from '../../src/game/boss-mesh.js'

// The hull round its middle: sixteen metres, four hips, and a belly that the street
// looks up at. Down there hang the frame, the tanks, a gangway and the lamps.
const M=[-1,0,0],DOWN=[0,0,-1]
export const ROOF=(x,y,z,lean=0)=>face([x,y,z],X,[0,lean,-1]),BELLY=(x,y,z)=>face([x,y,z],X,Z)
export const BOW=(x,y,z,lean=0)=>face([x,y,z],M,[0,1,lean]),STERN=(x,y,z,lean=0)=>face([x,y,z],X,[0,1,lean])
export const FLANK=(s,x,y,z,lean=0,yaw=0)=>face([s*x,y,z],[s*yaw,0,-s],[s*lean,1,0])

const RIBS=[rib(-8.1,[2,.45],[2.5,.1,-.7],[1.9,-1.1]),rib(-6.4,[2.9,2.05],[3.5,1.2,-1.1],[2.5,-2.05]),rib(-3.7,[3.5,2.3],[4.1,1.4,-1.1],[2.9,-2.3]),
  rib(4.6,[3.5,2.3],[4.1,1.4,-1.1],[2.9,-2.3]),rib(6.9,[3.1,2.1],[3.6,1.2,-.9],[2.5,-1.95]),rib(8.1,[2.4,1.2],[2.8,.6,-.5],[2,-1.1])]

export function hull(fine){
  const b=new Body(fine)
  b.add(F.OWN,hollow(RIBS))
  // The welds along its folds.
  if(fine)for(let k=0;k<8;k++)b.add(F.OWN,tube(RIBS.map(r=>r[k]),.032,4))
  if(fine)for(const r of RIBS.slice(1,-1))b.add(F.OWN,tube([...r,r[0]],.026,3))
  race(b)
  for(const [x,y,z] of HIPS)hip(b,x,y,z)
  belly(b)
  bow(b)
  stern(b)
  flank(b)
  return b
}
// The ring that the deck turns on.
function race(b){
  const n=b.fine?40:18
  b.add(F.DARK_STEEL,lathe([[3.62,2.26],[3.62,2.38],[3.62,2.38],[3.46,2.42],[3.46,2.42],[3.0,2.42]],n).moved(0,0,.4))
  if(b.fine)boltRing(b,face([0,2.405,.4],X,DOWN),3.54,36,.042)
}
function hip(b,x,y,z){
  const s=Math.sign(x),n=b.fine?15:9,at=(r,h)=>[r,y+h]
  const turned=(finish,rows)=>b.add(finish,lathe(rows.map(([r,h])=>at(r,h)),n).moved(x,0,z))
  turned(F.OWN,[[1.46,-1.2],[1.46,1.2]])
  turned(F.DARK_STEEL,[[0,-1.76],[.9,-1.76],[.9,-1.76],[1,-1.68],[1,-1.68],[1.05,-1.42],[1.05,-1.42],[1.5,-1.42],[1.5,-1.42],[1.62,-1.36],[1.62,-1.36],[1.62,-1.14],[1.62,-1.14],[1.46,-1.14]])
  turned(F.DARK_STEEL,[[1.46,1.14],[1.62,1.14],[1.62,1.14],[1.62,1.38],[1.62,1.38],[1.52,1.46],[1.52,1.46],[1.02,1.46],[1.02,1.46]])
  turned(F.OWN,[[1.02,1.44],[1.02,1.7],[1.02,1.7],[.96,1.76],[.96,1.76],[0,1.76]])
  // It is welded to the hull by a heavy box.
  b.add(F.OWN,b.fine?soft([x*.8,y,z],[2.1,2,2.5],.1):box([x*.8,y,z],[2.1,2,2.5]))
  const stripe=face([x,y+1.26,z],X,Y),turns=m=>rolled(m,1.622)
  if(!b.fine){
    for(let i=0;i<6;i++)b.add(F.YELLOW,onto(turns(flat(oblong(.6,.2),.01)).turned(1,TAU*i/6),stripe))
    return
  }
  for(let i=0;i<24;i++){
    const a=TAU*(i+.5)/24,cell=turns(flat([[-.09,-.1],[.05,-.1],[.13,.1],[-.01,.1]],.006)).turned(1,a)
    b.add(F.YELLOW,onto(cell,stripe))
  }
  const ribs=new Mesh()
  for(let i=0;i<13;i++){
    const a=TAU*(i+.5)/13
    if(Math.sin(a)*s<-.55)continue
    ribs.add(box([0,0,1.53],[.08,2.3,.17]).turned(1,a))
  }
  b.add(F.OWN,ribs.moved(x,y,z))
  boltRing(b,face([x,y+1.46,z],X,DOWN),1.28,15,.055)
  boltRing(b,face([x,y-1.42,z],X,Z),1.28,15,.05)
  boltRing(b,face([x,y-1.76,z],X,Z),.7,9,.05)
  b.add(F.STEEL,collar([x,y-1.8,z],[x,y-1.7,z],.24,.4,18),rod([x,y-1.9,z],[x,y-1.7,z],.1,8))
  // Its lid, with the wheel that opens it, and eyes for the crane.
  hatch(b,ROOF(x,y+1.76,z),.8,.8)
  for(const a of [.8,3.9])b.add(F.STEEL,ring([0,.1,0],.09,.03,8,4).turned(1,a).moved(x+Math.sin(a)*1.5,y+1.44,z+Math.cos(a)*1.5))
  // The street reads these.
  label(b,face([x+s*1.05,y-.2,z+Math.sign(z)*1.05],[Math.sign(z)*1,0,-s*1],Y),.36,.26,F.RED)
  // Hoses from the hull round the housing down to its bottom.
  for(let i=0;i<3;i++){
    const u=-Math.sign(z),d=.16*i
    b.add(F.RUBBER,tube(curve([[x-s*1.55,y-.75-d*.3,z+u*(1.32+d*.5)],[x-s*.9,y-.95-d*.4,z+u*(1.62+d*.4)],[x-s*.2,y-1.35-d*.3,z+u*(1.5+d*.3)],[x-s*.05,y-1.72,z+u*(.95-d*.6)]],2),.058-.007*i,5))
  }
}
function belly(b){
  const f=b.fine
  // Two girders under the keel with cross beams between them.
  b.add(F.DARK_STEEL,box([0,-2.4,.4],[3.8,.3,9.7]))
  b.both(k=>{
    k.add(F.OWN,box([1.78,-2.86,.4],[.09,.66,9.6]),box([1.78,-3.19,.4],[.36,.06,9.6]),box([1.78,-2.56,.4],[.36,.05,9.6]))
    if(!f)return
    for(let i=0;i<8;i++){
      const z=-3.8+i*1.16
      k.add(F.GAP,...[1.83,1.73].map(x=>onto(lathe([[0,.002],[.17,.002]],9).turned(0,Math.PI/2),face([x,-2.86,z],[0,0,x>1.78?-1:1],Y))))
      k.add(F.OWN,box([1.78,-2.86,z+.58],[.3,.6,.03]))
    }
    k.add(F.STEEL,...Array.from({length:11},(_,i)=>bolt(0,0,0,.029).turned(0,Math.PI/2).moved(1.9,-3.22,-4.2+i*.9)))
    // Flat panels beside the girders, with drains and slots.
    for(const z of [-2.6,-.4,1.8,3.8])plate(k,BELLY(2.42,-2.3,z),oblong(.82,z===3.8?1.5:2,.12),{thick:.05,bevel:.02,pitch:1.6,inset:.08,r:.029,gap:.02})
    louvres(k,BELLY(2.42,-2.36,.7),.5,.62,6)
    k.add(F.RUBBER,...[0,.09,.18].map(d=>tube(curve([[2.06+d*.5,-2.36,-4.4],[2.06+d*.5,-2.4,-2],[2.08+d*.5,-2.38,.8],[2.06+d*.5,-2.4,4.9]],2),.036,4)))
    worklight(k,BELLY(1.78,-3.23,-3.55),.26)
    worklight(k,BELLY(1.78,-3.23,3.6),.26)
  })
  for(let i=0;i<(f?9:4);i++){
    const z=f?-4+i*1.1:-3.6+i*2.7
    b.add(F.OWN,box([0,-2.72,z],[3.5,.3,.12]))
    if(!f)continue
    b.add(F.OWN,box([0,-2.88,z],[3.5,.04,.28]))
    if(i<8)b.add(F.DARK_STEEL,rod([(i&1?1:-1)*1.66,-2.8,z+.1],[(i&1?-1:1)*1.66,-2.8,z+1],.045,6,false))
  }
  // Tanks in their straps, and pipes with flanges between them.
  for(const s of sides){
    const rows=f?[[0,0],[.36,.14],[.42,.32],[.42,3.4],[.36,3.58],[0,3.72]]:[[0,0],[.42,.3],[.42,3.4],[0,3.72]]
    b.add(s>0?F.GREY:F.OWN,spun([s*1.12,-3.02,-3.9],[s*1.12,-3.02,-.2],rows,f?13:8))
    if(!f)continue
    for(const z of [-3.3,-2.05,-.8])b.add(F.STEEL,rod([s*1.12,-3.02,z-.04],[s*1.12,-3.02,z+.04],.445,13),box([s*1.56,-2.86,z],[.05,.3,.08]))
    b.add(F.BRASS,drum([s*1.12,-3.02,-.2],[s*1.12,-3.02,.02],.09,10,.02),onto(ring([0,0,0],.11,.016,8,3),face([s*1.12,-3.02,.03],X,Y)))
    b.add(F.COPPER,tube(curve([[s*1.12,-3.02,0],[s*1.12,-3.03,.3],[s*1.0,-2.98,.6],[s*.8,-2.95,1.1],[s*.8,-2.95,4.6]],2),.05,6))
    b.add(F.RED,rod([s*1.12,-3.02,-3.05],[s*1.12,-3.02,-2.9],.426,13,false))
  }
  if(!f){
    b.add(F.DARK_STEEL,rod([-.5,-2.98,-4.2],[-.5,-2.98,5],.12,5),rod([.5,-2.98,-4.2],[.5,-2.98,5],.12,5),box([0,-4.2,2.6],[.8,.06,4.6]))
    for(const s of sides)b.add(F.YELLOW,box([s*.4,-3.2,2.6],[.05,.05,4.6]),box([s*.4,-3.7,2.6],[.04,.04,4.6]),...[.3,2.6,4.9].map(z=>box([s*.4,-3.5,z],[.05,1.4,.05])))
    return
  }
  for(const [x,r,finish] of [[-.56,.075,F.STEEL],[-.34,.1,F.OWN],[-.08,.13,F.GREY],[.2,.1,F.OWN],[.42,.055,F.COPPER],[.56,.055,F.COPPER]]){
    b.add(finish,rod([x,-2.98,-4.5],[x,-2.98,5.1],r,8,false))
    for(const z of [-3.4,-.4,2.6])b.add(F.DARK_STEEL,rod([x,-2.98,z-.05],[x,-2.98,z+.05],r*1.55,8))
  }
  gangway(b)
  // The round door in the keel that a ladder leads up to.
  b.add(F.OWN,lathe([[.62,0],[.62,.08],[.62,.08],[.5,.1],[.5,.1],[0,.1]],20).turned(0,Math.PI).moved(0,-2.28,-5.3))
  boltRing(b,BELLY(0,-2.38,-5.3),.56,14,.024)
  b.add(F.STEEL,onto(merge(ring([0,0,.14],.24,.02,12,4),rod([0,0,.1],[0,0,.16],.03,8),box([0,0,.13],[.46,.024,.018]),box([0,0,.13],[.024,.46,.018])),BELLY(0,-2.38,-5.3)))
}
// A gangway for the crew hangs below the tanks. Nothing says better how big it all is.
function gangway(b){
  const y=-4.25,z0=.2,z1=5.1,w=.76
  b.both(k=>{
    k.add(F.GALVANISED,box([w*.5,y,(z0+z1)/2],[.05,.12,z1-z0]))
    railing(k,[[w*.5,y+.06,z0],[w*.5,y+.06,z1]],{pitch:1.22})
    for(const z of [.45,2.65,4.85])k.add(F.DARK_STEEL,rod([w*.5+.04,y,z],[w*.5+.5,-2.9,z],.026,6,false),box([w*.5+.03,y,z],[.04,.2,.12]))
  })
  const bars=new Mesh()
  for(let z=z0+.09;z<z1;z+=.18)bars.add(box([0,y+.03,z],[w-.04,.05,.016]))
  for(const x of [-.18,.18])bars.add(box([x,y+.025,(z0+z1)/2],[.016,.04,z1-z0]))
  b.add(F.GALVANISED,bars)
  hazard(b,face([0,y,z1+.028],X,Y),w,.12,.09,.003)
  // Its ladder up into the hull, and the lower one that folds away behind it.
  ladder(b,face([0,y+.05,z0-.12],X,Y),1.6,{out:.02})
  ladder(b,face([0,y-.05,5.5],M,[0,-.35,1]),2.1,{out:.02})
  worklight(b,face([0,-2.76,5.32],X,[0,.6,-1]),.24)
}
function bow(b){
  // Hooks to tow it, lamps in their housings, the sockets of the cannons, the neck.
  b.add(F.DARK_STEEL,spun([0,NECK[1],-7.6],[0,NECK[1],-8.36],b.fine?[[1.32,0],[1.32,.42],[1.32,.42],[1.2,.5],[1.2,.5],[1.2,.62],[1.2,.62],[.94,.68],[.94,.68],[.9,.4]]:[[1.3,0],[1.3,.6],[.9,.7]],b.fine?24:12))
  for(const [x,y,z] of CHIN){
    b.add(F.DARK_STEEL,collar([x,y+.5,z],[x,y+.12,z],.4,.86,b.fine?24:10),b.fine?soft([x*.92,y+.75,z],[1.5,.8,1.7],.08):box([x*.92,y+.75,z],[1.5,.8,1.7]))
    if(b.fine)boltRing(b,BELLY(x,y+.12,z),.74,14,.034)
  }
  b.both(k=>{
    // The mounts of the headlamps.
    k.add(F.OWN,b.fine?soft([3.3,1.86,-6.22],[.62,.5,.6],.07):box([3.3,1.86,-6.22],[.62,.5,.6]))
    if(!b.fine)return
    k.add(F.DARK_STEEL,collar([3.3,1.86,-6.5],[3.3,1.86,-6.62],.17,.23,20),box([3.3,2.14,-6.62],[.56,.02,.24]))
    k.add(F.REFLECTOR,spun([3.3,1.86,-6.6],[3.3,1.86,-6.5],[[.17,0],[.09,.09],[0,.1]],12))
    k.add(F.STEEL,...[-.08,.08].map(d=>rod([3.3+d,1.68,-6.65],[3.3+d,2.04,-6.65],.012,3,false)))
    k.add(F.STEEL,tube(curve([[1.1,-1.02,-8.1],[1.1,-1.05,-8.4],[1.1,-1.3,-8.5],[1.1,-1.5,-8.35],[1.1,-1.46,-8.16]],2),.08,6))
    k.add(F.DARK_STEEL,soft([1.1,-1.02,-8.02],[.36,.3,.3],.04))
    // A camera on its bracket, cables to the lamp.
    k.add(F.GREY,soft([2.6,2.12,-6.52],[.22,.18,.36],.03))
    k.add(F.WINDOW,rod([2.6,2.12,-6.7],[2.6,2.12,-6.73],.065,8))
    k.add(F.RUBBER,tube(curve([[3.3,1.95,-5.92],[3.25,2.2,-5.5],[3.2,2.28,-5],[3.3,2.34,-4.2]],2),.03,4))
  })
  if(!b.fine)return
  loom(b,[[-.6,2.12,-6.3],[-.62,2.3,-5.2],[-.6,2.36,-4]],{n:4,r:.03,across:X,out:Y,clamp:.7})
  railing(b,[[-2.7,2.18,-5.6],[-2.6,2.06,-6.3],[-1.2,2.06,-6.42],[1.2,2.06,-6.42],[2.6,2.06,-6.3],[2.7,2.18,-5.6]],{h:.92})
}
function stern(b){
  // The grille of the engines. What glows behind it is a part of its own.
  louvres(b,STERN(0,-.15,8.15),4.1,1.62,9,{back:null,deep:.24,rim:.14})
  b.add(F.DARK_STEEL,b.fine?soft([0,-1.16,8.3],[2.7,.5,.7],.08):box([0,-1.16,8.3],[2.7,.5,.7]))
  // Two exhausts, black at the mouth and rusty from the heat.
  b.both(k=>{
    const path=curve([[2.35,.9,6.9],[2.5,1.5,7.7],[2.55,2.2,8.15],[2.55,3.1,8.35]],k.fine?3:1)
    k.add(F.RUSTY,tube(path,.27,k.fine?10:5))
    k.add(F.BLACK,tube([[2.55,2.75,8.27],[2.55,3.12,8.355]],.285,k.fine?11:6))
    if(!k.fine)return
    k.add(F.GAP,tube([[2.55,2.9,8.3],[2.55,3.1,8.35]],.235,9).reversed())
    k.add(F.STEEL,...[3,6].map(i=>rod(path[i],plus(path[i],path[i+1].map((x,j)=>x-path[i][j]),.25),.33,11)))
    // A shield with holes round the hot part.
    const holes=new Mesh()
    for(let i=0;i<4;i++)for(let j=0;j<3;j++)holes.add(onto(lathe([[0,0],[.05,0]],6).turned(0,Math.PI/2),face([2.32+j*.2,1.62+i*.19,8.4+i*.05],X,[0,1,.25])))
    k.add(F.GALVANISED,onto(slab(oblong(.72,.96,.08),.02,{bevel:.01,from:0,closed:true}),face([2.52,1.9,8.42],X,[0,1,.25])))
    k.add(F.GAP,holes.moved(0,0,.026))
    k.add(F.DARK_STEEL,soft([1.5,-1.55,8.0],[.2,.5,.4],.04))
    worklight(k,STERN(2.3,-.75,8.02,.0),.18)
    boltRing(k,face([1.5,-1.55,8.21],X,Y),.07,4,.02)
  })
  if(!b.fine)return
  b.add(F.STEEL,ring([0,-1.4,8.72],.26,.05,14,6))
  b.add(F.DARK_STEEL,soft([0,-1.16,8.66],[.4,.3,.16],.04))
  ladder(b,face([1.55,.86,7.95],X,[0,1,-.42]),1.5)
  hatch(b,STERN(-1.35,1.62,7.55,-.78),.7,.7)
  railing(b,[[-2.2,1.96,7.3],[-1.0,1.96,7.4],[1.1,1.96,7.4]],{h:.92})
  for(const [x,y] of [[-1.0,-1.16],[1.0,-1.16]])label(b,STERN(x,y,8.655),.34,.22,F.RED)
}
function flank(b){
  b.both(k=>{
    // Pipes in the slots between the plates.
    k.add(F.DARK_STEEL,rod([4.16,1.32,-3.7],[4.16,1.32,4.6],.05,k.fine?7:4,false),rod([4.2,-1.12,-3.7],[4.2,-1.12,4.6],.07,k.fine?8:4,false))
    k.add(F.DARK_STEEL,rod([3.2,2.42,-3],[3.2,2.42,5],.05,k.fine?7:4,false))
    if(!k.fine)return
    for(const z of [-3,-1,1,3,5])k.add(F.DARK_STEEL,soft([3.2,2.35,z],[.1,.16,.1],.02))
    for(const z of [-.95,1.85]){
      k.add(F.GAP,onto(flat(oblong(.4,2.36),.006),FLANK(1,4.1,.15,z)))
      k.add(F.COPPER,rod([4.15,-1.02,z-.06],[4.15,1.3,z-.06],.022,6,false))
      k.add(F.RUBBER,rod([4.15,-1.02,z+.05],[4.15,1.3,z+.05],.034,6,false))
    }
    // Eyes to lift it by, along the edge of the roof.
    for(const z of [-3.4,-.6,2.2,4.4])k.add(F.STEEL,ring([0,.12,0],.11,.034,8,4).moved(3.42,2.26,z))
    // Hooks and tools below the edge.
    k.add(F.WOOD,rod([3.86,1.72,2.4],[3.86,1.72,4.1],.026,7))
    k.add(F.STEEL,soft([3.86,1.72,4.18],[.07,.13,.24],.02))
    k.add(F.DARK_STEEL,...[2.7,3.8].map(z=>soft([3.84,1.72,z],[.09,.1,.06],.015)))
    k.add(F.OLIVE,soft([3.78,1.82,-1.3],[.38,.36,1.1],.05),soft([3.78,1.82,.6],[.38,.36,1.4],.05))
    k.add(F.CANVAS,...[-1.6,-1,.15,.6,1.05].map(z=>box([3.79,1.83,z],[.4,.38,.05])))
  })
  if(!b.fine)return
  rungs(b,FLANK(1,4.1,-.92,-.95),7,{w:.3})
  rungs(b,FLANK(-1,4.1,-.92,-.95),7,{w:.3})
}

// The thick plates in their lighter colour.
export function hullPlates(fine){
  const b=new Body(fine),stand=.07
  b.both(k=>{
    for(const [z,w] of [[-2.35,2.52],[.45,2.52],[3.2,2.4]]){
      const f=FLANK(1,4.1+stand,.13,z)
      plate(k,f,oblong(w,2.3,.24),{thick:.18,bevel:.06,pitch:.5,inset:.13,r:.05,gap:.045})
      if(k.fine)k.add(F.DARK_STEEL,...sides.flatMap(i=>sides.map(j=>onto(box([i*w*.42,j*.95,-.03],[.16,.16,.1]),f))))
    }
    for(const z of [-2.35,.45,3.2]){
      // Skirts hang from hinges and overlap.
      const f=face([3.52,-1.72,z],DOWN,[1.2,1.2,0])
      plate(k,f,oblong(2.62,1.5,.2),{thick:.11,bevel:.04,pitch:.9,inset:.11,r:.036,z:.03})
      if(k.fine)k.add(F.DARK_STEEL,...[-.9,0,.9].map(x=>onto(merge(rod([x-.16,.76,.12],[x+.16,.76,.12],.05,6),box([x,.62,.13],[.2,.24,.05])),f)))
    }
    plate(k,face([3.95,.12,-5.05],[-.6,0,-2.7],Y),oblong(2.2,2,.2),{thick:.17,bevel:.055,pitch:.6,inset:.13,r:.042})
    plate(k,face([3.95,.12,5.75],[.5,0,-2.3],Y),oblong(1.8,1.9,.2),{thick:.15,bevel:.05,pitch:.6,inset:.12,r:.04})
    if(!k.fine)return
    // Bricks of a second skin on the first and the last of them.
    for(let i=0;i<3;i++)for(let j=0;j<2;j++){
      if(i===2&&j===1)continue
      const f=FLANK(1,4.35,-.42+j*1.02,-3.12+i*.77)
      plate(k,f,oblong(.7,.92,.06),{thick:.09,bevel:.025,pitch:0,gap:.02})
      k.add(F.DARK_STEEL,...sides.map(s=>onto(bolt(s*.24,0,.09,.042),f)))
    }
    louvres(k,FLANK(1,4.35,.5,3.2),1.5,.9,8,{deep:.1})
    k.add(F.STEEL,onto(handle(.0,-.62,.5,{out:.1,r:.018}),FLANK(1,4.35,.13,3.2)))
  })
  const front=(f,o,how)=>plate(b,f,o,how)
  front(BOW(-1.12,1.25,-7.28,1.06),oblong(2.04,2.0,.3),{thick:.2,bevel:.06,pitch:.56,inset:.14,r:.044})
  front(BOW(1.12,1.25,-7.28,1.06),oblong(2.04,2.0,.3),{thick:.2,bevel:.06,pitch:.56,inset:.14,r:.044})
  front(BOW(0,-1.58,-7.27,-1.79),oblong(3.8,1.5,.3),{thick:.14,bevel:.05,pitch:.56,inset:.13,r:.042})
  front(ROOF(0,2.3,-4.95),[[-2.5,-1.1],[2.5,-1.1],[2.2,1.0],[-2.2,1.0]],{thick:.12,bevel:.04,pitch:.6,inset:.13,r:.036})
  for(const s of sides)front(ROOF(s*1.75,2.3,5.7),oblong(1.8,1.4,.2),{thick:.1,bevel:.04,pitch:.6,inset:.12,r:.034})
  if(!fine){
    for(const s of sides)b.add(F.WHITE,onto(text('07',1.4,{z:.2,bold:.95}),FLANK(s,4.17,.18,.45)))
    return b
  }
  for(const s of sides){
    on(b,FLANK(s,4.17,.18,.45),k=>k.add(F.WHITE,text('07',1.4,{z:.187,bold:.95})))
    on(b,FLANK(s,4.17,-.86,.45),k=>k.add(F.WHITE,text('GOLIATH',.17,{z:.187,y:-.02})))
    on(b,FLANK(s,4.17,1.15,.45),k=>hazard(k,face([0,0,0],X,Y),1.9,.11,.11,.186))
    on(b,FLANK(s,4.17,.13,3.2),k=>k.add(F.WHITE,text('HOT AIR',.12,{z:.187,y:-.36})).add(F.RED,text('DANGER',.15,{z:.187,y:-.94})))
    on(b,FLANK(s,4.17,.13,-2.35),k=>{hatch(k,face([.76,.62,.18],X,Y),.5,.66,{finish:F.OWN})})
  }
  on(b,BOW(0,-1.58,-7.27,-1.79),k=>k.add(F.WHITE,text('07',.62,{z:.146})))
  on(b,ROOF(0,2.3,-4.95),k=>k.add(F.WHITE,text('NO STEP',.16,{z:.126,y:-.7})))
  return b
}
export function hullLamps(){
  const b=new Body(true)
  for(const s of sides)b.add(F.OWN,spun([s*3.3,1.86,-6.58],[s*3.3,1.86,-6.64],[[.165,0],[.165,.02],[.12,.05],[0,.06]],12))
  return b
}
export function hullBeacons(){
  const b=new Body(true)
  for(const s of sides)b.add(F.OWN,rod([s*3.3,1.0,7.62],[s*3.3,1.3,7.62],.1,12),box([s*2.62,-.05,8.02],[.26,.12,.06]))
  return b
}
