// The cranes of Ironside Docks, as structures whose members carry each other
// (see steelwork.js). The big ones run on rails along the quay and reach out over
// the water, 58 m high: they are what one sees of the harbour from the island.
// Every crane is drawn with its boom towards +X, y=0 is the ground.
import {ID,MAT as M,TAU,link,part,placed,rot,vec} from '../common.js'
import {FAR} from '../far-shore.js'
import {BOX,container} from './docks-stacks.js'
import {RAILS,TOP,cranes,portals,yard} from './docks-plan.js'

const RED=0x84402f,PALE=0xaeaa9d,OCHRE=0xa57f35,DARK=0x3a4246,STEEL=0x8b8f8d,LAMP=0xffb35c
const axle=rot(0,0,TAU/4)
const box=(x,y,z,w,h,d,color,mat=M.METAL,q=ID,shape='box')=>part(x,y,z,w,h,d,color,mat,q,shape)
const beam=(a,b,width,color=RED)=>link(vec(...a),vec(...b),width,color,M.METAL,'box')
const rope=(a,b,width=.07,color=DARK)=>link(vec(...a),vec(...b),width,color,M.METAL,'rod')
const trim=(...parts)=>parts.flat().map(a=>Object.assign(a,{cosmetic:true}))
const hull=(x,y,z,w,h,d,q=ID)=>({p:vec(x,y,z),s:vec(w,h,d),q})
// What is welded of plates and painted looks its age, see cargoSteel in cargo.js.
let lot=0
const painted=a=>a.mat===M.METAL&&a.shape==='box'&&Math.max(a.s.x,a.s.y,a.s.z)>1.2&&Math.max(a.color>>16&255,a.color>>8&255)-(a.color&255)>24
const weather=parts=>{
  for(const a of parts)if(painted(a)){
    a.mat=M.FAR
    a.param=FAR.STEEL+.02+(lot=(lot+.618)%1)*.95
  }
  return parts
}
// A member hangs together with its hulls: rails, wheels and ladders are only seen.
const member=(id,on,mass,hp,parts,hulls,more)=>({id,on,mass,hp,parts:weather(parts),hulls,...more})

const back=26,deck=36,half=8.6           // gauge, height of the girder, half the width between the legs
const reach=43                           // of the boom beyond the sea leg

