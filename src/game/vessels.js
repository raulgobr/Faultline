import {ID,MAT as M,link,part,rot,vec} from './common.js'
import {FAR} from './far-shore.js'
import {fitOut} from './ship-look.js'
import {PIECES} from './landing-pieces.js'
import {WEST} from './world.js'

// The civilian boats wait at the south quay. The armed cutter lies alongside
// Fort Calder. Bow along +X, water line at y 0, like the boats in boats.js.
//   x, z, yaw  the berth. A yaw of 0 points the bow east
//   from, lane starting coordinates along and across the quay, respectively
//   alongZ     the berth runs north/south, with open water to the east
//   time       seconds from there to the berth
//   half       half the length and half the beam of the hull
export const QUAY=237.6                  // outer face of the sea wall
export const berths=[
  {kind:'freighter',x:-112,z:245.3,yaw:0,from:-306,lane:267,time:84,half:[42.5,7]},
  // South of the fort's landing ramp and inside the ferry's turning circle.
  {kind:'cutter',x:WEST.right+5.4,z:-208,yaw:-Math.PI/2,alongZ:true,from:-305,lane:WEST.right+11,time:36,half:[14,3.3]},
  // The south bridge is in the way from the east, so this one comes along it.
  {kind:'motorboat',x:28,z:242.05,yaw:Math.PI,from:36,lane:300,time:40,half:[4.1,1.3]}
]
const WHITE=0xe4e0d4,GREY=0x8d9493,DARK=0x23282a,ROPE=0x8f8064,RAIL=4.35
// Stacks of containers: where a bay stands, and how high its rows are. The ship
// is narrower at the forward one.
const TIER=2.6
const bays=[[-19.6,[3,3,3,3,3]],[-6.9,[2,3,3,3,2]],[9.4,[3,3,2,3,3]],[22.1,[2,3,2,2]]]
const PAINT=[0x7d3a2a,0x2f5a78,0x3f6b52,0x8a8f90,0xb0722f,0xb9b4a4,0x35777c]

function builder(){
  const out=[]
  const add=(x,y,z,w,h,d,color,shape='box',style=FAR.BLANK,q=ID)=>{
    const a=part(x,y,z,w,h,d,color,M.FAR,q,shape,style+.5)
    a.solid=Math.min(w,h,d)>.9
    out.push(a)
    return a
  }
  const strut=(a,b,width,color,shape='box')=>{
    const made=link(a,b,width,color,M.FAR,shape)
    made.param=FAR.BLANK+.5
    // The upright box around it, for whoever asks what stands where.
    made.box=vec(Math.abs(a.x-b.x),Math.abs(a.y-b.y),Math.abs(a.z-b.z)).addScalar(width)
    out.push(made)
    return made
  }
  // Three shells of one hull: under water, plating, deck.
  const hull=(length,beam,low,line,top,colors,kind='ship')=>{
    for(const [shape,a,b,color] of [[kind+'Keel',low,line,colors[0]],[kind+'Side',line,top,colors[1]],[kind+'Deck',line,top,colors[2]]]){
      const h=add(0,(a+b)*.5,0,length,b-a,beam,color,shape)
      h.hull=h.solid=shape!==kind+'Deck'
      h.shell=true
    }
  }
  // Lines to the bollards. They stay ashore when the ship leaves.
  const moor=(side,y,lines,reach)=>{
    for(const [x,z,to] of lines)strut(vec(x,y,side*z),vec(to,RAIL,side*reach),.10,ROPE,'rod').rope=true
  }
  return {out,add,strut,hull,moor}
}

