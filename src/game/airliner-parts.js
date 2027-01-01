import {MAT as M,ID,part,placed,vec} from './common.js'
import {loaded} from './close-ups.js'
import {LIVERIES,TYPES,paintOf} from './airliner-types.js'
import {movers,shapeOf} from './airliner-shape.js'

// The baked airliners as lists of parts. All planes of one type with the same paint
// share them, so the renderer packs each list only once. The shapes come from
// tools/models/airliners.mjs; without them airliner-plain.js stands in.
const SIDES=[-1,1],PIECES=['Nose','Front','Middle','Rear','Tail','WingR','WingL']
// The sizes the shared legs were modelled in, see airliners-gear.mjs.
const NOSE={drop:2.1,tyre:.38,track:.27},MAIN={drop:2.6,tyre:.58,track:.46},BOGIE={tyre:.7,base:1.64,track:.62}
export const isBaked=type=>loaded.names.has(TYPES[type].model+'Whole')

export const cube=(shape,l,paint,w=1,h=w,d=w,x=0,y=0,z=0,q=ID)=>part(x,y,z,10*w,10*h,10*d,l.hull,M.PLAIN,q,shape,paint)
const TURN=ID.clone().setFromAxisAngle(vec(0,1,0),Math.PI)
// {id,kind,x,z,hinge,wheels:[[x,y,z,radius]]}: where the legs of a type stand.
export function legsOf(type){
  const t=TYPES[type],{legs}=shapeOf(type),[small,big]=t.gear.tyre,k=small/NOSE.tyre
  const out=[{id:'nose',kind:'nose',side:1,x:0,z:t.gear.nose,hinge:legs[0],wide:k,tall:(legs[0]-small)/(NOSE.drop-NOSE.tyre),wheels:SIDES.map(s=>[s*NOSE.track*k,small,0,small])}]
  t.gear.main.forEach(([x,z,,rows],i)=>{
    const wide=big/MAIN.tyre*(rows>1?1.18:1),n=big/BOGIE.tyre,row=MAIN.track*big/MAIN.tyre
    for(const side of SIDES)out.push({id:(side<0?'left':'right')+(i||''),kind:rows>1?'bogie':'main',side,x:side*x,z,hinge:legs[i+1],wide,tall:(legs[i+1]-big)/(MAIN.drop-MAIN.tyre),size:n,
      wheels:rows>1?SIDES.flatMap(a=>SIDES.map(b=>[a*BOGIE.track*n,big,b*BOGIE.base*n/2,big])):SIDES.map(a=>[a*row,big,0,big])})
  })
  return out
}
function gearOf(type,l,paint){
  const t=TYPES[type]
  return legsOf(type).map(g=>{
    const at=vec(g.x,g.hinge,g.z),parts=[],q=g.side<0?TURN:ID,nose=g.kind==='nose'
    parts.push(cube(nose?'airNoseLeg':'airMainLeg',l,paint,g.wide,g.tall,g.wide,0,0,0,q))
    if(!nose)parts.push(cube('airLegDoor',l,paint,g.wide,g.tall,g.wide,0,0,0,q))
    if(g.kind==='bogie')parts.push(cube('airBogie',l,paint,g.size,g.size,g.size,0,g.wheels[0][1]-g.hinge,0))
    return {id:g.id,parts,at,nose,wheel:g.wheels[0][3],
      wheels:g.wheels.map(([x,y,z,r])=>({parts:[cube('airWheel',l,paint,r*2,r*2,r*2,0,0,0,x<0?TURN:ID)],at:vec(x,y-g.hinge,z),flip:x<0?-1:1})),
      // Nose wheels fold forward, the others inwards.
      axis:nose||t.propellers?vec(1):vec(0,0,1),turn:nose?1.62:t.propellers?1.7:g.side*-1.5,shift:vec()}
  })
}
function noseDoors(type,l,paint){
  const t=TYPES[type],{legs}=shapeOf(type),k=t.gear.tyre[0]/NOSE.tyre
  return SIDES.map(s=>({id:s<0?'left':'right',parts:[cube('airNoseDoor',l,paint,k,k,k)],at:vec(s*.36*k,legs[0]-.12*k,t.gear.nose),axis:vec(0,0,1),turn:s*-1.5,shift:vec()}))
}
// The propeller in metres, and how much one still sees of it at speed: a veil over the
// whole circle and ghosts of the blades.
const PROP=1.96,VEIL=.13,GHOST=.36
const thin=(a,coverage)=>({...a,coverage})
function enginesOf(type,l,paint){
  const t=TYPES[type],deep=type==='bizjet'?1.25:1
  return t.engines.flatMap(([x,y,z,r],i)=>SIDES.map(s=>{
    const at=vec(s*x,y,z),id=(s<0?'left':'right')+i
    if(t.propellers)return {id,at,r:PROP,side:s,blades:[cube('airProp',l,paint,PROP)],disc:[cube('airPropHub',l,paint,PROP),thin(cube('airPropDisc',l,paint,PROP),VEIL),thin(cube('airProp',l,paint,PROP),GHOST)]}
    return {id,at,r,side:s,cowl:[cube('airEngine',l,paint,r,r,r*deep)],sleeve:[cube('airSleeve',l,paint,r,r,r*deep)],blades:[cube('airFan',l,paint,r)],disc:[cube('airFanDisc',l,paint,r)]}
  }))
}
// The middle of a piece and how far it reaches, to tell whether it deserves its close-up.
function spanOf(type,id){
  const t=TYPES[type],{cuts,yc,wing}=shapeOf(type),i=PIECES.indexOf(id),ends=[t.nose,...cuts,t.tail]
  if(i<5)return {at:vec(0,yc+(i===4?t.high*.25:0),(ends[i]+ends[i+1])*.5),reach:(ends[i+1]-ends[i])*.5+(i===4?t.high*.3:t.r*.6)}
  const a=wing[0],b=wing.at(-1)
  return {at:vec((id==='WingR'?1:-1)*(a[0]+b[0])*.5,(a[3]+b[3])*.5,(a[1]+a[2]*.5+b[1]+b[2]*.5)*.5),reach:(b[0]-a[0])*.52}
}
const cache=new Map()
export function bakedParts(type,livery,number=0){
  const paint=paintOf(type,livery,number),known=cache.get(paint)
  if(known)return known
  const t=TYPES[type],l=LIVERIES[livery],name=t.model
  const fixed=shape=>[part(0,t.high*.5,0,t.span,t.high,t.long,l.hull,M.PLAIN,ID,name+shape,paint)]
  const list={
    whole:fixed('Whole'),legs:fixed('Legs'),far:fixed('Far'),pieces:PIECES.map(id=>({id,parts:fixed(id),...spanOf(type,id)})),
    movers:movers(type).map(a=>({id:a.id,kind:a.kind,side:a.side,at:vec(...a.at),axis:vec(...a.axis),turn:a.turn,shift:vec(...a.shift),parts:[cube(a.shape,l,paint)]})),gear:gearOf(type,l,paint),doors:noseDoors(type,l,paint),engines:enginesOf(type,l,paint)
  }
  list.standing=[...list.whole,...list.legs]
  // The legs as they stand, each with its wheels, for the pieces of a broken plane.
  list.limbs=list.gear.map(g=>({...g,parts:[...g.parts,...g.wheels.flatMap(w=>placed(w.parts,w.at))]}))
  cache.set(paint,list)
  return list
}
