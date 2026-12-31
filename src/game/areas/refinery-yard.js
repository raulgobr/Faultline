import {vec,rot,part,ID,MAT as M} from '../common.js'
import {paint,QUARTER,box,can,tube,bar,pipe,lying,shaped,fine,thin,lamp,fence,ladder,words,hazard,hull,member} from './refinery-parts.js'

// The yards: racks for lorries and rail wagons, the water tower, and the small
// things that lie around in any works, as loose props.
const spin=a=>rot(0,a)

// A roof over two lanes with a gangway in the middle and an arm for each lane.
export function lorryRack({bays=3,pitch=8,fuel=0}={}){
  const members=[],posts=[]
  for(let i=0;i<=bays;i++){
    const x=(i-bays*.5)*pitch
    posts.push('post'+i)
    members.push(member('post'+i,[],[hazard(x,1.75,0,.5,1.5,.5),box(x,3.3,0,.4,6.6,.4,paint.teal),box(x,.5,0,1,1,1,paint.concrete,M.CONCRETE),box(x,6.5,0,.3,.4,11,paint.teal),
      bar([x,4.6,0],[x,6.3,4],.16,paint.teal),bar([x,4.6,0],[x,6.3,-4],.16,paint.teal)],{mass:1.4,hp:50,hulls:[hull(x,3.3,0,.5,6.6,.5),hull(x,6.5,0,.4,.5,11)]}))
  }
  for(let i=0;i<bays;i++){
    const x=(i+.5-bays*.5)*pitch,roof=[box(x,6.85,0,pitch,.22,12.4,paint.dull),box(x,6.7,6.2,pitch,.7,.14,paint.teal),box(x,6.7,-6.2,pitch,.7,.14,paint.teal)]
    for(const s of [-1,1])roof.push(thin(part(x,6.66,s*3.2,2.6,.08,.5,0xfff0d2,M.GLOW)))
    if(i===(bays>>1))for(const s of [0,1])roof.push(words('TIDEFUEL',x,6.72,(s?-1:1)*6.29,4.4,.5,0xf4f2e6,spin(s*Math.PI)))
    members.push(member('roof'+i,['post'+i,'post'+(i+1)],roof,{needs:2,mass:1.8,hp:40,hulls:[hull(x,6.85,0,pitch,.4,12.4)]}))
    const walk=[box(x,3.4,0,pitch-.5,.12,1.6,paint.iron),fence(x,3.46,.8,pitch-1),fence(x,3.46,-.8,pitch-1)]
    for(const s of [-1,1])walk.push(...pipe([[x-1,3.4,s*.5],[x-1,5.1,s*.5],[x-1,5.1,s*2.6],[x-1,4,s*2.8]],.2,s>0?paint.red:paint.blue))
    walk.push(can(x+1.4,.8,.9,.5,1.6,paint.yellow,M.METAL,'drum'),box(x+1.4,1.2,-.9,.7,2,.5,paint.white))
    members.push(member('gangway'+i,['post'+i,'post'+(i+1)],walk,{mass:1,hp:35,hulls:[hull(x,3.4,0,pitch-.5,.3,1.6),hull(x+1.4,1,0,.8,2,2)]}))
  }
  if(fuel)members.push(member('pump',[],[lying(0,1,0,1.1,3,paint.blue),box(0,.2,0,3.6,.4,1.6,paint.concrete,M.CONCRETE)],{mass:3,hp:40,fuel,hulls:[hull(0,.8,0,3.4,1.6,1.4)]}))
  return members
}

// A tank wagon on its two bogies. The rails belong to the ground.
export function wagon(i,x,z,fuel=13){
  const color=[paint.soot,0x6b6f71,paint.cream][i%3],parts=[lying(x,2.65,z,2.8,10.4,color),box(x,1.18,z,12.2,.36,2.3,paint.rust),
    can(x,4.25,z,1.1,.7,paint.dull,M.METAL,'drum'),fine(box(x,4.12,z,5,.08,.9,paint.iron)),fence(x,4.16,z-.5,3),ladder(x+1.9,1.2,z+1.35,2.9)]
  for(const s of [-1,1]){
    parts.push(part(x+s*5.2,2.65,z,1.5,2.8,2.8,color,M.METAL,ID,'orb'),box(x+s*4,.62,z,2.9,.4,1.8,paint.dark),box(x+s*6.3,1.1,z,.5,.4,.4,paint.iron),
      thin(lying(x+s*3.4,2.65,z,2.84,.35,s>0?paint.amber:color)))
    for(const k of [-1,1])for(const t of [-1,1])parts.push(lying(x+s*4+k*.95,.52,z+t*.75,.92,.14,paint.iron,'z',M.METAL,'drum'))
  }
  parts.push(thin(words('TIDEFUEL',x,2.7,z+1.42,4.2,.62,paint.amber)),thin(words('TIDEFUEL',x,2.7,z-1.42,4.2,.62,paint.amber,spin(Math.PI))))
  return member('wagon'+i,[],parts,{mass:24,hp:70,fuel,vessel:{kind:'wagon',d:6,h:4.2,x,z},hulls:[hull(x,2.65,z,11,2.5,2.5),hull(x,.8,z,11,1.2,2)]})
}
export function rails(x0,x1,z){
  const list=[part((x0+x1)*.5,.235,z,x1-x0,.05,3.1,0x7d766c,M.ROOF)]
  for(const s of [-1,1])list.push(part((x0+x1)*.5,.36,z+s*.72,x1-x0,.13,.08,0x8c8f90,M.METAL))
  for(let x=x0+.4;x<x1;x+=.85)list.push(part(x,.275,z,.26,.08,2.5,0x5b4a39,M.WOOD))
  return list
}

