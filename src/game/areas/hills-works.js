import {vec,part,link,rot,quat,ID,TAU,MAT as M} from '../common.js'
import {QUARTER,STONE,WHITE,PINE,IRON,fine,box,member,turned,turnBox,wall,slope,turnSlope} from './hills-carpentry.js'
import {BARN_TOP} from './hills-shapes.js'

// The tall and the lonely things of Fernhill: the water tower, the television
// mast with its guys, the farm, the wires along the streets, the pavilion.
const RED=0xb5392a,GALVANISED=0xa9b0b2
const beam=(a,b,width)=>{
  const d=b.clone().sub(a),long=d.length()
  return {p:a.clone().lerp(b,.5),s:vec(width,long,width),q:quat().setFromUnitVectors(vec(0,1,0),d.normalize())}
}

// ---- television mast ----
// Nine lattice sections of ten metres. Guys in three directions hang from the
// top of three of them, and what stands above needs them all: one cut wire
// brings it down. A section that falls lets go of its wires.
export const MAST={high:90,section:10,guys:{1:24,4:36,6:48}}     // section: metres to its anchors
export function mast(){
  const {section:S,guys}=MAST,members=[],w=.72
  const leg=k=>vec(Math.sin(k*TAU/3)*w,0,Math.cos(k*TAU/3)*w)
  for(let n=0;n<9;n++){
    const y=n*S,color=n%2?WHITE:RED,parts=[]
    for(let k=0;k<3;k++){
      const a=leg(k),b=leg(k+1)
      parts.push(link(a.clone().setY(y),a.clone().setY(y+S),.14,color,M.METAL),link(a.clone().setY(y+S-.05),b.clone().setY(y+S-.05),.08,color,M.METAL))
      for(let i=0;i<4;i++){
        const from=(i%2?b:a).clone().setY(y+i*S/4),to=(i%2?a:b).clone().setY(y+(i+1)*S/4)
        parts.push(link(from,to,.065,color,M.METAL))
      }
    }
    if(n===0)parts.push(part(0,.3,0,2.6,.6,2.6,STONE,M.CONCRETE),part(1.9,.9,.9,1.6,1.8,1.1,GALVANISED,M.LOUVER))
    if(n%3===2)parts.push(part(0,y+S,0,.5,.46,.5,0xff3f19,M.GLOW,ID,'ball'),part(0,y+S-.3,0,1.9,.09,1.9,IRON,M.METAL,ID,'drum'))
    if(n===6||n===7)for(let k=0;k<3;k++){
      const a=k*TAU/3+n
      parts.push(part(Math.sin(a)*1.1,y+4+k*1.5,Math.cos(a)*1.1,1.5,1.5,.4,0xd9d7cf,M.PLAIN,quat().multiplyQuaternions(rot(0,a),rot(TAU/4)),'drum'))
    }
    if(n===8)parts.push(link(vec(0,y+S,0),vec(0,y+S+5.5,0),.16,WHITE,M.METAL),...[1,2,3,4].map(i=>part(0,y+S+i,0,1.4,.05,.05,WHITE,M.METAL,rot(0,i))))
    const held=guys[n-1]?[0,1,2].map(k=>`guy${n-1}${k}`):[]
    members.push(member('mast'+n,parts,1.25-.06*n,[box(0,y+S/2,0,1.5,S,1.5)],n?['mast'+(n-1),...held]:[],{needs:n?1+held.length:1,hp:n?120:150}))
    if(guys[n])for(let k=0;k<3;k++)members.push(guy(n,k,w,y+S,guys[n]))
  }
  return {name:'Television mast',category:'structure',members}
}
// A wire with its anchor. So light that it goes limp when it lets go.
function guy(n,k,w,top,reach){
  const a=k*TAU/3+TAU/6,out=vec(Math.sin(a),0,Math.cos(a))
  const from=out.clone().multiplyScalar(w*.8).setY(top-.4),to=out.clone().multiplyScalar(reach).setY(.35)
  return member(`guy${n}${k}`,[link(from,to,.05,0x8f979b,M.METAL),part(to.x,.2,to.z,.9,.7,.9,STONE,M.CONCRETE),part(to.x,1,to.z,.3,1.3,.3,0xd9b13b)],
    .3,[beam(from,to,.22),box(to.x,.3,to.z,.9,.8,.9)],['mast'+n],{hp:40,joint:0,wire:true})
}

