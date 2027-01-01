import {vec,quat,rot,part,link,placed,seeded,ID,MAT as M} from './common.js'
import {loaded} from './close-ups.js'
import {CABIN} from './cableway-line.js'
import {BOXES,shaped} from './cableway-shapes.js'

// How the cabins look: whole, from far away, dented, and in pieces. Every list is built
// in the frame of the cabin's middle for the eastern track, whose door looks west. The
// cabin of the other track is the same one turned round.
const {wide:W,long:L,high:H}=CABIN,LOW=-H/2
const PAINT={1:0xb0281f,'-1':0xd99a17},WHITE=0xe4e6e2,STEEL=0xa9afb2,DARK=0x2c3134
const ROUND=rot(0,Math.PI),faced=side=>side>0?ID:ROUND
const LEAF=.39,SLIDE=.76            // half of a leaf, and how far it opens
const FAR=170,SHADED=260            // metres: outline only, and no shadow
const known=new Map()
const once=(key,make)=>{
  let list=known.get(key)
  if(!list)known.set(key,list=make())
  return list
}
const turnedFor=(side,list)=>side>0?list:placed(list,vec(),ROUND)
const baked=()=>loaded.names.has('cableShell')

const shell=color=>[shaped('cableShell',color,{at:vec(0,LOW,0)}),shaped('cableHanger',STEEL,{at:vec(0,LOW,0)})]
// Before the models are there: a box with open windows on a bent arm.
const rough=color=>[part(0,LOW+.06,0,W,.14,L,DARK,M.METAL),part(0,H/2+.02,0,W,.16,L,WHITE,M.METAL),part(W/2,LOW+.55,0,.06,.9,L,color,M.METAL),
  ...[-1,1].flatMap(e=>[part(0,LOW+.55,e*L/2,W,.9,.06,color,M.METAL),part(-W/2,LOW+.55,e*1.55,.06,.9,1.6,color,M.METAL),
    ...[-1,1].map(x=>part(x*W/2,0,e*L/2,.1,H,.1,STEEL,M.METAL))]),
  part(.66,H/2+2,0,.2,3.6,.3,STEEL,M.METAL),part(.33,H/2+HANG_TOP,0,.8,.24,.3,STEEL,M.METAL)]
const HANG_TOP=4
const leaves=(color,open)=>[-1,1].map(e=>shaped('cableLeaf',color,{at:vec(-W/2-.045,LOW+.09,e*(LEAF+SLIDE*open))}))

export function cabinParts(side,closed=false){
  return once(`cabin${side}${closed}${baked()}`,()=>{
    const list=baked()?shell(PAINT[side]):rough(PAINT[side])
    if(closed)list.push(...leaves(PAINT[side],0))
    return turnedFor(side,list)
  })
}
const doorParts=(side,step)=>once(`doors${side}${step}`,()=>turnedFor(side,leaves(PAINT[side],step/16)))
const carriage=side=>once(`carriage${side}`,()=>[shaped('cableCarriage',STEEL,{q:faced(side)})])

// From a distance: the outline, with lit windows at night.
const outline=(side,glow)=>once(`far${side}${glow}`,()=>turnedFor(side,[
  part(0,LOW+.52,0,W,.96,L,PAINT[side],M.METAL),part(0,.32,0,W-.08,1.16,L-.08,...glow?[0xffd9a0,M.GLOW]:[0x27333a,M.GLASS]),
  part(0,H/2-.12,0,W,.3,L,WHITE,M.METAL),part(.66,H/2+2.1,0,.2,3.9,.26,STEEL,M.METAL),part(.3,H/2+4.2,0,.7,.4,.4,STEEL,M.METAL),
  ...[-1,1].map(e=>link(vec(0,H/2,e*.62),vec(.6,H/2+1.2,0),.14,STEEL,M.METAL,'box'))]))
const farCarriage=once('farCarriage',()=>[part(0,.3,0,.3,.5,3.4,STEEL,M.METAL)])
// Lamps under the ceiling and the marker lights, only at night.
const lamps=once('lamps',()=>[...[-.55,.55].map(x=>part(x,H/2-.19,0,.13,.02,3.3,0xffe9c4,M.GLOW)),
  ...[-1,1].flatMap(x=>[-1,1].map(e=>part(x*1.1,H/2+.02,e*(L/2+.02),.12,.1,.05,0xff4a34,M.GLOW,ID,'ball')))])