// A tank on a lattice tower, with the name of the works on it.
export function waterTower({h=24,d=8.6}={}){
  const parts=[can(0,h+3,0,d,5.4,paint.white),part(0,h+5.7,0,d+.5,2.2,d+.5,paint.teal,M.METAL,ID,'cone'),shaped('worksFunnel',0,h-.7,0,d,2.4,d,paint.white),
    can(0,h+.4,0,d+.05,.5,paint.teal),fine(shaped('worksRailing',0,h+1,0,d+2,1.1,d+2,paint.yellow)),can(0,h+.4,0,d+2,.12,paint.iron),lamp(0,h+7.2,0,.5),can(0,h*.5,0,.8,h,paint.dull,M.METAL,'drum')]
  for(const s of [0,1,2])parts.push(words('CINDER POINT',Math.sin(s*2.09)*(d*.5+.34),h+3.4,Math.cos(s*2.09)*(d*.5+.34),6,.9,paint.teal,spin(s*2.09)))
  const legs=[0,1].map(i=>member('mast'+i,i?['mast0']:[],[shaped('worksLattice',0,h*(.25+.5*i),0,5-i,h*.5,5-i,paint.zinc),ladder(2.6-i*.5,h*.5*i+(i?0:.3),0,h*.5,QUARTER)],
    {mass:6,hp:70,hulls:[hull(0,h*(.25+.5*i),0,4.4-i,h*.5,4.4-i)]}))
  return [...legs,member('tank',['mast1'],parts,{mass:70,hp:70,burst:'water',hulls:[hull(0,h+2.8,0,d*.82,6,d*.82)]})]
}

