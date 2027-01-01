import {MAT as M,ID,part,rot,vec} from '../common.js'
import {stairs} from '../steelwork-parts.js'
import {DECK,GATES,PIER,PLAY,SLAB,pierRoof} from './concourse-plan.js'
import {stand} from './concourse-shapes.js'
import {CHALK,FLOOR,SIDES,STONE,WHITE,hull,member,trim} from './airport-parts.js'
import {CLEAR,FRAME,TIMBER} from './concourse-hall.js'
import {WALK} from './concourse-ways.js'
import {cafe} from './concourse-gates.js'

// A pier: carts and stores below, passengers behind glass above. Three lengths make a
// structure. A roof rests on the frame of its length, the frame on the floor, and the
// floor on both walls of the storey below.
const {half:H,long:LONG,count:COUNT,core:CORE,eaves:EAVES}=PIER,GROUP=3,LOW=DECK-SLAB
const turned=s=>s<0?rot(0,Math.PI):ID

function shell(z){
  const n=6,list=[]
  for(let i=0;i<n;i++){
    const a=-13+26*i/n,b=a+26/n,ya=pierRoof(a),yb=pierRoof(b)
    list.push(hull((a+b)/2,(ya+yb)/2+.3,z,Math.hypot(b-a,yb-ya)+.08,.5,LONG-PLAY,rot(0,0,Math.atan2(yb-ya,b-a))))
  }
  return list
}
// Both moving walkways on this length, with their ends where a run begins or stops.
const inRun=k=>WALK.runs.find(([a,b])=>k>=a&&k<=b)
function walkways(k,z){
  const run=inRun(k),parts=[],hulls=[]
  if(!run)return {parts,hulls}
  parts.push(stand('cncWalk',0,DECK,z,WHITE))
  if(k===run[0])parts.push(stand('cncWalkEnd',0,DECK,z-LONG/2,WHITE))
  if(k===run[1])parts.push(stand('cncWalkEnd',0,DECK,z+LONG/2,WHITE,{q:turned(-1)}))
  for(const s of SIDES)for(const e of SIDES)hulls.push(hull(s*WALK.aside+e*.68,DECK+.5,z,.16,1,LONG-PLAY))
  return {parts:parts.map(trim),hulls}
}
function length(add,k,z,gates){
  const walk=walkways(k,z)
  for(const s of SIDES)add('base'+k+(s<0?'L':'R'),12,190,[stand('pierBase',s*CORE,0,z,0xd9dcda,{q:turned(s)})],[],{whole:true,brittle:true,crumbles:true,hulls:[hull(s*CORE,LOW/2,z,.36,LOW,LONG)]})
  add('deck'+k,58,240,[part(0,DECK-SLAB/2-.01,z,H*2+.3,SLAB-.02,LONG,STONE,M.CONCRETE),trim(stand('pierFloor',0,DECK,z,CHALK)),...walk.parts],['base'+k+'L','base'+k+'R'],
    {needs:2,whole:true,brittle:true,hulls:[hull(0,DECK-SLAB/2,z,H*2+.3,SLAB,LONG-PLAY),...walk.hulls]})
  add('frame'+k,5,150,SIDES.flatMap(s=>SIDES.map(t=>part(s*(H-.42),(DECK+EAVES+.4)/2,z+t*LONG/4,.26,EAVES+.4-DECK,.4,WHITE,M.PLAIN))),['deck'+k],
    {hulls:SIDES.flatMap(s=>SIDES.map(t=>hull(s*(H-.42),(DECK+EAVES+.4)/2,z+t*LONG/4,.28,EAVES+.4-DECK,.42)))})
  add('roof'+k,17,190,[stand('pierRoof',0,0,z,WHITE),trim(stand('pierCeil',0,0,z,TIMBER,{mat:M.WOOD})),...k%2?[]:[trim(part(0,EAVES+2.35,z,.3,.14,4.2,0xfff0d8,M.GLOW)),...SIDES.map(t=>trim(part(0,EAVES+3,z+t*1.8,.03,1.3,.03,0x8f989b,M.METAL,ID,'rod')))]],['frame'+k],{joint:'weld',whole:true,hulls:shell(z)})
  for(const s of SIDES){
    const open=gates.some(g=>g.out===s&&g.length===k),y=(DECK+EAVES+.3)/2,high=EAVES+.3-DECK,w=GATES[0].wide,side=(LONG-w)/2
    const panes=open?SIDES.map(t=>[z+t*(w+side)/2,y,side,high]).concat([[z,DECK+GATES[0].high+.75,w,1]]):[[z,y,LONG-.06,high]]
    add('glass'+k+(s<0?'L':'R'),2.4,60,[stand(open?'pierGate':'pierGlass',s*H,0,z,FRAME,{q:turned(s)}),...panes.map(([v,u,long,tall])=>part(s*H,u,v,.05,tall,long,CLEAR,M.GLASS))],['deck'+k],
      {joint:.4,brittle:true,whole:true,crumbles:true,hulls:panes.map(([v,u,long,tall])=>hull(s*H,u,v,.18,tall,long-PLAY))})
  }
}
export function pier(kit,plan){
  const gates=GATES.filter(g=>g.pier===plan.id)
  const {walks}=kit.city.concourse
  for(let n=0;n<COUNT/GROUP;n++){
    const members=[],add=(id,mass,hp,parts,on=[],more={})=>members.push(member(id,mass,hp,parts,on,more))
    for(let j=0;j<GROUP;j++)length(add,n*GROUP+j,(j-(GROUP-1)/2)*LONG,gates)
    if(n===COUNT/GROUP-1)head(add,(GROUP/2)*LONG)
    cafe(kit,add,plan,n)
    const middle=plan.z0+(n+.5)*GROUP*LONG,def=kit.structure({name:'Pier '+plan.id,category:'structure',x:plan.x,y:FLOOR,z:middle,yaw:0,members})
    for(let j=0;j<GROUP;j++)if(inRun(n*GROUP+j))for(const way of SIDES)walks.push({def,id:'deck'+(n*GROUP+j),x:plan.x,y:FLOOR+DECK,z:middle+(j-(GROUP-1)/2)*LONG,way})
  }
}
// The far end: a wall of glass that looks out over the taxiway.
const DOOR=1.1
function head(add,z){
  const last=COUNT-1
  add('head',5,90,[...[-9,-4.5,0,4.5,9].map(x=>part(x,(DECK+pierRoof(x))/2,z,.12,pierRoof(x)-DECK,.24,FRAME,M.PLAIN)),part(0,DECK+1.1,z,H*2,.08,.16,FRAME,M.PLAIN),
    ...SIDES.map(s=>part(s*(H+DOOR)/2,(DECK+EAVES)/2,z,H-DOOR,EAVES-DECK,.05,CLEAR,M.GLASS)),part(0,(DECK+2.7+EAVES)/2,z,DOOR*2,EAVES-DECK-2.7,.05,CLEAR,M.GLASS),
    ...SIDES.map(s=>part(s*DOOR,DECK+1.35,z,.14,2.7,.3,FRAME,M.PLAIN)),part(0,DECK+2.74,z,DOOR*2+.14,.16,.3,0x2f9e5b,M.PLAIN),
    part(0,EAVES+1.2,z,H*1.35,2.4,.05,CLEAR,M.GLASS),part(0,LOW/2,z,CORE*2,LOW,.3,0xd9dcda,M.PLAIN)],['deck'+last],
    {brittle:true,whole:true,joint:.4,hulls:[...SIDES.map(s=>hull(s*(H+DOOR)/2,(DECK+EAVES)/2,z,H-DOOR,EAVES-DECK,.2)),hull(0,(DECK+2.7+EAVES)/2,z,DOOR*2,EAVES-DECK-2.7,.2),hull(0,LOW/2,z,CORE*2,LOW,.34)]})
  // Through the door in the middle one gets down to the aircraft.
  const at=z+1.35,low=vec(DOOR+8.6,.02,at),high=vec(DOOR+.3,DECK,at),flight=stairs(low,high,2)
  add('exit',2.4,80,[part(0,DECK-.08,at,DOOR*2+.7,.16,2.4,0x8f989b,M.VENT),part(-DOOR-.3,DECK+.55,at,.06,1.1,2.4,0xf0b722,M.METAL),part(0,DECK+1.08,at+1.17,DOOR*2+.7,.06,.06,0xf0b722,M.METAL),part(0,DECK+.55,at+1.17,DOOR*2+.7,.05,.05,0xf0b722,M.METAL),
    ...[-DOOR,DOOR].map(x=>part(x,DECK/2-.08,at+1,.14,DECK-.16,.14,0x8f989b,M.METAL)),...flight.parts],['deck'+last],
    {whole:true,joint:.7,hulls:[hull(0,DECK-.08,at,DOOR*2+.7,.16,2.4),hull(-DOOR-.3,DECK+.55,at,.1,1.1,2.4),hull(0,DECK+.55,at+1.17,DOOR*2+.7,1.1,.1),...flight.hulls]})
}
