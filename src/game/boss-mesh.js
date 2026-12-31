import {TAU} from './common.js'
import {Mesh,block,lathe,merge} from './automotive-mesh.js'
import {Armour,brick,facet,girth,hazard,loft,oblong,rib,stencil} from './boss-sheets.js'

// The skin of Goliath, every body around its own joint: the hull around its middle,
// the gun deck on its ring, limbs hanging down from the hip, the knee and the ankle.
// x points right, y up, z back. On a limb +z is the outside of the bend.
export const THIGH=7.8,SHIN=12.6,ANKLE=1.25
export const HIPS=[[-1,-1],[1,-1],[-1,1],[1,1]].map(([x,z])=>[x*4.7,.9,z*5.6])
export const RING=[0,2.3,.4],TRUNNION=[0,1.9,-3.9],HINGES=[-1,1].map(s=>[s*3.62,1.95,4.3]),NECK=[0,-.25,-7.7]
export const BORE=[0,0,-12.7],LENS=[0,-.35,-4.55],RACKS=[-1,1].map(s=>[s*2.3,4.35,1.3]),CHIN=[-1,1].map(s=>[s*2.55,-2.35,-5.9])
// The knee, where the ram inside the leg is held, and where it pushes.
export const RAM={from:[0,-2.3,-1.25],to:[0,-3.1,-1.3]}

