import {block} from '../../src/game/automotive-mesh.js'
import {F,Work,angle,beam,bolt,disc,even,flat,pipe,plate,rect,ring,rivets,row,sag,slab,soft,spread,spring,tube,turned} from './rail-kit.mjs'

// What a car stands on. The street sees this side of it. OWN is iron under brake dust. y=0 is the top of the rails,
// z runs along the car, and the middle of a bogie or of the car lies at the origin.
const UP=[0,1,0],DOWN=[0,-1,0],SIDES=[-1,1],TAU=Math.PI*2
const AXLE=.98,R=.42

function wheel(work,s,z,fine){
  const x=s*.7525,n=[s,0,0],sides=fine?22:12
  // Profile from the flange, on the inner side, to the outer face.
  if(!fine){
    work.put(F.STEEL,turned([x-s*.07,R,z],n,[[R+.025,0],[R+.025,.02],[R,.035],[R,.13]],sides))
    work.put(F.DARK_STEEL,disc([x+s*.06,R,z],n,R,sides),disc([x-s*.07,R,z],[-s,0,0],R+.025,sides))
    return
  }
  work.put(F.STEEL,turned([x-s*.07,R,z],n,[[R-.03,0],[R+.02,.002],[R+.028,.012],[R+.02,.024],[R+.004,.034],[R,.045],[R-.004,.132],[R-.01,.137]],sides))
  work.put(F.OWN,turned([x+s*.065,R,z],n,[[R-.01,.002],[R-.065,0],[R-.065,0],[R-.075,-.025],[.2,-.045],[.13,-.03],[.12,.02],[.12,.02],[0,.02]],sides))
  work.put(F.OWN,turned([x-s*.07,R,z],[-s,0,0],[[R-.03,0],[R-.07,-.002],[R-.08,-.02],[.16,-.035],[.1,0]],sides))
}
export function bogie(fine){
  const work=new Work()
  for(const e of SIDES){
    for(const s of SIDES)wheel(work,s,e*AXLE,fine)
    work.put(F.DARK_STEEL,pipe([-.7,R,e*AXLE],[.7,R,e*AXLE],.085,fine?12:6))
  }
  if(!fine){
    for(const s of SIDES){
      work.put(F.DARK_STEEL,slab(s*1.0-.07,s*1.0+.07,.42,.66,-1.35,1.35),slab(s*1.0-.09,s*1.0+.09,.28,.56,-AXLE-.14,-AXLE+.14),slab(s*1.0-.09,s*1.0+.09,.28,.56,AXLE-.14,AXLE+.14))
      work.put(F.RUBBER,pipe([s*.82,.64,0],[s*.82,.88,0],.24,10))
      work.put(F.OWN,slab(s*1.13-.03,s*1.13+.03,.27,.36,-.5,.5))
    }
    work.put(F.DARK_STEEL,slab(-1,1,.5,.7,-.24,.24),slab(-.4,.4,.24,.62,.3,.78),slab(-.4,.4,.24,.62,-.78,-.3))
    return work.parts
  }
  for(const s of SIDES)frameSide(work,s)
  // The beam across, with the pin that turns the car, and two motors.
  work.put(F.DARK_STEEL,block([0,.6,0],[1.9,.2,.46],.03),block([0,.77,0],[.5,.2,.5],.04))
  for(const x of [-.62,.62])for(const z of [-.19,.19])work.put(F.STEEL,bolt([x,.7,z],UP,.026,.022))
  for(const e of SIDES){
    motor(work,e)
    for(const s of SIDES)brake(work,s,e)
    // Ends of the frame and the sand pipe in front of each wheel.
    work.put(F.DARK_STEEL,pipe([-.95,.56,e*1.42],[.95,.56,e*1.42],.045,8,true))
    for(const s of SIDES)work.put(F.STEEL,tube([[s*.75,.7,e*1.5],[s*.75,.4,e*1.5],[s*.75,.14,e*1.43]],.017,6))
  }
  return work.parts
}
function frameSide(work,s){
  const x=s*1.0,n=[s,0,0]
  // A pressed frame that dips in the middle, drawn on the page with z across.
  const outline=[[-1.42,.5],[-1.2,.5],[-1.12,.62],[-.84,.62],[-.66,.46],[-.3,.36],[.3,.36],[.66,.46],[.84,.62],[1.12,.62],[1.2,.5],[1.42,.5],[1.44,.6],[1.3,.7],[.8,.76],[.45,.66],[-.45,.66],[-.8,.76],[-1.3,.7],[-1.44,.6]]
  const holes=[[-.9,.0,.9]].flatMap(l=>l.map(z=>z===0?soft(.3,.12,.05,0,.52,3):soft(.14,.06,.02,z*1.02,.68,2)))
  work.put(F.DARK_STEEL,plate(outline,-.06,.06,{holes}).turned(1,s*Math.PI/2).moved(x,0,0))
  // Flanges along the upper and the lower edge.
  const edge=[...outline.slice(12),outline[12]]
  for(const loop of [outline.slice(0,13),edge.slice(0,8)])for(let i=1;i<loop.length;i++){
    const a=loop[i-1],b=loop[i]
    work.put(F.DARK_STEEL,flat([x,a[1],-s*a[0]],[x,b[1],-s*b[0]],.16,.016,{caps:false}))
  }
  for(const e of SIDES){
    const z=e*AXLE
    // Axle box: a round cover with bolts, coils above it, a stop and an earth cable.
    work.put(F.GREY,block([x,R,z],[.2,.27,.3],.03),turned([x+s*.1,R,z],n,[[.125,0],[.125,.03],[.105,.045],[.105,.045],[.06,.05],[.05,.075],[0,.08]],14))
    for(let i=0;i<6;i++)work.put(F.STEEL,bolt([x+s*.143,R+Math.sin(i/6*TAU)*.088,z+Math.cos(i/6*TAU)*.088],n,.013,.012))
    for(const d of [-.24,.24]){
      work.put(F.BLACK,spring([x,.34,z+d],UP,.062,.016,.26,5,10))
      work.put(F.DARK_STEEL,turned([x,.32,z+d],UP,[[0,0],[.09,0],[.09,.02],[.03,.024],[.03,.28]],10))
      work.put(F.GREY,slab(x-.08,x+.08,.29,.325,Math.min(z,z+d*1.3),Math.max(z,z+d*1.3)))
    }
    work.put(F.COPPER,tube(sag([x+s*.08,.62,z+.08],[x+s*.13,.5,z+.02],.06,5),.009,5))
    // Leaning shock absorber.
    const a=[x+s*.09,.72,e*.62],b=[x+s*.09,.4,e*.42],m=[0,1,2].map(k=>(a[k]+b[k])/2)
    work.put(F.GREY,pipe(a,m,.038,10,true))
    work.put(F.STEEL,pipe(m,b,.02,8,true),...[a,b].map(p=>pipe([p[0]-.03,p[1],p[2]],[p[0]+.03,p[1],p[2]],.03,8,true)))
  }
  // The air bag that carries the car, between two plates.
  const bag=[[.0,0],[.2,0],[.2,.02],[.2,.02],[.215,.035],[.25,.07],[.235,.11],[.22,.12],[.235,.13],[.25,.17],[.215,.205],[.2,.22],[.2,.22],[.24,.225],[.24,.245],[0,.245]]
  work.put(F.RUBBER,turned([s*.82,.66,0],UP,bag,18))
  // Shoe for the live rail: a beam of wood, an arm, the shoe itself and its cable.
  work.put(F.OWN,block([s*1.12,.36,0],[.07,.12,1.15],.01))
  for(const z of [-.45,.45])work.put(F.DARK_STEEL,flat([x,.42,z],[s*1.1,.42,z],.09,.02),bolt([s*1.157,.36,z],n,.018,.016))
  work.put(F.GREY,block([s*1.19,.34,0],[.09,.16,.2],.015))
  work.put(F.DARK_STEEL,flat([s*1.2,.3,.07],[s*1.25,.235,.0],.12,.025),block([s*1.26,.215,-.02],[.13,.03,.24],.008))
  work.put(F.RUBBER,tube(sag([s*1.19,.42,.05],[s*.98,.7,.3],.12,7),.022,7))
  work.put(F.STEEL,row([s*1.236,.29,0],[s*1.236,.39,0],2,n,.012))
}
function motor(work,e){
  const z=e*.52,y=.44
  work.put(F.GREY,turned([-.42,y,z],[1,0,0],[[0,0],[.15,0],[.17,.02],[.17,.02],[.17,.5],[.17,.5],[.15,.52],[0,.52]],16))
  for(let i=0;i<8;i++)work.put(F.GREY,turned([-.38+i*.056,y,z],[1,0,0],[[.168,0],[.195,.002],[.195,.012],[.168,.014]],12))
  work.put(F.DARK_STEEL,block([.24,.43,e*.72],[.24,.36,.62],.06))
  for(const a of [-.1,.1])for(const b of [-.2,.2])work.put(F.STEEL,bolt([.24+a,.25,e*.72+b],DOWN,.017,.014))
  work.put(F.GREY,block([-.15,y+.2,z],[.24,.09,.16],.015))
  work.put(F.RUBBER,...[-.06,0,.06].map(d=>tube(sag([-.15+d,y+.24,z],[-.1+d,.8,e*.2],.05,5),.017,6)))
}
function brake(work,s,e){
  // A block against the tread, its hanger and the cylinder.
  const z=e*(AXLE-R-.045),x=s*.76
  work.put(F.BLACK,flat([x,.3,z+e*.03],[x,.54,z+e*.012],.1,.05,{up:[0,0,1]}))
  work.put(F.OWN,flat([x,.27,z-e*.02],[x,.6,z-e*.035],.05,.04,{up:[0,0,1]}),pipe([x-.08,.42,z-e*.03],[x+.08,.42,z-e*.03],.016,6,true))
  work.put(F.BLACK,turned([s*.62,.5,z-e*.03],[0,0,-e],[[0,0],[.07,0],[.07,.1],[.03,.12],[.03,.16],[0,.16]],12))
  work.put(F.RED,disc([s*.62,.5,z-e*.0295],[0,0,e],.02,8))
}

