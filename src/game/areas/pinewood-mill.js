import {ID,MAT as M,TAU,link,part,quat,rot,vec} from '../common.js'
import {ladder,lattice,legs,pipe} from '../steelwork-parts.js'
import {pine} from './pinewood-models.js'
import {BELT,BURNER_AT,CRANE,FLOOR,GATE,HALL,LINE,RIGHT,SAW_AT,SILO_AT} from './pinewood-plan.js'

// The sawmill of Pinewood, every part a member that carries others: posts hold
// trusses, trusses hold the roof, and a truss that has lost one of its posts
// comes down with the two bays of roof on it. What moves (carriage, wheels,
// boards) belongs to pinewood-life.js, which asks `role` and the ids here.
const SAWN=0xb08a5c,OLD=0x8d7355,GREY=0x8b8378,TIN=0x8f9a98,RUST=0x8a5236,GREEN=0x3f6650,YARD=.235
const PITCH=Math.atan(3.35/9.3),SLOPE=9.885
const tint=(list,rng)=>list[Math.floor(rng()*list.length)]
export const strong=mass=>30+10*Math.sqrt(mass)
// Timber holds little against a bolt and breaks into boards.
export const wood=(id,parts,mass,hulls,on=[],more)=>({id,parts,mass,on,hp:strong(mass),joint:.3,brittle:true,...hulls&&{hulls},...more})
export const steel=(id,parts,mass,hulls,on=[],more)=>({id,parts,mass,on,joint:.8,...hulls&&{hulls},...more})
export const slab=(x,y,z,w,h,d,q=ID)=>({p:vec(x,y,z),s:vec(w,h,d),q})
const plank=(x,y,z,w,h,d,color=SAWN,q=ID)=>part(x,y,z,w,h,d,color,M.WOOD,q)

// ---- the hall ----
// Boards stand upright on two rails between a pair of posts, a few are missing.
function boarding(x,z,y0,y1,rng){
  const parts=[plank(x,y0+.25,z+.1,6,.16,.1,OLD),plank(x,y1-.25,z+.1,6,.16,.1,OLD)],n=20
  for(let i=0;i<n;i++){
    if(rng()<.05)continue
    const h=y1-y0-rng()*.12
    parts.push(plank(x+(i+.5)*6/n-3,y0+h/2,z+(i%2)*.03,6/n-.02,h,.035,tint([0x9a7c58,0x8e7252,0xa38560,0x7f6a50],rng)))
  }
  return parts
}
export function hall(kit){
  const {rng}=kit,{bays,bay,post:H,wide}=HALL,members=[],x0=-bays*bay/2,half=wide/2-.1,roofs=[TIN,0x99908a,TIN,0x7f8f92,RUST]
  for(let i=0;i<=bays;i++){
    const x=x0+i*bay
    for(const [side,s] of [['s',1],['n',-1]]){
      const parts=[plank(x,H/2,s*half,.32,H,.32,OLD),part(x,.18,s*half,.7,.5,.7,0x9c9a92,M.CONCRETE)]
      // Knee braces to the truss and to the neighbours.
      parts.push(link(vec(x,H-1.5,s*half),vec(x,H+.05,s*(half-1.5)),.16,SAWN,M.WOOD))
      for(const k of [-1,1])if(i+k>=0&&i+k<=bays)parts.push(link(vec(x,H-1.2,s*half),vec(x+k*1.2,H-.1,s*half),.15,SAWN,M.WOOD))
      members.push(wood('post'+i+side,parts,.62,[slab(x,H/2,s*half,.34,H,.34)],[],{hp:58}))
    }
    members.push(wood('truss'+i,[pine('pineTruss',x,H,0,SAWN,M.WOOD,rot(0,TAU/4))],1.25,
      [slab(x,H+.12,0,.3,.28,wide),...[-1,1].map(s=>slab(x,H+1.55,s*4.4,.26,.26,9.2,rot(s*PITCH)))],['post'+i+'s','post'+i+'n'],{needs:2,hp:52}))
  }
  for(let j=0;j<bays;j++){
    const x=x0+(j+.5)*bay,on=['truss'+j,'truss'+(j+1)]
    for(const [side,s] of [['s',1],['n',-1]]){
      const q=quat().multiplyQuaternions(rot(0,s>0?0:TAU/2),rot(PITCH-TAU/4)),y=H+1.5
      const sheet=pine('pineSheet',x,y,s*4.65,tint(roofs,rng),M.METAL,q),parts=[sheet]
      if(s>0)parts.push(part(x,H+3.28,0,6.1,.1,.7,TIN,M.METAL))
      members.push(wood('roof'+j+side,parts,1.5,[{p:vec(x,y+.08,s*4.65),s:vec(6.1,SLOPE,.24),q}],on,{needs:2,hp:46,brittle:false}))
    }
    if(j!==3)members.push(wood('wall'+j,boarding(x,-half-.2,.3,H-.5-(j%3)*.35,rng),.75,[slab(x,H/2-.1,-half-.2,6,H-.9,.12)],['post'+j+'n','post'+(j+1)+'n'],{needs:1}))
    // The low wall at the side that is open to the yard.
    if(j<2||j>5)members.push(wood('sill'+j,boarding(x,half+.2,.3,1.5,rng),.3,[slab(x,.9,half+.2,6,1.2,.12)],['post'+j+'s','post'+(j+1)+'s'],{needs:1}))
  }
  // Boards in both gables, the name in the eastern and the western one.
  for(const [id,s] of [['west',-1],['east',1]]){
    const x=s*(bays*bay/2+.16),parts=[]
    for(let i=0;i<46;i++){
      const z=(i-22.5)*.36,h=3.12-Math.abs(z)*.36
      if(h>.2)parts.push(plank(x+(i%2)*.025,H+h/2,z,.035,h,.34,tint([0x9a7c58,0x8e7252,0xa38560],rng)))
    }
    parts.push(plank(x+s*.1,H+.06,0,.12,.3,wide,OLD),kit.sign('PINEWOOD TIMBER',x+s*.14,H+1.02,0,7.6,.95,0xf0e6cc,rot(0,s*TAU/4)))
    members.push(wood(id,parts,1.1,[slab(x,H+1.3,0,.14,2.6,9.5,ID)],['truss'+(s<0?0:bays)],{hp:40}))
  }
  members.push(...machines(kit))
  return kit.structure({name:'Sawmill',category:'structure',role:'sawmill',x:HALL.x,y:FLOOR,z:HALL.z,members})
}

