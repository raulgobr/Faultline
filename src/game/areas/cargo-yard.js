import {ID,MAT as M,part,rot,vec} from '../common.js'
import {loose,parked,thing} from './cargo-parts.js'
import {CHALK,FLOOR,SIDES,WHITE_LIGHT,hull,lamp,member,trim} from './airport-parts.js'
import {barrier,bench,busShelter,floodMast} from './airport-props.js'
import {layers,ASPHALT} from './airport-ground.js'
import {west} from './west-models.js'
import {works} from './works-models.js'
import {container,stack} from './docks-stacks.js'
import {TOWER} from './cargo-plan.js'

// North of the road: lorries wait for a dock, drivers eat, buses sleep. From west to east
// the bus depot, the cars of the crews, the yard for lorries, canteen, police, tower.
const PAINTS=[0xe8e4da,0xc23b22,0x1f5f86,0xe0a21c,0x2f7a4f,0xd9d5c8,0x3a4348],YARD=[-700,-456]

export function yard(kit){
  const customers=[]
  paving(kit)
  lorries(kit,customers)
  buses(kit)
  houses(kit)
  cars(customers)
  power(kit)
  ;(kit.city.yards??=[]).push({area:kit.area.id,customers})
  kit.place('Lorry yard',(YARD[0]+YARD[1])/2,578,'place')
}
function paving(kit){
  const {pave,paint}=layers(kit)
  pave(YARD[0],YARD[1],550,603,ASPHALT,.256);pave(-996,-800,550,603,ASPHALT,.256);pave(-446,-342,550,603,ASPHALT,.256)
  for(let x=YARD[0]+8;x<YARD[1]-8;x+=4.4)for(const z of [563,592])paint(x-.06,x+.06,z-7,z+7,CHALK,.27)
  for(let x=-992;x<-914;x+=2.8)for(const z of [561,590])paint(x-.05,x+.05,z-2.6,z+2.6,CHALK,.27)
}
// Trailers stand in two rows, some with a lorry between them. One gate leads in, one out.
function lorries(kit,customers){
  let n=0
  for(const [z,yaw] of [[563,Math.PI],[592,0]])for(let x=YARD[0]+10.2;x<YARD[1]-8;x+=4.4){
    n++
    if(n%13===3)customers.push({p:vec(x,.25,z),turn:yaw+Math.PI,kind:'lorry'})
    else if(n*5%11<3)thing(kit,'cgoVan',PAINTS[n%PAINTS.length],x,z,[2.55,4.1,13.4],yaw,7.4,{kind:'loader',hulls:[[0,2.65,0,2.5,2.9,13.3],[0,.6,3.9,2.3,1.1,3.6],[0,.6,-3.3,1.6,1.1,.3]]})
  }
  // At the docks: the back of the trailer against the cushions.
  for(const [i,x] of [-692.5,-672.5,-652.5,-627.5,-597.5,-546.5,-526.5,-496.5,-430.5,-405.5,-370.5].entries()){
    if(i%4===2){customers.push({p:vec(x,.26,643.7),turn:Math.PI,kind:'lorry'});continue}
    thing(kit,'cgoVan',PAINTS[(i*3+1)%PAINTS.length],x,642.3,[2.55,4.1,13.4],0,7.4,{kind:'loader',hulls:[[0,2.65,0,2.5,2.9,13.3],[0,.6,3.9,2.3,1.1,3.6],[0,.6,-3.3,1.6,1.1,.3]]})
  }
  // Boxes that came by sea and go on by air.
  for(const [u,v,n] of [[-690,577,2],[-676,577,3],[-610,577.5,1],[-566,577,3],[-552,577,2],[-496,577.5,2]])stack(kit,u,v,Array.from({length:n},()=>container(kit)),0,.25)
  for(const x of [-690,-470]){
    barrier(kit,x-4.6,603.6,0);barrier(kit,x+4.6,603.6,Math.PI)
    gate(kit,x)
  }
  for(const x of [-640,-520])floodMast(kit,x,577.5,0)
}
// A roof over the gate, with a hut for whoever opens it.
function gate(kit,x){
  const members=[]
  for(const [id,u] of [['a',-6.4],['b',0],['c',6.4]])members.push(member(id,1.4,90,[part(u,2.8,0,.4,5.6,.4,0xd9d5c8,M.METAL),part(u,.5,0,.9,1,2.4,0xf0b722,M.STRIPE)],[],{hulls:[hull(u,2.8,0,.5,5.6,.5),hull(u,.5,0,.9,1,2.4)]}))
  members.push(member('roof',5,100,[part(0,5.75,0,15.4,.5,7,0x2c6386,M.METAL),part(0,5.46,0,15,.08,6.6,CHALK,M.PLAIN),...[-3.2,3.2].map(u=>lamp(u,5.4,0,2.6,.05,.5,WHITE_LIGHT)),...SIDES.map(s=>trim(kit.sign('CARGO CITY',0,5.75,s*3.52,7.4,.42,CHALK,s>0?ID:rot(0,Math.PI))))],['a','b','c'],{needs:2,hulls:[hull(0,5.75,0,15.4,.5,7)]}))
  kit.structure({name:'Gate of the lorry yard',category:'structure',x,y:FLOOR,z:600.6,yaw:0,members})
  loose(kit,'kiosk',x+1.2,597.4,[2.4,2.7,1.8],[part(0,1.25,0,2.3,2.5,1.7,0xd9d5c8,M.PLAIN),part(0,1.7,0,2.34,.9,1.74,0x11171c,M.GLASS),part(0,2.6,0,2.6,.16,2,0x2c6386,M.METAL)],0,1.2)
}
// Long buses that carry passengers to planes without a bridge.
function buses(kit){
  parked(kit,...[-890,-884,-878,-863,-857].map((x,i)=>['apronbus',x,566,i%2?0:Math.PI]))
  const members=[]
  for(let i=0;i<4;i++){
    const u=-22+i*14.6
    members.push(member('p'+i,2,100,[-7,7].map(v=>part(u,3,v,.42,6,.42,0x59646a,M.METAL)),[],{hulls:[-7,7].map(v=>hull(u,3,v,.5,6,.5))}))
    if(i)members.push(member('r'+i,5,90,[part(u-7.3,6.2,0,14.6,.36,19,0xa9adab,M.METAL),part(u-7.3,6.2,9.6,14.6,.7,.2,0x2c6386,M.METAL),...[-4,4].map(v=>lamp(u-7.3,5.98,v,3,.05,.4,WHITE_LIGHT))],['p'+(i-1),'p'+i],{needs:2,hulls:[hull(u-7.3,6.2,0,14.5,.4,19)]}))
  }
  kit.structure({name:'Bus depot',category:'structure',x:-872,y:FLOOR,z:566,yaw:0,members})
  busShelter(kit,-820,606,Math.PI);busShelter(kit,-430,606,Math.PI)
  kit.place('Bus depot',-872,572,'place')
}
function houses(kit){
  const house=(x,z,nx,nz,levels,style,name,color,tint)=>kit.tower(x,z,{nx,nz,levels,style,site:{name,kind:'office',color,tint}})
  house(-741,583,4,3,3,3,'CREW LOUNGE',0x2c6386,0x8c8778)
  house(-424,585,5,3,2,5,'CANTEEN',0xb8521f,0xa09684)
  house(-374,586,3,3,2,2,'POLICE POST',0x1f4f86,0x7f8a90)
  for(const x of [-440,-432,-416,-408])bench(kit,x,599,Math.PI)
  for(const x of [-396,-446,-722,-762])kit.tree(x,600.5,.9+kit.rng()*.3)
  kit.vehicle('patrol',-360,594,Math.PI)
  kit.place('Canteen',-424,585,'place')
}
function cars(customers){
  for(const [i,[x,z]] of [[-990.6,561],[-985,561],[-976.6,561],[-968.2,561],[-954.2,561],[-945.8,561],[-990.6,590],[-979.4,590],[-965.4,590],[-951.4,590],[-937.4,590],[-929,590]].entries())
    customers.push({p:vec(x+1.4,.25,z),turn:i%3?0:Math.PI,kind:i%5===2?'van':i%4===1?'suv':'car'})
}
// The generator that starts when the power fails, behind the tower. cargo-works.js.
export const GENERATOR={x:TOWER.x-26,z:TOWER.z-6}
function power(kit){
  const {x,z}=GENERATOR
  const set=loose(kit,'transformer',x,z,[2.2,3.6,4.7],[west('fortGenerator',0,0,0,0x4f6f5a,M.METAL,ID,0,1.44)],0,6)
  set.generator=true
  for(const [i,v] of [-5.4,5.4].entries())loose(kit,'transformer',x-6,z+v*.5,[1.8,2.6,2],[part(0,1,0,1.4,1.7,1.7,0x848d8f,M.METAL),part(0,2.05,0,1.5,.12,1.8,0x3c4245,M.METAL),...[-.5,0,.5].map(u=>works('worksValve',0x6b3a2a,{at:vec(0,2.2,u),k:.55}))],0,3.4).supply=i+1
}
