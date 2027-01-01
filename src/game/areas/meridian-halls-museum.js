import {ID,MAT as M,part,rot,vec} from '../common.js'
import {piece} from './meridian-halls-models.js'
import {BRONZE,FLOOR,SIDES,STEEL,STONE,hull,lamp,member,rod,slopeHull} from './meridian-halls-tools.js'

// The museum: a hall of board-marked concrete between two tubes of bronze. The one in the
// west lies seven metres up on two cores at its back and reaches 26 metres out over the
// court, welded into one piece: take away the cores, and it comes down in one piece. In
// the hall hang a whale and an old aeroplane from the beams of the roof.
export const MUSEUM={x:1120,z:112,yaw:Math.PI}
const BACK=-26,FRONT=6,HIGH=13,HALF=rot(0,Math.PI)
const IVORY=0xe9dfc8,CONCRETE=0xb9b4aa
const fine=a=>Object.assign(a,{fine:true})
const panel=(x,z,q)=>piece('mhWall',CONCRETE,{at:vec(x,0,z),q,mat:M.CONCRETE})

// Every wall has its front outside. Large canvases hang on some of them inside.
function wall(id,x,z,turn,art){
  const q=rot(0,turn),show=art===undefined?[]:[fine(piece('mhArt'+art,0xffffff,{at:vec(0,art===2?5.2:4.6,-.6).applyQuaternion(q).add(vec(x,0,z)),q:rot(0,turn+Math.PI),k:[2.5,2.5,2]}))]
  return member(id,30,230,[panel(x,z,q),...show],[],{brittle:true,burst:'dust',hulls:[{p:vec(0,HIGH/2,-.22).applyQuaternion(q).add(vec(x,0,z)),s:vec(10,HIGH,.7),q}]})
}
function hall(kit){
  const list=[]
  ;[-15,-5,5,15].forEach((x,i)=>list.push(wall('back'+i,x,BACK,Math.PI,[2,1,0,2][i])))
  for(const s of SIDES)[-21,-11,-1].forEach((z,i)=>list.push(wall((s<0?'west':'east')+i,s*20,z,s*Math.PI/2,i===2?undefined:(i*2+(s>0?1:0)+2)%4)))
  for(const s of SIDES)list.push(wall('front'+(s<0?0:1),s*15,FRONT,0))
  // A beam over the glass carries the roof between the two front walls, and the name.
  list.push(member('beam',24,240,[part(0,10.6,FRONT-.2,20.4,4.8,1,CONCRETE,M.CONCRETE),kit.sign('MUSEUM',0,10.6,FRONT+.36,9.5,1.5,0xf4e6c8),lamp(0,8.16,FRONT+.1,18,.06,.3)],['front0','front1'],{needs:2,brittle:true,burst:'dust',hulls:[hull(0,10.6,FRONT-.2,20.4,4.8,1)]}),
    member('glass',1.8,40,[piece('mhTubeEnd',0xffffff,{at:vec(0,0,FRONT-.1),k:[1.28,1.56,1]})],[],{brittle:true,joint:0,glass:60,hulls:[hull(-6.2,4.1,FRONT-.1,7.6,8.1,.2),hull(6.2,4.1,FRONT-.1,7.6,8.1,.2),hull(0,5.8,FRONT-.1,4.8,4.6,.2)]}))
  const supports=[['back0','front0'],['back1','front0'],['back1','beam'],['back2','beam'],['back3','front1']]
  supports.forEach((on,i)=>{
    const x=(i-2)*8,z=(BACK+FRONT)/2
    list.push(member('strip'+i,30,190,[piece('mhStrip',CONCRETE,{at:vec(x,0,z),mat:M.CONCRETE}),...[-8,0,8].map(d=>lamp(x-1,HIGH-1.05,z+d,1.8,.08,.3))],on,{needs:2,joint:.4,brittle:true,burst:'dust',glass:58,hulls:[hull(x-1.2,HIGH-.25,z,5.6,1.5,32),hull(x+2.6,HIGH+1.2,z,2.6,1.2,32)]}))
  })
  return list
}