// Eight wheels under two beams at the foot of a leg.
function bogies(x,z){
  const out=[box(x,2.35,z,1.15,.8,4.4,RED)]
  for(const s of [-1,1]){
    out.push(box(x,1.35,z+s*1.75,.9,.75,2.6,DARK))
    for(const w of [-1,1])out.push(box(x,.62,z+s*1.75+w*.72,.9,.34,.9,0x77756e,M.METAL,axle,'drum'))
  }
  return out
}
function leg(id,x,s){
  const main=beam([x,2.6,s*half],[x,deck+1,s*(half-1.6)],1.5),foot=bogies(x,s*half)
  const lamps=[box(x+(x?1.1:-1.1),13,s*(half-.4),.5,.1,.8,LAMP,M.GLOW)]
  // Hazard stripes at bumper height, for the lorries.
  const skirt=box(x,3.9,s*(half-.05),1.62,1.7,1.62,OCHRE)
  // Half of the beam to the next leg on the same rail. The lanes cross no beam.
  const sill=box(x,3.3,s*half*.5,1,1,half,RED)
  return member(id,[],46,1500,[main,...foot,skirt,sill,...trim(lamps)],[main,hull(x,1.4,s*half,1.2,2.8,6),sill])
}
function side(id,s,legs){
  const z=s*(half-.75),low=box(-back*.5,15,z,back+2.4,1.35,1.35,RED)
  const brace=beam([-back,16,z],[-1,deck-1,s*(half-1.5)],.8)
  return member(id,legs,34,900,[low,brace,
    box(-back*.5,16,z+s*.75,back-2,.08,1,STEEL,M.VENT),
    ...trim([box(-back*.5,17,z+s*1.2,back-2,.07,.07,OCHRE),box(-back*.5,16.5,z+s*1.2,back-2,.05,.05,OCHRE)])],[low,brace],{needs:2})
}
function girder(kit,n){
  const parts=[],hulls=[],from=-44,to=1.4,long=to-from,mid=(from+to)*.5
  for(const s of [-1,1]){
    const main=box(mid,deck+.4,s*3.3,long,2.5,1.15,RED)
    parts.push(main,box(mid,deck-1.02,s*2.5,long,.34,.5,STEEL),box(mid,deck+.6,s*4.5,long,.08,1.1,STEEL,M.VENT))
    parts.push(...trim([box(mid,deck+1.7,s*5,long,.07,.07,OCHRE),box(mid,deck+1.2,s*5,long,.05,.05,OCHRE)]))
    hulls.push(main)
  }
  for(const x of [0,-back]){
    const cross=box(x,deck+1.9,0,1.5,1.5,half*2-1.6,RED)
    parts.push(cross)
    hulls.push(cross)
  }
  for(const x of [-43,-34,-17,-9])parts.push(box(x,deck+.9,0,.8,.8,5.6,RED))
  // The name of the port, in letters that are read from the bridge.
  const sign=[]
  for(const s of [-1,1])sign.push(box(-14,deck+1.3,s*5.16,17,2.3,.12,0x2b3b42),
    kit.sign('IRONSIDE',-14,deck+1.32,s*5.24,14.6,1.75,0xd8d2c2,s<0?rot(0,Math.PI):ID))
  sign.push(kit.sign(String(n+1),-44.1,deck+.5,0,2,2.2,0xd8d2c2,rot(0,-TAU/4)))
  return member('girder',['seaN','seaS','landN','landS'],150,2600,[...parts,...sign],hulls,{needs:3})
}
// Two trussed beams on a hinge above the edge of the quay.
function boom(up){
  const parts=[],hulls=[],from=vec(1.6,deck+.6,0),q=rot(0,0,up?1.38:0)
  const long=reach-2,bays=7,step=long/bays
  for(const s of [-1,1]){
    const main=box(long*.5,-.55,s*3.2,long,.95,.8,RED)
    parts.push(main,box(long*.5-1.5,1.65,s*3.2,long-3,.42,.42,RED),box(long*.5,-1.3,s*2.5,long,.3,.42,STEEL))
    for(let i=0;i<bays;i++)parts.push(beam([i*step+.2,-.3,s*3.2],[(i+.5)*step,1.6,s*3.2],.3),beam([(i+.5)*step,1.6,s*3.2],[(i+1)*step-.2,-.3,s*3.2],.3))
    hulls.push(box(long*.5,.45,s*3.2,long,2.7,.9,RED))
  }
  for(let i=0;i<=bays;i++)parts.push(box(clampTo(i*step,.4,long-.4),-.5,0,.5,.6,6,RED))
  // The outermost bays wear the white of a warning.
  for(const s of [-1,1])parts.push(...trim([box(long-3,-.55,s*3.2,2.6,.99,.84,PALE),box(long-8.5,-.55,s*3.2,2.6,.99,.84,PALE)]))
  parts.push(...trim([box(long+.2,.4,0,.3,.3,.3,0xff3a24,M.GLOW)]))
  return member('boom',['girder','stays'],95,1500,placed(parts,from,q),placed(hulls,from,q),{needs:2})
}
const clampTo=(v,a,b)=>Math.max(a,Math.min(b,v))
function apex(){
  const main=[],parts=[]
  for(const s of [-1,1]){
    main.push(beam([0,deck+2.6,s*6.6],[-2.2,57,s*1.7],1),beam([-back,deck+2.6,s*6.6],[-3.4,56.4,s*1.7],.6))
    parts.push(...[43,49].map(y=>box(-(y-38.6)*.12,y,s*(6.6-(y-38.6)*.266),1.15,.5,1.15,PALE)))
  }
  parts.push(box(-2.4,57,0,1.8,1.5,5,PALE),box(-1.15,47.5,0,.6,.6,8.4,RED),
    ...trim([box(-2.4,58.6,0,.12,1.8,.12,DARK),box(-2.4,59.6,0,.36,.36,.36,0xff3a24,M.GLOW)]))
  return member('apex',['girder'],38,900,[...main,...parts],main.map(a=>a).concat(hull(-2.4,57,0,1.8,1.5,5)))
}
function stays(up){
  const bars=[],top=[-2.4,57.6]
  const q=rot(0,0,up?1.38:0),from=vec(1.6,deck+.6,0)
  for(const s of [-1,1])for(const at of [16,33]){
    const end=vec(at,1.7,s*3.2).applyQuaternion(q).add(from)
    bars.push(beam([top[0],top[1],s*1.9],[end.x,end.y,end.z],up?.16:.24,PALE))
  }
  return member('stays',['apex'],9,380,bars,bars.slice(0,2))
}
function house(){
  const x=-31,parts=[box(x,deck+4.7,0,12.4,5.2,7.6,PALE,M.FAR),box(x,deck+7.45,0,12.9,.3,8.1,DARK),
    box(x,deck+1.85,0,13,.5,9.4,STEEL,M.VENT),box(x-3.6,deck+8.3,0,2.4,1.5,3.2,STEEL,M.LOUVER),box(x+3,deck+8.1,1.6,1.8,1.1,1.8,DARK,M.VENT,ID,'drum')]
  parts[0].param=14.4
  parts.push(...trim([box(x+2,deck+4.2,3.84,1.2,2.3,.08,DARK),box(x-2.8,deck+4.9,3.84,3.4,1.3,.08,STEEL,M.LOUVER),
    box(x+2,deck+4.2,-3.84,1.2,2.3,.08,DARK),box(x+6.24,deck+4.9,0,.08,1.3,3.4,STEEL,M.LOUVER)]))
  return member('house',['girder'],72,1100,parts,[hull(x,deck+4.7,0,12.6,5.6,8)],{burst:'dust'})
}
// The trolley with the glass cab of the driver, and what hangs from it.
function trolley(at,on){
  const y=deck-2.2,parts=[box(at,deck-1.35,0,6.4,.7,6.2,DARK),box(at,deck-.7,0,3.6,1.1,3,STEEL),
    box(at-2.2,y-1.5,2.4,2.5,2.5,2.4,PALE),box(at-.93,y-1.55,2.4,.08,1.7,2.1,0x16242c,M.GLASS),
    box(at-2.2,y-1.5,3.64,2.1,1.6,.08,0x16242c,M.GLASS),box(at-2.2,y-2.8,2.4,2.1,.1,2,0x16242c,M.GLASS),
    ...trim([box(at+1.6,deck-1.75,0,1.4,.09,.7,LAMP,M.GLOW)])]
  return member('trolley',[on],24,420,parts,[hull(at,deck-1.1,0,6.4,1.4,6.2),hull(at-2.2,y-1.5,2.4,2.5,2.5,2.4)])
}
function load(kit,at,low,full){
  const parts=[],h=full?BOX.high:0
  // The spreader holds forty-foot boxes along the quay.
  parts.push(box(at,low+h+.45,0,1.1,.5,11.6,OCHRE),box(at,low+h+1.2,0,1.7,1,3.4,DARK),
    box(at,low+h+.3,5.95,2.4,.36,.36,OCHRE),box(at,low+h+.3,-5.95,2.4,.36,.36,OCHRE))
  if(full)parts.push(...placed(container(kit).parts,vec(at,low+h*.5,0),rot(0,TAU/4)))
  for(const x of [-.75,.75])for(const z of [-1.4,1.4])parts.push(rope([at+x,low+h+1.7,z],[at+x*2.4,deck-1.7,z*1.3]))
  const hulls=[hull(at,low+h*.5+.35,0,2.44,h+.7,12.2)]
  return member('load',['trolley'],full?22:9,260,parts,hulls)
}
// Zigzag stairs up the leg on the land side.
function stairs(){
  const x=-back-1.9,z=half-.2,parts=[],flights=9,rise=(deck-1)/flights
  for(let i=0;i<flights;i++){
    const s=i%2?1:-1,y=1+i*rise
    parts.push(link(vec(x,y,z-s*1.7),vec(x,y+rise,z+s*1.7),.8,STEEL,M.VENT,'box'),box(x,y+rise,z+s*2.1,1,.08,1,STEEL,M.VENT))
    parts[parts.length-2].s.z=.12
  }
  for(const [a,b] of [[-.55,-2.6],[-.55,2.6]])parts.push(beam([x+a,.4,z+b],[x+a,deck,z+b],.14,OCHRE))
  return member('stairs',['landS'],7,160,parts,[hull(x,deck*.5,z,1.1,deck-1,5.2)])
}

