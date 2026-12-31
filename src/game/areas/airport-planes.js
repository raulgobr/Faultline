import {MAT as M,ID,part,placed,rot,vec} from '../common.js'
import {JOINT,LINER,SPAN} from './airport-mesh.js'
import {CHALK,DARK,FLOOR,GREEN_LIGHT,RED_LIGHT,SIDES,STONE,TEAL,WHITE,hull,lamp,member,piece,quarter,rod,trim} from './airport-parts.js'

// Aircraft as structures: sections of the hull that hang on each other, wings
// full of fuel, engines below them, and legs that carry it all. Each points to
// -Z in its own frame. The liveries are our own.
export const LIVERIES={
  lark:{name:'SEALARK',hull:WHITE,belly:TEAL,tail:TEAL,mark:CHALK,stripe:0xe9b23a,letters:0x0f5f68},
  bay:{name:'BREAKWATER AIR',hull:0xf3efe4,belly:0x24364a,tail:0xd9552a,mark:0xfff3dd,stripe:0xd9552a,letters:0x24364a},
  cargo:{name:'IRONSIDE CARGO',hull:0xc9ccca,belly:0x4a5358,tail:0x9c2f22,mark:0xf0e2c8,stripe:0x9c2f22,letters:0x7f281d}
}
const {radius:R,axis:AXIS,cuts:CUT}=LINER
const WINDOW=0x11171c,TITANIUM=0x8b8d8c
// Words that follow the curve of the hull, above the windows.
function title(kit,text,radius,y,z,w,h,color,side,tilt=.5){
  const q=rot(-tilt,side*quarter)
  return trim(kit.sign(text,side*Math.cos(tilt)*(radius+.045),y+Math.sin(tilt)*(radius+.045)*1.03,z,w,h,color,q))
}
// One tube of the hull between two cuts of the airliner, with paint and windows.
function tube(from,to,l,panes,extra=[]){
  const k=(to-from)/7.5,z=(from+to)*.5+8.25*k,o={kz:k,z}
  return [piece('linerTube',l.hull,M.CAB,o),piece('linerBelly',l.belly,M.CAB,o),piece('linerStripe',l.stripe,M.CAB,o),
    ...panes?[trim(piece(panes,WINDOW,M.GLASS))]:[],...extra]
}
// Three slanted bars on both sides of the fin, inside its swept outline.
const emblem=(y,z,k,color,thick)=>SIDES.flatMap(s=>[0,1,2].map(i=>
  trim(part(s*thick,y+(i-1)*.85*k,z+(i-1)*.62*k,.03,.36*k,(2.1-i*.4)*k,color,M.CAB,rot(-.3)))))

// Wings lean up by a few degrees. The left one is the right one turned over.
const RISE=.075,LOW=2.46
const lean=(s,rise=RISE)=>rot(0,0,s>0?rise:Math.PI-rise)
const heightAt=x=>LOW+Math.abs(x)*RISE
function wing(l,s){
  const id=s>0?'R':'L',o={y:LOW,q:lean(s)},skin=0xd4d7d7
  // The rails of the flaps hang below the wing in fairings of their own.
  const track=x=>trim(piece('linerTrack',skin,M.CAB,{x:s*x,y:heightAt(x)-.26,z:2.05+(x-4)*.27,k:.98,q:rot(.05)}))
  return [member('wing'+id,4,85,[piece('linerRoot',skin,M.CAB,o),track(4),track(7.9)],['mid'],
    {fuel:9.5,hulls:[hull(s*5.2,heightAt(5.2),-.5,7.7,.6,5,rot(0,-s*.16))]}),
  member('tip'+id,1.4,45,[piece('linerTip',skin,M.CAB,o),track(11.8),
    piece('linerFin',l.tail,M.CAB,{x:s*(SPAN-.06),y:heightAt(SPAN)-.02,z:4.75,kx:.3,ky:.27,kz:.26,q:rot(0,0,-s*.28)}),
    lamp(s*(SPAN+.05),heightAt(SPAN)+.06,4.2,.16,.16,.3,s>0?GREEN_LIGHT:RED_LIGHT,'ball')],['wing'+id],
  {fuel:3,hulls:[hull(s*(JOINT+SPAN)*.5,heightAt(13.2),3.2,8,.36,2.5,rot(0,-s*.35))]})]
}
// Cowling, fan, nozzle and pylon are one model.
function engine(l,s){
  const x=s*5.9,y=1.74,z=-5
  return member(s>0?'engR':'engL',2.4,70,[piece('linerEngine',l.tail,M.CAB,{x,y,z})],
    [s>0?'wingR':'wingL'],{fuel:3,hulls:[hull(x,y,z+1.6,2,2,3.2)]})
}
// How an aircraft goes: the tank in a wing takes the middle of the hull and the
// leg below it along. The middle has a tank as well, and `joint:0`, so nose, tail
// and wings part from it instead of coming down as one long tube on its wheels.
// A blast goes through the members in the order of the list. So engines, wings and
// hull come before what carries them: a tank that has already dropped off is lost.
// A leg of the airliner with its wheels, brakes and door as one model.
const leg=(id,x,z,top,r,wide,mass,color=WHITE)=>member(id,mass,40,[piece(x?'linerGear':'linerNoseGear',color,M.CAB,{x,z,q:x<0?rot(0,Math.PI):ID})],
  [],{hulls:[hull(x,top*.5,z,wide*2+r*.6,top,r*2)]})

