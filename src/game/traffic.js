import { vec, rot, part, ID, MAT as M, seeded, seededChoice, link, PITCH, SIDE, clamp } from './common.js'
import {streetCount,streetAt,laneOffset,nextJunction,bridgeLane,spanPace} from './road-course.js'
import {fillStreets,fillBridge} from './street-population.js'
import {sideTraffic} from './quay-traffic.js'
import {northGrid} from './world.js'
import {light} from './signals.js'
import {cross,steerWheels} from './car-motion.js'
export {light,signalPhase,updateSignals} from './signals.js'
export {roadHazards,TrafficGrid} from './traffic-grid.js'
export {updateCar} from './car-motion.js'
export {advanceTraffic,drive} from './driving.js'

const STEEL=0x9c9d9a, RUBBER=0x15181e, DARK=0x272f39
const PAINT=[0xebe4da,0xbfbfc1,0x444955,0x41586e,0x873230,0xcacccd,0x1b2537,0x414446,0x282f2e,0x245572]
const lengthwise=rot(Math.PI*.5)
const reverse=rot(0,Math.PI)
// Close views of a moving car see the cabin at its physical depth behind
// the tinted glass. Reuse the same offscreen pass as occupied windows.
function cabin(serial,suv,driver){
  const inside=[]
  const item=(x,y,z,w,h,d,c,shape='box',q=ID)=>inside.push(part(x,y-.81,z,w,h,d,c,0,q,shape))
  const head=suv?1.445:1.324
  for(const x of [-.431,.431]){
    item(x,head-.267,.211,.471,.503,.133,0x2a2b31,'trim',rot(.107))
    item(x,head,.239,.278,.212,.118,0x343338,'trim')
    item(x,head-.062,1.091,.258,.172,.12,0x303136,'trim')
  }
  item(0,head+.104,-.523,.251,.081,.043,0x171b23,'trim')
  item(0,1.017,-.929,1.65,.134,.45,0x26282a)
  item(-.43,1.021,-.51,.364,.36,.25,0x1b1b1d,'ring',rot(-.39))
  if(driver){
    const {skin,coat}=driver,start=inside.length
    item(-.43,head-.49,-.082,.4,.6,.25,coat,'tee',reverse)
    for(const [shape,color] of [['face',skin],['hairCrop',0x302725],['features',0x2b211f]])
      item(-.43,head,-.132,.168,.262,.21,color,shape,reverse)
    const limb=(from,to,w,c,shape,cap)=>{
      const a=link(to,from,w,c,0,shape)
      a.s.y+=cap*w
      inside.push(a)
      return a
    }
    for(const s of [-1,1]){
      const shoulder=vec(-.43+s*.185,head-.25-.81,-.086)
      const elbow=vec(-.43+s*.235,head-.43-.81,-.29)
      const hand=vec(-.43+s*.156,1.104-.81,-.5)
      limb(shoulder,elbow,.112,coat,'thigh',.706)
      const lower=limb(elbow,hand,.08,coat,'shin',.833)
      inside.push(part(hand.x,hand.y,hand.z-.05,.07,.18,.1,skin,0,lower.q.clone(),s<0?'handRight':'handLeft'))
    }
    for(let i=start;i<inside.length;i++)inside[i].rider=true
  }
  for(const a of inside){a.cabin=15000+serial;a.param=1}
  return inside
}
// Describe each body style once. The tables below contain indices into
// the same ordered set of panels, so every level can follow actual damage.
const paintSlot=-1,plateSlot=36
const styles=new Map()
function bodyStyle(kind) {
  const paint=paintSlot
  const pieces=[],trim=[],spokes=[],lights=[],steering=[],outline=[]
  const upgrades=[]
  const upgrade=(shape,distant)=>{
    const item=pieces.at(-1)
    item.shape=distant||item.shape
    upgrades.push({item,near:shape,far:item.shape})
  }
  function add(x,y,z,w,h,d,c,mat=0,q=ID,shape='box'){
    pieces.push(part(x,y,z,w,h,d,c,mat,q,shape))
  }
  function silhouette(...args){
    outline.push(pieces.length)
    add(...args)
  }
  function detail(...args){trim.push(part(...args))}
  function wheel(x,y,z,r){
    const start=pieces.length, detailStart=trim.length
    add(x,y,z,r*2,.24,r*2,RUBBER,M.TIRE,cross,'drum')
    upgrade('tyre','tyreFar')
    add(x,y,z,r*1.28,.25,r*1.28,STEEL,M.METAL,cross,'drum')
    const side=Math.sign(x)
    detail(x+side*.129,y,z,r*1.1,.015,r*1.1,DARK,M.METAL,cross,'drum')
    for(let i=0;i<5;i++){
      const angle=Math.PI*i/5
      const spoke=part(x+side*.14,y,z,.029,r*1.14,.057,0xbcc0c3,M.METAL,rot(angle))
      trim.push(spoke)
      spokes.push({spoke,angle})
    }
    detail(x+side*.157,y,z,r*.43,.05,r*.43,0xe3e1df,M.METAL,cross,'rod')
    const parts=pieces.slice(start).concat(trim.slice(detailStart))
    for(const a of parts)a.rolling=true
    if(z<(truck?-2:0))steering.push({x,z,parts,angle:0})
  }
  const truck=kind==='tanker'
  const half=truck?4.7:2.28
  const base=truck?1.57:.81
  if(truck) {
    silhouette(0,.84,0,2.1,.49,9.3,DARK)
    silhouette(0,1.9,-3.37,2.32,2.25,2.49,paint,M.METAL,ID,'trim')
    silhouette(0,2.32,-3.52,2.37,1.1,2.26,DARK,M.GLASS)
    add(0,2.32,-3.33,2.4,1.1,.12,paint,M.METAL)
    add(0,1.28,-4.64,1.35,.76,.06,DARK,M.LOUVER)
    silhouette(0,2.13,1.33,2.3,6.53,2.3,0xd1d3cb,M.METAL,lengthwise,'drum')
    for(let i=0;i<5;i++)add(0,2.13,-1.7+i*1.51,2.35,.085,2.35,STEEL,M.METAL,lengthwise,'drum')
    for(const s of [-1,1]){
      add(s*1.16,2.09,1.33,.048,.29,6.52,0xd84421)
      add(s*1.16,2.4,1.33,.04,.18,6.53,0xe68c2b)
      add(s*1.17,1.46,0,.09,.145,9.2,0xa5aaa0,M.METAL)
      for(const z of [-3.37,-.91,2.68,3.8])wheel(s*1.04,.52,z,.51)
      detail(s*1.11,1.26,3.1,.44,.17,2.46,RUBBER)
      detail(s*1.11,.94,4.24,.41,.8,.09,DARK)
      detail(s*1.11,2.37,-4.58,.11,1.07,.15,paint,M.METAL)
      detail(s*1.29,2.35,-4.16,.22,.52,.16,DARK)
      detail(s*1.01,1.25,1.42,.27,.25,5.84,0x899498,M.METAL)
      detail(s*.87,2.36,4.68,.072,1.69,.062,STEEL,M.METAL)
      detail(s*.73,2.36,4.68,.052,1.69,.062,STEEL,M.METAL)
      for(let i=0;i<7;i++)detail(s*.8,1.5+i*.25,4.687,.21,.045,.041,STEEL,M.METAL)
    }
    detail(0,.72,4.73,2.41,.2,.22,0xcfc8ba,M.METAL)
    detail(0,.71,4.85,2.36,.1,.036,0xe44c23,M.STRIPE)
    detail(0,.75,-4.66,2.44,.24,.25,STEEL,M.METAL)
    trim.at(-1).loose=true
    detail(0,3.07,-3.37,2.38,.14,2.52,paint,M.METAL,ID,'trim')
    trim.at(-1).loose=true
    add(0,2.1,4.61,.71,.71,.08,0xeb4923,0,rot(0,0,.785))
    add(0,2.23,4.66,.25,.25,.04,0xffcd46)
    add(0,3.34,.4,.7,.14,.7,DARK,0,ID,'drum')
  }else{
    const suv=kind==='suv',taxi=kind==='cab'
    const top=suv?1.747:1.591
    const edge=suv?.032:0,back=suv?1.94:1.732
    const bar=(a,b,r,c,mat=M.METAL,main=false)=>{
      const arm=link(a,b,r,c,mat,'box')
      ;(main?pieces:trim).push(arm)
    }
    const sign=(x,y,z,w,h,slot,c,q=ID)=>detail(x,y,z,w,h,.006,c,M.SIGN,q,'box',slot)
    add(0,.35,0,1.43,.2,4.22,0x15191c)
    silhouette(0,.699,0,2,.84,4.56,paint,M.CAB,ID,'trim')
    pieces.at(-1).coachwork=true
    upgrade(suv?'estate':'saloon',suv?'estateFar':'saloonFar')
    silhouette(0,(top+.924)*.5,(back-1.23)*.5,1.782,top-.88,back+1.23,0x15232c,M.GLASS,ID,'cabin')
    pieces.at(-1).param=2
    pieces.at(-1).cabin=true
    upgrade(suv?'wagonGlass':'windscreen',suv?'wagonGlassFar':'windscreenFar')
    silhouette(0,top+.011,suv?.568:.268,1.46,.064,suv?2.08:1.427,paint,M.CAB,ID,'trim')
    // Bumpers, the rear valance and detachable front lip wrap the short
    // chassis overhangs. Tapered corner lights follow the fenders.
    for(const dir of [-1,1]){
      add(0,.45+edge,dir*2.186,1.827,.224,.269,paint,M.CAB,ID,'trim')
      pieces.at(-1).loose=true
      detail(0,.334+edge,dir*2.201,1.743,.095,.266,RUBBER,M.PLAIN,ID,'trim')
      detail(0,.555+edge,dir*2.327,.53,.144,.012,0xf5c679)
      detail(0,.629+edge,dir*2.337,.506,.018,.018,0x303743)
      sign(0,.549+edge,dir*2.339,.446,.083,plateSlot,0x1d2631,dir===1?ID:reverse)
    }
    add(0,.733+edge,-2.272,1.055,.231,.088,DARK,M.LOUVER)
    detail(0,.855+edge,-2.308,1.088,.022,.028,STEEL,M.METAL)
    detail(0,.453+edge,-2.327,1.148,.109,.037,0x101419,M.LOUVER)
    for(let i=0;i<5;i++)detail(0,.653+edge+i*.039,-2.32,1.05-i*.019,.009,.012,0x67696a,M.METAL)
    detail(0,.757+edge,-2.34,.101,.091,.028,STEEL,M.METAL,rot(0,0,.785))
    detail(0,.856+edge,2.284,1.58,.039,.037,STEEL,M.METAL)
    detail(0,.71+edge,2.302,.59,.041,.046,0x303133,M.METAL)
    detail(0,.935+edge,2.047,1.49,.082,.48,paint,M.CAB,rot(.035),'trim')
    // The stamped hood breaks loose independently of the chassis.
    detail(0,.985+edge,-1.674,1.372,.166,1.05,paint,M.CAB,ID,'bonnet')
    trim.at(-1).loose=true
    for(const side of [-1,1]){
      const x=side*.891
      for(const z of [-1.4,1.45])wheel(side*.925,.38,z,.385)
      bar(vec(x,1.001+edge,-1.219),vec(side*.727,top,-.391),.076,paint,M.CAB,true)
      bar(vec(x,1.004+edge,back),vec(side*.738,top-.018,suv?1.6:.965),suv?.12:.145,paint,M.CAB,true)
      bar(vec(x,1,.249),vec(side*.768,top-.017,.218),.095,RUBBER,M.PLAIN,true)
      bar(vec(x,1.01+edge,-1.162),vec(x,1.062+edge,back-.08),.035,0x888a89)
      bar(vec(side*.753,top-.037,-.409),vec(side*.753,top-.03,suv?1.662:.98),.052,STEEL)
      bar(vec(side*.776,top-.05,-.401),vec(side*.776,top-.049,suv?1.653:.97),.049,RUBBER,M.PLAIN)
      if(suv){
        bar(vec(x,1.013,1.27),vec(side*.758,top,1.21),.085,RUBBER,M.PLAIN)
        detail(side*.598,1.842,.55,.051,.056,1.89,STEEL,M.METAL,ID,'trim')
        for(const z of [-.29,1.29])detail(side*.598,1.786,z,.075,.106,.161,RUBBER)
      }
      // Door gaps, indicator repeaters, mirrors and the brightwork below
      // the glass all have separate highlights in a street-level view.
      for(const z of [-.024,.94]){
        detail(side*.976,.914+edge,z,.035,.057,.237,0x2a2926,0,ID,'trim')
        detail(side*.994,.922+edge,z,.044,.038,.202,STEEL,M.METAL,ID,'trim')
      }
      for(const z of [-.931,.257,.967])detail(side*.968,.686+edge,z,.009,.61,.013,0x2a2926)
      detail(side*.958,.385+edge,.024,.069,.074,2.022,DARK,M.METAL,ID,'trim')
      detail(side*.987,.427+edge,.024,.016,.027,1.963,STEEL,M.METAL)
      detail(side*.928,1.116+edge,-.953,.259,.07,.111,RUBBER,M.PLAIN)
      add(side*1.029,1.149+edge,-.923,.231,.122,.186,paint,M.CAB,ID,'trim')
      detail(side*1.042,1.148+edge,-.835,.178,.099,.018,0x223342,M.GLASS)
      detail(side*1.122,1.13+edge,-.977,.048,.022,.059,0xffdcb7,M.GLOW)
      detail(side*.683,.332+edge,2.298,.122,.14,.123,STEEL,M.METAL,lengthwise,'drum')
      detail(side*.683,.332+edge,2.367,.094,.009,.094,0x101218,M.PLAIN,lengthwise,'drum')
      detail(side*.725,.478+edge,-2.309,.246,.089,.056,RUBBER,M.LOUVER)
      detail(side*.719,.487+edge,-2.341,.165,.027,.02,0xffe6be,M.GLOW)
      add(side*.705,.752+edge,-2.244,.415,.164,.127,0x202935,M.GLASS,rot(0,-side*.168))
      detail(side*.738,.822+edge,-2.308,.337,.027,.038,0xd4ecff,M.GLOW,rot(0,-side*.168))
      for(const dx of [.589,.719])detail(side*dx,.758+edge,-2.318,.088,.045,.088,0xd3e3ed,M.GLOW,lengthwise,'drum')
      detail(side*.895,.761+edge,-2.232,.057,.075,.105,0xff9348,M.GLOW)
      add(side*.709,.809+edge,2.26,.452,.171,.105,0x671015,M.PLAIN,rot(0,side*.19))
      detail(side*.686,.779+edge,2.317,.39,.026,.018,0xe54432,M.GLOW)
      detail(side*.936,.8+edge,2.121,.056,.091,.227,0x8e1215)
      detail(side*.738,.478+edge,2.323,.167,.044,.019,0x881e19)
      const bladeStart=vec(side*.378+.21,1.094+edge,-1.156)
      bar(bladeStart,bladeStart.clone().add(vec(-.602,.038,.052)),.019,0x192028,M.PLAIN)
      bar(bladeStart.clone().add(vec(-.29,.019,.026)),vec(side*.378+.157,1.07+edge,-1.207),.013,0x292d33,M.PLAIN)
      if(taxi){
        detail(side*.981,.751,.027,.028,.093,1.847,0x1b1916,M.STRIPE)
        sign(side*.998,.615,-.37,.622,.14,34,0x161b1f,rot(0,side*Math.PI/2))
      }
    }
    if(taxi){
      add(0,top+.095,.174,.954,.114,.376,0x202326)
      silhouette(0,top+.235,.174,.838,.193,.318,0xffc34a,M.GLOW,ID,'trim')
      for(const signZ of [-1,1])sign(0,top+.232,.174+.164*signZ,.564,.132,34,0x161b1f,signZ>0?ID:reverse)
    }
    detail(0,top+.03,suv?1.564:.889,.119,.122,.25,0x262b32,M.PLAIN,rot(.22),'trim')
  }
  for(const s of [-1,1]){
    if(truck)add(s*.92,1.04,-half,.46,.12,.08,0xfff0c2,M.GLOW)
    else add(s*.674,kind==='suv'?.795:.763,-2.305,.294,.046,.048,0xfff3d9,M.GLOW,rot(0,-s*.168))
    const light=part(s*.69,truck?1.18:kind==='suv'?.874:.842,half+.04,.381,truck?.109:.053,.05,0xca2a19,M.GLOW)
    pieces.push(light)
    lights.push(light)
  }
  if(truck)add(0,1.07,half,.52,.15,.09,0xefdfc8)
  const full=[...pieces,...trim]
  for(const piece of full)piece.p.y-=base
  // Separate sprung mass, cabin and low axle contacts give cars a low centre
  // of gravity. Wheels touch the road while the bumpers can clear kerbs.
  const hull=(y,z,w,h,d,weight,x=0)=>({p:vec(x,y-base,z),s:vec(w,h,d),q:ID,weight})
  // Two rails retain the unstruck corner after an offset crash. The
  // axle shapes remain independent, with the original total mass.
  const hulls=truck?[
    hull(.9,0,1.135,.71,9.38,14.5,-.5675),hull(.9,0,1.135,.71,9.38,14.5,.5675),
    hull(2.09,-3.39,2.36,1.92,2.55,13),
    hull(2.18,1.33,2.27,2.11,6.51,48),hull(.34,-3.37,2.3,.68,.85,4),hull(.34,3.21,2.3,.68,1.89,6)
  ]:[
    hull(.644,0,.995,.725,4.62,32,-.4975),hull(.644,0,.995,.725,4.62,32,.4975),
    hull(1.34,.32,1.79,kind==='suv'?.86:.73,kind==='suv'?2.97:2.55,20),
    hull(.243,-1.4,2.06,.486,.62,8),hull(.243,1.45,2.06,.486,.62,8)
  ]
  hulls[2].cabinHull=true
  hulls.at(-2).axle=hulls.at(-1).axle=true
  const index=a=>full.indexOf(a)
  // Keep the roof line, tinted glass and paint even across the water.
  // The next band restores the tyres, lights and visible tanker stripes.
  const road=outline.slice()
  for(let i=0;i<pieces.length;i++){
    const a=pieces[i]
    if(outline.includes(i))continue
    if(a.mat===M.TIRE||a.mat===M.GLOW||truck&&a.color===0xd84421)road.push(i)
  }
  const style={pieces,trim,hulls,outline,road,
    steering:steering.map(({x,z,parts})=>({
      x,z,indices:parts.map(index),core:parts.filter(a=>pieces.includes(a)).map(index)
    })),
    spokes:spokes.map(({spoke,angle})=>({i:index(spoke),angle})),
    lights:lights.map(index),upgrades:upgrades.map(({item,near,far})=>({i:index(item),near,far})),
    s:truck?vec(2.4,3.14,9.4):vec(2,1.62,4.56)}
  styles.set(kind,style)
  return style
}

