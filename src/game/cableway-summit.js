import {vec,rot,part,link,ID,TAU,MAT as M} from './common.js'
import {cylinder,join,ladder,lattice,railing,stairs} from './steelwork-parts.js'
import {TERRACES} from './terrain.js'
import {groundAt} from './world.js'
import {STATIONS} from './cableway-line.js'
import {shaped} from './cableway-shapes.js'
import {west} from './areas/west-models.js'

// What stands on the summit, 392 m over the sea: the observatory with its dome, the
// inn with its terrace, the mast of the weather radar, a cairn, and the ramp from which
// the hang gliders start. Everything is set down in one frame: its origin is the middle
// of the level ground and +z looks down the line to the valley, where the station is.
const TOP=TERRACES.find(a=>a.id==='summit'),YAW=STATIONS[2].yaw
export const SUMMIT={x:TOP.x,y:TOP.y,z:TOP.z,yaw:YAW}
// From that frame into the world.
export const summitAt=(x,y,z)=>vec(x,0,z).applyQuaternion(rot(0,YAW)).add(vec(TOP.x,TOP.y+y,TOP.z))
export const OBSERVATORY='Observatory',SPRING=6.7       // height of the ring of the dome
const DEEP=9                                            // of the foundations

const WHITE=0xe9e9e3,STONE=0xa39c8f,TIMBER=0x8a5a34,DARK=0x3a2a20,STEEL=0x7e868a,IRON=0x33393d,SNOW=0xeef2f5,RED=0x9c2f25,GREEN=0x2f5b41,ORANGE=0xd9642a
const box=(x,y,z,w,h,d,color,mat=M.CONCRETE,q=ID,shape='box')=>part(x,y,z,w,h,d,color,mat,q,shape)
const hull=(x,y,z,w,h,d,q=ID)=>({p:vec(x,y,z),s:vec(w,h,d),q})
const solid=(parts,mass,hulls=parts.map(a=>({p:a.p,s:a.s,q:a.q})))=>({parts,hulls,mass})
const model=(name,color,x,y,z,yaw=0,o={})=>shaped(name,color,{at:vec(x,y,z),q:rot(0,yaw),...o})
const HALF=Math.PI/2

// A structure of its own at a place in the frame of the summit.
function put(kit,name,x,z,turn,members,lamps){
  const p=summitAt(x,0,z)
  return kit.structure({name,category:'structure',x:p.x,y:p.y,z:p.z,yaw:YAW+turn,members,...(lamps&&{lamps})})
}
// The light of a room behind a window of cableWindow, between its pane and its bars.
function glowing(x,y,z,yaw,color=0xe0a055,w=1.1,h=1.3){
  const p=vec(0,0,.036).applyQuaternion(rot(0,yaw))
  return box(x+p.x,y,z+p.z,w,h,.006,color,M.GLOW,rot(0,yaw))
}

