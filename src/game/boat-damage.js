import {ID,MAT as M,TAU,UP,clamp,distanceToBox,link,part,quat,rot,seeded,vec} from './common.js'
import {WATER} from './world.js'
import {FAR} from './far-shore.js'
import {BARGE,tugHalf,tugPlate} from './tug-model.js'
import {PLACED,afloat,crafts,delist,founder,hullBoxes,settle} from './fleet-motion.js'
import {HULLS,plate,railHeight} from './hull-mesh.js'
import {ferryHalf,ferryPlate} from './ferry-model.js'
import {launchRafts,spill} from './flotsam.js'

// What weapons, blasts and falling things do to a boat. Holes and torn
// deckhouses come first, then fire, then the engine stops, and in the end the
// hull founders, in one piece or in two.
const charge={round:4,cut:1.6}
// Shares of its strength at which a boat burns, and at which its engine stops
// and the water starts to win.
const BURNS=.72,DEAD=.46
// With the player at the wheel it goes on for longer, on half its power, and
// blasts take only this share. Rounds, shells and what a missile does besides
// are counted by pilot.js.
const DRIVEN=.18,BRACED=.3
// Metres within which a boat hears a blast, and seconds until it is calm.
const HEARD=150,CALM=11
// Parts that holes and wreckage may add to a boat, and metres between windows.
const MARKS=110,PANE=1.7
// Height of a container.
const TIER=2.6
const zAxis=vec(0,0,1),turn=quat(),near=vec(),point=vec()
const steel=0x5d6163,rust=0x5a3a28,black=0x15120f,soot=0x2c2723

// Burnt plates and decks. They share the material of the boats, see skyline.js.
const charred=(x,y,z,w,h,d,color,q=ID,shape='box')=>
  Object.assign(part(x,y,z,w,h,d,color,M.FAR,q,shape,FAR.BURNT+.5),{coverage:PLACED})

const intoHull=(o,p)=>p.clone().sub(o.p).applyQuaternion(turn.copy(o.q).invert())
const randoms=o=>o.rng??=seeded(4711+811*(o.index??o.boat.index))

// --- the picture ----------------------------------------------------------

// A hull is drawn as a drum with twelve sides, but stops shots with boxes.
// Bring a point of the boxes to the plating and find the normal there.
function plating(o,at,normal){
  if(normal.y>.6)return normal
  const hull=o.parts.find(a=>a.hull&&a.solid&&(a.shape==='drum'||a.whole||a.oval||a.amid!==undefined||HULLS[a.shape])&&at.y<a.p.y+a.s.y*.5+.02&&
    Math.abs(at.x-a.p.x)<=a.s.x*.5+.3)
  if(!hull)return normal
  if(hull.oval)return ferryPlate(at,normal)
  if(hull.amid!==undefined)return tugPlate(hull,at,normal)
  if(HULLS[hull.shape])return plate(hull,at,normal)
  const {x:long,z:wide}=hull.whole??hull.s,heart=hull.p.x+(hull.aside??0),a=long*.5,b=wide*.5,side=TAU/12
  const angle=Math.atan2((at.z-hull.p.z)/b,(at.x-heart)/a),middle=(Math.floor(angle/side)+.5)*side
  const r=Math.cos(side*.5)/Math.cos(angle-middle)
  at.x=heart+a*r*Math.cos(angle)
  at.z=hull.p.z+b*r*Math.sin(angle)
  normal.set(Math.cos(middle)/a,0,Math.sin(middle)/b).normalize()
  // Holes lie on the planking around the drum, not under it.
  at.addScaledVector(normal,hull.clad??0)
  return normal
}
function add(o,...parts){
  for(const a of parts)a.mark=true
  o.marks+=parts.length
  o.parts=o.parts.concat(parts)
}
// The side of the stone barge is low. A mark there stands upright under the deck,
// also after a blast at the rail, and one on the side of the load lies on the stones.
function settleMark(o,at,normal,reach){
  const barge=o.parts.find(a=>a.shape==='bargeHull')
  if(!barge||Math.abs(at.x-barge.p.x)>barge.s.x*.5+.1)return
  const deck=barge.p.y+barge.s.y*.5
  if(at.y<deck+.1&&normal.y<.9){
    normal.setY(0).normalize()
    at.y=Math.min(at.y,Math.max(.3,deck-reach))
  }else if(normal.y<.6){
    normal.set(0,1,0)
    at.y=Math.min(at.y,deck+.8)
    at.z*=.8
  }
}
// A hole with bent plates around it, on a field of soot when it burned.
function hole(o,at,normal,radius,burnt){
  if(o.marks>MARKS)return
  settleMark(o,at,normal,radius*(burnt?2:.85))
  const rng=randoms(o),q=quat().setFromUnitVectors(zAxis,normal),out=[]
  const spot=(r,lift,color)=>charred(at.x+normal.x*lift,at.y+normal.y*lift,at.z+normal.z*lift,
    r*1.9,r*1.5,.05,color,q.clone().multiply(rot(0,0,rng()*TAU)),'rock')
  if(burnt)out.push(spot(radius*2.3,.02,soot))
  out.push(spot(radius,.05,black))
  const petals=burnt?6:radius>.3?3:0
  for(let i=0;i<petals;i++){
    const angle=(i+rng()*.7)*TAU/petals
    const from=vec(Math.cos(angle)*radius*.78,Math.sin(angle)*radius*.6,.05).applyQuaternion(q).add(at)
    const tip=vec(Math.cos(angle)*radius*(1.15+.3*rng()),Math.sin(angle)*radius*(.9+.3*rng()),radius*(.25+.35*rng())).applyQuaternion(q).add(at)
    const petal=link(from,tip,radius*(.28+.2*rng()),i%2?steel:rust,M.METAL,'box')
    petal.s.z=.05
    out.push(petal)
  }
  add(o,...out)
}