// ---- an airliner, 36 m long and 35 m wide ----
export function airliner(kit,x,z,yaw,livery){
  const l=LIVERIES[livery],sign=(z,side)=>title(kit,l.name,R,AXIS,z,Math.min(6.4,l.name.length*.62),.86,l.letters,side)
  const members=[
    ...SIDES.map(s=>engine(l,s)),...SIDES.flatMap(s=>wing(l,s)),
    member('mid',9,48,tube(CUT[2],CUT[3],l,'linerPanesMid',[
      piece('linerKeel',l.belly),lamp(0,5.68,0,.26,.22,.4,RED_LIGHT,'ball')]),['gearL','gearR'],
    {needs:2,fuel:7.5,joint:0,hulls:[hull(0,AXIS-.1,0,3.3,3.6,9)]}),
    leg('gearN',0,-13.2,1.9,.38,.26,.4),leg('gearL',-2.75,1.35,2.35,.58,.4,1.3,l.belly),leg('gearR',2.75,1.35,2.35,.58,.4,1.3,l.belly),
    member('front',5.5,85,tube(CUT[1],CUT[2],l,'linerPanes',SIDES.map(s=>sign(-6.9,s))),['mid','gearN'],
      {needs:2,hulls:[hull(0,AXIS,-8.25,3.3,3.4,7.5)]}),
    member('nose',3.4,75,[piece('linerNose',l.hull),piece('linerBellyNose',l.belly),piece('linerStripeNose',l.stripe),
      trim(piece('linerCockpit',WINDOW,M.GLASS))],['front'],
    {hulls:[hull(0,AXIS-.1,-13.6,3,3.2,3.2),hull(0,AXIS-.4,-16.3,2,2.1,2.8)]}),
    member('rear',5,85,tube(CUT[3],CUT[4],l,'linerPanesRear'),['mid'],{hulls:[hull(0,AXIS,7.75,3.3,3.4,6.5)]}),
    member('tail',3.6,75,[piece('linerTail',l.hull),piece('linerBellyTail',l.belly),piece('linerStripeTail',l.stripe),
      ...SIDES.map(s=>piece('linerFin',l.hull,M.CAB,{x:s*.25,y:4.55,z:15.3,k:.8,q:rot(0,0,-s*(quarter-.09))})),
      part(0,4.72,18.05,.42,.42,.7,TITANIUM,M.METAL,ID,'ball')],['rear'],
    {hulls:[hull(0,AXIS+.4,14,2.3,2.5,6),hull(0,4.8,16,10.6,.34,3.2)]}),
    member('fin',1.6,60,[piece('linerFin',l.tail,M.CAB,{y:5.05,z:14.1}),...emblem(8.35,15.75,.92,l.mark,.2),
      lamp(0,11.36,17.3,.14,.14,.14,RED_LIGHT,'ball')],['tail'],
    {hulls:[hull(0,8,14.8,.42,6.4,3.4,rot(.42))]})
  ]
  return kit.structure({name:l.name,category:'aircraft',x,y:FLOOR,z,yaw,members,craft:'airliner'})
}