// ---- the observatory
function observatory(kit){
  const ring=(id,y,h,on)=>({id,on,...cylinder(0,y,0,6.5,h,{color:WHITE,wall:.4}),hp:260}),wall=ring('wall0',.5,3,['foot']),upper=ring('wall1',3.5,3,['wall0'])
  // Tall windows all around, and a band under the gallery.
  for(let i=0;i<12;i++){
    const a=(i+.5)*TAU/12,q=rot(0,a),at=r=>[Math.sin(a)*r,Math.cos(a)*r]
    if(i===0||i===11)continue
    const [x,z]=at(6.5),[u,v]=at(6.56)
    upper.parts.push(box(x,4.5,z,1,1.5,.16,IRON,M.METAL,q),box(u,4.5,v,.84,1.34,.12,0x45606d,M.GLASS,q))
    if(i%3===1)wall.parts.push(box(x,2.1,z,1,1.7,.16,IRON,M.METAL,q),box(u,2.1,v,.84,1.54,.12,0x45606d,M.GLASS,q))
  }
  upper.parts.push(box(0,6.1,0,13.3,.3,13.3,0x5b7f94,M.METAL,ID,'barrel'))
  const around=Array.from({length:17},(_,i)=>{const a=i*TAU/16;return vec(Math.cos(a)*7.75,6.5,Math.sin(a)*7.75)})
  const porch=[box(0,1.9,8.6,5,2.9,5,WHITE),box(0,3.45,8.7,5.6,.26,5.6,IRON,M.METAL),box(0,3.66,8.7,5.3,.2,5.3,SNOW,M.PLAIN),
    model('cableDoor',0x3d5a68,0,.5,11.12),model('cableWindow',0x3d5a68,-1.7,2,11.1,0,{sx:.7,sy:.8}),model('cableWindow',0x3d5a68,1.7,2,11.1,0,{sx:.7,sy:.8}),
    box(0,.3,12.4,3,.6,2.4,STONE),box(0,.15,14,3,.3,1.2,STONE)]
  const lamps={porch:[-1.7,1.7].map(x=>glowing(x,2,11.1,0,0xd98a4a,.77,1.04))}
  return put(kit,OBSERVATORY,3,-23,0,[
    {id:'foot',...solid([box(0,.5-DEEP*.5,0,16.4,DEEP,16.4,STONE,M.CONCRETE,ID,'barrel'),box(0,.5-DEEP*.5,8.6,5.6,DEEP,5.6,STONE)],700,
      [hull(0,.5-DEEP*.5,0,13.4,DEEP,13.4),hull(0,.5-DEEP*.5,0,13.4,DEEP,13.4,rot(0,TAU/8)),hull(0,.5-DEEP*.5,8.6,5.6,DEEP,5.6)]),hp:2400},
    wall,upper,
    {id:'porch',on:['foot'],...solid(porch,26,[hull(0,2,8.6,5.2,3.2,5),hull(0,.3,12.6,3,.6,3)]),hp:180},
    {id:'sign',on:['porch'],...solid([box(0,4.3,11.1,4.9,.8,.12,0x23303a,M.METAL),kit.sign('OBSERVATORY',0,4.3,11.18,4.5,.62,0xf2efe6)],.3),hp:20},
    {id:'gallery',on:['wall1'],...join(solid([box(0,6.42,0,16,.16,16,0x8b8f90,M.METAL,ID,'barrel')],5,[hull(0,6.42,0,13,.2,13),hull(0,6.42,0,13,.2,13,rot(0,TAU/8))]),railing(around,{color:0xd8dad7,gap:3.1})),hp:130},
    {id:'pier',on:['foot'],...solid(scopeParts(0,.84),9,[hull(0,3,0,2.4,5.6,2.4)]),hp:160},
    {id:'dome',on:['wall1'],needs:1,...solid(domeParts(0,0),12,[hull(0,SPRING+1.6,0,11.4,3.4,11.4),hull(0,SPRING+1.6,0,11.4,3.4,11.4,rot(0,TAU/8)),hull(0,SPRING+4.5,0,7.4,2.9,7.4)]),hp:190}
  ],lamps)
}
// The dome turned to `yaw`, its shutter pushed back by `open` radians.
export function domeParts(yaw,open){
  const q=rot(0,yaw)
  return [shaped('cableDome',WHITE,{at:vec(0,SPRING,0),q}),shaped('cableShutter',WHITE,{at:vec(0,SPRING,0),q:q.clone().multiply(rot(open,0))})]
}
export const scopeParts=(yaw,up)=>[shaped('cableYoke',0x3f6f8c,{at:vec(0,SPRING+.3,0),q:rot(0,yaw)}),
  shaped('cableTube',0x3f6f8c,{at:vec(0,SPRING+.3,0),q:rot(0,yaw).multiply(rot(up,0))})]