// ---- water tower ----
export const TOWER={deck:21,radius:5.1,tall:6.2}
export function waterTower(kit){
  const {deck,radius:r,tall}=TOWER,members=[],top=deck+tall,blue=0xb9ccd2,legs=6
  const foot=(i,y)=>{const a=(i+.5)*TAU/legs,o=r*(.86+.24*(1-y/deck));return vec(Math.sin(a)*o,y,Math.cos(a)*o)}
  for(let i=0;i<legs;i++){
    const parts=[link(foot(i,0),foot(i,deck),.46,blue,M.METAL,'drum'),part(foot(i,0).x,.25,foot(i,0).z,1.3,.6,1.3,STONE,M.CONCRETE)]
    for(const [lo,hi] of [[.8,7.4],[7.4,14],[14,20.6]]){
      parts.push(link(foot(i,hi),foot(i+1,hi),.17,blue,M.METAL),fine(link(foot(i,lo),foot(i+1,hi),.06,0x8f979b,M.METAL)),fine(link(foot(i,hi),foot(i+1,lo),.06,0x8f979b,M.METAL)))
    }
    members.push(member('leg'+i,parts,2.6,[beam(foot(i,0),foot(i,deck),.5)],[],{hp:110}))
  }
  members.push(member('pipe',[part(0,deck/2,0,1.1,deck,1.1,blue,M.METAL,ID,'drum'),part(0,1.2,0,2.4,2.4,2.4,0x9aaab0,M.LOUVER,ID,'drum')],2.2,
    [{p:vec(0,deck/2,0),s:vec(1.1,deck,1.1),q:ID,round:true}],[],{hp:130}))
  const tank=[part(0,deck+tall/2,0,r*2,tall,r*2,blue,M.METAL,ID,'barrel'),part(0,deck,0,r*2,3.6,r*2,blue,M.METAL,ID,'orb'),
    part(0,top,0,r*2.04,3.2,r*2.04,0x9db3ba,M.METAL,ID,'orb'),part(0,top+1.95,0,.8,.9,.8,GALVANISED,M.METAL,ID,'drum'),
    part(0,top+2.7,0,.34,.34,.34,0xff3f19,M.GLOW,ID,'ball')]
  for(const y of [deck+.35,deck+tall-.35])tank.push(part(0,y,0,r*2.03,.3,r*2.03,0x46707f,M.METAL,ID,'barrel'))
  // The name reads to the south, where the road comes in, and to the north.
  for(const side of [0,1])for(const [n,text] of ['FERN','HILL'].entries()){
    const a=side*TAU/2+(n?1:-1)*.36,q=rot(0,a),p=vec(Math.sin(a)*(r+.02),0,Math.cos(a)*(r+.02))
    tank.push({...kit.sign(text,0,0,0,3.55,1.75,0x1d4f66,q),p:p.setY(deck+tall/2)})
  }
  members.push(member('tank',tank,46,[{p:vec(0,deck+tall/2,0),s:vec(r*2,tall+1.2,r*2),q:ID,round:true}],
    ['leg0','leg1','leg2','leg3','leg4','leg5'],{needs:4,hp:190,burst:'water'}))
  const rail=[part(0,deck-.1,0,r*2+2.4,.12,r*2+2.4,GALVANISED,M.METAL,ID,'barrel'),part(0,deck+1.05,0,r*2+2.4,.07,r*2+2.4,0x8f979b,M.METAL,rot(0),'barrel')]
  rail[1].shape='ring'
  rail[1].q=rot(TAU/4)
  rail[1].s=vec(r*2+2.4,r*2+2.4,1.2)
  for(let i=0;i<18;i++){const a=i/18*TAU;rail.push(fine(part(Math.sin(a)*(r+1.14),deck+.5,Math.cos(a)*(r+1.14),.05,1.1,.05,0x8f979b,M.METAL)))}
  for(let i=0;i<26;i++)rail.push(fine(part(0,1+i*.78,r*.98,.5,.04,.04,0x8f979b,M.METAL)))
  members.push(member('walkway',rail,1.4,[box(0,deck-.1,0,r*2+2,.2,r*1.4),box(0,deck-.1,0,r*1.4,.2,r*2+2)],['tank'],{hp:60}))
  return {name:'Water tower',category:'structure',members}
}