// Deckhouses come apart in bays. The windows of a wall are 1.7 m apart, and a
// cut between two of them leaves the others where they were.
function bays(a){
  if(fixed(a)||a.crate||a.box)return [a]
  const cut=(a,axis,most)=>{
    const panes=Math.max(1,Math.floor(a.s[axis]/PANE+.5)),n=Math.round(panes/most)
    if(n<2)return [a]
    return Array.from({length:n},(_,k)=>{
      const from=Math.round(k*panes/n)/panes-.5,to=Math.round((k+1)*panes/n)/panes-.5
      const p=a.p.clone(),s=a.s.clone()
      p[axis]+=(from+to)*.5*s[axis]
      s[axis]*=to-from
      return {...a,p,s}
    })
  }
  return cut(a,'x',3).flatMap(b=>cut(b,'z',3))
}
// What belongs to the hull, or was put there by a hit.
const fixed=a=>a.hull||a.shell||a.mark
// Leaning struts know the box around them, everything else is one.
const room=a=>a.box??a.s
const over=(a,b,m)=>Math.abs(a.p.x-b.p.x)<(room(a).x+room(b).x)*.5-m&&Math.abs(a.p.z-b.p.z)<(room(a).z+room(b).z)*.5-m
function stands(a,parts){
  const foot=a.p.y-room(a).y*.5
  return parts.some(b=>{
    const top=b.p.y+room(b).y*.5
    return b!==a&&!b.mark&&top>foot-.45&&top<foot+.7&&b.p.y<a.p.y&&over(a,b,.02)
  })
}
// A column of containers loses the upper ones. They go overboard whole.
function shed(a,at,reach,lost){
  const foot=a.p.y-a.s.y*.5,keep=clamp(Math.round((at.y-reach*.5-foot)/TIER),0,a.crate-1)
  const level=(from,n)=>({...a,crate:n,p:a.p.clone().setY(foot+(from+n*.5)*TIER),s:a.s.clone().setY(n*TIER-.04)})
  for(let i=keep;i<a.crate;i++)lost.push(level(i,1))
  return keep?[level(0,keep)]:[]
}
const mix=(a,b,t)=>[16,8,0].reduce((sum,bit)=>sum|Math.round((a>>bit&255)*(1-t)+(b>>bit&255)*t)<<bit,0)
const scorched=(a,t)=>t>.04?{...a,color:mix(a.color,black,t)}:a

