import { vec, rot, part, ID, MAT as M, seeded, seededChoice, link, PITCH, SIDE, clamp, UP } from './common.js'
import {streetCount,streetsTotal,streetAt,laneOffset,laneIndex,planTurn,clearTurn,travelLane,
  crossingRoom,nextJunction,bridgeClearance,bridgeLane,bridgeSpeed,spanPace,roadCutouts,axleLost,breakingDeck} from './road-course.js'
import {fillStreets,fillBridge} from './street-population.js'
import {sideTraffic,sideDriving} from './quay-traffic.js'
import {northGrid} from './world.js'
import {playerRoom} from './player-traffic.js'

const STEEL=0x9c9d9a, RUBBER=0x15181e, DARK=0x272f39
const PAINT=[0xebe4da,0xbfbfc1,0x444955,0x41586e,0x873230,0xcacccd,0x1b2537,0x414446,0x282f2e,0x245572]
const cross=rot(0,0,Math.PI*.5)
const lengthwise=rot(Math.PI*.5)
const clearance=.18
// Include both lane centres and the widest truck, plus a small rounding margin.
const laneReach=laneOffset+1.2+clearance+.02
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
    item(-.43,head-.326,-.053,.404,.431,.229,coat,'coat',reverse)
    item(-.43,head-.13,-.083,.116,.136,.111,skin,'rod')
    item(-.43,head,-.132,.194,.245,.21,skin,'face',reverse)
    item(-.43,head+.074,-.117,.203,.146,.221,0x302725,'hair',reverse)
    item(-.43,head-.019,-.236,.038,.057,.049,skin,'rock')
    for(const s of [-1,1]){
      item(-.43+s*.037,head+.001,-.234,.025,.013,.012,0x191c20)
      const shoulder=vec(-.43+s*.19,head-.219-.81,-.078)
      const elbow=vec(-.43+s*.235,head-.371-.81,-.259)
      const hand=vec(-.43+s*.156,1.104-.81,-.527)
      inside.push(link(shoulder,elbow,.113,coat),link(elbow,hand,.091,coat))
      item(hand.x,hand.y+.81,hand.z,.082,.097,.097,skin,'rock')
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
      skin:[0xb97954,0xe1b691,0x935e46,0xca9378][serial%4],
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

const colors=[0xff3f18,0xffbc22,0x3cee89]

export function signalPhase(time,axis,x=0,z=0) {
  // One clock per junction, shared by both approaches, every signal head
  // and pedestrians. The green wave advances one block at avenue speed.
  const col=Math.round(x/PITCH),row=Math.round(z/PITCH)
  // Give the southern bridge approach the offset of its incoming wave.
  // A second queue arrives here from the waterfront turn lanes.
  const offset=col*5.25-row*4.91+(col===1&&row===-SIDE?6.1:0)
  return ((time+offset+axis*11)%22+22)%22
}

export function light(time,axis,x,z) {
  const phase=signalPhase(time,axis,x,z)
  return phase<8 ? 2 : phase<9.5 ? 1 : 0
}

export function updateSignals(lamps,time) {
  for(const lamp of lamps) {
    const axis=Math.abs(1-2*lamp.q.y*lamp.q.y)>.5 ? 1:0
    const state=lamp.active?-1:light(time,axis,lamp.p.x,lamp.p.z)
    if(lamp.state===state)continue
    lamp.state=state
    for(const disc of lamp.parts)if(disc.signal||disc.shape==='rod'&&disc.s.x===.26) {
      disc.color=disc.param===state?colors[state]:0x202327
      disc.mat=disc.param===state?M.GLOW:M.PLAIN
    }
  }
}

export function updateCar(car,eye,dt,physics) {
  // Keep the contours on both meshes, switching trim and tessellation
  // only after the viewer has crossed the whole hysteresis band.
  const radius=car.detailed===false?38:42
  const distance=car.p.distanceToSquared(eye)
  const close=distance<radius*radius
  const changed=close!==car.detailed
  if(changed){
    for(const entry of car.upgrades)entry.item.shape=close?entry.near:entry.far
    car.detailed=close
  }
  car.parts=close?car.full:car.bodyParts
  if(car.trimParts&&distance>95*95&&!car.damage&&!car.active&&!car.wrecked)car.releaseTrim()
  if(car.wrecked || !car.body || car.resting)return
  if(car.active) {
    // A car that was picked up or hit keeps its spinning wheels. Tire scrub
    // bleeds sideways motion only while upright and in contact with the road.
    const v=car.body.linvel()
    const tire=!car.body.isSleeping()&&physics?.wheelSupport(car)
    if(tire&&tire.normal.dot(v)<.95){
      const forward=vec(0,0,-1).applyQuaternion(car.q)
      const side=vec().crossVectors(forward,tire.normal).normalize()
      forward.crossVectors(tire.normal,side)
      car.velocity=forward.dot(v)
      // Contact impulses cover the last solver substep. Scale scrub
      // down when the chassis unloads over the crest of a terrace.
      const grip=dt*5.2*clamp(tire.load/(car.mass*dt*1.65),0,1)
      const slip=clamp(side.dot(v),-grip,grip)
      const drag=clamp(car.velocity,-grip*.047,grip*.047)
      if(Math.abs(slip)+Math.abs(drag)>.002){
        car.body.applyImpulse(side.multiplyScalar(-slip*car.mass).addScaledVector(forward,-drag*car.mass),true)
      }
    }else car.velocity*=Math.exp(-dt*.75)
  }
  if(car.speed) {
    const braking=car.active || car.accel<-.3 || car.velocity<.28
    if(braking!==car.braking){
      for(const light of car.lights)if(light.mat===M.GLOW)light.color=braking?0xff4924:0xcb2812
      car.braking=braking
    }
  }
  if(Math.abs(car.velocity)>=.02){
    car.angle=(car.angle-dt*car.velocity/(car.kind==='tanker'?.51:.385))%(Math.PI*2)
  }else if(!changed)return
  // Only pose visible spokes, but keep their phase across detail changes.
  if(!close){
    if(car.turn||car.steering.some(w=>w.angle))steerWheels(car,dt)
    return
  }
  for(const spoke of car.spokes){
    const t=(car.angle+spoke.angle)*.5
    spoke.q.set(Math.sin(t),0,0,Math.cos(t))
  }
  steerWheels(car,dt)
}

// Keep the rim, tyre and rotating spokes together on a curved street.
// The inner wheel runs the tighter circle. Allocate joint offsets lazily
// for cars that actually turn in a close view.
const steer=rot()
function steerWheels(car,dt){
  const bend=car.turn
  for(const wheel of car.steering){
    let target=0
    if(bend?.travel){
      const sign=bend.left?1:-1
      const radius=bend.radius+sign*wheel.x
      target=sign*Math.atan2(car.kind==='tanker'?6.61:2.85,radius)
    }
    if(!target&&!wheel.angle)continue
    // A car released from a turn retains its steering lock. Keep applying
    // that angle to the rotating spokes without resetting a bent axle.
    if(!car.active)wheel.angle+=clamp(target-wheel.angle,-1.84*dt,1.84*dt)
    if(!wheel.joints)wheel.joints=wheel.parts.map(a=>{
      if(a.q===cross)a.q=cross.clone()
      return {a,offset:a.p.x-wheel.x}
    })
    steer.setFromAxisAngle(UP,wheel.angle)
    const cos=Math.cos(wheel.angle),sin=Math.sin(wheel.angle)
    for(const {a,offset} of wheel.joints){
      if(!car.active){
        a.p.x=wheel.x+offset*cos
        a.p.z=wheel.z-offset*sin
      }
      if(a.shape==='box'){
        if(car.detailed)a.q.premultiply(steer)
      }
      else a.q.multiplyQuaternions(steer,cross)
    }
  }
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

// Straights have fixed centres, so each driver only considers obstacles on
// its own road. Index a wide wreck in every street its rotated bounds touch.
export class TrafficGrid {
  constructor(release){
    this.release=release
    this.streets=Array.from({length:streetsTotal},()=>[])
    this.fixedCount=new Uint16Array(streetsTotal)
    this.lanes=Array.from({length:streetsTotal*2},()=>[])
    this.inBox=new Uint8Array(streetsTotal*streetCount)
    this.claims=new Map()
  }
  update(active,held,units,ruins,cars,hitBins,craters) {
    const cuts=roadCutouts(craters)
    const changed=this.cutouts!==cuts
    for(let i=0;i<streetsTotal;i++)this.streets[i].length=changed?0:this.fixedCount[i]
    if(changed){
      for(const cut of cuts)this.push(cut)
      for(let i=0;i<streetsTotal;i++)this.fixedCount[i]=this.streets[i].length
    }
    for(const lane of this.lanes)lane.length=0
    this.claims.clear()
    this.inBox.fill(0)
    this.hitBins=hitBins
    this.cutouts=cuts
    this.craters=craters
    if(cars)for(const car of cars){
      if(car.active)continue
      if(changed&&cuts.length){
        // Check parked cars too. They never enter drive(), and a crater
        // can take out one axle while the body center remains supported.
        if(this.release&&car.body&&axleLost(craters,car)){
          this.release(car)
          continue
        }
        // A new detour is safe only while there is still room to stop
        // before the junction. Leave passing and committed traffic alone.
        const along=car.axis?car.p.x:car.p.z
        if(!car.turn?.committed&&car.planned!=null&&car.planned-along*car.sign>11.35+car.s.z*.5){
          car.turn=null
          car.planned=null
        }
      }
      if(!car.speed||car.quay)continue
      car.peers=this.lanes[laneIndex(car.street,car.sign)]
      car.peers.push(car)
      if(car.turn?.committed)this.claims.set(car.turn.junction,car)
      else{
        // A tanker or a stopped queue may still occupy the junction
        // after the signal changes. Cross traffic waits for the tail.
        const along=car.axis?car.p.x:car.p.z
        const i=Math.round(along/PITCH)
        const d=(along-i*PITCH)*car.sign
        const half=car.s.z*.5
        if(d> -11.08-half&&d<4+half&&(car.axis||Math.abs(i)<=SIDE||i<=northGrid.bottom)){
          const other=streetAt(1-car.axis,i)
          const junction=car.axis?car.street*streetCount+other:other*streetCount+car.street
          this.inBox[junction]|=1<<car.axis
        }
      }
    }
    roadHazards(active,held,this)
    if(units)roadHazards(units,held,this)
    // The base footprint stays fixed while rubble settles higher. Include
    // it in the same lane and stopping distance queries as other wrecks.
    if(ruins)for(const pile of ruins){
      if(pile.elevated)continue
      const {p,s}=pile
      this.push(pile.roadFootprint??={p,rx:s.x*.5,rz:s.z*.5,bottom:p.y})
    }
  }
  push(hazard) {
    const {p,rx,rz}=hazard
    // drive() still checks the exact width and height of each car.
    const across=p.z< -230&&p.z> -472?6.6:laneReach
    const left=Math.max(-SIDE,Math.ceil((p.x-rx-across)/PITCH))
    const right=Math.min(SIDE,Math.floor((p.x+rx+across)/PITCH))
    for(let i=left;i<=right;i++)this.streets[i+SIDE].push(hazard)
    const reach=Math.abs(p.x)>230?6.6:laneReach
    const north=Math.max(-SIDE,Math.ceil((p.z-rz-reach)/PITCH))
    const south=Math.min(SIDE,Math.floor((p.z+rz+reach)/PITCH))
    for(let i=north;i<=south;i++)this.streets[streetCount+i+SIDE].push(hazard)
    if(p.z-rz-laneReach<=northGrid.bottom*PITCH){
      const lo=Math.max(northGrid.top,Math.ceil((p.z-rz-laneReach)/PITCH))
      const hi=Math.min(northGrid.bottom,Math.floor((p.z+rz+laneReach)/PITCH))
      for(let i=lo;i<=hi;i++)this.streets[streetAt(1,i)].push(hazard)
    }
  }
}

// Reuse the projected footprint until a sleeping body starts moving again.
// Ignore anything high enough for traffic to pass beneath.
export function roadHazards(active,held,hazards=[]) {
  for(const a of active){
    if(a===held||!a.body||a.mass<.03)continue
    const footprint=a.footprint??={p:a.p,rx:0,rz:0,bottom:0,visible:false,resting:false}
    if(!a.resting || !footprint.resting){
      footprint.resting=a.resting
      footprint.visible=false
      const {x,y,z,w}=a.q, s=a.s
      if(a.p.y>3.1+(s.x+s.y+s.z)*.5)continue
      const h=Math.abs(x*y+z*w)*s.x+Math.abs(.5-x*x-z*z)*s.y+Math.abs(y*z-x*w)*s.z
      if(a.p.y-h>3.14 || a.p.y+h<.2)continue
      footprint.rx=Math.abs(.5-y*y-z*z)*s.x+Math.abs(x*y-z*w)*s.y+Math.abs(x*z+y*w)*s.z
      footprint.rz=Math.abs(x*z-y*w)*s.x+Math.abs(y*z+x*w)*s.y+Math.abs(.5-x*x-y*y)*s.z
      footprint.bottom=a.p.y-h
      footprint.visible=true
    }
    if(footprint.visible)hazards.push(footprint)
  }
  return hazards
}

// Approach lights and queues using stopping distance. A newly arrived wreck
// can demand more deceleration than the tires can deliver. In that case the
// car becomes a dynamic body before contact, carrying its actual momentum.
function obstruction(car,hazards,fx,fz){
  const half=car.s.z*.5,x=Math.abs(fx),z=Math.abs(fz)
  let obstacle=Infinity
  for(const h of hazards) {
    if(h.bottom>car.s.y)continue
    const dx=h.p.x-car.p.x,dz=h.p.z-car.p.z
    if(Math.abs(dz*fx-dx*fz)>car.s.x*.5+z*h.rx+x*h.rz+clearance)continue
    const along=dx*fx+dz*fz
    let length=x*h.rx+z*h.rz
    if(h.radius){
      // The rear bumper may overhang a fresh cut while both axles
      // remain supported. Let a car heading away finish clearing it.
      if(along<0)continue
      const side=Math.max(0,Math.abs(dz*fx-dx*fz)-car.s.x*.5-clearance)
      if(side>=h.radius)continue
      length=Math.sqrt(h.radius*h.radius-side*side)
    }
    if(along+length<-half)continue
    obstacle=Math.min(obstacle,along-half-length)
  }
  return obstacle
}

export function drive(car,dt,time,hazards=[],grid) {
  if(breakingDeck(car,dt))return true
  if(car.quay)return sideDriving(car,dt,time,hazards,grid)
  if((grid?.fixedCount?.[car.street]||car.turn&&grid?.fixedCount?.[car.turn.street])&&axleLost(grid.craters,car))return true
  const key=car.axis?'x':'z', side=car.axis?'z':'x'
  const pos=car.p[key]*car.sign
  const half=car.s.z*.5, truck=car.kind==='tanker'
  const braking=truck?3.9:5.2, emergency=truck?6.7:8.8
  const v=car.velocity
  const distanceToGap=bridgeClearance(car)
  if(distanceToGap<0)return true
  const crossing=nextJunction(car,pos)
  let turn=planTurn(car,pos,side,crossing,grid)
  const gap=crossing-pos-11.35-half
  if(turn?.optional&&!turn.committed&&gap<1.6&&v<.3){
    // A missed green should never trap an entire lane. After a full
    // cycle a driver may continue straight and choose a later turn.
    turn.waitingSince??=time
    if(time-turn.waitingSince>22)car.turn=turn=null
  }
  const fx=turn?.travel?-2*car.q.y*car.q.w:car.axis?car.sign:0
  const fz=turn?.travel?2*car.q.y*car.q.y-1:car.axis?0:car.sign
  const line=crossing*car.sign
  const state=car.axis?light(time,1,line,car.p.z):light(time,0,car.p.x,line)
  let stop=state===0||state===1&&gap>=v*v/(2*braking)
  let target=time<car.panicUntil ? car.speed*1.52:car.speed
  if(car.bridge&&!car.axis&&Math.abs(car.p.x-PITCH)<6.6)target=bridgeSpeed(car,target)
  if(turn){
    const turnSpeed=Math.sqrt(turn.radius*(truck?2.36:3.47))
    target=Math.min(target,Math.sqrt(turnSpeed**2+2*braking*Math.max(0,turn.enter-pos)))
    if(!turn.committed&&gap<29){
      if(!stop&&!clearTurn(car,turn,key,side,grid))stop=true
      if(!stop&&gap<.27){
        turn.committed=true
        grid?.claims.set(turn.junction,car)
      }
    }
  }else if(grid&&gap<26){
    const outgoing=streetAt(1-car.axis,Math.round(crossing/PITCH)*car.sign)
    const junction=car.axis?car.street*streetCount+outgoing:outgoing*streetCount+car.street
    const claimed=grid.claims.get(junction)
    // A right turn on the opposite approach never crosses this lane.
    if(claimed&&(claimed.axis!==car.axis||claimed.sign===car.sign||claimed.turn?.left)||
      grid.inBox[junction]&(2-car.axis))stop=true
  }
  let room=stop&&!turn?.committed&&(gap>=-.12||turn)?Math.max(0,gap):Infinity
  room=Math.min(room,crossingRoom(car,grid?.hitBins,fx,fz,braking))
  car.queueContact=null
  for(const carAhead of car.peers) {
    if(carAhead===car || carAhead.active)continue
    const dx=carAhead.p.x-car.p.x,dz=carAhead.p.z-car.p.z
    const ahead=dx*fx+dz*fz
    if(ahead<=0||ahead>62||Math.abs(dx*fz-dz*fx)>(car.span||carAhead.span?3.7:(car.s.x+carAhead.s.x)*.5+.25))continue
    const spacing=ahead-half-carAhead.s.z*.5
    const lead=carAhead.v?Math.max(0,carAhead.v.x*fx+carAhead.v.z*fz):carAhead.velocity
    const closing=v-lead
    // Include the lead vehicle's remaining braking distance and driver
    // reaction time. When the gap is already gone, release both bodies
    // at their actual speeds for the contact solver.
    const leadRun=lead*lead/(carAhead.kind==='tanker'?13.4:17.6)
    const available=Math.max(0,spacing-1.61+leadRun)
    const reaction=.45*braking
    target=Math.min(target,Math.sqrt(2*braking*available+reaction*reaction)-reaction)
    if(closing>.25&&spacing<.045+closing*dt)car.queueContact=carAhead
  }
  let obstacle=Math.min(distanceToGap,obstruction(car,hazards,fx,fz))
  if(turn?.travel&&grid)obstacle=Math.min(obstacle,obstruction(car,grid.streets[turn.street],fx,fz))
  const available=Math.min(room,Math.max(0,obstacle-1.42),playerRoom(grid?.player,car,fx,fz))
  target=Math.min(target,Math.sqrt(2*braking*Math.max(0,available-v*dt*.5)))
  if(time<car.impactStopUntil)target=0
  car.accel=clamp((target-v)/dt,-emergency,(truck?1.95:3.1)*(time<car.panicUntil?1.39:1))
  car.velocity=Math.max(0,v+car.accel*dt)
  if(car.queueContact||obstacle<.2+v*dt&&v>1.5)return true
  const travel=car.velocity*dt
  if(travel)travelLane(car,key,side,pos,travel)
  else if(turn?.travel)car.v.set(0,0,0)
  if(travel||v)car.body.setNextKinematicTranslation(car.p)
  return false
}
