import {vec,part,link,rot,ID,TAU,MAT as M} from '../common.js'
import {ROOM,finish} from '../room-kinds.js'
import {T,QUARTER,STONE,WHITE,PINE,IRON,GLASS,SIDING,fine,box,member,turned,wall,gable,slope,turnSlope} from './hills-carpentry.js'

// The church, the row of shops and the diner. All three are light structures
// like the houses: panels that carry each other and come down one by one.
const DOWN=rot(TAU/4),STEEL=0xc3c8ca,RED=0xb4332a

// ---- church ----
const chapel={clad:0xe9e6dd,trim:0xf4f2ea,roof:0x474b50,ridge:0x3d4145,lining:0xd9cfba,foot:STONE}
// A tall window with a round head, in panes of coloured glass.
function lancet(x,y,wide,high,out,color){
  const z=out+.02
  return [part(x,y,z,wide+.24,high+.1,.08,chapel.trim),part(x,y+high/2,z,wide+.24,.08,wide+.24,chapel.trim,M.PLAIN,DOWN,'drum'),
    part(x,y-high*.25,z+.04,wide,high/2,.03,color,M.GLASS),part(x,y+high*.25,z+.04,wide,high/2,.03,0x9b7d3c,M.GLASS),
    part(x,y+high/2,z+.05,wide,.05,wide,color,M.GLASS,DOWN,'drum'),
    fine(part(x,y,z+.06,.05,high+wide*.4,.02,chapel.trim)),fine(part(x,y,z+.06,wide,.05,.02,chapel.trim))]
}
export function church(){
  const W=9.4,L=18,h=4.7,rise=4.7,half=L/2,members=[],bell=12.4,z=half+1.5,s4=4.1
  for(const [id,k,at] of [['front',0,half-T/2],['back',2,T/2-half]]){
    const parts=[...wall(W,h,chapel),...gable(W,rise,chapel,h)]
    if(k)for(const x of [-2.4,0,2.4])parts.push(...lancet(x,x?3.0:3.7,1,x?2.4:3.2,T/2,0x5b6fa0))
    else for(const x of [-3.3,3.3])parts.push(...lancet(x,2.8,.95,2.3,T/2,0x5b6fa0))
    members.push(member(id,turned(parts,k,0,at),1.6,[box(0,h/2,at,W,h,.25),box(0,h+rise*.22,at,W*.72,rise*.44,.25)],[],{hp:66}))
  }
  for(const [side,s] of [['east',1],['west',-1]])for(const n of [0,1]){
    const at=(n-.5)*half,parts=wall(half-.1,h,chapel,[],{corners:[0,0]})
    for(const x of [-2.6,.0,2.6])parts.push(...lancet(x,2.6,.95,2.3,T/2,n?0x5b6fa0:0x7d4a63))
    members.push(member(side+n,turned(parts,s>0?1:3,s*(W/2-T/2),at),1.15,[box(s*(W/2-T/2),h/2,at,.25,h,half-.1)],[],{hp:56}))
    const [a,b]=s>0?[-n*half,half-n*half]:[(n-1)*half,n*half],o=.4
    const ends=s>0?[n===1,n===0]:[n===0,n===1]
    const sheet=turnSlope(slope({x0:a-(ends[0]?o:0),x1:b+(ends[1]?o:0),eaveY:h-.45,eaveZ:W/2+.45,ridgeY:h+rise,look:chapel,ends,cap:s>0}),s>0?1:3)
    members.push(member('roof'+side+n,sheet.parts,1.1,[sheet.hull],[side+n,n?'front':'back','pews'],{needs:2,hp:52}))
  }
  // Rows of pews under two beams that keep the walls apart.
  const pews=[part(0,h-.1,-half/2,W-.4,.24,.24,PINE,M.WOOD),part(0,h-.1,half/2,W-.4,.24,.24,PINE,M.WOOD),part(0,.6,-half+2,2.4,1.1,1,PINE,M.WOOD),
    part(0,.09,0,1.4,.03,L-1,0x8f3329,M.ROOM,ID,'box',finish(ROOM.CARPET,1))]
  for(let i=0;i<7;i++)for(const s of [-1,1])pews.push(fine(part(s*2.4,.45,-4.6+i*1.75,3.2,.08,.42,0x7c5a3c,M.WOOD)),fine(part(s*2.4,.68,-4.38+i*1.75,3.2,.9,.06,0x7c5a3c,M.WOOD)))
  members.push(member('pews',pews,1.2,[box(0,h-.1,-half/2,W-.4,.24,.24),box(0,h-.1,half/2,W-.4,.24,.24),box(-2.4,.5,.6,3.2,1,12),box(2.4,.5,.6,3.2,1,12)],[],{hp:70}))
  // The tower stands before the front on its own feet.
  const look={...chapel},high=bell-3.1,trunk=[part(0,high/2,z,s4,high,s4,look.clad,SIDING),part(0,.3,z,s4+.1,.6,s4+.1,STONE,M.CONCRETE)]
  for(const a of [-1,1])for(const b of [-1,1])trunk.push(part(a*(s4/2-.06),high/2,z+b*(s4/2-.06),.22,high,.22,look.trim))
  trunk.push(part(0,high+.05,z,s4+.5,.24,s4+.5,look.trim),part(0,1.45,z+s4/2+.02,2.2,2.9,.1,look.trim),part(-.5,1.35,z+s4/2+.07,.96,2.6,.06,0x7a2f28,M.WOOD),
    part(.5,1.35,z+s4/2+.07,.96,2.6,.06,0x7a2f28,M.WOOD),part(0,.16,z+s4/2+.75,3.0,.32,1.5,STONE,M.CONCRETE),part(0,.08,z+s4/2+1.7,3.6,.16,.9,STONE,M.CONCRETE),
    ...lancet(0,5.8,1.1,2.2,0,0x5b6fa0).map(a=>({...a,p:a.p.clone().add(vec(0,0,z+s4/2))})))
  // A clock on three sides.
  for(const k of [0,1,3])trunk.push(...turned([part(0,8.35,s4/2+.05,1.25,.07,1.25,0xf3efe2,M.PLAIN,DOWN,'drum'),part(0,8.35,s4/2+.02,1.45,.07,1.45,0x2b3034,M.PLAIN,DOWN,'drum'),
    fine(part(.1,8.5,s4/2+.1,.06,.4,.02,IRON,M.PLAIN,rot(0,0,-.6))),fine(part(-.12,8.28,s4/2+.1,.05,.55,.02,IRON,M.PLAIN,rot(0,0,1.2)))],k,0,z))
  members.push(member('tower',trunk,4.2,[box(0,high/2,z,s4,high,s4)],[],{hp:125}))
  const w=3.5,loft=[part(0,high+1.6,z,w-.7,3.1,w-.7,0x2f3336,M.LOUVER),part(0,bell+.02,z,w+.6,.26,w+.6,look.trim),part(0,high+.35,z,w,.5,w,look.clad,SIDING)]
  for(const a of [-1,1])for(const b of [-1,1])loft.push(part(a*(w/2-.17),high+1.6,z+b*(w/2-.17),.42,3.1,.42,look.clad))
  members.push(member('belfry',loft,1.5,[box(0,high+1.6,z,w,3.1,w)],['tower'],{hp:70}))
  members.push(member('spire',[part(0,bell+5,z,3.9,9.8,3.9,0x53656b,M.WOOD,ID,'spire'),part(0,bell+10.3,z,.12,1.6,.12,0xd2ae55,M.METAL),part(0,bell+10.6,z,.72,.12,.12,0xd2ae55,M.METAL),
    part(0,bell+9.75,z,.34,.34,.34,0xd2ae55,M.METAL,ID,'ball')],1.3,[box(0,bell+1.6,z,2.9,3.2,2.9),box(0,bell+5,z,1.7,3.8,1.7),box(0,bell+8.6,z,.6,3.4,.6)],['belfry'],{hp:56}))
  return {name:'Fernhill church',category:'structure',members}
}