// ---- who rides in it
const COATS=[0xb23a2e,0x2f5f8f,0xd8a02b,0x3d7a55,0x7b3f73,0x2b2f38,0xd9d4c8,0xd4622a],SKINS=[0xe0b394,0xc98f6b,0x8d5a3c,0xf0c9ae],HAIRS=[0x2a1d16,0x5a3b22,0x8d6b3f,0x1a1a1c]
function rider(rng,x,z){
  const pick=a=>a[Math.floor(rng()*a.length)],coat=pick(COATS),skin=pick(SKINS),legs=pick([0x22262c,0x3a3f4a,0x35302b]),tall=.93+rng()*.12,h=.86*tall
  const parts=[part(0,h+.3*tall,0,.36,.62*tall,.25,coat,M.PLAIN,ID,'trim'),part(0,h+.52*tall,0,.47,.15,.23,coat,M.PLAIN,ID,'trim'),
    part(0,h+.78*tall,-.01,.18,.25,.21,skin,M.PLAIN,ID,'ball')]
  // A hat or a helmet, or only hair.
  parts.push(part(0,h+.84*tall,.015,.22,.2,.24,rng()<.6?pick(COATS):pick(HAIRS),M.PLAIN,ID,'ball'))
  for(const s of [-1,1])parts.push(part(s*.1,.43*tall,0,.17,.86*tall,.2,legs,M.PLAIN,ID,'trim'),part(s*.1,.06,-.06,.13,.12,.32,0x2b2c30,M.PLAIN,ID,'trim'))
  parts.push(rng()<.45?link(vec(.22,h+.52*tall,0),vec(.14,h+1.02*tall,-.12),.1,coat,M.PLAIN,'box'):link(vec(.24,h+.52*tall,0),vec(.25,h+.02,-.05),.1,coat,M.PLAIN,'box'),
    link(vec(-.24,h+.52*tall,0),vec(-.25,h+.02,-.05),.1,coat,M.PLAIN,'box'))
  if(rng()<.4)parts.push(part(0,h+.36*tall,.2,.3,.44,.16,pick(COATS),M.PLAIN,ID,'trim'))
  // Most of them look out of the nearest window.
  return placed(parts,vec(x,LOW+.13,z),rot(0,Math.atan2(-x,-z*.6)+(rng()-.5)*.9))
}
const PLACES=[]
for(const z of [-1.75,-1.05,-.35,.35,1.05,1.75])for(const x of [.92,.2,-.62])if(x>0||Math.abs(z)>1)PLACES.push([x,z])
function ridersOf(count,side){
  const n=Math.min(count,PLACES.length)
  return once(`riders${n}${side}`,()=>{
    const rng=seeded(911+n*7+side),free=[...PLACES],list=[]
    for(let i=0;i<n;i++){
      const [[x,z]]=free.splice(Math.floor(rng()*free.length),1)
      list.push(...rider(rng,x+(rng()-.5)*.16,z+(rng()-.5)*.2))
    }
    return turnedFor(side,list)
  })
}

// ---- in the picture
const at=vec(),turn=quat(),tilt=quat(),side1=vec(1)
export function drawCabin(line,cabin,scene,view,cast){
  const {eye}=scene,x=cabin.p.x-eye.x,y=cabin.p.y+2.5-eye.y,z=cabin.p.z-eye.z,d2=x*x+y*y+z*z
  const seen=scene.visible(x,y,z,6.5),shaded=cast&&d2<SHADED*SHADED
  if(!seen&&!shaded)return
  const late=view?.alpha==null||view.resetMotion?0:(1-view.alpha)/60,shiftX=-cabin.velocity.x*late,shiftY=-cabin.velocity.y*late,shiftZ=-cabin.velocity.z*late
  at.set(cabin.p.x+shiftX,cabin.p.y+shiftY,cabin.p.z+shiftZ)
  const glow=line.night&&line.halt!=='power',far=d2>FAR*FAR,near=!far&&scene.closeTo(d2,5.5)
  const put=(list,p,q,into=scene.moving)=>into.place(scene.model(list),p,q,0)
  const body=far?outline(cabin.side,glow):cabinParts(cabin.side),into=near?scene.moving.close:scene.moving
  if(seen){
    put(body,at,cabin.q,into)
    if(!far){
      if(baked())put(doorParts(cabin.side,Math.round(cabin.doors*16)),at,cabin.q,into)
      if(cabin.aboard>0&&!cabin.drawn&&line.ride.cabin!==cabin)put(ridersOf(cabin.aboard,cabin.side),at,cabin.q)
      if(glow)put(lamps,at,cabin.q)
    }
  }
  if(shaded)scene.shadowObjects.place(scene.model(outline(cabin.side,false)),at,cabin.q)
  if(!seen)return
  // The wheels lie along the rope, whatever hangs below them.
  turn.setFromAxisAngle(vec(0,1),cabin.yaw).multiply(tilt.setFromAxisAngle(side1,cabin.slope()))
  at.set(cabin.pivot.x+shiftX,cabin.pivot.y+shiftY,cabin.pivot.z+shiftZ)
  put(far||!baked()?farCarriage:carriage(cabin.side),at,turn,into)
}