// The room that a lost bay leaves behind: burnt walls next door, a black
// floor, and what is left of the frame.
function ruins(o,lost,kept){
  const rng=randoms(o),out=[]
  for(const a of lost){
    if(!a.solid||a.s.y<1.6)continue
    for(const b of kept)if(b.solid&&!b.hull&&!b.mark&&Math.abs(b.p.y-a.p.y)<.6)for(const [axis,other] of [['x','z'],['z','x']]){
      const gap=b.p[axis]-a.p[axis],side=Math.sign(gap)
      if(Math.abs(Math.abs(gap)-(a.s[axis]+b.s[axis])*.5)>.12||Math.abs(a.p[other]-b.p[other])>(a.s[other]+b.s[other])*.5-.3)continue
      const wall=charred(b.p.x,b.p.y,b.p.z,b.s.x*.985,b.s.y*.97,b.s.z*.985,black)
      wall.p[axis]-=side*b.s[axis]*.5
      wall.s[axis]=.08
      out.push(wall)
    }
    if(!stands(a,kept))continue
    const floor=a.p.y-a.s.y*.5
    out.push(charred(a.p.x,floor+.05,a.p.z,a.s.x*1.1,.1,a.s.z*1.06,soot,rot(0,rng()*.4),'rock'))
    for(let i=0;i<3;i++){
      const from=vec(a.p.x+(rng()-.5)*a.s.x*.8,floor,a.p.z+(rng()-.5)*a.s.z*.8)
      const to=from.clone().add(vec((rng()-.5)*2.2,.7+rng()*a.s.y*.7,(rng()-.5)*2.2))
      const post=link(from,to,.09+.1*rng(),i?rust:steel,M.METAL,'box')
      if(!i)post.s.x=.5+rng()*.9
      out.push(post)
    }
  }
  return out
}
// Bays fly off as plates. They belong to nobody once they are in the air.
function scatterBays(arena,o,lost,at){
  const rng=randoms(o),big=lost.filter(a=>!a.rope&&(a.s.x*a.s.y*a.s.z>.3||a.s.lengthSq()>9))
  for(let i=0;i<Math.min(7,big.length*2);i++){
    const a=big[i%big.length],s=vec(.9+rng()*1.7,.12,.8+rng()*1.3)
    const local=a.p.clone().add(vec((rng()-.5)*a.s.x*.7,a.s.y*.5+.3+rng(),(rng()-.5)*a.s.z*.7))
    const away=local.clone().sub(at).setY(0).normalize().multiplyScalar(4+rng()*9).applyQuaternion(o.q)
    away.y=6+rng()*8
    arena.addRubble({kind:'panel',active:true,rubble:true,wreckOf:o,mass:.12+.2*rng(),s,
      p:local.applyQuaternion(o.q).add(o.p),q:o.q.clone().multiply(rot(rng(),rng()*TAU,rng())),
      parts:[part(0,0,0,s.x,s.y,s.z,mix(a.color,black,.25+.4*rng()),M.METAL,ID,i%2?'slabA':'slabB')]},away.add(o.v))
  }
}
// Flames stand on whatever is left at their place.
function perch(o,spot){
  spot.y=o.make.deck
  for(const a of o.parts)if(a.solid&&!a.hull&&Math.abs(a.p.x-spot.x)<a.s.x*.5&&Math.abs(a.p.z-spot.z)<a.s.z*.5)
    spot.y=Math.max(spot.y,a.p.y+a.s.y*.5)
}
function tear(arena,o,at,reach){
  if(!o.divided){
    o.divided=true
    o.parts=o.parts.flatMap(bays)
  }
  const lost=[],crates=[]
  let kept=o.parts.flatMap(a=>{
    if(fixed(a)||distanceToBox(at,a.p,room(a))>reach)return [a]
    if(a.crate)return shed(a,at,reach,crates)
    // A steel house takes one blast, scorched, and tears off with the next.
    if(a.tough)return [{...a,tough:a.tough-1}]
    lost.push(a)
    return []
  })
  if(!lost.length&&!crates.length){
    o.parts=kept.map(a=>fixed(a)?a:scorched(a,.8*(1-distanceToBox(at,a.p,room(a))/(reach*3))))
    return
  }
  // What stood on top comes down as well.
  for(let n=-1;n!==lost.length;){
    n=lost.length
    kept=kept.filter(a=>fixed(a)||a.crate||stands(a,kept)||!lost.push(a))
  }
  const debris=ruins(o,lost,kept)
  // Struts and soot go with the wall or the deck that carried them.
  const held=a=>!(a.s.y>.2&&lost.some(b=>distanceToBox(a.p,b.p,b.s)<.4))&&
    kept.some(b=>!b.mark&&distanceToBox(a.p,b.p,b.s)<(b.hull?1.6:.5))
  o.parts=kept.filter(a=>!a.mark||held(a))
    .map(a=>fixed(a)?a:scorched(a,.85*(1-distanceToBox(at,a.p,room(a))/(reach*3))))
  o.marks=o.parts.filter(a=>a.mark).length
  add(o,...debris)
  for(const f of o.fires)perch(o,f.at)
  scatterBays(arena,o,lost,at)
  spill(arena,o,crates,at)
  o.hulls=hullBoxes(o.parts)
  arena.physics.remove(o)
  arena.physics.attach(o,true)
}