// ---- the farm ----
// A barn with a broken roof: a steep slope over each side wall and a flat one
// above it. W across the gable, L along the ridge.
export function barn(){
  const W=11,L=17,h=4.1,low=2.6,high=1.55,look={clad:0x8c3529,trim:WHITE,roof:0x6d7376,ridge:0x5b6164,siding:M.WOOD,lining:0x7a6248,foot:STONE,roofing:M.LOUVER}
  const members=[],half=L/2,shoulder=W/2*BARN_TOP
  const end=(k,z)=>{
    const parts=[...wall(W,h,look,[],{corners:[1,1]}),part(0,h+low/2,0,W,low,.16,look.clad,M.WOOD,ID,'trapeze'),part(0,h+low+high/2,0,W*BARN_TOP,high,.16,look.clad,M.WOOD,ID,'gable')]
    if(!k){
      // Two doors with white crosses, and the hatch of the hay loft.
      for(const s of [-1,1]){
        parts.push(part(s*1.36,1.75,.13,2.6,3.4,.08,0x7c2c22,M.WOOD),part(s*1.36,3.4,.19,2.6,.16,.05,WHITE),part(s*1.36,.15,.19,2.6,.16,.05,WHITE))
        for(const t of [-1,1])parts.push(part(s*1.36,1.77,.19,.14,3.95,.05,WHITE,M.PLAIN,rot(0,0,t*.66)))
      }
      parts.push(part(0,5.3,.13,1.6,1.6,.08,0x3a2520,M.WOOD),part(0,6.15,.16,1.9,.14,.1,WHITE),part(0,4.45,.16,1.9,.14,.1,WHITE),part(0,7.6,.7,.2,.2,1.6,PINE,M.WOOD))
    }
    members.push(member(k?'back':'front',turned(parts,k,0,z),1.5,[box(0,h/2,z,W,h,.3),box(0,h+1.4,z,W*.7,2.8,.3)],[],{hp:62}))
  }
  end(0,half-.08)
  end(2,.08-half)
  for(const [side,s] of [['east',1],['west',-1]])for(const n of [0,1]){
    const z=(n-.5)*half,parts=turned(wall(half-.2,h,look,[{x:-1.8,y:2.3,w:1,h:1},{x:1.8,y:2.3,w:1,h:1}],{corners:[0,0]}),s>0?1:3,s*(W/2-.08),z)
    members.push(member(side+n,parts,.95,[box(s*(W/2-.08),h/2,z,.3,h,half-.2)],[],{hp:52}))
    const [a,b]=s>0?[-(n*half),half-n*half]:[(n-1)*half,n*half],ends=s>0?[n===1,n===0]:[n===0,n===1]
    const lower=turnSlope(slope({x0:a,x1:b,eaveY:h-.35,eaveZ:W/2+.42,ridgeY:h+low,ridgeZ:shoulder,look,ends,cap:false,rafters:false}),s>0?1:3)
    const upper=turnSlope(slope({x0:a,x1:b,eaveY:h+low-.02,eaveZ:shoulder+.12,ridgeY:h+low+high,look,ends,cap:s>0,rafters:false,gutter:false}),s>0?1:3)
    members.push(member('roof'+side+n,[...lower.parts,...upper.parts],1.05,[lower.hull,upper.hull],[side+n,n?'front':'back','loft'],{needs:2,hp:50}))
  }
  const loft=[part(0,3.1,0,W-.6,.18,L-.8,PINE,M.WOOD)]
  for(const x of [-2.6,2.6])for(const z of [-4,0,4])loft.push(part(x,1.55,z,.26,3.1,.26,PINE,M.WOOD))
  for(let i=0;i<9;i++)loft.push(part(-3.6+(i%3)*1.15,3.55+Math.floor(i/3)*.78,-5.6+(i%2)*.12,1.1,.76,2.1,0xc7a552,M.WOOD))
  for(let i=0;i<6;i++)loft.push(part(4.2,.55,-6+i*1.3,1.4,1.1,1.1,0xc7a552,M.WOOD))
  members.push(member('loft',loft,1.9,[box(0,3.1,0,W-.6,.2,L-.8),...[-2.6,2.6].flatMap(x=>[-4,0,4].map(z=>box(x,1.5,z,.3,3,.3))),box(-2.5,4.3,-5.6,3.4,2.2,2.1)],[],{hp:80}))
  return {name:'Barn',category:'structure',members}
}
export function silo(){
  const members=[],r=2.5,part3=4.6
  for(let n=0;n<3;n++){
    const y=n*part3,parts=[part(0,y+part3/2,0,r*2,part3,r*2,0xb8b9b3,M.LOUVER,ID,'barrel')]
    for(const k of [0,1,2])parts.push(part(0,y+.8+k*1.5,0,r*2.03,.12,r*2.03,0x8f979b,M.METAL,ID,'barrel'))
    parts.push(fine(part(0,y+part3/2,r+.12,.5,part3,.06,0x8f979b,M.LOUVER)))
    members.push(member('ring'+n,parts,5.5-n,[{p:vec(0,y+part3/2,0),s:vec(r*2,part3,r*2),q:ID,round:true}],n?['ring'+(n-1)]:[],{hp:95,burst:'dust'}))
  }
  members.push(member('dome',[part(0,part3*3,0,r*2.06,3.4,r*2.06,0xa9afae,M.METAL,ID,'orb'),part(0,part3*3+1.75,0,.6,.5,.6,0x8f979b,M.METAL,ID,'drum')],.8,
    [{p:vec(0,part3*3+.5,0),s:vec(r*2,1.6,r*2),q:ID,round:true}],['ring2'],{hp:45}))
  return {name:'Silo',category:'structure',members}
}