// ---- the inn
function inn(kit){
  const W=13,D=14,out=Math.atan2(3.4,W/2),run=(W/2+1.5)/Math.cos(out),parts={},lamps={},member=(id,on,list,mass,hp,hulls,o={})=>{
    parts[id]={id,on,...solid(list,mass,hulls),hp,...o}
    if(rooms.length)lamps[id]=rooms.splice(0)
  }
  // Two of three rooms have somebody in them.
  const rooms=[]
  let count=0
  const windows=(list,y,color)=>list.map(([x,z,yaw])=>{
    if(count++%3)rooms.push(glowing(x,y,z,yaw))
    return model('cableWindow',color,x,y,z,yaw)
  })
  member('foot',undefined,[box(0,.5-DEEP*.5,0,W+.7,DEEP,D+.7,STONE)],600,2400)
  const ground=2.9,y0=.5+ground*.5,stone=(x,z,w,d)=>box(x,y0,z,w,ground,d,0xbdb5a6,M.CONCRETE)
  member('front',['foot'],[stone(0,D/2-.2,W,.4),...windows([[-4.6,D/2,0],[-2.3,D/2,0],[4.2,D/2,0]],2.1,GREEN),model('cableDoor',TIMBER,1.1,.5,D/2)],13,170,[hull(0,y0,D/2-.2,W,ground,.45)])
  member('rear',['foot'],[stone(0,.2-D/2,W,.4),...windows([[-4,-D/2,Math.PI],[0,-D/2,Math.PI],[4,-D/2,Math.PI]],2.1,GREEN)],13,170,[hull(0,y0,.2-D/2,W,ground,.45)])
  for(const s of [-1,1])member(s<0?'left':'right',['foot'],[stone(s*(W/2-.2),0,.4,D-.8),...windows([-4.6,-1.6,1.6,4.6].map(z=>[s*W/2,z,s*HALF]),2.1,GREEN)],13,170,[hull(s*(W/2-.2),y0,0,.45,ground,D-.8)])
  member('floor',['front','rear','left','right'],[box(0,3.52,0,W+.3,.26,D+.3,TIMBER,M.WOOD)],9,150,undefined,{needs:2})
  const y1=3.65+1.35,board=(x,z,w,d)=>box(x,y1,z,w,2.7,d,TIMBER,M.WOOD)
  // Logs show their ends at the corners.
  const corners=z=>[-1,1].flatMap(s=>[4.1,4.9,5.7].map(y=>Object.assign(box(s*(W/2+.16),y,z,.34,.26,.5,DARK,M.WOOD),{fine:true})))
  member('above',['floor'],[board(0,D/2-.15,W,.3),...corners(D/2-.15),...windows([[-4.2,D/2,0],[-1.4,D/2,0],[1.4,D/2,0],[4.2,D/2,0]],5.1,RED),model('cableGable',TIMBER,0,6.35,D/2-.1)],8,130,[hull(0,y1,D/2-.15,W,2.7,.4),hull(0,7.5,D/2-.1,6.5,2.2,.3)])
  member('behind',['floor'],[board(0,.15-D/2,W,.3),...corners(.15-D/2),...windows([[-3,-D/2,Math.PI],[3,-D/2,Math.PI]],5.1,RED),model('cableGable',TIMBER,0,6.35,.1-D/2,Math.PI)],8,130,[hull(0,y1,.15-D/2,W,2.7,.4),hull(0,7.5,.1-D/2,6.5,2.2,.3)])
  for(const s of [-1,1])member(s<0?'west':'east',['floor'],[board(s*(W/2-.15),0,.3,D-.6),...windows([-4,0,4].map(z=>[s*W/2,z,s*HALF]),5.1,RED)],8,130,[hull(s*(W/2-.15),y1,0,.4,2.7,D-.6)])
  for(const s of [-1,1]){
    const q=rot(0,0,-s*out),mid=vec(s*(W/2+1.5)*.5,9.86-Math.tan(out)*(W/2+1.5)*.5,0),at=(up,w,h,d,color,mat)=>{const p=vec(0,up,0).applyQuaternion(q).add(mid);return part(p.x,p.y,p.z,w,h,d,color,mat,q)}
    const rafters=[-7.6,-5,-2.5,0,2.5,5,7.6].map(z=>{const p=vec(0,-.14,z).applyQuaternion(q).add(mid);return Object.assign(part(p.x,p.y,p.z,run,.18,.16,DARK,M.WOOD,q),{fine:true})})
    member(s<0?'roofW':'roofE',['above','behind',s<0?'west':'east'],[at(0,run,.14,D+3.2,TIMBER,M.WOOD),at(.14,run+.1,.14,D+3.4,0x5d4b3d,M.ROOF),at(.34,run-.1,.28,D+3.1,SNOW,M.PLAIN),...rafters],6,120,[hull(mid.x,mid.y+.1,0,run,.5,D+3.2,q)],{needs:1})
  }
  member('chimney',['rear'],[box(2.6,6.6,-3.6,1.1,7.8,1.1,STONE),box(2.6,10.6,-3.6,1.4,.2,1.4,IRON,M.METAL),box(2.6,10.9,-3.6,.9,.4,.9,0x2a2624)],9,110,[hull(2.6,6.6,-3.6,1.1,7.8,1.1)])
  const slats=[]
  for(let x=-6.3;x<=6.31;x+=.42)slats.push(Object.assign(box(x,4.2,D/2+1.66,.3,.86,.04,TIMBER,M.WOOD),{fine:true}))
  member('balcony',['above'],[box(0,3.66,D/2+.85,W,.14,1.7,TIMBER,M.WOOD),box(0,4.68,D/2+1.66,W+.1,.1,.18,DARK,M.WOOD),...[-6.4,-3.2,0,3.2,6.4].map(x=>box(x,4.16,D/2+1.6,.14,1,.14,DARK,M.WOOD)),...slats],1.6,60,
    [hull(0,3.66,D/2+.85,W,.16,1.7),hull(0,4.2,D/2+1.66,W,1,.1)])
  member('sign',['balcony'],[box(0,4.2,D/2+1.72,5.4,.74,.08,0x2b211a,M.WOOD),kit.sign('HIGHMOOR LODGE',0,4.2,D/2+1.78,5,.56,0xf0dfb8)],.1,15)
  put(kit,'Summit Inn',-27,-3,.12,Object.values(parts),lamps)
}
// The terrace in front of it, with everything that a guest wants. Its frame is that of the
// summit, moved and turned.
export const TERRACE={x:-24.4,z:10,yaw:.12,floor:.55}
function terrace(kit){
  const w=19,d=11,y=TERRACE.floor,deck=[box(0,y-.07,0,w,.14,d,0x9b7044,M.WOOD)],near=[]
  for(let z=-d/2+.2;z<d/2;z+=.28)near.push(Object.assign(box(0,y+.006,z,w,.012,.02,0x5d4128,M.PLAIN),{fine:true}))
  const members=[{id:'foot',...solid([box(0,(y-.14-DEEP)*.5,0,w-.5,DEEP,d-.5,STONE),...deck,...near],160,[hull(0,y-DEEP*.5,0,w,DEEP,d)]),hp:900}]
  const fence=(id,x,z,yaw)=>members.push({id,on:['foot'],...solid([model('cableFence',IRON,x,y,z,yaw)],.1,[hull(x,y+.55,z,yaw?.14:2,1.1,yaw?2:.14)]),hp:14,brittle:true})
  for(let i=0;i<9;i++)fence('south'+i,-8.1+i*2.02,d/2-.1,0)
  for(let i=0;i<5;i++){fence('west'+i,-w/2+.1,-4.1+i*2.02,HALF);if(i>1)fence('east'+i,w/2-.1,-4.1+i*2.02,HALF)}
  const tables=[[-6.5,-2.6,RED],[-2.2,-2.8,GREEN],[2.4,-2.6,RED],[-5.6,1.6,GREEN],[-.6,1.4,RED],[4.4,1.5,GREEN]]
  tables.forEach(([x,z,color],i)=>{
    members.push({id:'table'+i,on:['foot'],...solid([model('cableTable',0x9c6b3e,x,y,z,(i%3-1)*.06)],.12,[hull(x,y+.4,z,1.95,.8,1.5)]),hp:16})
    if(i!==3)members.push({id:'shade'+i,on:['foot'],...solid([model('cableParasol',color,x+1.35,y,z-.2,i)],.03,[hull(x+1.35,y+1.3,z-.2,.2,2.5,.2)]),hp:8})
  })
  ;[-7,-3,1,5].forEach((x,i)=>members.push({id:'view'+i,on:['foot'],...solid([model('cableViewer',0x3c5b73,x,y,d/2-.75,Math.PI)],.08,[hull(x,y+.7,d/2-.75,.4,1.4,.5)]),hp:22}))
  members.push({id:'steps',on:['foot'],...solid([box(w/2+.45,.18,-4,.9,.36,3.4,STONE)],2)})
  // Strings of lamps from the balcony to four posts at the railing.
  const posts=[],cords=[],bulbs=[],lit=[]
  for(const x of [-8.6,-2.9,2.9,8.6]){
    const a=vec(x*.66,4.3,-6.5),b=vec(x,3.3,d/2-.35),at=t=>vec(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t-3.2*t*(1-t)*.5,a.z+(b.z-a.z)*t)
    posts.push(box(x,(y+3.35)*.5,d/2-.35,.1,3.35-y,.1,DARK,M.WOOD))
    for(let i=0;i<14;i++){
      const p=at((i+.5)/14)
      cords.push(Object.assign(link(at(i/14),at((i+1)/14),.014,0x1c1e20,M.PLAIN,'box'),{fine:true}))
      bulbs.push(Object.assign(box(p.x,p.y-.06,p.z,.08,.11,.08,0xe9e2d0,M.PLAIN,ID,'ball'),{fine:true}))
      lit.push(box(p.x,p.y-.06,p.z,.1,.13,.1,0xffc878,M.GLOW,ID,'ball'))
    }
  }
  members.push({id:'strings',on:['foot'],...solid([...posts,...cords,...bulbs],.1,[-8.6,-2.9,2.9,8.6].map(x=>hull(x,2,d/2-.35,.14,2.8,.14))),hp:10})
  put(kit,'Summit Terrace',TERRACE.x,TERRACE.z,TERRACE.yaw,members,{strings:lit})
}