// Parts that share a `look` are drawn as one baked piece, see ship-look.js.
function freighter(side){
  const {out,add,strut,hull,moor}=builder(),blue=0x24425a,buff=0xc79a3c
  const dress=(look,make)=>{
    const from=out.length
    make()
    for(let i=from;i<out.length;i++)out[i].look??=look
  }
  hull(85,14,-3,.6,5.2,[0x7a2f24,blue,0x6d4038])
  for(const a of out)a.look=a.shape==='shipDeck'?'freighterDeck':'freighterHull'
  add(-5.1,4.15,0,42.4,1.8,12.7,0x59625f).look='freighterHatchA';add(22.2,4.15,0,12.4,1.8,10.2,0x59625f).look='freighterHatchB'
  for(const [n,[x,rows]] of bays.entries())for(const [i,high] of rows.entries()){
    const a=add(x,5.05+high*TIER*.5,(i-(rows.length-1)*.5)*2.5,12.15,high*TIER-.04,2.44,PAINT[(n*3+i*2)%7],'box',FAR.CRATE)
    a.crate=high
    a.param=FAR.CRATE+.07+((n*5+i)*.618%1)*.86
  }
  // Deckhouse, bridge and funnel at the stern.
  for(const [n,[y,l,w]] of [[4.85,10.6,12.4],[7.55,10.6,12.4],[10.25,9.8,11.6],[12.95,9,10.8]].entries())dress('freighterHouse'+(n+1),()=>{
    add(-33.4,y,0,l,2.62,w,WHITE,'box',FAR.CABIN)
    if(y>7)add(-33.4,y+1.35,0,l+.7,.16,w+.7,GREY)
  })
  dress('freighterBridge',()=>{
    add(-31.8,15.75,0,6,2.6,9.2,WHITE,'box',FAR.CABIN);add(-31.8,17.15,0,6.8,.2,10,GREY)
    add(-31,15.05,0,2.6,1.15,14.6,WHITE)
    add(-33,20,0,.3,5.6,.3,WHITE);add(-32.9,21.2,0,.3,.22,3.4,WHITE)
  })
  dress('freighterFunnel',()=>{
    add(-37,16.4,0,3.2,5.6,3.4,blue,'drum');add(-37,17.4,0,3.3,1.1,3.5,buff,'drum');add(-37,19.35,0,2.6,.5,2.8,DARK,'drum')
  })
  for(const s of [-1,1])add(-34.6,10.1,s*6.75,5.4,1.7,1.7,0xd97a35,'drum').look=s>0?'freighterBoat':'freighterBoatPort'
  // The crane between the holds, its jib at rest over the forward stacks.
  dress('freighterCrane',()=>{
    add(1.25,9.3,0,2.4,9.2,2.4,buff,'drum');add(.8,15.1,0,4.2,2.6,3.2,buff,'box',FAR.CABIN)
    strut(vec(2.6,15.4,0),vec(29,14.1,0),.85,buff);strut(vec(0,16.3,0),vec(-.4,20.6,0),.55,buff)
    strut(vec(-.4,20.5,0),vec(28.4,14.7,0),.09,DARK,'rod');add(28.2,13.1,0,.7,1.4,.7,DARK)
  })
  dress('freighterBowGear',()=>{add(33.2,4.6,0,2.4,1.3,5.2,GREY);add(36,8.4,0,.34,8.6,.34,WHITE)})
  add(-40.4,4.5,0,1.4,1.5,8.2,GREY).look='freighterSternGear'
  fitOut(out)
  moor(side,4.6,[[37,4.4,47],[-41,5.4,-51],[19,6.9,9],[-27,6.9,-14]],10.1)
  return out
}

// Every part of the cutter is a baked model, see tools/models/boats.mjs: walls,
// windows and fittings in one mesh. A part tears off whole, so it is its own box.
function cutter(side){
  const {out,add,hull}=builder(),blue=0x2b5592,pale=0xd6d9d3
  const model=(shape,x,y,z,w,h,d,color)=>{const a=add(x,y,z,w,h,d,color,shape);a.box=a.s;return a}
  hull(28,6.6,-1.5,.5,3.4,[0x6e2a22,pale,0x5a625f],'cutter')
  model('cutterAft',-5.55,3.35,0,6.3,2.2,4.9,WHITE);model('cutterFore',.75,3.35,0,6.3,2.2,4.9,WHITE)
  model('cutterBridge',1.2,5.6,0,5.4,2.1,4.3,WHITE);model('cutterFunnel',-5.2,5.4,0,2.2,1.8,2,blue)
  model('cutterMast',-.8,9,0,.24,4.4,.24,WHITE);model('cutterTender',-10.2,2.95,0,5.2,1,2,GREY)
  model('cutterDavit',-7.6,3.9,2,.4,3,.4,GREY);model('cutterMount',8.2,2.7,0,1.9,1,1.9,GREY)
  out.push(...turret())
  // The lines to the bollards, made for a quay to starboard: the only berth of
  // the cutter has it there. `thin`: the plain renderer has no shape for them.
  if(side>0)for(const [name,x,z,w,d] of [['Bow',14.5,3.9,5.1,5.1],['Stern',-16,4.5,6.1,3.9],['Spring',0,4.8,6.1,3.3]])
    Object.assign(model('cutterLine'+name,x,3.7,z,w,1.5,d,ROPE),{rope:true,solid:false,thin:true})
  return out
}
// The deck gun of the cutter. It turns about GUN once somebody mans it.
export const GUN=vec(8.2,3.72,0),MUZZLE=5.1
function turret(){
  const {out,add}=builder()
  add(8,3.75,0,2.5,1.25,1.9,GREY,'cutterGun')
  // deck-gun.js knows the barrel by its box.
  const tube=add(11.2,3.75,0,4.2,.3,.3,DARK,'cutterBarrel')
  tube.box=tube.s
  for(const a of out){a.gun=true;a.solid=false}
  return out
}