// Boxes, tanks and pipes between the bogies, below the floor at 1 m.
export function belly(fine){
  const work=new Work(),L=3.25
  work.put(F.DARK_STEEL,slab(-1.36,1.36,.86,.93,-7.0,7.0,''))
  const boxes=[[-.78,-2.35,1.5,1.02,.46,F.GREY],[-.78,-.55,1.7,1.0,.5,F.GREY],[-.8,1.5,1.9,.98,.44,F.DARK_STEEL],
    [.8,-1.35,2.1,.98,.5,F.GREY],[.8,.75,1.6,1.0,.42,F.GREY],[.0,2.75,.6,1.3,.36,F.DARK_STEEL]]
  for(const [x,z,l,w,h,finish] of boxes){
    if(!fine){work.put(finish,slab(x-w/2,x+w/2,.86-h,.86,z-l/2,z+l/2,'Y'));continue}
    crate(work,x,z,l,w,h,finish)
  }
  if(!fine){
    for(const s of SIDES)work.put(F.BLACK,pipe([s*.35,.66,1.75],[s*.35,.66,3.1],.17,8,true))
    return work.parts
  }
  // Two air tanks in straps.
  for(const s of SIDES){
    const x=s*.82,z0=2.15,z1=3.3
    if(s<0)continue
    for(const [y,at] of [[.64,x-.2],[.64,x+.24]]){
      work.put(F.BLACK,turned([at,y,z0],[0,0,1],[[0,0],[.09,.02],[.15,.07],[.165,.12],[.165,.12],[.165,z1-z0-.12],[.165,z1-z0-.12],[.15,z1-z0-.07],[.09,z1-z0-.02],[0,z1-z0]],16))
      for(const z of [z0+.25,z1-.25]){
        work.put(F.GALVANISED,turned([at,y,z-.02],[0,0,1],[[.166,0],[.171,0],[.171,.04],[.166,.04]],16),slab(at-.012,at+.012,y+.165,.86,z-.02,z+.02,'yY'))
      }
      work.put(F.BRASS,turned([at,y-.165,z0+.55],DOWN,[[.02,-.01],[.02,.03],[.012,.035],[.012,.06],[0,.06]],8))
    }
    work.put(F.STEEL,tube([[x-.2,.64,z0+.02],[x-.2,.64,z0-.1],[x+.24,.64,z0-.1],[x+.24,.64,z0+.02]],.016,6))
  }
  // Pipes and cables along the whole car, in clamps.
  for(const [x,y,r,finish] of [[-.16,.8,.026,F.STEEL],[-.09,.815,.018,F.COPPER],[-.03,.81,.02,F.GALVANISED],[.05,.79,.03,F.BLACK],[.14,.805,.022,F.RUBBER],[.2,.81,.016,F.RUBBER]]){
    work.put(finish,pipe([x,y,-3.6],[x,y,3.4],r,8))
    for(const z of spread(-3.2,3.0,8))work.put(F.GALVANISED,slab(x-r-.012,x+r+.012,y-r-.004,.86,z-.012,z+.012,'Y'))
  }
  // Bearers across, seen between the boxes.
  for(const z of [-3.35,-1.5,.42,2.6,3.5])work.put(F.DARK_STEEL,angle([-1.32,.79,z],[1.32,.79,z],.08,.01))
  for(const s of SIDES)for(const z of [-6.5,6.5])work.put(F.DARK_STEEL,flat([s*.9,.8,z],[s*.9,.8,z*.93],.3,.1))
  work.put(F.RUBBER,...[[-.25,-3.2,-.15,-4.2],[.3,-3.1,.2,-4.3],[-.2,3.2,-.1,4.3],[.28,3.3,.15,4.2]].map(([a,b,c,d])=>tube(sag([a,.8,b],[c,.76,d],.14,8),.024,7)))
  return work.parts
}
// One box with a lid, louvres, latches, bolts and a warning on its outer side.
function crate(work,x,z,l,w,h,finish){
  const s=Math.sign(x)||1,out=x+s*w/2,y0=.86-h,n=[s,0,0]
  work.put(finish,block([x,.86-h/2,z],[w,h,l],.018))
  for(const e of SIDES)work.put(F.DARK_STEEL,slab(x-w*.4,x+w*.4,.8,.875,z+e*(l/2-.12)-.025,z+e*(l/2-.12)+.025))
  // The lid stands proud of the box, with a dark joint around it.
  const lid=plate(soft(l-.09,h-.09,.025,0,0,2),0,.014,{back:false,smooth:true}).turned(1,s*Math.PI/2).moved(out,.86-h/2,z)
  work.put(finish,lid)
  const slats=Math.floor((h-.2)/.034),half=l*.22
  for(const e of l>1.55?SIDES:[1])for(let i=0;i<slats;i++){
    const y=y0+.1+i*.034,c=z+e*l*.21
    work.put(F.GAP,slab(Math.min(out+s*.0135,out+s*.015),Math.max(out+s*.0135,out+s*.015),y-.004,y+.02,c-half*.82,c+half*.82))
    work.put(finish,flat([out+s*.02,y+.014,c-half*.82],[out+s*.02,y+.014,c+half*.82],.005,.028,{up:[-s*.55,.8,0]}))
  }
  for(const e of SIDES)work.put(F.STEEL,slab(Math.min(out+s*.014,out+s*.03),Math.max(out+s*.014,out+s*.03),y0+.015,y0+.075,z+e*l*.33-.03,z+e*l*.33+.03),
    bolt([out+s*.03,y0+.045,z+e*l*.33],n,.014,.008))
  work.put(F.STEEL,...even(l-.1,Math.max(3,Math.round(l*3))).map(d=>bolt([out+s*.014,.86-.065,z+d],n,.009,.006)))
  if(l<=1.55||h>.48)work.put(F.YELLOW,slab(Math.min(out+s*.0145,out+s*.0158),Math.max(out+s*.0145,out+s*.0158),.86-.16,.86-.09,z-.05,z+.05))
  // Ribs underneath, which is what the street sees.
  for(const d of even(l,Math.max(2,Math.round(l*2.4))))work.put(finish,slab(x-w*.44,x+w*.44,y0-.014,y0,z+d-.02,z+d+.02,'Y'))
  work.put(F.STEEL,...[-1,1].flatMap(a=>[-1,1].map(b=>bolt([x+a*w*.42,y0,z+b*(l/2-.06)],DOWN,.013,.01))))
  work.put(F.RUBBER,tube(sag([x-s*w*.3,.8,z+l/2-.01],[x-s*(w*.5+.16),.8,z+l/2+.14],.1,6),.02,6))
}