const X=[1,0,0],Y=[0,1,0],BACK=[0,0,-1],LEFT=[-1,0,0]
const sides=[-1,1]
const pipe=(a,b,r,n=8)=>{
  // Straight pipes run along one axis, or are bent into place by their caller.
  const k=[0,1,2].find(i=>Math.abs(b[i]-a[i])>1e-6),long=Math.abs(b[k]-a[k])
  const m=lathe([[0,-long/2],[r,-long/2],[r,-long/2],[r,long/2],[r,long/2],[0,long/2]],n)
  const turned=k===0?m.turned(2,-Math.PI/2):k===2?m.turned(0,Math.PI/2):m
  return turned.moved((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2)
}
const drum=(r,h,n=16,c=.12)=>lathe([[0,-h/2],[r-c,-h/2],[r-c,-h/2],[r,-h/2+c],[r,-h/2+c],[r,h/2-c],[r,h/2-c],[r-c,h/2],[r-c,h/2],[0,h/2]],n)
// What is turned on a lathe stands upright. Lay it across, or point its top forward.
const lying=m=>m.turned(2,-Math.PI/2),ahead=m=>m.turned(0,-Math.PI/2)

function hull(out){
  const m=loft([
    rib(-8.1,[2,.45],[2.5,.1,-.7],[1.9,-1.1]),
    rib(-6.4,[2.9,2.05],[3.5,1.2,-1.1],[2.5,-2.05]),
    rib(-3.7,[3.5,2.3],[4.1,1.4,-1.1],[2.9,-2.3]),
    rib(4.6,[3.5,2.3],[4.1,1.4,-1.1],[2.9,-2.3]),
    rib(6.9,[3.1,2.1],[3.6,1.2,-.9],[2.5,-1.95]),
    rib(8.1,[2.4,1.2],[2.8,.6,-.5],[2,-1.1])])
  out.goHull=m
  const a=new Armour()
  // Three slabs on each flank, skirts below them and a folded bow.
  for(const z of [-2.35,.45,3.25]){
    a.plate({at:[4.1,.15,z],u:BACK,v:Y},oblong(2.66,2.34,.22),{thick:.2})
    a.plate({at:[3.52,-1.74,z],u:BACK,v:[1.2,1.2,0]},oblong(2.6,1.5,.2),{thick:.13,pitch:.9})
  }
  a.plate({at:[3.92,.12,-5.05],u:[-.6,0,-2.7],v:Y},oblong(2.3,2.1,.2),{thick:.18})
  a.plate({at:[3.92,.12,5.75],u:[.5,0,-2.3],v:Y},oblong(1.9,2,.2),{thick:.16})
  a.both()
  const front=new Armour()
  front.plate({at:[0,1.25,-7.25],u:LEFT,v:[0,1.6,1.7]},oblong(4.3,2.05,.35),{thick:.22})
  front.plate({at:[0,-1.58,-7.25],u:LEFT,v:[0,.95,-1.7]},oblong(3.9,1.6,.3),{thick:.16})
  front.plate({at:[0,2.3,-4.9],u:X,v:BACK},[[-2.6,-1.2],[2.6,-1.2],[2.3,1.1],[-2.3,1.1]],{thick:.14})
  front.plate({at:[-1.75,2.3,5.6],u:X,v:BACK},oblong(1.9,1.5,.2),{thick:.12})
  front.plate({at:[1.75,2.3,5.6],u:X,v:BACK},oblong(1.9,1.5,.2),{thick:.12})
  out.goHullPlates=merge(a.plates,front.plates)
  out.goHullStuds=merge(a.studs,front.studs)
  // Below: the frame that carries the legs, tanks, pipes and the housings of the hips.
  const frame=new Mesh()
  for(const [x,y,z] of HIPS){
    frame.add(brick([x*.82,y,z],[2.3,2.1,2.9]),drum(1.5,2.9,18).moved(x,y,z),drum(1.05,3.5,14).moved(x,y,z))
  }
  frame.add(block([0,-2.45,.4],[3.6,.7,9.6],.12),pipe([-1.2,-2.95,-3.6],[-1.2,-2.95,4.6],.34,10),pipe([1.2,-2.95,-3.6],[1.2,-2.95,4.6],.34,10))
  for(const z of [-2.4,.2,2.8])frame.add(brick([0,-2.95,z],[3.5,.5,.35]))
  frame.add(block([0,-1.1,8.35],[2.7,1.1,.8],.1),brick([0,.75,8.1],[3.6,.18,.5]))
  for(const s of sides)frame.add(pipe([s*3.05,2.42,-3],[s*3.05,2.42,5],.09,6),brick([s*3.05,2.33,-3],[.12,.3,.12]),brick([s*3.05,2.33,1],[.12,.3,.12]),brick([s*3.05,2.33,5],[.12,.3,.12]))
  // Grab rails and steps up the flank between the plates: people work on this.
  for(let i=0;i<5;i++)for(const s of sides)frame.add(brick([s*4.33,-1+i*.5,-.95],[.1,.07,.5]))
  out.goHullFrame=frame
  // Slats in front of the engine at the stern.
  const vents=new Mesh()
  for(let i=0;i<6;i++)vents.add(brick([0,-.72+i*.34,7.78+.1*i-.03*i*i],[3.9,.1,.5]))
  out.goHullVents=vents
  out.goHullGlow=facet(new Mesh(),[[-1.9,-.85,8.13],[1.9,-.85,8.13],[1.9,.55,8.13],[-1.9,.55,8.13]],[0,0,0])
  const paint=new Mesh()
  for(const s of sides){
    paint.add(hazard({at:[s*3.86,.12,-6.72],u:[s*-.35,0,-1.1],v:Y},1.1,1.9))
    for(const z of [-5.6,5.6])paint.add(hazard({at:[s*6.2,.9,z],u:[0,0,-s],v:Y},1.5,.5,{bar:.2}))
  }
  out.goHullHazard=paint
  out.goHullMark=merge(...sides.map(s=>stencil({at:[s*4.1,.18,.45],u:[0,0,-s],v:Y},'07',1.45,.225)))
}

function deck(out){
  out.goDeck=loft([
    rib(-4.5,[1.7,2.5],[2.1,2.1,1],[1.8,.75]),
    rib(-3.1,[2.6,3.2],[3.1,2.5,.9],[2.7,.45]),
    rib(2.4,[2.9,3.45],[3.45,2.6,.95],[2.9,.45]),
    rib(4.4,[2.5,3.15],[3,2.4,1.1],[2.5,.6])])
  const a=new Armour()
  // Cheeks beside the gun, and the thick slabs behind them.
  a.plate({at:[2.62,1.72,-3.86],u:[-1,0,-1.42],v:[.14,1,0]},oblong(1.55,1.5,.18),{thick:.24})
  a.plate({at:[3.28,1.72,-1.55],u:[-.17,0,-2.75],v:Y},oblong(2.7,1.6,.24),{thick:.22})
  a.both()
  const top=new Armour()
  top.plate({at:[0,3.33,-1.2],u:X,v:[0,.25,-5.5]},oblong(4.4,3,.4),{thick:.14})
  top.plate({at:[0,2.86,-3.85],u:X,v:[0,-.72,-1.36]},oblong(3.2,1.2,.25),{thick:.16})
  out.goDeckPlates=merge(a.plates,top.plates)
  out.goDeckStuds=merge(a.studs,top.studs)
  const frame=lathe([[0,-.1],[3.35,-.1],[3.35,-.1],[3.35,.3],[3.35,.3],[3.05,.55],[3.05,.55],[0,.55]],28)
  for(const s of sides){
    frame.add(brick([s*1.15,1.9,-4.6],[.5,1.7,1.7]),lying(drum(.62,.5,14,.06)).moved(s*1.45,1.9,-4.4))
    // Hinge posts of the radiators.
    frame.add(drum(.24,2.9,8,.04).moved(HINGES[0][0]*-s,1.95,HINGES[0][2]))
    frame.add(brick([s*2.3,3.55,1.9],[1.5,.5,1.6]))
  }
  // Two funnels, a mast and the drum of the hoist.
  for(const x of [-.72,.72])frame.add(lathe([[.5,3.2],[.5,5.9],[.5,5.9],[.62,6],[.62,6],[.62,6.9],[.62,6.9],[.5,7],[.5,7],[.36,7],[.36,7],[.36,6.1]],12).moved(x,0,3.55))
  frame.add(brick([0,4.5,3.55],[2.1,.16,.5]),brick([0,5.6,3.55],[2.1,.16,.5]))
  frame.add(pipe([-1.9,3.2,3.5],[-1.9,7.9,3.5],.11,6),brick([-1.9,6.5,3.5],[1.5,.09,.09]),brick([-1.9,7.2,3.5],[1,.08,.08]),lying(drum(.4,1.7,10,.05)).moved(0,3.75,4.1))
  out.goDeckFrame=frame
  out.goDeckHazard=merge(...sides.map(s=>hazard({at:[s*2.98,.83,-.3],u:[s*.02,0,-s],v:[s*.45,.5,0]},5.4,.42,{bar:.34})))
  const racks=new Mesh(),tubes=new Mesh()
  for(const [x,y,z] of RACKS){
    racks.add(block([x,y,z],[1.9,1.36,3.1],.09))
    for(const i of [-1,0,1])for(const j of [-.5,.5])tubes.add(ahead(drum(.25,.12,10,.02)).moved(x+i*.58,y+j*.62,z-1.56))
  }
  // Raised at the front, so that they fire over the roofs.
  const tilt=mesh=>mesh.moved(0,-4.35,-1.3).turned(0,.24).moved(0,4.35,1.3)
  out.goRacks=tilt(racks)
  out.goTubes=tilt(tubes)
}

function gun(out){
  // The barrel in its jacket, the brake at the muzzle and two cylinders for the recoil.
  const tube=(profile,n=20)=>ahead(lathe(profile,n))
  out.goBarrel=merge(tube([[0,.4],[.62,.4],[.62,.4],[.62,3.2],[.62,3.2],[.5,3.5],[.5,11],[.5,11],[.5,12.7],[.5,12.7],[.34,12.7],[.34,12.7],[.34,11.6]]),
    ...sides.map(s=>merge(pipe([s*.78,.62,-.5],[s*.78,.62,-4.4],.2,8),pipe([s*.78,.62,-4.4],[s*.78,.62,-6.2],.11,8))),
    brick([0,.62,-6.1],[1.9,.34,.4]))
  out.goSleeve=merge(block([0,0,.2],[2,1.9,2.1],.24),block([0,0,-2.1],[1.55,1.5,2.6],.2),
    block([0,0,-11.65],[1.75,1.25,1.5],.16),brick([0,.74,-11.65],[.5,.3,1.3]),
    tube([[.5,6.4],[.72,6.4],[.72,6.4],[.72,7],[.72,7],[.5,7]]))
}

// A radiator of the right side, folded along the deck. Its armour faces out, the
// slats face the deck until it swings open.
function wing(out){
  const a=new Armour()
  a.plate({at:[.24,0,-2.4],u:BACK,v:Y},oblong(4.6,2.6,.42),{thick:.26,bevel:.09})
  out.goWing=a.plates
  out.goWingStuds=a.studs
  const slats=merge(brick([.13,1.2,-2.4],[.26,.2,4.5]),brick([.13,-1.2,-2.4],[.26,.2,4.5]),brick([.13,0,-.22],[.26,2.4,.2]),
    brick([.13,0,-4.58],[.26,2.4,.2]),brick([.13,0,-2.4],[.24,2.3,.16]))
  for(let i=0;i<9;i++)slats.add(brick([.1,-.98+i*.245,-2.4],[.2,.07,4.3],([x,y,z])=>[x,y-(x-.1)*.55,z]))
  out.goGrille=slats
  out.goGrilleHeat=facet(new Mesh(),[[.2,-1.12,-.3],[.2,1.12,-.3],[.2,1.12,-4.5],[.2,-1.12,-4.5]],[1,0,-2.4])
}

function head(out){
  out.goHead=loft([
    rib(-4.1,[.95,.55],[1.15,.35,-.75],[.8,-1]),
    rib(-3.2,[1.35,1.05],[1.6,.6,-.8],[1.15,-1.2]),
    rib(-1.1,[1.45,1.2],[1.75,.7,-.7],[1.25,-1.15]),
    rib(-.3,[1,.8],[1.2,.5,-.5],[.9,-.8])])
  const a=new Armour()
  a.plate({at:[1.68,-.05,-2.15],u:[-.15,0,-2.1],v:Y},oblong(1.9,1.1,.2),{thick:.14,pitch:.5,head:.06,inset:.13})
  a.both()
  const brow=new Armour()
  brow.plate({at:[0,.86,-3.72],u:X,v:[0,-.5,-.95]},oblong(2.5,1,.16),{thick:.13,pitch:.5,head:.06,inset:.13})
  brow.plate({at:[0,1.14,-2.1],u:X,v:[0,-.14,-2.1]},oblong(2.3,1.8,.24),{thick:.1,pitch:.6,head:.06,inset:.13})
  out.goHeadPlates=merge(a.plates,brow.plates,a.studs,brow.studs)
  const frame=ahead(drum(.72,1.7,14)).moved(0,0,.1)
  frame.add(ahead(lathe([[.62,-.5],[.95,-.5],[.95,-.5],[.95,.35],[.95,.35],[.78,.42],[.78,.42],[.78,-.1]],18)).moved(0,-.35,-4.15))
  for(const s of sides)frame.add(lying(drum(.42,.34,10,.05)).moved(s*1.82,.35,-1.2),pipe([s*1.4,1,-1],[s*1.4,2.9,-1],.05,5),brick([s*.72,.36,-4.05],[.74,.3,.3]))
  out.goHeadFrame=frame
  out.goVisor=merge(...sides.map(s=>brick([s*.72,.36,-4.19],[.56,.13,.06])))
}

function leg(out){
  out.goThigh=loft([girth(.35,1.7,1.9,.4),girth(-.9,2,2.3,.4),girth(-2.2,2.15,2.7,.42),girth(-5.4,2,2.45,.42),girth(-7.1,1.6,1.7,.4)])
  const a=new Armour()
  a.plate({at:[1.03,-3.8,0],u:BACK,v:[-.06,1,0]},[[-.85,-1.75],[.85,-1.75],[.95,1.55],[.5,1.9],[-.5,1.9],[-.95,1.55]],{thick:.17})
  a.both()
  const face=new Armour()
  face.plate({at:[0,-2.9,1.34],u:X,v:[0,1,.02]},oblong(1.5,2,.24),{thick:.24})
  face.plate({at:[0,-5.1,1.26],u:X,v:[0,1,.07]},oblong(1.42,2,.24),{thick:.24})
  out.goThighPlates=merge(a.plates,face.plates)
  out.goThighStuds=merge(a.studs,face.studs)
  const frame=lathe([[0,1.25],[.7,1.05],[1.22,.45],[1.3,0],[1.22,-.45],[.7,-1.05],[0,-1.25]],14)
  for(const s of sides)frame.add(brick([s*.72,-7.35,0],[.42,1.7,1.5]),brick([s*.42,-2.3,-1.36],[.2,.8,.7]),pipe([s*.95,-1.6,-1.15],[s*.95,-6.4,-1.15],.1,6))
  out.goThighFrame=frame

  out.goKnee=merge(lying(drum(1.28,2.1,20,.14)),lying(drum(.86,2.75,14,.1)),lying(drum(.4,3,10,.06)))
  const cap=new Armour()
  cap.plate({at:[0,.32,1.27],u:X,v:[0,1,-.42]},oblong(1.9,1.1,.24),{thick:.26,pitch:.6})
  cap.plate({at:[0,-.62,1.3],u:X,v:[0,1,.3]},oblong(1.9,.95,.2),{thick:.26,pitch:.6})
  out.goKneePlates=merge(cap.plates,cap.studs)
  out.goShin=loft([girth(-.7,1.5,1.7,.36),girth(-2.4,1.95,2.3,.42,.08),girth(-4.6,1.8,2.05,.4,.06),girth(-8.4,1.35,1.5,.32),girth(-11.5,1.05,1.15,.26)])
  const shin=new Armour()
  // Greaves in three lengths that overlap like shingles.
  shin.plate({at:[0,-2.85,1.28],u:X,v:[0,1,.02]},oblong(1.85,2.3,.3),{thick:.26})
  shin.plate({at:[0,-5.35,1.02],u:X,v:[0,1,.13]},oblong(1.6,2.5,.26),{thick:.22})
  shin.plate({at:[0,-8.1,.74],u:X,v:[0,1,.09]},oblong(1.3,2.7,.22),{thick:.18})
  const flank=new Armour()
  flank.plate({at:[.95,-3.4,.05],u:BACK,v:[.07,1,0]},oblong(1.4,2.9,.3),{thick:.13})
  flank.both()
  out.goShinPlates=merge(shin.plates,flank.plates)
  out.goShinStuds=merge(shin.studs,flank.studs)
  const strut=new Mesh()
  for(const s of sides)strut.add(pipe([s*.5,-3.2,-1.32],[s*.5,-7.4,-1.32],.23,10),brick([s*.5,-3,-1.1],[.34,.5,.7]),brick([s*.5,-11.2,-.95],[.3,.5,.8]))
  strut.add(brick([0,-7.4,-1.15],[1.4,.24,.6]),lathe([[0,.7],[.5,.55],[.78,0],[.5,-.55],[0,-.7]],12).moved(0,-SHIN,0),brick([0,-11.9,0],[1.2,1,1.1]))
  out.goShinFrame=strut
  out.goRod=merge(...sides.map(s=>pipe([s*.5,-7.3,-1.32],[s*.5,-11.1,-1.32],.12,8)))
}

function foot(out){
  const sole=-ANKLE
  const pad=lathe([[0,-.35],[.95,-.35],[.95,-.35],[1.5,-.55],[1.5,-.55],[2.3,-.62],[2.3,-.62],[2.5,-.76],[2.5,-.76],[2.5,sole],[2.5,sole],[0,sole]],16)
  for(const s of sides)pad.add(brick([s*.98,-.05,0],[.36,1.25,1.5]),lying(drum(.5,.24,10,.04)).moved(s*1.2,.05,0))
  // Rams that hold the pad level.
  for(let i=0;i<4;i++){
    const angle=TAU*(i+.5)/4
    pad.add(brick([0,-.3,1.35],[.34,.42,.9]).turned(1,angle))
  }
  out.goFoot=pad
  const toes=new Mesh()
  for(const angle of [.42,-.42,Math.PI])toes.add(loft([
    [[-.72,-.5,1.9],[.72,-.5,1.9],[.72,sole,1.9],[-.72,sole,1.9]],
    [[-.7,-.55,2.7],[.7,-.55,2.7],[.7,sole,2.7],[-.7,sole,2.7]],
    [[-.5,-.95,3.35],[.5,-.95,3.35],[.55,sole,3.45],[-.55,sole,3.45]]]).turned(1,angle))
  out.goToes=toes
  const band=new Mesh()
  for(let i=0;i<18;i++){
    const a=TAU*(i+.5)/18
    if([.42,-.42+TAU,Math.PI].some(t=>Math.abs(a-t)<.3))continue
    band.add(hazard({at:[Math.sin(a)*2.5,-1,Math.cos(a)*2.5],u:[Math.cos(a),0,-Math.sin(a)],v:Y},.84,.4,{bar:.4,lift:.03,slant:.5}))
  }
  out.goFootHazard=band
}

let made=null
function build(){
  const out={}
  for(const part of [hull,deck,gun,wing,head,leg,foot])part(out)
  return Object.fromEntries(Object.entries(out).map(([name,mesh])=>{
    const box=mesh.bounds()
    // A flat face has no thickness to scale by.
    for(let k=0;k<3;k++)box.s[k]=Math.max(box.s[k],.02)
    return [name,{mesh:mesh.pack(box),box}]
  }))
}
export const bossPieces=()=>made??=build()
export const bossShapes=()=>Object.fromEntries(Object.entries(bossPieces()).map(([name,{mesh}])=>[name,mesh]))