function shipToShore(kit,{name,z,up=false,out=null},n){
  const at=out??-11,full=out!==null
  return kit.structure({name,category:'crane',x:RAILS.sea,y:TOP,z,yaw:0,members:[
    leg('seaN',0,-1),leg('seaS',0,1),leg('landN',-back,-1),leg('landS',-back,1),
    side('sideN',-1,['seaN','landN']),side('sideS',1,['seaS','landS']),
    girder(kit,n),apex(),stays(up),boom(up),house(),
    trolley(at,out>2?'boom':'girder'),load(kit,at,full?15:24,full),stairs()
  ]})
}

// A portal crane on rubber tyres. It straddles a block of the yard and the lane
// beside it, five boxes high.
function portal(kit,{x,z},n){
  const span=yard.rows*yard.row+yard.lane+2.8,top=19.4,w=span*.5
  const frame=(id,s)=>{
    const a=beam([s*w,2,-3.6],[s*w,top,-3],.85,OCHRE),b=beam([s*w,2,3.6],[s*w,top,3],.85,OCHRE)
    const sill=box(s*w,2,0,1,1.1,11.4,OCHRE),wheels=[]
    for(const at of [-4.6,-3,3,4.6])wheels.push(box(s*w,.78,at,1.56,.62,1.56,0x17181a,M.TIRE,axle,'drum'))
    return member(id,[],19,620,[a,b,sill,...wheels,box(s*(w+.2),3.6,s*2.2,1.5,2,2.6,DARK,M.LOUVER),
      ...trim([kit.sign(String(n+1),s*(w+.52),2.05,0,1.2,.8,0x2a2c2e,rot(0,s*TAU/4))])],[a,b,hull(s*w,1.3,0,1.2,2.6,11.4)],s<0?{fuel:4}:{})
  }
  const main=[-3,3].map(d=>box(0,top+.7,d,span+1.6,1.7,.9,OCHRE)),at=(n%3-1)*yard.row*1.5
  const roof=member('beam',['west','east'],34,820,[...main,box(-w+1,top+.9,0,.7,.7,5.6,OCHRE),box(w-1,top+.9,0,.7,.7,5.6,OCHRE),
    ...trim([-w*.5,w*.5].map(d=>box(d,top-.2,0,.6,.09,1.1,LAMP,M.GLOW)))],main,{needs:2})
  const cab=member('trolley',['beam'],13,320,[box(at,top+1.9,0,3.6,1,7,DARK),box(at+1.2,top-1.7,-2.2,1.8,2.1,1.9,PALE),
    box(at+1.2,top-1.8,-1.2,1.5,1.4,.08,0x16242c,M.GLASS),box(at+2.13,top-1.8,-2.2,.06,1.4,1.6,0x16242c,M.GLASS)],
    [hull(at,top+1.9,0,3.6,1,7),hull(at+1.2,top-1.7,-2.2,1.8,2.1,1.9)])
  const low=14.4,hang=member('load',['trolley'],7,200,[box(at,low+.3,0,1,.45,11.6,DARK),box(at,low+.25,5.9,2.4,.34,.34,DARK),box(at,low+.25,-5.9,2.4,.34,.34,DARK),
    ...[[-.7,-1.5],[.7,-1.5],[-.7,1.5],[.7,1.5]].map(([a,b])=>rope([at+a,low+.5,b],[at+a,top+1.4,b*1.4]))],[hull(at,low+.3,0,2.4,.6,12)])
  return kit.structure({name:'PORTAL '+(n+1),category:'crane',x:x+yard.lane*.5+.1,y:TOP,z,yaw:0,members:[frame('west',-1),frame('east',1),roof,cab,hang]})
}