function panel(a,paint,serial){
  const piece={...a,p:a.p.clone(),s:a.s.clone()}
  if(a.color===paintSlot)piece.color=paint
  if(a.cabin)piece.cabin=15000+serial
  if(a.mat===M.SIGN&&a.param===plateSlot)piece.param+=serial%12
  return piece
}

// Most cars never reach the camera. Keep their live shells, lights, axles
// and collision rails private, and fit the fine trim when first seen or
// hit. A crash can happen at any distance, before the first visible frame.
class StreetCar {
  constructor(paint,kind,serial,occupied){
    const style=styles.get(kind)||bodyStyle(kind)
    this.kind=kind
    this.paint=paint
    this.modelId=serial
    this.occupied=occupied
    // Promote this record to a pedestrian only after a clear exit. No
    // separate rigid bodies, navigation or crowd scans for seated drivers.
    this.driver=occupied?{driverId:serial,occupation:'civilian',state:'seated',
      skin:[0x9a7462,0xcfa892,0x7d5a49,0xb08a74][serial%4],
      coat:[0x263e59,0x886758,0x647387,0x394147,0x655e61][serial%5]}:null
    this.s=style.s.clone()
    const pieces=style.pieces.map(a=>panel(a,paint,serial))
    this.parts=this.bodyParts=pieces
    this.outline=style.outline.map(i=>pieces[i])
    this.roadParts=style.road.map(i=>pieces[i])
    this.hulls=style.hulls.map(a=>({...a,p:a.p.clone(),s:a.s.clone()}))
    this.lights=style.lights.map(i=>pieces[i])
    this.upgrades=style.upgrades.map(({i,near,far})=>({item:pieces[i],near,far}))
    this.steering=style.steering.map(({x,z,core})=>({x,z,angle:0,parts:core.map(i=>pieces[i])}))
    this.angle=this.damage=0
    this.spokes=[]
    this.trimParts=this.inside=null
    // List everything that traffic writes later in one fixed order. With one
    // common layout the driving loop reads a car without any lookups.
    this.p=this.q=this.v=this.peers=this.bridge=null
    this.axis=this.sign=this.street=this.serial=this.slot=0
    this.speed=this.velocity=this.accel=this.along=this.ramp=0
    this.panicUntil=this.impactStopUntil=0
    this.turn=this.planned=this.queueContact=null
    this.span=this.deck=this.active=this.sliced=false
    this.outside=this.bystander=this.detailed=this.braking=undefined
    this.quay=null
    this.quayLane=this.quayIndex=this.course=0
    this.rate=1
    this.body=this.collider=this.colliders=null
    this.mass=this.bound=this.seen=0
    this.parked=false
    this.needed=this.solidAt=-1
  }
  get cabin(){
    if(this.kind==='tanker')return undefined
    return this.inside??=cabin(this.modelId,this.kind==='suv',this.occupied?this.driver:null)
  }
  get full(){
    if(this.trimParts)return this.trimParts
    const style=styles.get(this.kind)
    const full=this.bodyParts.concat(style.trim.map(a=>panel(a,this.paint,this.modelId)))
    for(const {i,angle} of style.spokes){
      // Only spokes animate their own quaternion in place.
      const q=full[i].q=full[i].q.clone()
      this.spokes.push({q,angle})
    }
    for(let i=0;i<this.steering.length;i++){
      const wheel=this.steering[i]
      wheel.parts=style.steering[i].indices.map(j=>full[j])
      wheel.joints=null
    }
    // The first close view or collision may find an axle already turned.
    // Fit its trim to the current lock without advancing the simulation.
    if(this.steering.some(w=>w.angle))steerWheels({steering:this.steering,detailed:true},0)
    return this.trimParts=full
  }
  set full(parts){this.trimParts=parts}
  releaseTrim(){
    // A broad release band avoids refitting the same car at a junction.
    // Keep every edited model, including a detached hood, indefinitely.
    const style=styles.get(this.kind)
    if(this.trimParts.length!==style.pieces.length+style.trim.length)return
    this.trimParts=this.inside=null
    this.spokes.length=0
    for(let i=0;i<this.steering.length;i++){
      const wheel=this.steering[i]
      wheel.parts.length=style.steering[i].core.length
      if(wheel.joints)wheel.joints.length=wheel.parts.length
    }
  }
}