// ---- the saw line, in the frame of the hall ----
function machines(kit){
  const z=LINE-HALL.z,saw=SAW_AT-HALL.x,members=[],{rng}=kit
  // Rails for the carriage on their sleepers.
  const from=-HALL.bays*3-7,to=saw+6.5,long=to-from,mid=(from+to)/2,track=[]
  for(const k of [.22,.96])track.push(part(mid,.1,z+k,long,.12,.07,0x6b6058,M.METAL))
  for(let i=0;i<long/.9;i++)track.push(plank(from+.4+i*.9,.03,z+.59,.2,.08,1.3,OLD))
  members.push(steel('rails',track,2.4,[slab(mid,.08,z+.59,long,.16,.9)],[],{hp:140}))
  // Its blade, seen only where it cuts.
  const blade=part(saw-.65,1.82,z,.012,2.4,.14,0xc9cdd0,M.METAL)
  members.push(steel('saw',[pine('pineSaw',saw,0,z,GREEN,M.METAL),blade],4.6,[slab(saw+.75,1.6,z-.34,1.1,3.2,.6),slab(saw+.8,.5,z-1.05,1.4,.9,.8),slab(saw+.3,3,z-.2,1.7,.5,.5)],[],{hp:150,burst:'steam'}))
  members.push(steel('edger',[pine('pineEdger',RIGHT-HALL.x-13.5,0,BELT.z-HALL.z,GREEN,M.METAL)],2.6,[slab(RIGHT-HALL.x-13.5,.8,BELT.z-HALL.z,1.9,1.6,1.8)],[],{hp:120}))
  // Rollers from the saw to the end of the hall and on into the yard.
  const start=BELT.from-HALL.x,end=BELT.to-HALL.x,side=BELT.z-HALL.z
  for(let i=0,x=start+3;x+3<=end+.1;i++,x+=6){
    if(Math.abs(x-(RIGHT-HALL.x-13.5))<1)x+=2
    members.push(steel('belt'+i,[pine('pineRollers',x,0,side,0x4a6a72,M.METAL,rot(0,TAU/2))],.9,[slab(x,.45,side,6,.92,1.1)],[],{hp:70}))
  }
  members.push(wood('booth',[pine('pineBooth',saw-3.4,0,z-4.2,0xb9b29c,M.PLAIN,rot(0,0))],1.3,[slab(saw-3.4,2.6,z-4.2,2.6,2.4,2),slab(saw-3.4,.75,z-4.2,2.4,1.5,1.8)],[],{hp:60}))
  // The skids that logs roll down to the carriage, three trunks waiting on them.
  const deck=[],x=from+4.4
  for(const k of [-2.2,0,2.2])deck.push(link(vec(x+k,1.25,z+6.2),vec(x+k,.72,z+1.5),.2,SAWN,M.WOOD),plank(x+k,.55,z+5.6,.2,1.1,.2,OLD),plank(x+k,.35,z+2.2,.2,.7,.2,OLD))
  for(let i=0;i<5;i++)deck.push(pine(i%2?'pineLogA':'pineLogB',x+(rng()-.5)*.3,1.17+i*.056+.25,z+2.6+i*.54,0x7a5a42,M.BARK,quat().multiplyQuaternions(rot(0,0,TAU/4),rot(0,i*1.7))))
  members.push(wood('deck',deck,4.4,[slab(x,.95,z+3.9,6,1.1,3.6)],[],{hp:90}))
  return members
}