// ---- a freighter with four propellers, its ramp down at the back ----
const BIG={kx:1.26,ky:1.26,kz:1.05,y:-1.36}
export function freighter(kit,x,z,yaw){
  const l=LIVERIES.cargo,axis=AXIS*BIG.ky+BIG.y,r=R*BIG.kx,k=BIG.kz,big=(name,color,mat=M.CAB,o={})=>piece(name,color,mat,{...BIG,...o})
  const section=(from,to,extra=[],shape='linerTube')=>{
    const c=(to-from)/7.5,o={kz:c*k,z:((from+to)*.5+8.25*c)*k}
    return [big(shape,l.hull,M.CAB,o),big('linerBelly',l.belly,M.CAB,o),big('linerStripe',l.stripe,M.CAB,o),...extra]
  }
  const prop=(id,px,on)=>{
    const y=axis+r-.12+Math.abs(px)*.016,z=-2.6
    return member(id,1.7,70,[piece('cargoEngine',l.hull,M.CAB,{x:px,y,z})],[on],{fuel:2.5,hulls:[hull(px,y,z,1.3,1.3,4.4)]})
  }
  const wheels=(id,x,z,top,r,wide,mass)=>member(id,mass,40,[piece(x?'cargoGear':'linerNoseGear',WHITE,M.CAB,x?{x,z}:{z,k:1.2})],
    [],{hulls:[hull(x,top*.5,z,wide*2+r*.6,top,r*2)]})
  // The joint of the wing hides behind the outer engine.
  const high=axis+r-.05,plank=s=>{
    const id=s>0?'R':'L',o={y:high,z:-.6,ky:1.4,q:lean(s,.02)},grey=0xbfc3c1
    return [member('wing'+id,4.4,95,[piece('plankWing',grey,M.CAB,{...o,kx:1.06}),trim(part(s*7.8,high+.2,1.05,4.6,.03,.05,DARK,M.PLAIN,rot(0,-s*.05)))],['mid'],
      {fuel:10.5,hulls:[hull(s*5.3,high+.1,-.55,10.4,.62,3.1)]}),
    member('tip'+id,1.6,50,[piece('plankWing',grey,M.CAB,{...o,x:s*10.6,y:high+.21,kx:.9,kz:.72}),lamp(s*19.5,high+.42,-.6,.16,.16,.3,s>0?GREEN_LIGHT:RED_LIGHT,'ball')],['wing'+id],
      {fuel:3,hulls:[hull(s*15.1,high+.3,-.6,8.8,.44,2.1)]})]
  }
  // The hold stays open behind the ramp, with its freight on rollers.
  const tail=[big('cargoTail',l.hull),big('linerStripeTail',l.stripe),piece('cargoHold',l.belly,M.PLAIN)]
  const members=[
    prop('eng1',-10.6,'wingL'),prop('eng2',-5.4,'wingL'),prop('eng3',5.4,'wingR'),prop('eng4',10.6,'wingR'),...plank(-1),...plank(1),
    member('mid',11,60,section(CUT[2],CUT[3],[part(0,axis+r-.1,-.4,3.4,1.1,6.4,l.hull,M.CAB,ID,'orb'),
      ...SIDES.map(s=>part(s*2.5,1.5,1.2,1.3,1.5,6.4,l.belly,M.CAB,ID,'orb'))]),['gearL','gearR'],
    {needs:2,fuel:7.5,joint:0,hulls:[hull(0,axis,0,4.2,4.4,9.4)]}),
    wheels('gearN',0,-11.8,1.6,.46,.3,.6),wheels('gearL',-2.5,1.2,1.9,.62,.34,1.8),wheels('gearR',2.5,1.2,1.9,.62,.34,1.8),
    member('front',7,100,section(CUT[1],CUT[2],[trim(piece('cargoFront',l.belly)),...SIDES.map(s=>title(kit,l.name,r,axis,-8.4,7.2,1.1,l.letters,s,.34))]),['mid','gearN'],
      {needs:2,hulls:[hull(0,axis,-8.6,4.2,4.3,7.8)]}),
    member('nose',4,85,[big('linerNose',l.hull),big('linerBellyNose',l.belly),big('linerStripeNose',l.stripe),trim(big('linerCockpit',WINDOW,M.GLASS))],['front'],
      {hulls:[hull(0,axis-.2,-14.4,3.6,3.8,3.6),hull(0,axis-.5,-17.2,2.4,2.5,2.8)]}),
    member('rear',6,100,section(CUT[3],CUT[4],[trim(piece('cargoRear',l.belly))],'cargoTube'),['mid'],{hulls:[hull(0,axis,8.1,4.2,4.3,6.8)]}),
    member('tail',4.4,85,tail,['rear'],{hulls:[hull(0,axis+.7,14.6,2.8,2.6,6.4),...SIDES.map(s=>hull(s*1.62,1.95,11.3,.25,2.3,4.2))]}),
    member('fin',2.4,75,[big('linerFin',l.tail,M.CAB,{kx:1.3,ky:1.2,kz:1.15,y:axis+1.45,z:15.2}),
      ...SIDES.map(s=>piece('linerFin',l.hull,M.CAB,{x:s*.1,y:axis+8.7,z:18.2,k:.88,q:rot(0,0,-s*quarter)})),...emblem(axis+5.1,17.2,1.05,l.mark,.27)],['tail'],
    {hulls:[hull(0,axis+5,16,.5,7.4,4,rot(.42)),hull(0,axis+8.7,19,11.4,.34,3)]}),
    member('ramp',1,70,[piece('cargoRamp',l.hull,M.PLAIN,{y:.52,z:16.1,q:rot(.21)})],['tail'],
      {hulls:[hull(0,.52,16.1,3,.2,4.2,rot(.21))]})
  ]
  return kit.structure({name:l.name,category:'aircraft',x,y:FLOOR,z,yaw,members,craft:'freighter'})
}