// Cars start midway between intersections. The second lane also has parked
// vehicles, so a clear target remains even when traffic is moving.
export function traffic(city) {
  const rng=seeded(1091), cars=[]
  // Generate the central district first so adding outlying streets preserves
  // its seeded vehicles. Add another moving car per new pair of blocks.
  const core=Math.min(SIDE,3), roads=[]
  for(let ring=core;ring<=SIDE;ring++)for(let axis=0;axis<2;axis++){
    for(let i=-ring;i<=ring;i++)if(ring===core||Math.abs(i)===ring)roads.push({axis,i})
  }
  const extra=[]
  for(const {axis,i} of roads)for(const sign of [-1,1]) {
    const speed=8+rng()*4
    const peers=[]
    const spawn=(moving,block)=>{
      const n=cars.length
      const kind=n%13===5?'tanker':n%5===3?'cab':n%3===0?'suv':'car'
      const paint=kind==='tanker'?0xc7482d:kind==='cab'?0xffb31b:seededChoice(rng,PAINT)
      const model=new StreetCar(paint,kind,n,moving)
      if(!moving)block=Math.floor(rng()*core*2)-core
      const along=PITCH*(block+.5)+rng()*16-8
      const lane=i*PITCH+sign*(axis?1:-1)*(moving?laneOffset:5.48)
      const p=axis?vec(along,model.s.y/2+.035,lane):vec(lane,model.s.y/2+.035,along)
      const q=rot(0,(axis?-Math.PI/2:Math.PI)+(sign<0?Math.PI:0))
      const street=axis*streetCount+SIDE+i
      const car=Object.assign(model,{p,q,axis,sign,street,serial:n,speed:moving?speed:0,velocity:moving?speed:0,vehicle:true,peers})
      cars.push(car)
      if(moving)peers.push(car)
    }
    for(let k=0;k<core;k++)spawn(true,2*k-core)
    spawn(false)
    extra.push(spawn)
  }
  for(const spawn of extra)for(let k=core;k<SIDE;k++)spawn(true,k)
  const bridge=city?.expanded&&city.bridges?.find(b=>b.k===0)
  if(bridge)for(const car of cars)car.bridge=bridge
  const spawn=(axis,i,along,sign,speed,compact=false)=>{
    const n=cars.length
    const kind=!compact&&n%23===8?'tanker':n%4===0?'cab':n%3===0?'suv':'car'
    const model=new StreetCar(kind==='cab'?0xffba24:seededChoice(rng,PAINT),kind,n,!!speed)
    const lane=i*PITCH+sign*(axis?1:-1)*(speed?laneOffset:5.48)
    const p=axis?vec(along,0,lane):vec(lane,0,along)
    p.y=model.s.y*.5+.035+(along> -462&&along< -236?.12:0)
    const q=rot(0,(axis?-Math.PI/2:Math.PI)+(sign<0?Math.PI:0))
    const car=Object.assign(model,{p,q,axis,sign,street:streetAt(axis,i),serial:n,speed,velocity:speed,vehicle:true,peers:[],bridge})
    cars.push(car)
    return car
  }
  if(city?.expanded){
    for(let axis=0;axis<2;axis++){
      const from=axis?northGrid.top:northGrid.left,to=axis?northGrid.bottom:northGrid.right
      const lo=axis?northGrid.left:northGrid.top,hi=axis?northGrid.right:northGrid.bottom
      for(let i=from;i<=to;i++)for(const sign of [-1,1]){
        for(let j=lo+Number(sign>0);j<hi;j+=2)spawn(axis,i,(j+.44+.12*rng())*PITCH,sign,8.5+3*rng())
        spawn(axis,i,(lo+.39+Math.floor(rng()*(hi-lo)))*PITCH,sign,0)
      }
    }
  }
  fillStreets(city,cars,spawn)
  if(bridge)fillBridge(spawn)
  for(const car of cars){
    if(!car.speed)continue
    const pos=(car.axis?car.p.x:car.p.z)*car.sign
    const crossing=nextJunction(car,pos)
    const room=crossing-pos-11.35-car.s.z*.5
    const line=crossing*car.sign
    const phase=car.axis?light(0,1,line,car.p.z):light(0,0,car.p.x,line)
    if(!phase&&room>=0)car.velocity=Math.min(car.velocity,Math.sqrt((car.kind==='tanker'?7.8:10.4)*room))
    if(bridge&&!car.axis&&Math.abs(car.p.x-PITCH)<3){
      car.outside??=car.serial%2===0
      if(bridgeLane(car))car.velocity=Math.min(car.velocity,car.speed*spanPace)
    }
  }
  if(city?.expanded)sideTraffic(city,cars,spawn)
  return cars
}