function motorboat(side){
  const {out,add,strut,hull}=builder()
  hull(8.2,2.6,-.5,.14,1.12,[0x1d2f3d,WHITE,0x93693f],'motorboat')
  // Everything above the hull is a baked piece, see landing-pieces.js.
  const piece=(name,z=0,color=WHITE)=>{
    const [x,y,at,w,h,d]=PIECES[name],made=add(x,y,at+z,w,h,d,color,name,FAR.BLANK)
    made.box=made.s
    return made
  }
  piece('motorboatForedeck');piece('motorboatHelm');piece('motorboatBench',0,0xd9cdb4);piece('motorboatArch',0,GREY).thin=true
  add(.93,1.56,0,.07,.62,1.86,0x1c2c36,'motorboatScreen',FAR.BLANK,rot(0,0,.55))
  for(const s of [-1,1]){piece('motorboatSeat',s*.48,0xd9cdb4);piece('motorboatCowl',s*.46,DARK);piece('motorboatLeg',s*.46,0x3a4043)}
  // Short lines to the cleats of the pontoon.
  for(const [x,z,to] of [[3.2,.5,3.8],[-3.7,1.1,-3.4]])strut(vec(x,1.05,side*z),vec(to,.78,side*1.75),.05,ROPE,'rod').rope=true
  return out
}
const make={freighter,cutter,motorboat}
// `side` is where the quay is: +1 to starboard, -1 to port.
export const vesselParts=({kind,yaw,alongZ})=>make[kind](alongZ||Math.cos(yaw)<0?1:-1)

// What belongs to the berths ashore: bollards, fenders, and a pontoon with a
// gangway for the motor boat.
export function quayParts(){
  const out=[],add=(...a)=>out.push(part(...a))
  const bollard=(x,z)=>{
    add(x,.72,z,.42,.56,.42,0x2b3133,M.METAL,ID,'drum');add(x,1.04,z,.62,.16,.62,0x2b3133,M.METAL,ID,'drum')
  }
  const [ship,boat,small]=berths
  for(const x of [47,-51,9,-14])bollard(ship.x+x,QUAY-2.2)
  for(const z of [17,-19,-3])bollard(boat.x-6.4,boat.z+z)
  const fender=(x,z,r)=>add(x,-2.3,z,r,2.6,r,0x1d2022,M.WALL,ID,'drum')
  for(let i=0;i<8;i++)fender(ship.x-34+i*9,QUAY+.31,.62)
  for(let i=0;i<3;i++)fender(WEST.right+1.82,boat.z-7+i*7,.44)
  const z=QUAY+1.55
  add(small.x,-3.25,z,15,.62,2.4,0x6d5b45,M.WOOD);add(small.x,-3.6,z,14.6,.5,2.1,0x33383a,M.PLAIN)
  for(const x of [-6.9,6.9])add(small.x+x,-2.6,z+.95,.3,6.8,.3,0x4a4038,M.BARK,ID,'rod')
  for(const x of [3.4,-3.8])add(small.x+x,-2.85,z+1,.34,.2,.16,0x2b3133,M.METAL)
  const way=link(vec(small.x+15.5,-.15,QUAY+.62),vec(small.x+6.2,-2.92,QUAY+1),1.05,0x7b7f7c,M.METAL,'box')
  way.s.x=.12
  way.q=rot(0,0,0).setFromUnitVectors(vec(0,1,0),vec(-9.3,-2.77,.38).normalize())
  out.push(way)
  return out
}