// ---- a row of shops ----
const UNIT=6.4,HIGH=4.3,DEEP=11
export const SHOPS=[['GROCER',0x3f6f4d],['BAKERY',0xb4702f],['HARDWARE',0x9c3a2c],['BOOKS',0x35506e],['FLOWERS',0x8a4a72],['LAUNDRY',0x2f7480]]
export function shops(kit){
  const members=[],n=SHOPS.length,left=-n*UNIT/2,z=DEEP/2,brick=0xa27a62
  for(let i=0;i<n;i++){
    const [text,color]=SHOPS[i],x=left+(i+.5)*UNIT,parts=[part(x,.3,z,UNIT-.1,.6,.22,brick,M.BRICK),part(x-UNIT/2+.24,HIGH/2,z,.46,HIGH,.42,brick,M.BRICK),
      part(x,3.62,z+.05,UNIT,1.36,.3,color,M.METAL),part(x,4.36,z+.05,UNIT,.12,.46,WHITE),
      part(x-.7,3.0,z+1.25,UNIT+1.3,.14,2.5,0xe5e0d2,M.PLAIN),part(x-.0,2.93,z+.75,UNIT-1,.05,.12,0xffe2b0,M.GLOW)]
    parts[4].p.x=x;parts[4].s.x=UNIT
    // Two shop windows in three panes each and a door between them.
    for(const s of [-1,1])for(const k of [0,1])parts.push(part(x+.2+s*(1.22+k*1.12)-.02,1.75,z+.02,1.08,2.25,.04,GLASS,M.GLASS))
    parts.push(part(x+.2,1.42,z+.03,1.05,2.6,.05,0x7f959c,M.GLASS),part(x+.2,1.42,z+.05,1.2,2.8,.05,0x3a4246,M.METAL))
    parts.push(fine(part(x+.6,1.4,z+.1,.05,.6,.06,STEEL,M.METAL)),part(x+.2,.02,z+1.2,UNIT-.2,.04,2.2,0xc7bfae,M.CONCRETE))
    parts.push(part(x+UNIT/2-.3,1.5,z+2.4,.16,3,.16,WHITE))
    if(i===0)parts.push(part(x-UNIT/2+.3,1.5,z+2.4,.16,3,.16,WHITE))
    parts.push(kit.sign(text,x,3.62,z+.215,Math.min(5.2,.62*text.length),.78))
    members.push(member('front'+i,parts,1.3,[box(x,.3,z,UNIT,.6,.3),box(x,3.6,z+.05,UNIT,1.5,.34),box(x,1.7,z+.02,UNIT-.4,2.4,.1),box(x,3.0,z+1.25,UNIT,.16,2.5)],[],{hp:58}))
    members.push(member('roof'+i,[part(x,HIGH-.1,-.1,UNIT-.03,.24,DEEP-.2,0x55534f,M.ROOF),part(x,HIGH-.32,0,.2,.24,DEEP-.4,0x6b7377,M.METAL),
      ...i%2?[part(x+.4,HIGH+.55,-1.6,1.9,1.1,1.6,0xb5b7b2,M.LOUVER),part(x+.4,HIGH+1.13,-1.6,1.1,.08,1.1,0x353942,M.VENT,ID,'drum')]:[part(x,HIGH+.4,-2.6,.5,.8,.5,STEEL,M.METAL,ID,'drum')]],
    2.4,[box(x,HIGH-.1,-.1,UNIT-.03,.26,DEEP-.2)],['front'+i,'back'+(i>>1),i%2?'goods'+(i>>1):i?'goods'+(i>>1):'left'],{needs:2,hp:66}))
  }
  const plain={clad:brick,trim:0x8b6a55,lining:0xe4dfd2,siding:M.BRICK,foot:STONE}
  for(let i=0;i<n/2;i++){
    const x=left+(i*2+1)*UNIT,parts=turned(wall(UNIT*2,HIGH-.25,plain,[{x:-3.6,door:0x59646a},{x:3.2,door:0x59646a}],{corners:[0,0]}),2,x,.1-z)
    members.push(member('back'+i,parts,2.6,[box(x,HIGH/2-.1,.1-z,UNIT*2,HIGH-.25,.25)],[],{hp:76}))
    // The wall between two shops with the shelves on both sides of it.
    const goods=[part(x,HIGH/2-.15,-.3,.14,HIGH-.5,DEEP-1.2,0xe4dfd2)]
    for(const s of [-1,1])for(const k of [-1,1])goods.push(part(x+s*(.32+(k>0?2.2:0)),1.05,-1.2,.42,2.05,k>0?4.4:7.4,0xd8d3c6,M.ROOM,QUARTER[0],'box',finish(ROOM.SHELF,[1,7,10,0,6,3][i*2+(s>0)]+16*(k+1))))
    for(const a of goods.slice(1)){a.q=QUARTER[1];a.s.set(a.s.z,a.s.y,a.s.x)}
    goods.push(part(x-1.8,.52,3.2,2,1.04,.6,0x8a6a4c,M.WOOD),part(x+1.8,.52,3.2,2,1.04,.6,0x8a6a4c,M.WOOD))
    members.push(member('goods'+i,goods,1.3,[box(x,HIGH/2-.15,-.3,.3,HIGH-.5,DEEP-1.2),box(x-2.5,1,-1.2,.45,2,4.4),box(x+2.5,1,-1.2,.45,2,4.4)],[],{hp:78}))
  }
  for(const [id,s] of [['left',-1],['right',1]])members.push(member(id,turned(wall(DEEP-.4,HIGH-.25,plain,[],{corners:[0,0]}),s>0?1:3,s*(n*UNIT/2-.12)),2.1,
    [box(s*(n*UNIT/2-.12),HIGH/2-.1,0,.25,HIGH-.25,DEEP-.4)],[],{hp:70}))
  return {name:'Fernhill shops',category:'structure',members}
}