// In a collision with a light object most energy goes into that object.
// A direct hit against the tank is more serious than a crumpled fender.
export function crashSeverity(car,p,speed,energy){
  const tanker=car.kind==='tanker'
  const share=Math.min(1,2*energy/(car.mass*speed*speed))
  const severity=energy*share/(car.mass*(tanker?99:139))
  if(severity<.045)return severity
  const at=p.clone().sub(car.p).applyQuaternion(car.q.clone().invert())
  const fuel=tanker
    ? Math.abs(at.z-1.33)<3.34&&Math.abs(at.y-.61)<1.17
    : Math.abs(at.z-1.04)<.8&&Math.abs(at.y+.23)<.36
  return severity*(fuel?1.38:1)
}

// The coachwork is one instanced mesh. Its usual centreline compression
// is already in the part transform. Pack the four corner differences into
// one exactly representable 24-bit integer for the vertex and shadow passes.
function bendCorners(panel,sign,span,depth,patch,distance){
  const bends=panel.bends??=[0,0,0,0]
  const start=sign<0?0:2
  for(let i=0;i<2;i++){
    const side=distance(panel.p.x+(i?.39:-.39)*panel.s.x)
    bends[start+i]=bends[start+i]*(1-depth*side)-sign*span*depth*(side-patch)
  }
  panel.param=0
  for(let i=0;i<4;i++)panel.param|=clamp(Math.round(bends[i]*32)+32,0,63)<<(6*i)
}

