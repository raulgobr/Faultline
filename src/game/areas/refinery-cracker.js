import {rot,vec,part,ID,MAT as M} from '../common.js'
import {works} from './works-models.js'
import {paint,QUARTER,box,can,tube,bar,pipe,shaped,fine,lamp,fence,ladder,deck,hull,member} from './refinery-parts.js'

// The cat cracker: a concrete table on six legs carries the regenerator, a steel
// frame above it the reactor, and slanting standpipes run between the two.
export function catCracker({fuel=22}={}){
  return [...table(),regenerator(),...frame(),...reactor(fuel),flue(),stairs()]
}
function table(){
  const members=[],legs=[]
  const at=[[-9,-6],[0,-6],[9,-6],[-9,6],[0,6],[9,6]]
  at.forEach(([x,z],i)=>{
    legs.push('leg'+i)
    members.push(member('leg'+i,[],[box(x,7,z,1.7,14,1.7,paint.concrete,M.CONCRETE),box(x,.5,z,2.8,1,2.8,paint.stone,M.CONCRETE)],
      {mass:15,hp:120,hulls:[hull(x,7,z,1.7,14,1.7)]}))
  })
  const top=[box(0,14.5,0,21.4,1.4,15.4,paint.concrete,M.CONCRETE)]
  for(const s of [-1,1]){
    for(let i=-3;i<=3;i++)top.push(fence(i*3,15.2,s*7.6,3))
    for(let i=-2;i<=2;i++)top.push(fence(s*10.6,15.2,i*3,3,QUARTER))
    top.push(lamp(s*10,16.6,7.4,.4),lamp(s*10,16.6,-7.4,.4))
  }
  members.push(member('table',legs,top,{needs:4,mass:90,hp:160}))
  return members
}
// A wide vessel with a funnel below, where air burns the catalyst clean.
function regenerator(){
  const regen=[shaped('worksFunnel',-4.6,10.6,0,8.4,7,8.4,paint.silver),can(-4.6,20,0,8.4,11.8,paint.silver),part(-4.6,25.9,0,8.4,5,8.4,paint.silver,M.METAL,ID,'orb'),
    ...deck(-4.6,21,0,11.2),...deck(-4.6,26.2,0,10.4),ladder(-4.6,15.2,4.3,11.5)]
  regen.push(works('columnTrim',paint.silver,{at:vec(-4.6,15.3),k:[2.1,1.17,2.1]}))
  return member('regenerator',['table'],regen,{mass:85,hp:130,burst:'dust',hulls:[hull(-4.6,20,0,7.4,12,7.4),hull(-4.6,11,0,4,6,4)]})
}
function frame(){
  const members=[],posts=[]
  for(const [i,z] of [[0,-4.4],[1,4.4]]){
    posts.push('frame'+i)
    members.push(member('frame'+i,['table'],[shaped('worksLattice',2,23.4,z,1.5,16.4,1.5,paint.teal),shaped('worksLattice',9,23.4,z,1.5,16.4,1.5,paint.teal),
      shaped('worksLattice',5.5,31.2,z,8.4,1.2,1.2,paint.teal),bar([2,16,z],[9,30,z],.24,paint.teal),bar([9,16,z],[2,30,z],.24,paint.teal)],
    {mass:8,hp:85,hulls:[hull(2,23.4,z,1.1,16.4,1.1),hull(9,23.4,z,1.1,16.4,1.1),hull(5.5,31.2,z,8.4,1,1)]}))
  }
  const floor=[box(5.5,31.9,0,10.4,.3,11.4,paint.iron)]
  for(const s of [-1,1]){
    for(let i=-1;i<=1;i++)floor.push(fence(5.5+i*3.2,32.05,s*5.6,3.2),fence(5.5+s*5.1,32.05,i*3.4,3.4,QUARTER))
    floor.push(lamp(5.5+s*5,33.4,5.4,.4))
  }
  members.push(member('floor',posts,floor,{needs:2,mass:12,hp:80}))
  return members
}
function reactor(fuel){
  const vessel=[shaped('worksFunnel',5.5,28.6,0,6.2,6,6.2,paint.zinc),can(5.5,36.2,0,6.2,9,paint.silver),part(5.5,40.7,0,6.2,4,6.2,paint.silver,M.METAL,ID,'orb'),
    ...deck(5.5,40.6,0,8.2),ladder(5.5,32.1,3.2,9),...pipe([[5.5,42.4,0],[5.5,45.2,0],[12.4,45.2,0],[12.4,15.4,0]],1.5,paint.silver)]
  vessel.push(works('columnTrim',paint.silver,{at:vec(5.5,32.1),k:[1.55,.94,1.55]}))
  const members=[member('reactor',['floor'],vessel,{mass:58,hp:120,fuel,burst:'gas',vessel:{kind:'reactor',d:11,h:40,x:5.5},hulls:[hull(5.5,36.4,0,5.4,11,5.4),hull(12.4,30.4,0,1.4,29.6,1.4)]})]
  // Standpipes, lined with brick and therefore thick.
  members.push(member('riser',['regenerator','reactor'],[tube([-1.6,18,1.4],[5.5,30.6,1.4],1.7,paint.zinc),tube([-1.4,24.4,-1.6],[4.4,34,-1.6],1.4,paint.rust),
    fine(can(-1.6,18,1.4,2.1,.4,paint.dull,M.METAL,'drum'))],{needs:2,mass:9,hp:60}))
  return members
}
function flue(){
  // Flue gas to the chimney at -X.
  return member('flue',['regenerator'],[...pipe([[-4.6,28,0],[-4.6,32.6,0],[-13.4,32.6,0],[-13.4,.4,0]],2.2,paint.silver),box(-13.4,1,0,3.4,2,3.4,paint.concrete,M.CONCRETE)],
    {mass:16,hp:70,burst:'steam',hulls:[hull(-13.4,16.4,0,2,32,2),hull(-9,32.6,0,8.8,2,2)]})
}
function stairs(){
  // A stair tower at the back.
  const tower=[4,12,20,28].map(y=>works('steelMast',paint.iron,{at:vec(-3,y,-10),k:[4.4,8,4.4]}))
  for(let i=0;i<8;i++){
    const y=2+i*4,s=i%2?1:-1
    tower.push(box(-3,y,-10,4.3,.12,4.3,paint.iron),fine(works('worksFlight',paint.yellow,{at:vec(-3,y,-9),q:rot(0,s>0?Math.PI:0)})),fence(-3,y,-12.1,4.2))
    if(i%2)tower.push(lamp(-.9,y+2.4,-12))
  }
  return member('stairs',[],tower,{mass:14,hp:90,hulls:[hull(-3,16,-10,4,32,4)]})
}
