import {MAT as M,ID,part,rot,vec} from '../common.js'
import {LINER,SPAN} from './airport-mesh.js'
import {AMBER,BLACK,CHALK,DARK,FLOOR,GALV,GREEN_LIGHT,NAVY,RED_LIGHT,SAFETY,SIDES,SILVER,STEEL,TEAL,WHITE,YELLOW,
  hull,lamp,member,piece,quarter,rod,trim,tyre} from './airport-parts.js'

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
// Three slanted bars on both sides of the fin.
const emblem=(y,z,k,color,thick)=>SIDES.flatMap(s=>[0,1,2].map(i=>
  trim(part(s*thick,y+(i-1)*.95*k,z+(i-1)*.42*k,.03,.42*k,(3-i*.55)*k,color,M.CAB,rot(-.35)))))

function wing(l,s,fuel){
  const name=s>0?'linerWing':'linerWingL',tip=s>0?GREEN_LIGHT:RED_LIGHT
  return member(s>0?'wingR':'wingL',5.5,150,[
    piece(name,0xd4d7d7,M.CAB),
    // The flaps end in dark seams, their drives in small fairings.
    ...[4.4,8.6,12.4].map(x=>trim(part(s*x,2.62+(x-4)*.07,2.2+(x-4)*.27,.22,.26,2.1,0xd4d7d7,M.CAB,rot(.06,-s*.1),'orb'))),
    trim(part(s*8.8,3.05,2.86,8.2,.03,.05,DARK,M.PLAIN,rot(0,-s*.262,s*.066))),
    lamp(s*(SPAN-.4),3.95,3.95,.16,.16,.3,tip,'ball')
  ],['mid'],{fuel,hulls:[hull(s*3.7,2.66,-.35,4.9,.62,5.6),hull(s*11.3,3.32,2.65,12.1,.4,2.6,rot(0,-s*.357,s*.07))]})
}
function engine(l,s){
  const x=s*5.9,y=1.74,z=-5
  return member(s>0?'engR':'engL',2.4,110,[
    piece('linerPod',l.tail,M.CAB,{x,y,z}),piece('linerPlug',TITANIUM,M.METAL,{x,y,z:z+2.15}),
    piece('linerFan',0x50565a,M.METAL,{x,y,z:z+.62}),trim(part(x,y,z+.72,1.5,.05,1.5,BLACK,M.PLAIN,rot(quarter),'barrel')),
    part(x,y,z+.42,.44,.62,.44,DARK,M.CAB,rot(-quarter),'cone'),
    part(x,y+1.02,z+2.6,.24,.8,3.2,0xd4d7d7,M.CAB,rot(.12))
  ],[s>0?'wingR':'wingL'],{fuel:3,hulls:[hull(x,y,z+1.6,2,2,3.2)]})
}
function legs(id,x,z,top,r,wide,mass,axles=[0]){
  const wheels=axles.flatMap(d=>SIDES.map(s=>tyre(x+s*wide,r,z+d,r,r*.72)))
  return member(id,mass,70,[...wheels,...axles.flatMap(d=>SIDES.map(s=>trim(part(x+s*wide,r,z+d,r*.9,r*.76,r*.9,GALV,M.METAL,rot(0,0,quarter),'drum')))),
    rod([x-wide,r,z],[x+wide,r,z],.14,SILVER),rod([x,r,z],[x,top,z],.24,SILVER),rod([x,r+.35,z],[x,top-.1,z-1.1],.12,SILVER)],
  [],{hulls:[hull(x,top*.5,z,wide*2+r*.6,top,r*2)]})
}