// ---- a propeller plane for four ----
// Its parts by what they belong to, wheels on y=0. The propeller is apart from
// the rest, because it turns on the one that flies, see airport-flights.js.
export function kiteParts([body,second]){
  return {
    gear:[piece('kiteGear',body)],
    body:[piece('kiteBody',body),trim(piece('kiteGlass',WINDOW,M.GLASS)),trim(piece('kiteStripe',second))],
    blade:[piece('kiteProp',second,M.CAB,{y:1.32,z:-3.36,q:rot(0,0,.7)})],
    wing:SIDES.flatMap(s=>[piece('kiteWing',body,M.CAB,{y:2.27,z:-.1,q:lean(s,.025)}),
      piece('kiteStrut',body,M.CAB,s>0?{}:{z:-.36,q:rot(0,Math.PI)}),lamp(s*5.36,2.4,-.1,.1,.1,.16,s>0?GREEN_LIGHT:RED_LIGHT,'ball')]),
    tail:[piece('linerFin',second,M.CAB,{y:1.66,z:3.45,k:.235}),...SIDES.map(s=>piece('linerFin',body,M.CAB,{x:s*.02,y:1.72,z:3.6,k:.27,q:rot(0,0,-s*quarter)}))]
  }
}
// Parked ones wear a number on both sides and are tied to rings in the ground.
const NUMBERS=['BF-12K','BF-7AX','BF-31L','BF-80D']
let parked=0
export function kite(kit,x,z,yaw,paint){
  const {gear,body,blade,wing,tail}=kiteParts(paint),number=NUMBERS[parked++%NUMBERS.length]
  const letters=SIDES.map(s=>trim(kit.sign(number,s*.335,1.57,2.3,1.05,.27,paint[1],rot(0,s*(quarter-.13)))))
  return kit.structure({name:'Light aircraft',category:'aircraft',x,y:FLOOR,z,yaw,craft:'kite',members:[
    member('gear',.12,40,[...gear,trim(piece('kiteTies',0xe8c33a))],[],{hulls:[hull(0,.5,.3,2.4,1,.5),hull(0,.5,-2.45,.4,1,.5)]}),
    member('body',.62,60,[...body,...blade,...letters],['gear'],{fuel:2.5,hulls:[hull(0,1.45,-.9,1.1,1.4,4.6),hull(0,1.6,2.6,.5,.6,2.8)]}),
    member('wing',.26,45,wing,['body'],{hulls:[hull(0,2.32,0,10.8,.2,1.4)]}),
    member('tail',.09,35,tail,['body'],{hulls:[hull(0,2.3,3.9,.16,1.4,1),hull(0,1.72,3.8,3.4,.12,.9)]})
  ]})
}
// An old one climbs for ever on a pole at the entrance of the airport.
export function gateGuard(kit,x,z,yaw){
  const q=rot(.26,0,-.2),up=vec(0,6.1,0),craft=placed(Object.values(kiteParts([0xe6b93a,TEAL])).flat(),vec(0,-1.4,0).applyQuaternion(q).add(up),q)
  return kit.structure({name:'Gate guard',category:'aircraft',x,y:FLOOR,z,yaw,members:[
    member('plinth',9,220,[part(0,.35,0,4.4,.7,4.4,STONE,M.CONCRETE,ID,'barrel'),part(0,.8,0,3.4,.3,3.4,STONE,M.CONCRETE,ID,'barrel')],[],{brittle:true,hulls:[hull(0,.45,0,3.8,.95,3.8)]}),
    member('pole',.9,90,[rod([0,.8,.9],[0,5.7,0],.42,WHITE,M.PLAIN,'drum')],['plinth'],{hulls:[hull(0,3.2,.45,.5,5,.9)]}),
    member('craft',.9,60,craft,['pole'],{hulls:[hull(0,6.2,-.8,1.2,1.6,4.8,q),hull(0,7,0,10.4,.4,1.6,q)]})
  ]})
}