// ---- tubes of bronze with pictures on both walls ----
function tube(id,x,y,z,on,n,extra={}){
  const parts=[piece('mhTube',BRONZE,{at:vec(x,y,z),mat:M.METAL}),fine(piece('mhLining',0xf1ede4,{at:vec(x,y,z)}))],h=(dx,dy,w,high)=>hull(x+dx,y+dy,z,w,high,8)
  for(const s of SIDES){
    const art=(n*2+(s>0?1:0))%4
    parts.push(fine(piece('mhArt'+art,0xffffff,{at:vec(x+s*7.76,y+2.1,z+(n%2?.5:-.6)),q:rot(0,-s*Math.PI/2)})),lamp(x+s*4.6,y+5.02,z,.1,.06,5))
  }
  return member(id,15,170,parts,on,{joint:'weld',hulls:[h(0,-.15,16,.34),h(0,5.42,16,.36),h(-7.98,2.6,.34,5.8),h(7.98,2.6,.34,5.8)],...extra})
}
function galleries(){
  const list=[],W=-30,E=30,UP=7
  for(const [i,z] of [-20,-10].entries())list.push(member('core'+i,60,280,[part(W,UP/2-.2,z,13,UP-.5,5.4,CONCRETE,M.CONCRETE),part(W,1.3,z+2.74,2.2,2.6,.1,BRONZE,M.METAL)],[],{brittle:true,burst:'dust',hulls:[hull(W,UP/2-.2,z,13,UP-.5,5.4)]}))
  for(let i=0;i<6;i++)list.push(tube('high'+i,W,UP,-20+i*8,i===0?['core0']:i===1?['core1','high0']:['high'+(i-1)],i))
  list.push(member('end',1.4,40,[piece('mhTubeEnd',0xffffff,{at:vec(W,UP,23.8)})],['high5'],{brittle:true,joint:0,glass:60,hulls:[hull(W,UP+2.6,23.8,15.6,5.2,.2)]}))
  // The stair from the street at the back to the open end of the high gallery.
  list.push(member('stair',7,130,[fine(piece('mhStair',STONE,{at:vec(W,0,-24.1),q:HALF,k:[1.3,UP/5.2,1.25]}))],['core0'],{hulls:[slopeHull(vec(W,UP,-24),vec(W,0,-37.6),3.9,.5)]}))
  for(let i=0;i<5;i++)list.push(tube('low'+i,E,.34,-18+i*8,[],i+1,{joint:.6}))
  return list
}

// ---- what hangs in the hall ----
// The bones hang one by one from wires, nose to the door. Every one falls by itself.
const BONES=[['skull','mhSkull',-.6,1,1.5],['jaw','mhJaw',-.6,1,.7],['ribs0','mhRibs',-2.6,1,1.2],['ribs1','mhRibs',-5.7,1.06,1.3],['ribs2','mhRibs',-8.9,1,1.2],['ribs3','mhRibs',-11.9,.86,1],
  ['tail0','mhTail',-14.7,1.05,.6],['tail1','mhTail',-17.8,.84,.5],['tail2','mhTail',-20.4,.62,.45]]