// ---- what is left of it
const hull=(x,y,z,w,h,d,weight)=>({p:vec(x,y,z),s:vec(w,h,d),q:quat(),weight})
export const wreckHulls=()=>[hull(0,LOW+.3,0,W,.6,L,4),hull(0,H/2-.12,0,W-.1,.36,L-.1,2),...[-1,1].flatMap(e=>[hull(0,.1,e*(L/2-.08),W-.1,1.8,.16,.6),
  hull(e*(W/2-.08),.1,0,.16,1.8,L-.2,.6)]),hull(.5,H/2+2.1,0,.4,3.8,.4,.8)]
// After the first blow: pushed in and crooked, its doors gone and the arm bent over.
export function wreckParts(side){
  return once(`dented${side}${baked()}`,()=>{
    if(!baked())return cabinParts(side)
    const box=BOXES.cableHanger,q=rot(0,0,.62),arm=shaped('cableHanger',STEEL)
    // The arm bends where it is bolted to the roof.
    const foot=vec(0,LOW+H,0),p=arm.p.clone().add(vec(0,LOW,0)).sub(foot).applyQuaternion(q).add(foot)
    return turnedFor(side,[shaped('cableShell',PAINT[side],{at:vec(.05,LOW,0),q:rot(.02,0,.055),sy:.92,sx:1.02}),{...arm,p,q:q.clone()},
      shaped('cableLeaf',PAINT[side],{at:vec(-W/2-.12,LOW+.05,.62),q:rot(.1,.16,.14)}),
      part(-.2,LOW+.2,.6,1.2,.05,1.6,DARK,M.METAL,rot(.2,.4,.1)),part(box[0],H/2+.1,.2,.8,.12,.9,WHITE,M.METAL,rot(.3,.2,.4))])
  })
}
// The pieces it breaks into, each around its own middle.
export function wreckPieces(side){
  const color=PAINT[side],piece=(p,s,mass,parts,hulls)=>({at:p,s,mass,parts,hulls:hulls??[{p:vec(),s,q:quat(),weight:1}]})
  const wall=(x,turned)=>piece(vec(x,.1,.2),vec(.14,2,L-.5),.5,[part(0,-.55,0,.09,.86,L-.6,color,M.METAL),part(0,-.05,0,.07,.1,L-.6,STEEL,M.METAL),
    ...[-1.9,-.7,.8,1.8].map((z,i)=>part(turned*.02*i,.36,z,.08,.85+.12*(i%2),.08,STEEL,M.METAL,rot(.12*(i-1.5),0,.1*turned)))])
  return [
    piece(vec(0,LOW+.1,0),vec(W,.3,L),1.4,[part(0,0,0,W,.16,L,DARK,M.METAL),part(0,.1,0,W-.2,.05,L-.2,0x5c4a38,M.WOOD),part(0,-.02,L/2,W,.24,.1,color,M.METAL),part(W/2,.1,0,.08,.4,L*.7,color,M.METAL,rot(0,0,.2))]),
    piece(vec(0,H/2-.1,0),vec(W,.34,L),.9,[part(0,.05,0,W,.14,L,WHITE,M.METAL,rot(.03,0,.04)),part(0,-.1,0,W-.2,.08,L-.2,0xcfcabd,M.METAL),...[-1,1].map(e=>part(e*.9,-.24,.3*e,.08,.3,L*.6,STEEL,M.METAL,rot(.1*e,0,0)))]),
    wall(W/2-.05,1),wall(-W/2+.05,-1),
    piece(vec(0,.1,-L/2+.1),vec(W-.4,1.9,.16),.35,[part(0,-.5,0,W-.4,.9,.09,color,M.METAL),part(-.9,.4,0,.08,1,.08,STEEL,M.METAL,rot(0,0,.2)),part(.85,.34,0,.08,.8,.08,STEEL,M.METAL,rot(.2,0,-.1))]),
    piece(vec(.5,H/2+2.1,0),vec(.5,4,.5),.7,[part(0,0,0,.24,3.8,.34,STEEL,M.METAL,rot(0,0,.06)),part(-.3,1.9,0,.8,.3,.36,STEEL,M.METAL,rot(0,0,.3)),part(-.35,-1.8,.4,.9,.14,.2,STEEL,M.METAL,rot(0,.4,.5))])
  ]
}