// A walkway that leaves the edge of the plateau and ends in the air, 25 metres over the
// slope: from there the whole country lies at the feet of the visitor. It runs along +z of
// its own frame and rests on a block in the ground and on two props against the rock.
export const WALK={x:-43,z:27,yaw:-.62,floor:.45,long:17,wide:3.2,round:7}
function skywalk(kit){
  const {long,wide,round,floor:y}=WALK,end=long-round*.5,members=[],cos=Math.cos(WALK.yaw),sin=Math.sin(WALK.yaw)
  const land=(x,z)=>{const p=summitAt(WALK.x+x*cos+z*sin,0,WALK.z-x*sin+z*cos);return groundAt(p.x,p.z)-TOP.y}
  const beams=[-1,1].flatMap(s=>[box(s*1.25,y-.42,long*.5-1.6,.26,.5,long+.6,STEEL,M.METAL),...[2,5,8,11].map(z=>box(0,y-.36,z,2.4,.22,.14,STEEL,M.METAL))])
  members.push({id:'foot',...solid([box(0,y-.1-DEEP*.5,-1.6,wide+1,DEEP,3.4,STONE),box(0,y-.28,-3.7,wide,.3,1,STONE)],150,[hull(0,y-.1-DEEP*.5,-1.6,wide+1,DEEP,3.4)]),hp:900})
  // The props stand where the rock is, whatever shape it has.
  const at=4.6,low=Math.min(land(-1.25,at),land(1.25,at))-1.4
  members.push({id:'props',on:['foot'],joint:1.6,...solid([-1,1].flatMap(s=>[link(vec(s*1.25,low,at),vec(s*1.25,y-.6,end-1),.34,STEEL,M.METAL,'box'),box(s*1.25,low+.5,at-.2,1.1,2.4,1.5,STONE)]).concat(
    link(vec(-1.25,low*.5,(at+end-1)*.5),vec(1.25,low*.5,(at+end-1)*.5),.16,STEEL,M.METAL,'box')),9),hp:190})
  const planks=[]
  for(let z=.2;z<end-1.6;z+=.3)planks.push(Object.assign(box(0,y+.006,z,wide-.3,.012,.02,0x5d4128,M.PLAIN),{fine:true}))
  members.push({id:'deck',on:['foot','props'],needs:2,joint:1.5,...solid([...beams,box(0,y-.07,(end-1.4)*.5,wide,.14,end-1.4,0x9b7044,M.WOOD),...planks,
    box(0,y-.07,end,round,.14,round,0x8d9396,M.METAL,ID,'barrel'),box(0,y-.26,end,round-.5,.28,round-.5,STEEL,M.METAL,ID,'barrel')],13,
    [hull(0,y-.12,(end-1.4)*.5,wide,.26,end-1.2),hull(0,y-.12,end,round*.92,.26,round*.72),hull(0,y-.12,end,round*.72,.26,round*.92)]),hp:170})
  // Panes of glass between posts, and a rail over them.
  const pane=(id,list)=>{
    const parts=[],hulls=[]
    for(const [a,b] of list){
      const d=Math.hypot(b.x-a.x,b.z-a.z),turn=Math.atan2(b.x-a.x,b.z-a.z),q=rot(0,turn),x=(a.x+b.x)*.5,z=(a.z+b.z)*.5
      parts.push(box(x,y+.54,z,.025,.94,d-.1,0xa9c8cf,M.GLASS,q),box(x,y+1.09,z,.07,.05,d+.05,STEEL,M.METAL,q),box(a.x,y+.53,a.z,.06,1.08,.06,IRON,M.METAL,q))
      hulls.push(hull(x,y+.55,z,.12,1.1,d,q))
    }
    members.push({id,on:['deck'],...solid(parts,.25,hulls),hp:16,brittle:true})
  }
  const edge=wide/2-.06,turn=Math.asin(Math.min(1,edge/(round*.47))),bays=12
  for(const s of [-1,1])for(let i=0;i<3;i++)pane((s<0?'l':'r')+i,[[vec(s*edge,0,.1+i*3.3),vec(s*edge,0,.1+(i+.5)*3.3)],[vec(s*edge,0,.1+(i+.5)*3.3),vec(s*edge,0,.1+(i+1)*3.3)]])
  const rim=i=>{const a=Math.PI+turn+(i/bays)*(TAU-2*turn);return vec(Math.sin(a)*round*.47,0,end+Math.cos(a)*round*.47)}
  for(let i=0;i<bays;i+=3)pane('o'+i,[0,1,2].map(k=>[rim(i+k),rim(i+k+1)]))
  ;[-.9,.05,.95].forEach((a,i)=>members.push({id:'view'+i,on:['deck'],...solid([model('cableViewer',0x3c5b73,Math.sin(a)*round*.35,y,end+Math.cos(a)*round*.35,Math.PI+a)],.08,
    [hull(Math.sin(a)*round*.35,y+.7,end+Math.cos(a)*round*.35,.4,1.4,.4)]),hp:22}))
  members.push({id:'board',on:['foot'],...solid([model('cableBoard',TIMBER,-2.6,0,-1.6,Math.PI*.5)],.1,[hull(-2.6,1,-1.6,.2,2,1.6)]),hp:16})
  put(kit,'Summit Skywalk',WALK.x,WALK.z,WALK.yaw,members)
}