// ---- what becomes of the dust ----
export function dustHouse(kit){
  const members=[],foot=3.1
  for(const m of legs('leg',3.6,3.6,foot+.6,{thick:.24,color:0x7f8a8d}))members.push({...m,hp:80})
  const carried=members.map(m=>m.id).filter(id=>!id.includes('brace')).slice(0,4)
  members.push({id:'silo',parts:[pine('pineSilo',0,0,0,0x9da7a5,M.METAL)],hulls:[{p:vec(0,foot+3.8,0),s:vec(5,7.7,5),q:ID,round:true}],on:carried,needs:Math.min(3,carried.length),mass:26,hp:120,fuel:12,burst:'dust',joint:.6})
  members.push({id:'cyclone',parts:[pine('pineCyclone',0,foot+8.6,0,0xa9b0ae,M.METAL,rot(0,TAU/2))],hulls:[{p:vec(0,foot+11.9,0),s:vec(2,5.4,2),q:ID,round:true}],on:['silo'],mass:1.6,hp:60,joint:.4})
  // The pipe that brings the dust over from the hall.
  const y=foot+8.6+3.7,edge=HALL.z-SILO_AT.z,over=RIGHT-13.5-SILO_AT.x
  const run=(id,points,on,mass)=>{const a=pipe(points,.27,{color:0xa3aba9,flange:3});members.push({id,...a,on,mass,hp:45,joint:.3})}
  run('duct1',[vec(-.72,y,1.9),vec(-.72,y,5.4),vec(-.72,y-1.6,7)],['cyclone'],.35)
  run('duct2',[vec(-.72,y-1.6,7),vec(over,7.6,edge-7.2),vec(over,6.6,edge+LINE-HALL.z)],['duct1'],.6)
  return kit.structure({name:'Sawdust silo',category:'structure',role:'dust',x:SILO_AT.x,y:YARD,z:SILO_AT.z,members})
}
// The cone where slabs and bark burn day and night, and the belt that feeds it.
export function burner(kit){
  const {x,z}=BURNER_AT,members=[]
  members.push({id:'cone',parts:[pine('pineBurner',0,0,0,RUST,M.METAL)],mass:19,hp:170,brittle:false,
    hulls:[{p:vec(0,2.4,0),s:vec(8,4.8,8),q:ID,round:true},{p:vec(0,7.2,0),s:vec(5.2,4.8,5.2),q:ID,round:true}]})
  // From the north side of the hall up to a door high in the cone.
  const a=vec(HALL.x-9-x,1.3,HALL.z-HALL.wide/2-1-z),b=vec(1.2,7.4,2.6),n=3
  const at=t=>a.clone().lerp(b,t)
  for(let i=1;i<n;i++){
    const p=at(i/n),parts=[]
    for(const s of [-1,1])parts.push(link(vec(p.x+s*1.1,0,p.z),vec(p.x+s*.5,p.y-.4,p.z),.18,SAWN,M.WOOD))
    parts.push(link(vec(p.x-.9,p.y*.4,p.z),vec(p.x+.9,p.y*.4,p.z),.14,SAWN,M.WOOD))
    members.push(wood('trestle'+i,parts,.35,[slab(p.x,p.y/2-.2,p.z,1.5,p.y-.4,.3)]))
  }
  for(let i=0;i<n;i++){
    const p=at(i/n),q=at((i+1)/n),d=q.clone().sub(p),long=d.length(),turn=quat().setFromUnitVectors(vec(0,0,1),d.clone().normalize()),c=p.clone().lerp(q,.5)
    const parts=[part(c.x,c.y,c.z,.8,.06,long,0x2f3236,M.TIRE,turn)]
    for(const s of [-1,1]){
      const o=vec(s*.46,.1,0).applyQuaternion(turn)
      parts.push(part(c.x+o.x,c.y+o.y,c.z+o.z,.06,.5,long,SAWN,M.WOOD,turn))
    }
    for(let k=0;k<long/1.4;k++){const u=p.clone().addScaledVector(d,(k+.3+kit.rng()*.4)/(long/1.4));parts.push(Object.assign(part(u.x,u.y+.09,u.z,.24+kit.rng()*.2,.08,.7,0xb08a5c,M.WOOD,quat().multiplyQuaternions(turn,rot(0,kit.rng()*.8))),{fine:true}))}
    const on=[...i?['trestle'+i]:[],...i<n-1?['trestle'+(i+1)]:['cone']]
    members.push(wood('feed'+i,parts,.6,[{p:c,s:vec(1,.5,long),q:turn}],on,{needs:on.length}))
  }
  return kit.structure({name:'Slab burner',category:'structure',role:'burner',x,y:YARD,z,members})
}