function whale(){
  const X=-5,at=z=>vec(X+.5*Math.sin(z*.22),7.4+.55*Math.sin(z*.28+1),z),list=[]
  const wire=(p,lift)=>SIDES.map(s=>fine(rod([p.x,p.y+lift,p.z],[p.x+s*1.5,HIGH-1,p.z],.014,STEEL)))
  const bone=(id,shape,p,k,mass,q=ID,lift=.6)=>member(id,mass,32,[fine(piece(shape,IVORY,{at:p,q,k:[k,k,k]})),...wire(p,lift)],['strip1','strip2'],{joint:0,brittle:true,hulls:[hull(p.x,p.y-(shape==='mhRibs'?.6:0)*k,p.z+(shape==='mhSkull'||shape==='mhJaw'?1.8:0),shape==='mhRibs'?2.4*k:1.3*k,shape==='mhRibs'?2.4*k:.8*k,3*k)]})
  for(const [id,shape,z,k,mass] of BONES)list.push(bone(id,shape,at(z),k,mass))
  for(const s of SIDES)list.push(bone(s<0?'finL':'finR','mhFin',at(-3.6).add(vec(s*1.25,-1,0)),1.05,.5,s<0?rot(0,Math.PI,0):ID,.1))
  return list
}
function aeroplane(){
  const p=vec(10.5,8.1,-7),q=rot(.08,-.45,.2),c=(x,y,z)=>vec(x,y,z).applyQuaternion(q).add(p)
  const wires=[[-3,1.2,.9],[3,1.2,.9],[0,.4,-3]].map(a=>{const e=c(...a);return fine(rod([e.x,e.y,e.z],[10.5+(e.x-10.5)*.6,HIGH-1,e.z],.016,STEEL))})
  return member('plane',.9,45,[piece('mhPlane',0xa33a2a,{at:p,q}),...wires],['strip3'],{joint:0,hulls:[{p:c(0,0,-.9),s:vec(1,1.1,7),q},{p:c(0,1.2,.95),s:vec(10,.16,1.5),q},{p:c(0,-.45,.45),s:vec(9,.16,1.4),q}]})
}

// ---- the court before the doors ----
function court(kit){
  const {x,z}=MUSEUM,world=(px,pz)=>[x-px,z-pz]
  const flat=(px,pz,w,d,color,mat,y=.005)=>{const [a,b]=world(px,pz);kit.box(a,FLOOR+y,b,w,.03,d,color,mat)}
  flat(0,-10,40.4,32.4,0xa58a66,M.WOOD);flat(-30,-4,16,44,0xa8a196,M.CONCRETE);flat(30,0,17,44,0xa8a196,M.CONCRETE)
  flat(0,25,42,35,0xc4b79f,M.PAVING,.002)
  flat(-4,27,9,26,0x5f8f96,M.GLASS,.03)
  const statue=(shape,px,pz,color,mat,mass,turn=0)=>{const [a,b]=world(px,pz),o=kit.prop('statue',a,b,vec(2,4,2),[piece(shape,color,{mat})],rot(0,turn),null,FLOOR);o.mass=mass}
  statue('mhRings',9,17,BRONZE,M.METAL,3);statue('mhWalker',-12,20,0x4f5f52,M.METAL,2.4,.6);statue('mhCairn',12,31,0xffffff,M.PLAIN,6);statue('mhFolded',-13,34,0xb8321f,M.PLAIN,1.8,-.5)
  statue('mhRings',15,39,0xc9b27a,M.METAL,3,1.2);statue('mhWalker',4,39,BRONZE,M.METAL,2.4,2.6)
  for(const [px,pz] of [[-12,-2],[-12,-18],[4,-20]])statue(px===4?'mhFolded':'mhCairn',px,pz,px===4?0xe2b23a:0xffffff,M.PLAIN,2)
  for(const [px,pz] of [[-27,40],[19,31],[-38,41],[38,41]]){const [a,b]=world(px,pz);kit.tree(a,b,1.05+.01*((px+50)%9))}
  // Under the whale: cases with finds, on both sides of the way to the back.
  for(const [i,px] of [-14,-9,9,14].entries())for(const pz of [-15,-8,-1]){if(i<1&&pz>-8)continue;const [a,b]=world(px,pz),o=kit.prop('case',a,b,vec(1.94,1.98,1.04),[fine(piece('mhCase',0xffffff))],rot(0,i%2?Math.PI/2:-Math.PI/2),null,FLOOR);o.mass=.18}
  for(const [px,pz] of [[2,24],[2,32],[17,25],[-17,27]]){const [a,b]=world(px,pz);kit.prop('bench',a,b,vec(1.9,.98,.62),[part(0,.49,0,1.9,.98,.62,0x5a4636,M.WOOD,ID,'oldBench')],rot(0,px<0?Math.PI/2:-Math.PI/2),null,FLOOR).mass=.07}
}

export function museum(kit){
  court(kit)
  return kit.structure({name:'Meridian Museum',category:'structure',halls:true,role:'museum',...MUSEUM,y:FLOOR,members:[...hall(kit),...galleries(),...whale(),aeroplane()]})
}
