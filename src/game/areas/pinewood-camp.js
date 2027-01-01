import {ID,MAT as M,TAU,link,part,quat,rot,vec} from '../common.js'
import {beam,railing,stairs} from '../steelwork-parts.js'
import {box} from './hills-carpentry.js'
import {pine} from './pinewood-models.js'
import {conifer,firewood,park,patch,path,puddle,table} from './pinewood-town.js'
import {logCabin} from './pinewood-cabins.js'
import {steel,wood} from './pinewood-mill.js'
import {CAMP_FIRE,FLOOR,TOWER} from './pinewood-plan.js'

// Camp Pinewood between Timber Road and Camp Lane: tents and campers around a
// fire, a stage, canoes for the lake, and what a camp needs besides. And on the
// hill to the north the cabin of the fire watch.
const PEELED=0xb08a5c,DARK=0x6b5540
const TENTS=[0xc8542e,0x3f6f8f,0xd0a23a,0x5f7f4a,0x8a4a6a,0x3f8f86,0xc9a06a]
const put=(kit,kind,x,z,size,parts,mass,turn=0,more={})=>Object.assign(kit.prop(kind,x,z,vec(...size),parts,rot(0,turn),null,FLOOR),{mass,...more})

// ---- the fire ----
function fire(kit){
  const {x,z}=CAMP_FIRE
  patch(kit,x,z,15,14)
  const parts=[pine('pineFireRing',0,0,0,0x3a2a20,M.BARK),part(0,.13,0,.7,.05,.7,0xff6a1e,M.GLOW,ID,'orb',2)]
  // Whoever kicks it spreads its embers, see pinewood-alarm.js.
  put(kit,'campfire',x,z,[1.9,.5,1.9],parts,.35,0,{camp:true})
  put(kit,'tripod',x,z,[1.3,1.9,1.3],[pine('pineTripod',0,0,0,DARK,M.WOOD)],.03,.4)
  // Trunks to sit on, in a ring with two gaps.
  for(const a of [.3,1.15,2.0,3.3,4.15,5.0]){
    const p=vec(Math.sin(a)*3.5,0,Math.cos(a)*3.5)
    kit.prop('logseat',x+p.x,z+p.z,vec(2.2,.44,.44),[pine('pineLogB',0,.22,0,0x7a5a42,M.BARK,quat().multiplyQuaternions(ID,rot(0,0,TAU/4)),[.86,2.2/6,.86])],rot(0,a),null,FLOOR-.02).mass=.26

  }
  firewood(kit,x+5.6,z-3.4,.5)
  kit.place('CAMP PINEWOOD',x,z,'crowd')
}
// ---- where people sleep ----
function tents(kit){
  const {x,z}=CAMP_FIRE,spots=[[-13,-7],[-14.5,2],[-9.5,9.5],[9,9.6],[14.5,3.6],[12,-9.6],[-21,8.5]]
  for(const [i,[u,v]] of spots.entries()){
    const turn=Math.atan2(-u,-v)+(kit.rng()-.5)*.5
    put(kit,'tent',x+u,z+v,[2.6,1.3,2.7],[pine('pineTent',0,0,0,TENTS[i%TENTS.length],M.PLAIN)],.028,turn)
    if(i%2)put(kit,'pack',x+u*.84+1,z+v*.84,[.5,.7,.4],[part(0,.33,0,.44,.64,.34,TENTS[(i+3)%7],M.PLAIN,ID,'pack')],.02,i)
  }
  for(const [i,u] of [22,30].entries())put(kit,'walltent',x+u,z+7.5-i*1.5,[4.2,2.6,5.6],[pine('pineWallTent',0,0,0,PEELED,M.WOOD)],.42,TAU/2+.15*(i-.5))
  // Campers with a place for their car.
  for(const [i,[u,v,t]] of [[60.5,-7,.12],[-34,3.5,-.1],[24.5,-10.5,.05]].entries()){
    const o=put(kit,'caravan',x+u,z+v,[5,2.46,2.1],[pine('pineCamper',0,0,0,[0x3f8f86,0xc8542e,0xd0a23a][i],M.PLAIN)],.82,t)
    o.hold=6
    table(kit,x+u-1,z+v+3.4,t)
    park(kit,x+u+5.4,z+v+.4,TAU/4,i%2?'hatch':'suv')
    // An awning on two poles.
    put(kit,'awning',x+u+.2,z+v+2.2,[3,2.2,2],[part(0,2.1,0,3,.05,2.1,[0xe2d9c0,0xd9c0a0,0xc9d2c0][i],M.PLAIN,rot(.12)),...[-1.4,1.4].map(a=>part(a,1,.95,.05,2,.05,0x8f989b,M.METAL))],.02,t)
  }
}
// ---- the stage ----
function stage(kit){
  const W=8.4,D=5.4,B=1,members=[],x=-918,z=-985.4
  const floor=[]
  for(let i=0;i<14;i++)floor.push(part(-W/2+.3+i*.6,B-.04,0,.58,.08,D,i%3?0x9c7f5a:0x8b7050,M.WOOD))
  floor.push(part(0,B-.2,D/2-.06,W,.28,.1,DARK,M.WOOD),part(0,B/2,D/2-.12,W-.2,B-.2,.05,0x5a4632,M.WOOD))
  members.push(wood('deck',floor,1.4,[box(0,B/2,0,W,B,D)],[],{hp:80}))
  const at=(a,b)=>[a*(W/2-.2),b*(D/2-.2)]
  for(const [i,[a,b]] of [[-1,1],[1,1],[-1,-1],[1,-1]].entries()){
    const [px,pz]=at(a,b),h=b>0?4.3:3.5
    members.push(wood('post'+i,[pine('pineLogA',px,B+h/2,pz,0x9a7850,M.WOOD,ID,[.6,h/6,.6])],.2,[box(px,B+h/2,pz,.3,h,.3)],['deck'],{hp:42}))
  }
  const back=[]
  for(let i=0;i<20;i++)back.push(part(-W/2+.3+(i+.5)*(W-.6)/20,B+1.6,-D/2+.2+(i%2)*.03,(W-.6)/20-.01,3.1,.05,[0x8a6d4c,0x7d6245,0x967956][i%3],M.WOOD))
  back.push(kit.sign('CAMP PINEWOOD',0,B+2.3,-D/2+.27,5.6,.8,0xf0e0b4))
  members.push(wood('back',back,.5,[box(0,B+1.6,-D/2+.2,W-.6,3.1,.14)],['post2','post3'],{needs:1,hp:44}))
  const tilt=Math.atan2(.8,D-.4),roof=[part(0,B+4,.1,W+1,.08,D+1.2,0x4f5a4c,M.ROOF,rot(-tilt),'box'),part(0,B+3.94,.1,W+.98,.04,D+1.18,0x9c7f5a,M.WOOD,rot(-tilt))]
  for(let i=0;i<6;i++)roof.push(part(-W/2+i*W/5,B+3.84,.1,.1,.2,D+1,PEELED,M.WOOD,rot(-tilt)))
  // Coloured lamps along the front.
  for(let i=0;i<9;i++)roof.push(part(-W/2+.4+i*(W-.8)/8,B+4.02,D/2+.5,.08,.11,.08,[0xb98432,0xb04a22,0x3a7aa6][i%3],M.GLOW,ID,'ball'))
  members.push(wood('roof',roof,.7,[{p:vec(0,B+3.95,.1),s:vec(W+1,.3,D+1.2),q:rot(-tilt)}],['post0','post1','post2','post3'],{needs:3,hp:44}))
  // Loudspeakers, a drum kit and a chair with a guitar.
  const things=[]
  for(const s of [-1,1])things.push(part(s*3.3,B+.7,1.7,.7,1.4,.6,0x1f2224,M.DEVICE),part(s*3.3,B+1.0,2.01,.46,.46,.03,0x33383a,M.VENT,ID,'drum'))
  things.push(part(0,B+.35,-1,.66,.5,.66,0xa8322a,M.PLAIN,rot(TAU/4),'drum'),part(.6,B+.6,-.9,.36,.26,.36,0xe2ddd0,M.PLAIN,ID,'drum'),part(-.6,B+.95,-.9,.5,.02,.5,0xc9a24a,M.METAL,ID,'drum'),part(-1.7,B+.45,-.2,.45,.9,.45,DARK,M.WOOD),part(1.6,B+.8,.9,.03,1.6,.03,0x33383a,M.METAL))
  members.push(steel('band',things,.22,null,['deck'],{hp:30,joint:0}))
  kit.structure({name:'Stage',category:'structure',role:'stage',x,y:FLOOR,z,yaw:0,members})
  for(const [i,v] of [5.4,7.4,9.4].entries())for(const u of [-2.4,2.4])
    kit.prop('logseat',x+u,z+v,vec(3.6,.44,.44),[pine('pineLogA',0,.22,0,0x7a5a42,M.BARK,rot(0,0,TAU/4),[.86,3.6/6,.86])],rot(0,(i-1)*.04),null,FLOOR-.02).mass=.42
}
// ---- the lake ----
export function canoes(kit,x,z,turn){
  const rack=kit.structure({name:'Canoe rack',category:'structure',role:'rack',x,y:FLOOR,z,yaw:turn,members:[]}),{members}=rack,colors=[0xb0392c,0x3f7a5a,0xd0a040,0x2f5f8a,0xa8522e]
  members.push(wood('rack',[pine('pineCanoeRack',0,0,0,PEELED,M.WOOD)],.14,[box(0,1.15,-1.35,2.2,2.2,.14),box(0,1.15,1.35,2.2,2.2,.14)],[],{hp:34}))
  for(const [i,[u,y]] of [[-.58,.72],[.58,.72],[-.58,1.45],[.58,1.45],[.02,2.14]].entries())
    members.push(wood('canoe'+i,[pine('pineCanoe',u,y+.56,0,colors[i],M.PLAIN,rot(0,0,TAU/2))],.032,[box(u,y+.26,0,.85,.5,4.8)],['rack'],{hp:18,joint:0}))
  const paddles=[]
  for(let i=0;i<4;i++)paddles.push(pine('pinePaddle',-1.25-.05*i,.02,-1.1+i*.24,0xb98f5c,M.WOOD,rot(0,TAU/4,.16)))
  members.push(wood('paddles',paddles,.01,null,['rack'],{hp:10,joint:0}))
  return rack
}
function grounds(kit){
  path(kit,-958,-995.8,-958,-986,2.6)
  path(kit,-985,-980,-900,-978,3.2)
  path(kit,-930,-978,-918,-976,2)
  for(const [i,x] of [-906.5,-904.4,-902.3].entries())Object.assign(put(kit,'outhouse',x,-965.6,[1.5,2.4,1.5],[pine('pineOuthouse',0,0,0,[0x8a6a48,0x7d6245,0x94754f][i],M.WOOD)],.22,TAU/2),{hold:2})
  path(kit,-911,-968.6,-899,-968.6,1.6)
  canoes(kit,-990,-964.6,TAU/4)
  canoes(kit,-997.5,-972,.1)
  for(const [x,z,t] of [[-945,-968,.2],[-968,-967,-.3],[-937,-990,0],[-975,-992,.1]])table(kit,x,z,t)
  put(kit,'mapboard',-963.4,-996.6,[3.2,2.9,.5],[pine('pineMapBoard',0,0,0,0x3f5b46,M.WOOD)],.21,TAU/2)
  put(kit,'signpost',-952.6,-997.4,[.3,2.7,.3],[pine('pineSignpost',0,0,0,0x9b7a52,M.WOOD)],.09,TAU/2-.4)
  puddle(kit,-949,-983,3.2,1.9,.4)
  puddle(kit,-971,-979.4,2.2,1.4,1.1)
  for(const [x,z,k] of [[-999,-994,0],[-988,-997,1],[-979,-996,0],[-947,-997,0],[-932,-997.6,0],[-926,-966,1],[-936,-964,0],[-952,-962.4,0],[-979,-963,0],[-998,-982,0],[-908,-994,1],[-898.5,-984,0],[-941,-976.4,1]])conifer(kit,x,z,k?'pine':'spruce',11+kit.rng()*9)
  // Two poles with a rope of lamps lead to the fire.
  const lamps=[],a=vec(-964.6,0,-988),b=vec(-951.4,0,-988)
  for(const p of [a,b])lamps.push(link(p.clone(),p.clone().setY(3.4),.12,PEELED,M.WOOD))
  for(let i=0;i<12;i++){
    const t=i/11,y=3.3-1.1*4*t*(1-t)*.6,n=(i+1)/11
    if(i<11)lamps.push(link(vec(a.x+(b.x-a.x)*t,y,a.z),vec(a.x+(b.x-a.x)*n,3.3-1.1*4*n*(1-n)*.6,a.z),.02,0x1c2022,M.METAL))
    lamps.push(part(a.x+(b.x-a.x)*t,y-.1,a.z,.07,.1,.07,0xc07a2c,M.GLOW,ID,'ball'))
  }
  for(const o of lamps){o.p.x+=958;o.p.z+=988}
  kit.structure({name:'Camp gate',category:'structure',role:'lamps',x:-958,y:FLOOR,z:-988,members:[wood('rope',lamps,.12,[box(-6.6,1.7,0,.2,3.4,.2),box(6.6,1.7,0,.2,3.4,.2)],[],{hp:26})]})
  logCabin(kit,{x:-988,z:-986.4,yaw:TAU/4+.0,panels:1,antlers:true,name:'Camp office'})
}
export function camp(kit){
  fire(kit)
  tents(kit)
  stage(kit)
  grounds(kit)
}