// ---- wires along a street ----
// `count` poles `gap` metres apart along x. The wires of a span hang from the
// poles at its ends and come down with either of them.
export function wires(count,gap,shifts=[]){
  const members=[],H=8.4,arm=1.05,at=i=>i*gap+(shifts[i]??0)
  for(let i=0;i<count;i++){
    const x=at(i),parts=[part(x,H/2,0,.27,H,.27,0x5d4735,M.WOOD,ID,'drum'),part(x,H-.55,0,.11,.13,2.4,0x6b5440,M.WOOD),part(x,H-1.35,0,.11,.13,1.7,0x6b5440,M.WOOD)]
    for(const z of [-arm,0,arm])parts.push(fine(part(x,H-.41,z,.09,.16,.09,0x4f7568,M.GLASS,ID,'drum')))
    if(i%3===1)parts.push(part(x,H-2.5,.38,.52,.95,.52,0x7d8688,M.METAL,ID,'drum'),fine(part(x,H-1.95,.38,.1,.2,.1,0xe2ddd0,M.PLAIN,ID,'drum')))
    members.push(member('pole'+i,parts,.42,[box(x,H/2,0,.3,H,.3),box(x,H-.55,0,.12,.14,2.4)],[],{hp:44}))
  }
  for(let i=0;i<count-1;i++){
    const a=at(i),b=at(i+1),parts=[],hulls=[]
    for(const [y,z] of [[H-.34,-arm],[H-.34,arm],[H-1.2,.7]]){
      const sag=.55,mid=vec((a+b)/2,y-sag,z),third=t=>vec(a+(b-a)*t,y-sag*4*t*(1-t),z)
      for(const [s,e] of [[0,.27],[.27,.73],[.73,1]])parts.push(link(third(s),third(e),.035,0x1c2022,M.METAL))
      if(z===arm)hulls.push(box(mid.x,y-sag*.6,0,b-a-.6,.1,.5))
    }
    members.push(member('span'+i,parts,.05,hulls,['pole'+i,'pole'+(i+1)],{needs:2,hp:16,joint:0,wire:true}))
  }
  return {name:'Telegraph line',category:'structure',members}
}

// ---- pavilion ----
// Six posts, a railing between most of them, and a roof of eight sides.
export function pavilion(color=0x4f6f66){
  const members=[],r=3.1,h=2.7,posts=[0,1,2,3,4,5].map(i=>vec(Math.sin(i*TAU/6)*r,0,Math.cos(i*TAU/6)*r))
  for(const [i,p] of posts.entries()){
    const b=posts[(i+1)%6],parts=[part(p.x,h/2,p.z,.17,h,.17,WHITE)],long=p.distanceTo(b)-.2,mid=p.clone().lerp(b,.5),q=rot(0,(i+.5)*TAU/6)
    if(i!==2)parts.push(part(mid.x,.5,mid.z,long,.85,.07,WHITE,M.PLAIN,q,'pickets'),part(mid.x*.86,.46,mid.z*.86,long*.8,.07,.45,PINE,M.WOOD,q))
    parts.push(part(mid.x,h-.1,mid.z,long+.2,.22,.1,WHITE,M.PLAIN,q))
    members.push(member('post'+i,parts,.14,[box(p.x,h/2,p.z,.2,h,.2),...i===2?[]:[{p:vec(mid.x,.5,mid.z),s:vec(long,.9,.1),q}]],[],{hp:28}))
  }
  members.push(member('roof',[part(0,h+.95,0,8.1,1.9,8.1,color,M.WOOD,ID,'spire'),part(0,h+.02,0,7.2,.1,7.2,PINE,M.WOOD,ID,'drum'),part(0,h+2.05,0,.3,.5,.3,WHITE,M.PLAIN,ID,'ball')],.9,
    [box(0,h+.35,0,6,.7,6),box(0,h+1,0,3,.9,3)],posts.map((_,i)=>'post'+i),{needs:3,hp:52}))
  return {name:'Pavilion',category:'structure',members}
}
export {turnBox,QUARTER}