// --- what it does to the boat ----------------------------------------------

function burn(arena,o,at){
  const {s}=o
  if(o.fires.length>=(s.x>30?3:2)||o.under)return
  const spot=vec(clamp(at.x,-s.x*.38,s.x*.38),0,clamp(at.z,-s.z*.28,s.z*.28))
  perch(o,spot)
  if(o.fires.some(f=>f.at.distanceToSquared(spot)<s.x*.2))return
  const fire={at:spot,p:spot.clone().applyQuaternion(o.q).add(o.p),v:vec(),s:{y:0},vehicle:true,submerged:false}
  o.fires.push(fire)
  arena.emit('fire',fire.p.clone(),clamp(s.x*.055,1.1,2.4),null,fire)
}
// Whoever hit it last answers for what happens to it.
function answer(arena,boat,work){
  const unpaid=arena.unpaid
  arena.unpaid=!!boat.unpaid
  try{work()}finally{arena.unpaid=unpaid}
}
function sink(arena,boat,at,broken){
  if(!boat.afloat)return
  const {make,p}=boat
  boat.afloat=boat.engine=false
  boat.loose=true
  boat.lost?.(arena,boat)
  delist(arena,boat)
  boat.stow?.()
  answer(arena,boat,()=>{
    if(!boat.unpaid)arena.score.destroy(boat.tally??boat)
    arena.award(p.clone().setY(WATER+make.deck),make.points,'vehicle')
    if(broken||boat.craft==='tug')breakUp(arena,boat,at,broken)
    else{
      const end=Math.abs(at.x)>boat.s.x*.12?Math.sign(at.x):boat.index%2?-1:1
      boat.boat=boat
      founder(boat,{side:Math.sign(at.z)||1,end})
      arena.hulks.push(boat)
    }
    launchRafts(arena,boat)
    // Fuel and boilers go last.
    const heart=vec(boat.s.x*-.16,make.deck,0).applyQuaternion(boat.q).add(p)
    arena.blast(heart,broken?9.5:make.hp>90?8.5:6.5,null,null,boat)
  })
  arena.emit('creak',p.clone(),9,UP,boat)
}