// ---- an airliner, 36 m long and 35 m wide ----
export function airliner(kit,x,z,yaw,livery){
  const l=LIVERIES[livery],sign=(z,side)=>title(kit,l.name,R,AXIS,z,Math.min(6.4,l.name.length*.62),.86,l.letters,side)
  const members=[
    legs('gearN',0,-13.2,1.9,.38,.26,.4),legs('gearL',-2.75,1.35,2.35,.58,.4,1.3),legs('gearR',2.75,1.35,2.35,.58,.4,1.3),
    member('mid',9,190,tube(CUT[2],CUT[3],l,'linerPanesMid',[
      part(0,1.98,-.2,3.5,1.1,8.2,l.belly,M.CAB,ID,'orb'),lamp(0,5.68,0,.26,.22,.4,RED_LIGHT,'ball')]),['gearL','gearR'],
    {needs:2,hulls:[hull(0,AXIS-.1,0,3.3,3.6,9)]}),
    member('front',5.5,150,tube(CUT[1],CUT[2],l,'linerPanes',SIDES.map(s=>sign(-6.9,s))),['mid','gearN'],
      {needs:2,hulls:[hull(0,AXIS,-8.25,3.3,3.4,7.5)]}),
    member('nose',3.4,130,[piece('linerNose',l.hull),piece('linerBellyNose',l.belly),piece('linerStripeNose',l.stripe),
      trim(piece('linerCockpit',WINDOW,M.GLASS)),trim(part(0,AXIS-.62,-18.02,.2,.2,.1,DARK,M.PLAIN,ID,'ball')),
      ...SIDES.map(s=>rod([s*1.3,3.2,-15.4],[s*1.55,3.2,-15.7],.05,SILVER))],['front'],
    {hulls:[hull(0,AXIS-.1,-13.6,3,3.2,3.2),hull(0,AXIS-.4,-16.3,2,2.1,2.8)]}),
    member('rear',5,150,tube(CUT[3],CUT[4],l,'linerPanesRear'),['mid'],{hulls:[hull(0,AXIS,7.75,3.3,3.4,6.5)]}),
    member('tail',3.6,130,[piece('linerTail',l.hull),piece('linerBellyTail',l.belly),piece('linerStripeTail',l.stripe),
      ...SIDES.map(s=>piece('linerFin',l.hull,M.CAB,{x:s*.25,y:4.55,z:15.3,k:.8,q:rot(0,0,-s*(quarter-.09))})),
      part(0,4.72,18.05,.42,.42,.7,TITANIUM,M.METAL,ID,'ball')],['rear'],
    {hulls:[hull(0,AXIS+.4,14,2.3,2.5,6),hull(0,4.8,16,10.6,.34,3.2)]}),
    member('fin',1.6,90,[piece('linerFin',l.tail,M.CAB,{y:5.05,z:14.1}),...emblem(8.5,14.9,.92,l.mark,.21),
      lamp(0,11.36,17.3,.14,.14,.14,RED_LIGHT,'ball')],['tail'],
    {hulls:[hull(0,8,14.8,.42,6.4,3.4,rot(.42))]}),
    ...SIDES.map(s=>wing(l,s,7)),...SIDES.map(s=>engine(l,s))
  ]
  return kit.structure({name:l.name,category:'structure',x,y:FLOOR,z,yaw,members,craft:'airliner'})
}

// ---- a freighter with four propellers, its ramp down at the back ----
const BIG={kx:1.26,ky:1.26,kz:1.05,y:-1.36}
export function freighter(kit,x,z,yaw){
  const l=LIVERIES.cargo,axis=AXIS*BIG.ky+BIG.y,r=R*BIG.kx,k=BIG.kz,big=(name,color,mat=M.CAB,o={})=>piece(name,color,mat,{...BIG,...o})
  const section=(from,to,extra=[])=>{
    const c=(to-from)/7.5,o={kz:c*k,z:((from+to)*.5+8.25*c)*k}
    return [big('linerTube',l.hull,M.CAB,o),big('linerBelly',l.belly,M.CAB,o),big('linerStripe',l.stripe,M.CAB,o),...extra]
  }
  const prop=(id,px,on)=>{
    const y=axis+r-.12+Math.abs(px)*.016,z=-2.6,q=rot(quarter)
    return member(id,1.7,90,[part(px,y,z,1.35,4.2,1.35,l.hull,M.CAB,q,'barrel'),part(px,y,z-2.4,.8,.9,.8,l.tail,M.CAB,rot(-quarter),'cone'),
      part(px,y-.62,z-1.5,.7,.3,1,BLACK,M.PLAIN,ID,'orb'),
      ...[0,1,2].map(i=>part(px,y,z-2.28,.3,4,.07,DARK,M.PLAIN,rot(0,0,i*Math.PI/3+px)))],[on],{fuel:2.5,hulls:[hull(px,y,z,1.3,1.3,4.4)]})
  }
  const plank=s=>member(s>0?'wingR':'wingL',6,160,[piece(s>0?'plankWing':'plankWingL',0xbfc3c1,M.CAB,{y:axis+r-.05,z:-.6,ky:1.4}),
    ...[7.8,13].map(at=>trim(part(s*at,axis+r+.02,1.15,4.6,.03,.05,DARK,M.PLAIN))),lamp(s*18.8,axis+r+.5,-.4,.16,.16,.3,s>0?GREEN_LIGHT:RED_LIGHT,'ball')],
  ['mid'],{fuel:8,hulls:[hull(s*5,axis+r,-.5,9.6,.62,3.3),hull(s*14.3,axis+r+.2,-.35,9.2,.5,2.4)]})
  const tail=[big('linerTail',l.hull),big('linerStripeTail',l.stripe),
    // The bay stays open behind the ramp: dark walls, a frame, a load on its way.
    part(0,2.2,11.6,3.1,2.7,5.2,BLACK,M.PLAIN),part(0,3.6,11.8,3.5,.2,5.4,l.hull,M.METAL,rot(-.1)),
    ...SIDES.map(s=>part(s*1.68,2.1,11.7,.2,2.9,5.2,l.hull,M.METAL))]
  const members=[
    legs('gearN',0,-11.8,1.6,.46,.3,.6),legs('gearL',-2.5,1.2,1.9,.62,.34,1.8,[-.8,.8]),legs('gearR',2.5,1.2,1.9,.62,.34,1.8,[-.8,.8]),
    member('mid',11,220,section(CUT[2],CUT[3],[part(0,axis+r-.1,-.4,3.4,1.1,6.4,l.hull,M.CAB,ID,'orb'),
      ...SIDES.map(s=>part(s*2.5,1.5,1.2,1.3,1.5,6.4,l.belly,M.CAB,ID,'orb'))]),['gearL','gearR'],
    {needs:2,hulls:[hull(0,axis,0,4.2,4.4,9.4)]}),
    member('front',7,170,section(CUT[1],CUT[2],SIDES.map(s=>title(kit,l.name,r,axis,-8.4,7.2,1.1,l.letters,s,.34))),['mid','gearN'],
      {needs:2,hulls:[hull(0,axis,-8.6,4.2,4.3,7.8)]}),
    member('nose',4,150,[big('linerNose',l.hull),big('linerBellyNose',l.belly),big('linerStripeNose',l.stripe),trim(big('linerCockpit',WINDOW,M.GLASS))],['front'],
      {hulls:[hull(0,axis-.2,-14.4,3.6,3.8,3.6),hull(0,axis-.5,-17.2,2.4,2.5,2.8)]}),
    member('rear',6,170,section(CUT[3],CUT[4]),['mid'],{hulls:[hull(0,axis,8.1,4.2,4.3,6.8)]}),
    member('tail',4.4,150,tail,['rear'],{hulls:[hull(0,axis+.7,14.6,2.8,2.6,6.4),...SIDES.map(s=>hull(s*1.7,2.1,11.7,.25,2.9,5.2))]}),
    member('fin',2.4,110,[big('linerFin',l.tail,M.CAB,{kx:1.3,ky:1.2,kz:1.15,y:axis+1.45,z:15.2}),
      ...SIDES.map(s=>piece('linerFin',l.hull,M.CAB,{x:s*.1,y:axis+8.7,z:18.2,k:.88,q:rot(0,0,-s*quarter)})),...emblem(axis+5.2,16,1.05,l.mark,.27)],['tail'],
    {hulls:[hull(0,axis+5,16,.5,7.4,4,rot(.42)),hull(0,axis+8.7,19,11.4,.34,3)]}),
    plank(-1),plank(1),prop('eng1',-10.6,'wingL'),prop('eng2',-5.4,'wingL'),prop('eng3',5.4,'wingR'),prop('eng4',10.6,'wingR'),
    member('ramp',1,70,[part(0,.52,16.1,3,.16,4.2,GALV,M.METAL,rot(.21)),...SIDES.map(s=>part(s*1.52,.6,16.1,.08,.26,4.2,SAFETY,M.METAL,rot(.21)))],['tail'],
      {hulls:[hull(0,.52,16.1,3,.2,4.2,rot(.21))]})
  ]
  return kit.structure({name:l.name,category:'structure',x,y:FLOOR,z,yaw,members,craft:'freighter'})
}