// Loose things.
const DRUMS=[paint.blue,paint.rust,paint.teal,paint.red,paint.amber]
const drum=(x,y,z,color)=>[can(x,y+.44,z,.58,.88,color,M.METAL,'drum'),can(x,y+.3,z,.6,.04,paint.dull,M.METAL,'drum'),can(x,y+.6,z,.6,.04,paint.dull,M.METAL,'drum')]
// Four on a pallet each, what is left over stands beside them.
export function barrels(kit,x,z,n){
  const shade=()=>DRUMS[Math.floor(kit.rng()*DRUMS.length)]
  for(let i=0;i<n>>2;i++){
    const parts=[box(0,.07,0,1.3,.14,1.3,0x7a6040,M.WOOD)],color=shade()
    for(const [u,w] of [[-1,-1],[1,-1],[-1,1],[1,1]])parts.push(...drum(u*.31,.14,w*.31,kit.rng()<.75?color:shade()))
    kit.prop('pallet',x+i%2*1.55,z+(i>>1)*1.6,vec(1.3,1.02,1.3),parts,rot(0,kit.rng()*.16)).mass=.4
  }
  for(let i=0;i<n%4;i++)kit.prop('drum',x-1.25+kit.rng()*.2,z+i*.8,vec(.58,.88,.58),drum(0,0,0,shade())).mass=.09
}
export function pipeStack(kit,x,z,turn=0){
  const parts=[box(-2,.1,0,.2,.2,2.4,0x6b5136,M.WOOD),box(2,.1,0,.2,.2,2.4,0x6b5136,M.WOOD)]
  for(let k=0;k<3;k++)for(let i=0;i<4-k;i++)parts.push(lying(0,.42+k*.4,(i-(3-k)*.5)*.47,.46,6,k%2?paint.rust:paint.dull,'x',M.METAL,'drum'))
  kit.prop('pipes',x,z,vec(6,1.6,2),parts,rot(0,turn)).mass=2.4
}
export function crate(kit,x,z,s=1.5){
  const parts=[box(0,s*.4,0,s*.94,s*.7,s*.94,0x8d6a44,M.WOOD)]
  for(const k of [-1,1]){
    for(const y of [.1,.4,.7])parts.push(box(0,s*y,k*s*.48,s,s*.09,.05,0xa8834f,M.WOOD),box(k*s*.48,s*y,0,.05,s*.09,s,0xa8834f,M.WOOD))
    for(const t of [-1,1])parts.push(box(k*s*.47,s*.4,t*s*.47,.12,s*.8,.12,0x5b4a39,M.WOOD))
  }
  kit.prop('crate',x,z,vec(s,s*.8,s),parts,rot(0,kit.rng()*.5)).mass=.3*s
}
// Sulphur, which the works take out of the oil, waits here for a ship.
export function heap(kit,x,z,d,h){
  const parts=[part(0,h*.5,0,d,h,d,0xd9bd2c,M.WALL,ID,'cone'),part(d*.16,h*.3,d*.12,d*.7,h*.62,d*.7,0xc9ab22,M.WALL,rot(0,1),'cone'),can(0,.1,0,d*1.06,.2,0xb59c2f,M.WALL)]
  kit.prop('heap',x,z,vec(d*.6,h*.7,d*.6),parts).mass=60
}
export function container(kit,x,z,turn,color){
  const parts=[box(0,1.3,0,6.06,2.6,2.44,color,M.LOUVER)]
  for(const s of [-1,1])parts.push(box(s*3,1.3,0,.12,2.62,2.48,color),box(0,1.3+s*1.27,0,6.1,.1,2.48,color))
  kit.prop('container',x,z,vec(6.06,2.6,2.44),parts,rot(0,turn)).mass=4.2
}
export function hydrant(kit,x,z){
  kit.prop('hydrant',x,z,vec(.4,1.1,.4),[can(0,.5,0,.3,1,paint.red,M.METAL,'drum'),can(0,1,0,.4,.2,paint.red,M.METAL,'drum'),lying(0,.7,0,.18,.62,paint.dull,'x',M.METAL,'drum')]).mass=.12
}
// A monitor of the works' fire brigade: water cannon on a stand.
export function monitor(kit,x,z,turn){
  kit.prop('monitor',x,z,vec(.9,1.9,.9),[can(0,.7,0,.34,1.4,paint.red,M.METAL,'drum'),box(0,.06,0,.9,.12,.9,paint.concrete,M.CONCRETE),tube([0,1.45,0],[0,1.9,.9],.2,paint.red),can(0,1.4,0,.5,.3,paint.dull,M.METAL,'drum')],rot(0,turn)).mass=.2
}
// Warning boards on two posts.
export function board(kit,x,z,text,turn=0,color=paint.yellow,ink=0x17191a){
  const w=Math.max(1.5,text.length*.24),parts=[box(-w*.4,.9,0,.08,1.8,.08,paint.iron),box(w*.4,.9,0,.08,1.8,.08,paint.iron),box(0,1.65,0,w,.72,.06,color,M.PLAIN)]
  for(const s of [0,1])parts.push(words(text,0,1.65,(s?-1:1)*.045,w*.88,.4,ink,spin(s*Math.PI)))
  kit.prop('sign',x,z,vec(w,2,.12),parts,rot(0,turn)).mass=.06
}
// Mast with floodlights.
export function floodlight(kit,x,z,turn=0,h=15){
  const parts=[can(0,h*.5,0,.34,h,paint.zinc,M.METAL,'drum'),box(0,h,0,2.6,.14,.3,paint.iron),box(0,.25,0,.9,.5,.9,paint.concrete,M.CONCRETE)]
  for(const x of [-1,-.33,.33,1])parts.push(box(x,h+.1,.24,.5,.42,.24,paint.iron),thin(part(x,h+.06,.37,.42,.34,.04,0xfff2d8,M.GLOW)))
  kit.prop('mast',x,z,vec(.5,h,.5),parts,rot(0,turn)).mass=.7
}
// Chain-link fencing with posts, in lengths that a car can take down one by one.
export function netting(kit,x,z,length,turn){
  const parts=[box(0,1.05,0,length,1.9,.03,0x7f888a,M.LOUVER),box(0,2.04,0,length,.05,.05,paint.zinc)]
  for(const s of [-1,0,1])parts.push(box(s*length*.495,1.1,0,.07,2.2,.07,paint.zinc))
  kit.prop('fence',x,z,vec(length,2.1,.1),parts,rot(0,turn)).mass=.12
}
// Bollards guard whatever stands beside a lane.
export function bollard(kit,x,z){
  kit.prop('bollard',x,z,vec(.36,1.1,.36),[box(0,.5,0,.3,1,.3,paint.yellow),hazard(0,.62,0,.32,.62,.32),can(0,1.03,0,.34,.1,paint.dark,M.METAL,'drum')]).mass=.16
}