// Cut the drum of a hull at x. The bow keeps its curve, the cut stays blunt.
function half(a,x,side){
  if(a.shape?.startsWith('ferry'))return ferryHalf(a,x,side)
  if(HULLS[a.shape]||DECKS.has(a.shape))return halfShip(HULLS[a.shape]?{...a,shape:HULLS[a.shape]}:{...a,shape:'shipDeck'},x,side)
  if(a.amid!==undefined)return tugHalf(a,side)
  // `end` names the half that carries a part, if that is not the one below it.
  if(a.box)return (a.end??a.p.x-x)*side>0?[a]:[]
  if(a.shape!=='drum'||a.s.x<8){
    const lo=Math.max(a.p.x-a.s.x*.5,side>0?x:-1e3),hi=Math.min(a.p.x+a.s.x*.5,side>0?1e3:x)
    return hi-lo<.05?[]:[{...a,p:a.p.clone().setX((lo+hi)*.5),s:a.s.clone().setX(hi-lo)}]
  }
  if(a.clad)return steppedHalf(a,x,side)
  const tip=a.p.x+side*a.s.x*.5,length=Math.abs(tip-x),middle=(tip+x)*.5
  return [
    {...a,p:a.p.clone().setX(middle),s:a.s.clone().setX(length)},
    {...a,shape:'box',p:a.p.clone().setX(x+side*length*.23),s:a.s.clone().set(length*.46,a.s.y*.985,a.s.z*.93)}
  ]
}
// A squeezed drum would stick out of planking of its own, which keeps the lines of
// the whole hull (`clad` says how far outside it lies). So what stops shots there
// goes on as boxes that stay behind it, and remembers the drum for later holes.
const STEPS=4
export function steppedHalf(a,x,side){
  const long=a.s.x*.5,wide=a.s.z*.5,tip=a.p.x+side*long,out=[]
  // Half the beam of the twelve sides at a share u of the length.
  const beam=u=>{
    const k=Math.min(2,Math.floor(Math.acos(Math.min(1,u))/(TAU/12))),[p,q]=[k,k+1].map(i=>i*TAU/12)
    return wide*(Math.sin(p)+(Math.cos(p)-u)/(Math.cos(p)-Math.cos(q))*(Math.sin(q)-Math.sin(p)))
  }
  for(let i=0;i<STEPS;i++){
    const from=x+(tip-x)*i/STEPS,to=x+(tip-x)*(i+1)/STEPS,p=a.p.clone().setX((from+to)*.5)
    const least=Math.min(...[from,to].map(at=>beam(Math.abs(at-a.p.x)/long)))
    out.push({...a,shape:'box',p,s:a.s.clone().set(Math.abs(to-from),a.s.y,Math.max(.3,least*1.94)),whole:a.whole??a.s,aside:(a.aside??0)+a.p.x-p.x})
  }
  return out
}
const DECKS=new Set(['shipDeck','cutterDeck','motorboatDeck'])
// The forward half of a ship keeps its shape, only shorter. The other one is as
// good as a box, closed at the height of the rail.
function halfShip(a,x,side){
  const lo=side>0?x:a.p.x-a.s.x*.5,hi=side>0?a.p.x+a.s.x*.5:x,p=a.p.clone().setX((lo+hi)*.5),s=a.s.clone().setX(hi-lo)
  if(side>0)return [{...a,p,s}]
  if(a.shape==='shipDeck')return []
  const top=a.shape==='shipSide'?railHeight(-.1):.5
  p.y+=(top-.5)*.5*s.y
  s.y*=top+.5
  s.z*=.97
  return [{...a,shape:'box',p,s}]
}
// The inside of a broken hull: decks and frames in front of the dark.
function section(x,side,{s,make}){
  const out=[charred(x-side*.05,.75,0,.12,make.deck+.7,s.z*.86,black)]
  for(const y of [-.3,make.deck*.45,make.deck-.1])out.push(part(x-side*.25,y,0,.5,.13,s.z*.88,rust,M.METAL,rot(0,0,.12*side)))
  for(let i=-2;i<=2;i++)out.push(part(x-side*.3,make.deck*.4,i*s.z*.19,.45,make.deck*(.7+.12*(i&1)),.16,i%2?steel:rust,M.METAL,rot(.1*i,0,.2*side)))
  for(const a of out)a.mark=true
  return out
}
function hulk(arena,boat,parts,x,fall){
  const lo=Math.min(...parts.map(a=>a.p.x-a.s.x*.5)),hi=Math.max(...parts.map(a=>a.p.x+a.s.x*.5)),length=hi-lo
  const o=afloat({craft:boat.craft,parts:parts.map(a=>({...a,p:a.p.clone().setX(a.p.x-x)})),
    size:[length,boat.s.y,boat.s.z],beat:boat.beat})
  Object.assign(o,{boat,mass:boat.mass*.5,radius:length*.5+4,yaw:boat.yaw,list:boat.list,trim:boat.trim,divided:boat.divided,loose:true})
  o.rock.copy(boat.rock)
  o.v.copy(boat.v)
  // The hull turned about its own middle. A piece turns about another one.
  const offset=vec(x).applyQuaternion(boat.q)
  o.p.copy(boat.p).add(offset)
  o.draft=boat.draft-offset.y
  founder(o,fall)
  settle(o,arena.time)
  arena.physics.attach(o,true)
  arena.hulks.push(o)
  return o
}
function breakUp(arena,boat,at,broken){
  const {make,s}=boat,side=Math.sign(at.z)||1
  const behind=a=>boat.craft==='tug'&&a.p.x<-12
  const barge=boat.parts.filter(a=>behind(a)&&a.p.x<-17),hull=boat.parts.filter(a=>!behind(a))
  arena.physics.remove(boat)
  boat.broken=true
  boat.brokeAt=arena.time
  if(barge.length)hulk(arena,boat,barge,BARGE,{side:-side,end:at.x<-14?Math.sign(at.x-BARGE)||1:1,sinks:make.sinks*1.3,dive:.22,tall:4})
  if(!broken||at.x<-14&&barge.length)hulk(arena,boat,hull,0,{side,end:-1,sinks:make.sinks})
  else{
    // Planking and the plating of the tug come in two halves and part between them.
    const x=hull.some(a=>a.clad||a.amid!==undefined)?0:clamp(at.x,-s.x*.16,s.x*.16)
    for(const end of [-1,1]){
      // What a hit left on the house of the tug goes with it, to the bow.
      const spot=a=>boat.craft==='tug'&&a.p.y>4?1:a.p.x-x
      const parts=hull.flatMap(a=>a.mark?(spot(a)*end>0?[a]:[]):half(a,x,end))
      parts.push(...section(x,end,boat))
      // The torn end floods first, so the bow or the stern points up.
      hulk(arena,boat,parts,x+end*s.x*.25,{side:side*end,end:-end,sinks:make.sinks*(end>0?.62:.74),dive:make.dive+.55})
    }
  }
  for(const f of boat.fires)f.submerged=true
  boat.fires=[]
  boat.parts=[]
}

