import {MAT as M,ID,part,placed,rot,vec} from '../common.js'
import {LIVERIES,TYPES} from '../airliner-types.js'
import {bakedParts} from '../airliner-parts.js'
import {bakedPieces,solidsOf} from '../airliner-pieces.js'
import {FLOOR,GREEN_LIGHT,RED_LIGHT,SIDES,STONE,TEAL,WHITE,hull,lamp,member,piece,quarter,rod,trim} from './airport-parts.js'

// Aircraft as structures. The airliners are the ones that fly, see airliner-models.js:
// sections of the hull that hang on each other, wings full of fuel, engines below
// them, and legs that carry it all. Each points to -Z in its own frame.
const WINDOW=0x11171c
// Wings lean up by a few degrees. The left one is the right one turned over.
const lean=(s,rise)=>rot(0,0,s>0?rise:Math.PI-rise)

// How an aircraft goes: the tank in a wing takes the middle of the hull and the
// leg below it along. The middle has a tank as well, and `joint:0`, so nose, tail
// and wings part from it instead of coming down as one long tube on its wheels.
// A blast goes through the members in the order of the list. So engines, wings and
// hull come before what carries them: a tank that has already dropped off is lost.
// A parked airliner. `craft` is what it counts as.
export function airliner(kit,{type,livery,number=0,x,z,yaw=0,craft='airliner'}){
  const list=bakedParts(type,livery,number),pieces=new Map(bakedPieces(type,livery,number).map(a=>[a.name+(a.index??'')+(a.name==='engine'?a.side<0?'L':'R':''),a]))
  const own=id=>list.pieces.find(a=>a.id===id).parts,moving=test=>list.movers.filter(test).flatMap(a=>placed(a.parts,a.at)).map(trim),solids=solidsOf(type)
  const section=(name,id,hp,parts,on,extra)=>{const a=pieces.get(name);return member(id,a.mass,hp,parts,on,{hulls:solids[id],inside:placed(a.inside,a.at),whole:true,...extra})}
  const engines=list.engines.map((e,i)=>{
    const side=e.side<0?'L':'R',n=Math.floor(i/2),parts=placed([...e.cowl??[],...e.sleeve??[],...e.blades],e.at)
    return section('engine'+n+side,'eng'+side+(n||''),70,parts,[type==='bizjet'?'rear':'wing'+side],{fuel:3})
  })
  const legs=list.limbs.map(g=>{
    const id='gear'+(g.nose?'N':g.at.x<0?'L':'R')
    return member(id,TYPES[type].mass*.02,40,placed(g.parts,g.at),[],{hulls:solids[id],whole:true})
  })
  const members=[
    ...engines,...SIDES.map(s=>{const k=s>0?'R':'L';return section('wing'+k,'wing'+k,85,[...own('Wing'+k),...moving(a=>a.side===s&&a.kind!=='elevator')],['mid'],{fuel:9.5})}),
    section('middle','mid',48,own('Middle'),['gearL','gearR'],{needs:2,fuel:7.5,joint:0}),...legs,
    section('front','front',85,own('Front'),['mid','gearN'],{needs:2}),section('nose','nose',75,own('Nose'),['front']),
    section('rear','rear',85,own('Rear'),['mid']),section('tail','tail',75,[...own('Tail'),...moving(a=>a.kind==='rudder'||a.kind==='elevator')],['rear'])
  ]
  return kit.structure({name:LIVERIES[livery].name,category:'aircraft',x,y:FLOOR,z,yaw,members,craft})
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