// ---- the fire watch on its hill ----
export function lookout(kit){
  const {x,y,z,deck:H}=TOWER,members=[],foot=3.1,top=2.05,at=(a,b,t)=>vec(a*(foot+(top-foot)*t),H*t,b*(foot+(top-foot)*t))
  const corners=[[1,1],[1,-1],[-1,-1],[-1,1]]
  // Four legs in two lengths, braced on every side.
  for(const [level,t0,t1] of [[0,0,.5],[1,.5,1]])for(const [i,[a,b]] of corners.entries()){
    const p=at(a,b,t0),q=at(a,b,t1),[c,d]=corners[(i+1)%4],parts=[...beam(p,q,.34,.34,{color:DARK,mat:M.WOOD}).parts]
    for(const [u,v] of [[p,at(c,d,t1)],[at(c,d,t0),q]])parts.push(link(u,v,.15,PEELED,M.WOOD))
    parts.push(link(q.clone().setY(q.y-.2),at(c,d,t1).setY(q.y-.2),.2,DARK,M.WOOD))
    if(!level)parts.push(part(p.x,.05,p.z,1.1,.9,1.1,0x8f8d86,M.CONCRETE))
    const mid=p.clone().lerp(q,.5),turn=quat().setFromUnitVectors(vec(0,1,0),q.clone().sub(p).normalize())
    members.push(wood('leg'+level+i,parts,1.3,[{p:mid,s:vec(.38,q.distanceTo(p),.38),q:turn}],level?['leg0'+i]:[],{hp:75}))
  }
  const W=7.2,floor=[part(0,H+.05,0,W,.14,W,0x9c7f5a,M.WOOD),...[-1,1].flatMap(s=>[part(s*2,H-.16,0,.24,.3,W,DARK,M.WOOD),part(0,H-.16,s*2,W,.3,.24,DARK,M.WOOD)])]
  const r=W/2-.08,rail=railing([vec(-r,H+.12,r),vec(r,H+.12,r),vec(r,H+.12,-r),vec(-r,H+.12,-r),vec(-r,H+.12,r-1.5)],{color:PEELED})
  floor.push(...rail.parts)
  members.push(wood('deck',floor,1.9,[box(0,H-.02,0,W,.34,W),box(0,H+.65,r,W,1.1,.1),box(0,H+.65,-r,W,1.1,.1),box(r,H+.65,0,.1,1.1,W)],['leg10','leg11','leg12','leg13'],{needs:3,hp:85}))
  const B=H+.12,cabin=[pine('pineWatchCabin',0,B,0,0xd8cfb8,M.WOOD),pine('pineWatchRoom',0,B,0,0x9b7a52,M.WOOD)]
  const wall=(px,pz,w,d)=>box(px,B+1.25,pz,w,2.5,d)
  members.push(wood('cabin',cabin,2.2,[box(-1.45,B+1.25,2.3,1.7,2.5,.12),box(1.45,B+1.25,2.3,1.7,2.5,.12),wall(0,-2.3,4.6,.12),wall(2.3,0,.12,4.6),wall(-2.3,0,.12,4.6)],['deck'],{hp:60}))
  // A flat pyramid, a rod against lightning and an aerial.
  const roof=[part(0,B+3.2,0,6.6,1.4,6.6,0x4f5a4c,M.WOOD,rot(0,0),'spire'),part(0,B+2.52,0,6.1,.1,6.1,PEELED,M.WOOD),part(0,B+4.5,0,.05,1.5,.05,0x9aa0a4,M.METAL),part(1.5,B+4.1,1.2,.04,2.2,.04,0x33383a,M.METAL)]
  members.push(wood('roof',roof,.9,[box(0,B+2.75,0,6.2,.5,6.2),box(0,B+3.3,0,3,.7,3)],['cabin'],{hp:50}))
  flights(members,H)
  const s=kit.structure({name:'Fire watch',category:'structure',role:'firewatch',x,y,z,yaw:.35,members})
  kit.place('FIRE WATCH',x,z,'landmark')
  return s
}
// Stairs in four flights along the western side, a landing on each.
function flights(members,H){
  const n=4,rise=(H+.12)/n,out=4.6
  for(let i=0;i<n;i++){
    const s=i%2?-1:1,y=i*rise,a=vec(-out,y,s*2.4),b=vec(-out,y+rise,-s*2.0),run=stairs(a,b,1,{color:DARK,tread:0x9c7f5a,rail:PEELED})
    const parts=[...run.parts]
    parts.push(part(-out+(i===n-1?.5:0),y+rise-.05,-s*2.75,i===n-1?2.2:1.4,.12,1.5,0x9c7f5a,M.WOOD))
    for(const e of [-1,1])parts.push(link(vec(-out+e*.55,Math.max(0,y+rise-7.8),-s*3.3),vec(-out+e*.55,y+rise,-s*3.3),.16,DARK,M.WOOD))
    const hulls=[...run.hulls]
    hulls.push(box(-out+(i===n-1?.5:0),y+rise-.05,-s*2.75,i===n-1?2.2:1.4,.12,1.5))
    members.push(wood('flight'+i,parts,.5,hulls,i===n-1?['flight'+(i-1),'deck']:i?['flight'+(i-1)]:[],{hp:40}))
  }
}