// A blow of any kind, in points of the boat. A radius means that it burst: it
// burns, and tears the deckhouse open. `broken` breaks the hull if this sinks
// it. `skin` is what shows the hole: the hull, or the ramp of a landing craft.
export function strikeBoat(arena,boat,world,normal,loss,radius,broken=false,skin=boat){
  if(!boat.afloat)return
  boat.loose=true
  boat.unpaid=!!arena.unpaid||arena.physics.driven===boat
  const at=intoHull(boat,world),mark=skin===boat?at:intoHull(skin,world)
  const n=normal.clone().applyQuaternion(turn.copy(skin.q).invert())
  hole(skin,mark,plating(skin,mark,n),radius?clamp(radius*.15,.5,2.4):loss>2?.42:.3,radius>0)
  if(radius)tear(arena,boat,at,radius*.16)
  // The blow lifts the side it strikes and pushes the hull away.
  const share=Math.min(1.4,loss/boat.maxHp)
  boat.spin.x+=share*.34*Math.sign(at.z)
  boat.spin.z+=share*.06*Math.sign(at.x)
  boat.push.addScaledVector(point.copy(normal).setY(0),-share*90/(30+boat.mass*.6))
  boat.hp-=loss
  suffer(arena,boat,at,world,normal,broken)
}
// What the strength that is left means for the boat.
export function suffer(arena,boat,at,world,normal,broken=false){
  const left=boat.hp/boat.maxHp,driven=arena.physics.driven===boat
  if(left<BURNS)burn(arena,boat,at)
  if(left<(driven?DRIVEN:DEAD)&&boat.engine){
    boat.engine=false
    boat.wound=at.clone()
    arena.emit('creak',world.clone(),6,normal,boat)
  }
  if(left<=0)sink(arena,boat,at,broken)
}
export const holeIn=(arena,boat,world,normal)=>{
  const at=intoHull(boat,world),n=normal.clone().applyQuaternion(turn.copy(boat.q).invert())
  hole(boat,at,plating(boat,at,n),.42,false)
  return at
}
// Holes below the water line. The hull settles towards them until it gives up.
export function floodFleet(arena,dt){
  for(const boat of arena.boats??[])flood(arena,boat,dt)
  for(const boat of arena.landings??[])flood(arena,boat,dt)
}
function flood(arena,boat,dt){
  if(!boat.afloat||boat.engine)return
  boat.hp-=boat.maxHp*dt/21
  const u=1-Math.max(0,boat.hp)/(boat.maxHp*DEAD),{wound}=boat,slow=1-Math.exp(-dt*.5)
  boat.list+=((Math.sign(wound.z)||1)*.10*u-boat.list)*slow
  boat.trim+=(-Math.sign(wound.x||1)*.03*u-boat.trim)*slow
  boat.draft+=(boat.make.deck*.22*u-boat.draft)*slow
  if(boat.hp<=0)sink(arena,boat,wound,false)
}