// Snow that the wind has built up over the western edge, above the gully that leads down to
// Highmoor. What happens when a block of it breaks off is in cableway-avalanche.js.
export const SNOWFIELD={name:'Snow Cornice',from:-27,to:22,long:4.7,out:3}
function cornice(kit){
  const {from,to,long}=SNOWFIELD,members=[],fall=(x,z)=>{const p=summitAt(x,0,z);return groundAt(p.x,p.z)-TOP.y}
  for(let z=from+long/2;z<=to;z+=long){
    // The edge is where the ground is a metre lower.
    let x=-36
    while(x>-70&&fall(x,z)>-1)x-=.4
    const y=fall(x+1.5,z)
    members.push({id:'block'+members.length,...solid([shaped('cableCornice',SNOW,{at:vec(x,y,z),q:rot(0,HALF),mat:M.PLAIN})],4.5,[hull(x-.2,y+.75,z,4.6,1.3,long-.1)]),hp:38,brittle:true})
  }
  put(kit,SNOWFIELD.name,0,0,0,members)
}

// ---- masts, the cairn, railings and the ramp
function masts(kit){
  const tall=19,ball=west('fortBall',0,tall+3.5,0,0xf0f1ee,M.PLAIN,ID,0,.78)
  const rim=[vec(-2.5,tall,-2.5),vec(2.5,tall,-2.5),vec(2.5,tall,2.5),vec(-2.5,tall,2.5),vec(-2.5,tall,-2.5)]
  put(kit,'Weather Radar',29,-10,0,[
    {id:'foot',...solid([box(0,.3-DEEP*.5,0,5.4,DEEP,5.4,STONE)],300),hp:1200},
    {id:'low',on:['foot'],joint:1.6,hp:220,...join(lattice(vec(0,.3,0),vec(0,tall*.5,0),4,{top:.78,bay:3.1,chord:.24,brace:.12,color:0xc9ccca}),ladder(vec(0,.3,1.9),tall*.5))},
    {id:'high',on:['low'],joint:1.5,hp:190,...lattice(vec(0,tall*.5,0),vec(0,tall-.2,0),3.12,{top:.82,bay:2.7,chord:.2,brace:.1,color:0xc9ccca})},
    {id:'ball',on:['high'],hp:110,...join(solid([box(0,tall-.1,0,5.2,.18,5.2,0x6d7376,M.METAL),box(0,tall+.3,0,3.6,.7,3.6,0xb9bdbb,M.METAL,ID,'barrel'),ball],4,[hull(0,tall+3.2,0,4.6,5.4,4.6),hull(0,tall-.1,0,5.2,.2,5.2)]),railing(rim,{color:0xd8dad7,gap:1.7}))}
  ])
  const high=17
  put(kit,'Summit Relay',35,3,.5,[
    {id:'foot',...solid([box(0,.2-DEEP*.5,0,2.6,DEEP,2.6,STONE)],90),hp:900},
    {id:'low',on:['foot'],joint:1.5,hp:130,...lattice(vec(0,.2,0),vec(0,high*.5,0),1.5,{top:.85,bay:1.7,chord:.13,brace:.07,color:ORANGE})},
    {id:'high',on:['low'],joint:1.4,hp:110,...lattice(vec(0,high*.5,0),vec(0,high,0),1.27,{top:.5,bay:1.4,chord:.11,brace:.06,color:WHITE})},
    {id:'aerials',on:['high'],hp:60,...solid([shaped('cableAerials',WHITE,{at:vec(0,high+.3,0)}),box(0,high+.5,.34,.22,.3,.22,0xff3d2a,M.GLOW,ID,'drum')],.5,[hull(0,high-1.5,0,1.6,5,1.6)])},
    {id:'hut',...solid([box(-3.4,1.1,0,3.2,2.6,2.8,0xb9bcb6,M.METAL),box(-3.4,2.5,0,3.5,.16,3.1,IRON,M.METAL),box(-3.4,2.66,0,3.2,.2,2.8,SNOW,M.PLAIN),box(-3.4,1,1.42,.95,1.95,.06,0x5d6a70,M.METAL),box(-4.6,1.2,1.43,.5,.5,.06,0x3a4246,M.LOUVER)],3,[hull(-3.4,1.1,0,3.2,2.9,2.8)]),hp:70}
  ])
}
function cairn(kit){
  put(kit,'Summit Cairn',-15,-29,.3,[
    {id:'stones',...solid([shaped('cableCairn',0x9a958c,{at:vec(0,-.12,0)}),box(0,1.5,1.34,1.7,.5,.07,0x4a3524,M.WOOD,rot(-.3,0)),Object.assign(kit.sign('SUMMIT',0,1.52,1.39,1.5,.36,0xf0e6cc),{q:rot(-.3,0)})],7,[hull(0,.6,0,2.2,1.5,2.2),hull(0,1.8,0,1.1,1.5,1.1)]),hp:90},
    {id:'seat',...solid([model('cableBench',TIMBER,4.2,0,1,-.5)],.1,[hull(4.2,.3,1,1.9,.5,.7,rot(0,-.5))]),hp:16}
  ])
  // Along the edges where people walk.
  const members=[{id:'foot',...solid([box(0,-.6,0,.4,.6,.4,STONE)],4),hp:400}]
  const line=(from,to)=>{
    const a=vec(...from),b=vec(...to),n=Math.round(a.distanceTo(b)/2.02),yaw=Math.atan2(-(b.z-a.z),b.x-a.x)
    for(let i=0;i<n;i++){const p=a.clone().lerp(b,(i+.5)/n);members.push({id:'f'+members.length,...solid([model('cableFence',IRON,p.x,-.05,p.z,yaw)],.1,[hull(p.x,.5,p.z,2,1.1,.14,rot(0,yaw))]),hp:14,brittle:true})}
  }
  line([-20,0,-36],[-4,0,-41]);line([-4,0,-41],[14,0,-40]);line([-14.4,0,16.4],[-11.4,0,24.5]);line([-11.4,0,24.5],[-7.8,0,31.6])
  line([7.8,0,33.6],[14,0,33.4]);line([14,0,33.4],[20,0,31.6])
  put(kit,'Summit Railings',0,0,0,members)
}
// Where the hang gliders start: boards that slope down to the edge, below the terrace and
// beside the ropes, where the mountain falls away at once. In its own frame the run goes
// along -z, from z=0 to z=-RAMP.long.
export const RAMP={x:-33,z:27,turn:Math.PI-.12,long:17,wide:6,high:1.9,low:.5}
function ramp(kit){
  const {long,wide,high,low}=RAMP,lean=Math.atan2(high-low,long),run=Math.hypot(long,high-low),mid=vec(0,(high+low)*.5,-long*.5),q=rot(-lean,0)
  const slab=part(0,mid.y-.07,mid.z,wide,.14,run,0x9b7044,M.WOOD,q),under=[],near=[]
  for(let i=0;i<=5;i++){
    const t=i/5,y=high+(low-high)*t,z=-long*t
    for(const x of [-wide/2+.3,0,wide/2-.3])under.push(box(x,(y-.14-DEEP)*.5,z+(i?i<5?0:.3:-.3),.28,y-.14+DEEP,.28,TIMBER,M.WOOD))
    under.push(box(0,y-.28,z+(i?i<5?0:.3:-.3),wide,.26,.2,TIMBER,M.WOOD))
  }
  for(let i=0;i<46;i++){const t=(i+.5)/46,p=vec(0,high+(low-high)*t+.008,-long*t);near.push(Object.assign(part(p.x,p.y,p.z,wide,.012,.03,0x5d4128,M.PLAIN,q),{fine:true}))}
  const edge=[-1,1].map(s=>part(s*(wide/2-.06),mid.y+.06,mid.z,.12,.14,run,0xd8c04a,M.PLAIN,q))
  const sock=vec(wide/2+1,0,-3),pole=solid([box(sock.x,2.6,sock.z,.1,7,.1,0xd8dad7,M.METAL,ID,'rod'),part(sock.x+.95,5.9,sock.z,.5,1.7,.5,0xe8702a,M.PLAIN,rot(0,0,-HALF-.12),'cone')],.1,[hull(sock.x,2.6,sock.z,.16,7,.16)])
  const wing=(x,z,yaw,color)=>solid([shaped('cableGlider',color,{at:vec(x,1.62,z),q:rot(.06,yaw,.03)})],.05,[hull(x,1.7,z,7,.5,2.4,rot(0,yaw))])
  return put(kit,'Glider Ramp',RAMP.x,RAMP.z,RAMP.turn,[
    {id:'deck',...solid([slab,...edge,...under,...near],14,[hull(0,mid.y-.1,mid.z,wide,.2,run,q)]),hp:160},
    {id:'steps',...stairs(vec(0,-.05,3.6),vec(0,high,-.1),3,{rail:IRON}),hp:60},
    {id:'sock',...pole,hp:20},
    {id:'wing0',...wing(-9.5,-2.5,.3,0xc7402f),hp:12},{id:'wing1',...wing(-10.5,-8,-.1,0x2f74a8),hp:12},{id:'wing2',...wing(-9.5,-14,.12,0xe0a52a),hp:12}
  ])
}

export function summitBuildings(kit){
  observatory(kit)
  inn(kit)
  terrace(kit)
  skywalk(kit)
  cornice(kit)
  masts(kit)
  cairn(kit)
  ramp(kit)
}