// Compress around a finite contact patch, with independent falloff across
// the vehicle. The main chassis rails shrink without losing their mass.
export function crumple(car,where,normal,amount) {
  const inverse=car.q.clone().invert()
  const at=where.clone().sub(car.p).applyQuaternion(inverse)
  const n=normal.clone().applyQuaternion(inverse)
  let axis='x'
  if(Math.abs(n.y)>Math.abs(n.x))axis='y'
  if(Math.abs(n.z)>Math.abs(n[axis]))axis='z'
  const sign=Math.sign(at[axis])||-Math.sign(n[axis])||1
  const reach=car.s[axis]*.5
  const depth=clamp(amount*.77,.04,.68)
  const side=axis==='x'?'z':'x',up=axis==='y'?'z':'y'
  const spread=car.s[side]*.5
  const radius=spread*(1.17-.42*clamp(Math.abs(at[side])/spread,0,1))
  const distance=x=>Math.exp(-(((x-at[side])/radius)**2))
  const cabin=car.hulls.find(a=>a.cabinHull)
  let localDamage=1
  if(cabin){
    const d=vec()
    for(const k of ['x','y','z'])d[k]=Math.max(0,Math.abs(at[k]-cabin.p[k])-cabin.s[k]*.5)
    localDamage=Math.exp(-d.lengthSq()/.24)
    car.cabinDamage=(car.cabinDamage||0)+amount*localDamage
    car.cabinObscured=car.cabinDamage>=.52
  }
  const localAxis=vec()
  localAxis[axis]=1
  for(const a of [...car.hulls,...car.full,...(car.cabin||[])]) {
    const longitudinal=sign*a.p[axis]/reach
    const basis=localAxis.clone().applyQuaternion(a.q.clone().invert())
    const component=Math.abs(basis.x)>.7?'x':Math.abs(basis.y)>.7?'y':'z'
    const half=a.s[component]*.5
    const patch=distance(a.p[side])
    const vertical=Math.exp(-((at[up]-a.p[up])**2)/(car.s[up]*.6)**2)
    const interior=a.cabin||a.cabinHull
    const weight=patch*(.46+.54*vertical)*(interior?localDamage:1)
    if(a.coachwork&&axis==='z'){
      const span=Math.max(0,sign*a.p.z+half-reach*.29)
      bendCorners(a,sign,span,depth*(.46+.54*vertical),patch,distance)
    }
    const crush=x=>x-sign*Math.max(0,sign*x-reach*.29)*depth*weight
    const low=crush(a.p[axis]-half), high=crush(a.p[axis]+half)
    a.p[axis]=(low+high)*.5
    a.s[component]=Math.max(.009,high-low)
    if(interior){
      if(car.cabinObscured&&a.mat===M.GLASS){a.mat=M.PLAIN;a.color=0x20232b}
      // The fraction of the glass finish tells the shader how far cracks reach.
      else if(a.mat===M.GLASS)a.param=2+Math.min(.95,car.cabinDamage*1.8)
      continue
    }
    if(a.weight || longitudinal<.46)continue
    if(weight*depth>.06&&(a.mat===M.GLASS || a.mat===M.GLOW)){
      a.color=0x20232b
      a.mat=M.PLAIN
    }
    // The complete rim and the spokes share the tyre's axle. An individual
    // body-panel twist would detach each spoke from its rotation binding.
    if(axis==='z'&&!a.rolling){
      const offset=depth*longitudinal*weight
      const left=distance(a.p.x-a.s.x*.5),right=distance(a.p.x+a.s.x*.5)
      const twist=clamp(sign*depth*reach*(longitudinal-.29)*(right-left)/Math.max(.6,a.s.x),-.48,.48)
      a.p.y+=offset*(a.p.y>-.1?.16:-.12)
      a.q=rot(sign*offset*.24,twist).multiply(a.q)
    }
  }
  car.damage=Math.min(1,car.damage+amount)
}

// The hood, roof panel and bumpers become their own rigid bodies. Return
// local parts so Arena can give each its precise velocity at detachment.
export function detachPanels(car) {
  const parts=car.full.filter(a=>a.loose)
  const detailed=car.parts===car.full
  car.full=car.full.filter(a=>!a.loose)
  car.bodyParts=car.bodyParts.filter(a=>!a.loose)
  car.parts=detailed?car.full:car.bodyParts
  return parts
}