// --- who does it --------------------------------------------------------------

export function boatShot(arena,hit,type,dir,share=1){
  const {obj:o,p}=hit,normal=hit.normal?.lengthSq()>.1?hit.normal:dir.clone().negate()
  const boat=o.ship??o
  if(o.under)return
  if(boat.afloat){
    strikeBoat(arena,boat,p,normal,charge[type]*share,0,false,o)
    arena.award(p,42)
    return
  }
  const at=intoHull(o,p)
  hole(o,at,plating(o,at,normal.clone().applyQuaternion(turn.copy(o.q).invert())),.4,false)
}
// Nearest point of the boxes of a hull to a point in its own space.
export function nearest(o,at,out){
  let least=Infinity
  for(const {p,s} of o.hulls){
    near.set(clamp(at.x,p.x-s.x*.5,p.x+s.x*.5),clamp(at.y,p.y-s.y*.5,p.y+s.y*.5),clamp(at.z,p.z-s.z*.5,p.z+s.z*.5))
    const d=near.distanceTo(at)
    if(d<least){least=d;out.copy(near)}
  }
  return least
}
function alarm(arena,boat,p){
  boat.scare=arena.time+CALM
  // Run if that leads away from it, else stop.
  boat.rush=(boat.p.x-p.x)*boat.v.x+(boat.p.z-p.z)*boat.v.z>0?1.7:.12
}
export function boatBlast(arena,p,radius,hit=null,shot=null){
  const {boats,landings,hulks}=arena
  if(!boats?.length)return
  for(let i=0;i<boats.length;i++)shake(arena,boats[i],p,radius,hit,shot)
  if(landings?.length)for(let i=landings.length-1;i>=0;i--)shake(arena,landings[i],p,radius,hit,shot)
  for(let i=hulks.length-1;i>=0;i--){
    const o=hulks[i]
    if(o.under||o.p.distanceToSquared(p)>(o.radius+radius)**2)continue
    const at=intoHull(o,p),d=nearest(o,at,point)
    if(d<radius*.3)tear(arena,o,point.clone(),radius*.16-d*.4)
  }
}
function shake(arena,boat,p,radius,hit,shot){
  if(!boat.afloat)return
  const d2=(boat.p.x-p.x)**2+(boat.p.z-p.z)**2,reach=boat.radius+radius*1.7
  if(d2<HEARD*HEARD&&radius>4)alarm(arena,boat,p)
  if(d2<reach*reach)expose(arena,boat,p,radius,(hit?.obj?.ship??hit?.obj)===boat,hit,shot)
}
function expose(arena,boat,p,radius,direct,hit,shot){
  const at=intoHull(boat,p),dist=direct?0:nearest(boat,at,point)
  if(dist>radius*1.7)return
  const world=direct?p.clone():point.clone().applyQuaternion(boat.q).add(boat.p)
  const meteor=direct&&shot?.kind==='meteor',driven=arena.physics.driven===boat
  const loss=meteor?boat.maxHp*2:4.2*radius*(1-dist/(radius*1.7))**1.3*(driven?BRACED:1)
  if(loss<.6)return
  const normal=direct&&hit.normal?.lengthSq()>.1?hit.normal:p.clone().sub(world)
  if(normal.lengthSq()<.01)normal.set(0,1,0)
  // Pressure alone dents the plating. Only a blast close by tears it open.
  strikeBoat(arena,boat,world,normal.clone().normalize(),loss,dist<radius*.45?radius:0,meteor)
  if(!driven)arena.award(world,Math.min(600,loss*9))
}
export function boatImpact(arena,o,other,p,n,speed){
  if(!o.afloat||speed<3||!other.mass||other.wreckOf===o||other.kind==='boat')return
  // Several patches of one body are a single blow.
  const hits=o.contacts??=new WeakMap()
  if(hits.get(other)>arena.time)return
  hits.set(other,arena.time+.23)
  const loss=Math.min(o.maxHp*1.5,Math.sqrt(.5*other.mass*speed*speed)*.36)
  if(loss<1)return
  strikeBoat(arena,o,p,n,loss,loss>9?clamp(loss*.3,4,14):0,loss>o.maxHp)
  arena.emit('crumple',p.clone(),clamp(loss*.16,1,7),n)
}
export {crafts,intoHull}