// Floodlights on tubes of thirty metres, their amber lamps in a ring.
function mast(kit,x,z){
  const high=30,pole=[box(0,5,0,.72,10,.72,STEEL,M.METAL,ID,'drum'),box(0,15,0,.54,10,.54,STEEL,M.METAL,ID,'drum'),
    box(0,24.6,0,.38,9.4,.38,STEEL,M.METAL,ID,'drum'),box(0,.5,0,1.5,1,1.5,0x9b968b,M.CONCRETE)]
  const head=[box(0,high-.4,0,2.7,.16,2.7,DARK,M.METAL,ID,'drum')]
  for(let i=0;i<6;i++){
    const a=i/6*TAU,q=rot(0,a)
    head.push(box(Math.sin(a)*1.55,high-.75,Math.cos(a)*1.55,.86,.34,.5,DARK,M.METAL,q),
      box(Math.sin(a)*1.58,high-.95,Math.cos(a)*1.58,.76,.08,.42,LAMP,M.GLOW,q))
  }
  return kit.structure({name:'FLOODLIGHT',category:'structure',x,y:TOP,z,yaw:0,members:[
    member('pole',[],3.4,150,pole,[hull(0,high*.5,0,.6,high-1,.6)]),
    member('head',['pole'],.7,60,head,[hull(0,high-.6,0,3.4,.6,3.4)])
  ]})
}
const masts=[[-630,-80],[-601,-80],[-566,-80],[-531,-80],[-630,4],[-531,4],[-740,-84],[-740,8],[-481,-104],[-481,152]]

export function raiseCranes(kit){
  cranes.forEach((c,n)=>{shipToShore(kit,c,n);kit.place(c.name,RAILS.sea,c.z,'crane')})
  portals.forEach((p,n)=>portal(kit,p,n))
  for(const [x,z] of masts)mast(kit,x,z)
}
export {member,hull,beam,box,trim}