// ---- diner ----
// A dining car on a base of brick: bright steel, two red lines, a round roof.
export function diner(kit){
  const L=15,D=5.6,h=3.0,members=[],z=D/2
  const skin=(x,w,k,at,holes)=>{
    const list=[part(0,h/2,0,w,h,.18,STEEL,M.METAL),part(0,.28,.03,w,.56,.2,0x7b4a3a,M.BRICK),part(0,.86,.1,w,.1,.03,RED),part(0,1.06,.1,w,.06,.03,RED),part(0,2.72,.1,w,.22,.04,RED)]
    for(const c of holes)list.push(part(c,1.82,.08,1.36,1.24,.06,IRON,M.METAL),part(c,1.82,.115,1.26,1.12,.03,0x86a3ab,M.GLASS))
    return turned(list,k,x,at)
  }
  for(const [id,s] of [['frontL',-1],['frontR',1]]){
    const x=s*L/4
    members.push(member(id,skin(x,L/2-.04,0,z-.09,s<0?[-2.8,-1.35,.1,1.55]:[-1.35,.1,1.55,2.8]),.8,[box(x,h/2,z-.09,L/2-.04,h,.24)],[],{hp:50}))
  }
  members[1].parts.push(part(.62,1.5,z+.75,1.9,3,1.4,STEEL,M.METAL),part(.62,1.3,z+1.47,1.1,2.4,.05,0x86a3ab,M.GLASS),part(.62,2.8,z+1.48,1.9,.3,.05,RED),part(.62,.09,z+2,2.1,.18,1.1,STONE,M.CONCRETE))
  members[1].hulls.push(box(.62,1.5,z+.75,1.9,3,1.4))
  members.push(member('back',skin(0,L,2,.09-z,[-5.2,-3.6,3.6,5.2]),1.3,[box(0,h/2,.09-z,L,h,.24)],[],{hp:58}))
  for(const [id,s] of [['endL',-1],['endR',1]])members.push(member(id,skin(s*(L/2-.09),D-.4,s>0?1:3,0,[-1.1,1.1]),.5,[box(s*(L/2-.09),h/2,0,.24,h,D-.4)],[],{hp:44}))
  const over=rot(0,0,TAU/4)
  for(const [id,s] of [['roofL',-1],['roofR',1]])members.push(member(id,[part(s*L/4,h+.02,0,1.9,L/2+.24,D+.34,0xb9bfc2,M.METAL,over,'barrel'),part(s*L/4,h-.02,0,L/2+.2,.12,D+.46,RED),
    part(s*2.2,h+1.05,-.6,.9,.6,.9,0x8f979b,M.LOUVER)],.9,[box(s*L/4,h+.25,0,L/2,.5,D),box(s*L/4,h+.7,0,L/2,.4,D*.6)],[s<0?'frontL':'frontR','back',s<0?'endL':'endR','counter'],{needs:2,hp:54}))
  const inside=[part(0,.55,-.6,11,1.06,.6,0xd9d4c8),part(0,1.1,-.6,11.1,.05,.75,RED),part(0,1.3,-2.3,9,2.2,.5,STEEL,M.METAL)]
  for(let i=0;i<8;i++)inside.push(part(-4.9+i*1.4,.5,.25,.09,1,.09,STEEL,M.METAL,ID,'drum'),part(-4.9+i*1.4,.78,.25,.4,.1,.4,RED,M.PLAIN,ID,'drum'))
  for(const x of [-6,-4.2,2.8,4.6,6.4])inside.push(part(x,.72,1.8,.9,.05,1.1,0xe5e0d2),part(x-.72,.6,1.8,.3,1.2,1.1,RED))
  for(const a of inside.slice(3))fine(a)
  members.push(member('counter',inside,1.1,[box(0,.6,-.6,11,1.1,.7),box(0,1.2,-2.3,9,2.3,.5)],[],{hp:72}))
  // The name in lights over the door.
  const sign=[part(.62,h+1.9,z+.5,4.6,1.5,.34,0x1f4d5c,M.METAL),part(.62,h+1.9,z+.5,4.74,.1,.42,0xff5a36,M.GLOW)]
  sign[1].p.y+=.76
  sign.push({...sign[1],p:sign[1].p.clone().setY(h+1.9-.76)},part(-.9,h+.7,z+.5,.12,1.1,.12,IRON,M.METAL),part(2.1,h+.7,z+.5,.12,1.1,.12,IRON,M.METAL),
    kit.sign('DINER',.62,h+1.9,z+.69,3.7,1.02,0xffe6b8),kit.sign('DINER',.62,h+1.9,z+.31,3.7,1.02,0xffe6b8,QUARTER[2]))
  members.push(member('sign',sign,.25,[box(.62,h+1.9,z+.5,4.7,1.6,.4)],['roofR','frontR'],{needs:2,hp:34}))
  return {name:'Diner',category:'structure',members}
}