// ---- a propeller plane for four ----
export function kite(kit,x,z,yaw,[body,trimColor]){
  const wing=SIDES.flatMap(s=>[piece(s>0?'plankWing':'plankWingL',body,M.CAB,{kx:.285,ky:.42,kz:.46,y:2.27,z:-.1}),
    rod([s*.5,1.06,-.2],[s*2.7,2.24,-.15],.07,body,M.CAB),lamp(s*5.36,2.36,-.05,.1,.1,.16,s>0?GREEN_LIGHT:RED_LIGHT,'ball')])
  const members=[
    member('gear',.12,45,[...SIDES.flatMap(s=>[tyre(s*1.12,.27,.35,.27,.17),rod([s*1.05,.28,.35],[s*.38,1.02,.2],.1,body,M.CAB)]),
      tyre(0,.24,-2.45,.24,.15),rod([0,.25,-2.45],[0,.95,-2.55],.08,SILVER)],[],{hulls:[hull(0,.5,.3,2.4,1,.5),hull(0,.5,-2.45,.4,1,.5)]}),
    member('body',.62,80,[piece('kiteBody',body),trim(piece('kiteGlass',WINDOW,M.GLASS)),
      part(0,1.33,.4,1.18,.13,6.2,trimColor,M.CAB,rot(.02),'orb'),part(0,1.33,-3.44,.3,.34,.3,trimColor,M.CAB,rot(-quarter),'cone'),
      part(0,1.33,-3.36,.13,1.94,.05,DARK,M.PLAIN,rot(0,0,.7))],['gear'],{fuel:2.5,hulls:[hull(0,1.45,-.9,1.1,1.4,4.6),hull(0,1.6,2.6,.5,.6,2.8)]}),
    member('wing',.26,55,wing,['body'],{hulls:[hull(0,2.32,0,10.8,.2,1.4)]}),
    member('tail',.09,45,[piece('linerFin',trimColor,M.CAB,{y:1.66,z:3.45,k:.235}),
      ...SIDES.map(s=>piece('linerFin',body,M.CAB,{x:s*.02,y:1.72,z:3.6,k:.27,q:rot(0,0,-s*quarter)}))],['body'],
    {hulls:[hull(0,2.3,3.9,.16,1.4,1),hull(0,1.72,3.8,3.4,.12,.9)]})
  ]
  return kit.structure({name:'Light aircraft',category:'structure',x,y:FLOOR,z,yaw,members,craft:'kite'})
}