// ---- the crane over the trunks ----
export function logCrane(kit){
  const {x,z,high:H,reach:R}=CRANE,color=0xc79a2e,members=[],top=H+2.6
  members.push(steel('base',[part(0,.35,0,4.6,.9,4.6,0x9c9a92,M.CONCRETE),part(0,.95,0,2.6,.3,2.6,0x4a4f52,M.METAL)],24,[slab(0,.4,0,4.6,1,4.6)],[],{hp:260}))
  const tower=(id,y0,y1,on)=>members.push({id,...lattice(vec(0,y0,0),vec(0,y1,0),1.5,{color,chord:.16}),on:[on],mass:3.4,hp:115})
  tower('mast1',1,H/2+.4,'base')
  tower('mast2',H/2+.4,H,'mast1')
  // The cab hangs at the side of the turntable.
  const cab=[part(0,H+.25,0,2.2,.5,2.2,0x3b4043,M.METAL,ID,'drum'),part(1.2,H+1.35,1.35,1.7,1.9,1.5,color,M.PLAIN),part(1.75,H+1.6,1.35,.7,1.1,1.36,0x2f4c58,M.GLASS),part(0,H+1.6,0,.9,2.4,.9,color,M.METAL)]
  members.push(steel('cab',cab,4.2,[slab(0,H+.9,0,2.2,1.8,2.2),slab(1.2,H+1.35,1.35,1.7,1.9,1.5)],['mast2'],{hp:110}))
  const jib=(id,a,b,on,mass)=>members.push({id,...lattice(a,b,1.15,{depth:1.25,color,chord:.13}),on:[on],mass,hp:85})
  jib('jib1',vec(1,top,0),vec(R*.52,top,0),'cab',1.9)
  jib('jib2',vec(R*.52,top,0),vec(R,top,0),'jib1',1.5)
  jib('tail',vec(-1,top,0),vec(-7.4,top,0),'cab',1.3)
  members.push(steel('weight',[part(-6.6,top-1.3,0,2.4,2.2,1.9,0x8f8d86,M.CONCRETE)],9,[slab(-6.6,top-1.3,0,2.4,2.2,1.9)],['tail'],{hp:150}))
  // A peak with stays to both ends.
  const peak=vec(0,top+3.6,0),stays=[link(vec(0,top,0),peak,.3,color,M.METAL)]
  for(const e of [vec(R*.5,top+.6,0),vec(R*.94,top+.6,0),vec(-6.8,top+.6,0)])stays.push(link(peak,e,.05,0x2f3438,M.METAL))
  members.push(steel('peak',stays,.5,[slab(0,top+1.8,0,.4,3.6,.4)],['cab'],{hp:60}))
  // The claw with a bundle in it.
  const cx=R*.8,cy=6.4,bundle=[part(cx,top-.5,0,1.5,.5,1.2,0x3b4043,M.METAL),pine('pineGrapple',cx,cy+2.1,0,0x3f4a4f,M.METAL)]
  for(const s of [-1,1])bundle.push(link(vec(cx+s*.3,top-.6,0),vec(cx+s*.12,cy+2.8,0),.045,0x2f3438,M.METAL))
  const lie=rot(TAU/4)
  for(const [i,[u,v]] of [[-.27,0],[.27,0],[0,.45],[-.5,.42],[.5,.42]].entries())bundle.push(pine(i%2?'pineLogA':'pineLogB',cx+u,cy+v+.35,0,0x7a5a42,M.BARK,quat().multiplyQuaternions(lie,rot(0,i*2.1))))
  members.push(steel('claw',bundle,4.6,[slab(cx,cy+.55,0,1.4,1.1,6),slab(cx,cy+1.9,0,.8,1.2,.9)],['jib2'],{hp:60,joint:0}))
  const up=ladder(vec(.86,1,0),H-1,{yaw:TAU/4,color:0x8f9598})
  members[1].parts=[...members[1].parts,...(up.parts??up)]
  return kit.structure({name:'Log crane',category:'crane',role:'logcrane',x,y:YARD,z,yaw:-.62,members})
}
// ---- the gate to Timber Road ----
export function gate(kit){
  const members=[],{x,z}=GATE,wide=13
  for(const [id,s] of [['left',-1],['right',1]])members.push(wood(id,[pine(s<0?'pineLogA':'pineLogB',s*wide/2,3.1,0,0x8d6a4c,M.BARK,ID,[1.25,1.05,1.25]),part(s*wide/2,.2,0,1.3,.5,1.3,0x8f8d86,M.CONCRETE)],1.1,[slab(s*wide/2,3.1,0,.62,6.2,.62)],[],{hp:55}))
  const beamOf=(y,k)=>pine('pineLogA',0,y,0,0x8d6a4c,M.BARK,quat().multiplyQuaternions(rot(0,0,TAU/4),rot(0,k)),[.9,(wide+1.6)/6,.9])
  const top=[beamOf(6.35,0),plank(0,5.3,.02,8.6,1.3,.1,0x5a4632),kit.sign('PINEWOOD TIMBER',0,5.3,.08,8.1,1.0,0xf0e0b4)]
  top.push(plank(0,5.3,-.09,8.6,1.3,.08,0x5a4632),kit.sign('PINEWOOD TIMBER',0,5.3,-.14,8.1,1.0,0xf0e0b4,rot(0,TAU/2)))
  for(const k of [-3.6,3.6])top.push(link(vec(k,6.2,0),vec(k,5.9,0),.05,0x2f3438,M.METAL))
  members.push(wood('beam',top,1.5,[slab(0,6.35,0,wide+1.6,.5,.5),slab(0,5.3,0,8.6,1.3,.16)],['left','right'],{needs:2,hp:50}))
  return kit.structure({name:'Mill gate',category:'structure',role:'gate',x,y:YARD,z,members})
}
// ---- what stands loaded in the yard ----
// A trailer whose trunks are held by its stakes, along x; the lorry stands before it.
export function loadedTrailer(kit,x,z,yaw,load){
  const members=[steel('frame',[pine('pineTrailer',0,0,0,0x8a2f26,M.METAL)],6.4,[slab(0,1.05,0,11.4,.5,1.2),slab(3.5,.55,0,3.9,1.1,2.4),slab(-3.4,.5,0,.2,1,1.2),...[-4.4,-1.4,1.4,4.4].flatMap(u=>[-1,1].map(s=>slab(u,2.3,s*1.2,.12,2.1,.12)))],[],{hp:130})]
  kit.structure({name:'Timber trailer',category:'structure',role:'trailer',x,y:FLOOR,z,yaw,members})
  const at=u=>vec(u,0,0).applyQuaternion(rot(0,yaw))
  for(const u of [-2.9,2.95]){const p=at(u);load(x+p.x,z+p.z,yaw)}
}