// ---- the sports ground ----
export function bleachers(){
  const members=[],w=7.6
  for(let i=0;i<3;i++){
    const x=(i-1)*w,parts=[]
    for(let k=0;k<5;k++)parts.push(part(x,.45+k*.42,-k*.75,w-.1,.07,.42,0xb9bfc2,M.METAL),fine(part(x,.2+k*.42,-k*.75-.4,w-.1,.05,.36,0x8f979b,M.METAL)))
    for(const s of [-1,0,1]){
      parts.push(link(vec(x+s*(w/2-.2),.1,.2),vec(x+s*(w/2-.2),2.1,-3.2),.09,0x59646a,M.METAL),part(x+s*(w/2-.2),1.05,-3.2,.09,2.1,.09,0x59646a,M.METAL),part(x+s*(w/2-.2),.6,-1.6,.08,1.1,.08,0x59646a,M.METAL))
      parts.push(part(x+s*(w/2-.2),2.75,-3.3,.07,1.1,.07,0x59646a,M.METAL))
    }
    parts.push(part(x,3.2,-3.3,w,.07,.07,0x59646a,M.METAL),part(x,2.75,-3.3,w,.05,.05,0x59646a,M.METAL))
    members.push(member('stand'+i,parts,.7,[box(x,.35,0,w,.6,.6),box(x,.9,-1.4,w,.9,1.5),box(x,1.5,-2.8,w,1.5,1.1)],[],{hp:58}))
  }
  return {name:'Bleachers',category:'structure',members}
}
export {link}
