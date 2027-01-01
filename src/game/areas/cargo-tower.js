import {MAT as M,part,vec} from '../common.js'
import {freight} from './cargo-models.js'
import {AMBER,FLOOR,RED_LIGHT,WHITE_LIGHT,hull,lamp,member,trim} from './airport-parts.js'
import {TOWER} from './cargo-plan.js'

// The control tower of the large airport, 80 m high. Every length of the shaft carries
// what is above it, so whoever breaks one brings down the cab. FLIGHTS closes the
// airport when it falls: `city.flightTower` is this structure, called 'Tower'.
const WHITE=0xe9e8e2,RING=6.5,RINGS=8,SHAFT=8.8
export const CAB=SHAFT+RING*RINGS+8+4.6     // height of the floor of the cab

export function flightTower(kit,{x,z}=TOWER){
  const members=[],concrete=(name,y,k=1)=>freight(name,WHITE,{at:vec(0,y),k:[k,1,k],mat:M.CONCRETE})
  const ring=(id,on,y,name,r,h,mass,hp,extra=[],rest={})=>members.push(member(id,mass,hp,[concrete(name,y),...extra],on,{hulls:[hull(0,y+h/2,0,r*1.7,h,r*1.7)],...rest}))
  members.push(member('base',420,620,[freight('atcBase',WHITE,{mat:M.CONCRETE}),trim(kit.sign('BREAKWATER TOWER',0,4.62,9.28,8.4,.5,0x22343c)),
    ...[-9,-4.5,4.5,9].map(u=>lamp(u,4.24,7.4,2.4,.05,.3,AMBER))],[],{brittle:true,hulls:[hull(0,4.5,0,26,9,18)]}))
  for(let i=0;i<RINGS;i++){
    const y=SHAFT+i*RING,k=1.1-i*.025
    members.push(member('shaft'+i,120-i*5,430,[concrete('atcShaft',y,k),lamp(0,y+3.03,3.75*k,1.7,.08,.05,AMBER)],[i?'shaft'+(i-1):'base'],{brittle:true,hulls:[hull(0,y+RING/2,0,7*k,RING,6.6*k)]}))
  }
  const top=SHAFT+RING*RINGS
  ring('neck',['shaft'+(RINGS-1)],top,'atcNeck',6.4,8,170,420,[],{brittle:true,hulls:[hull(0,top+2,0,8,4,8),hull(0,top+6,0,13.4,4,13.4)]})
  ring('gallery',['neck'],top+8,'atcGallery',9,4.6,90,300,[],{brittle:true})
  members.push(
    member('cab',44,190,[concrete('atcCab',CAB),lamp(0,CAB+4.92,0,8.4,.05,8.4,AMBER,'barrel')],['gallery'],{hulls:[hull(0,CAB+.5,0,14.6,1,14.6),hull(0,CAB+5.2,0,15.6,.7,15.6),hull(0,CAB+2.6,0,2.6,4.4,2.6)]}),
    // The glass goes first, and the wind blows through the cab.
    member('glass',5,34,[freight('atcPanes',0x5f8086,{at:vec(0,CAB),mat:M.GLASS})],['cab'],{joint:0,hulls:glassHulls()}),
    member('roof',38,200,[concrete('atcRoof',CAB+5.6)],['cab'],{hulls:[hull(0,CAB+6.1,0,17.6,1,17.6)]}),
    member('radar',3,70,[freight('atcRadar',0xd8581f,{at:vec(0,CAB+7.85)})],['roof'],{spin:1.1,hulls:[hull(0,CAB+10,0,7.4,1.6,1.4)]}),
    member('mast',1.4,60,[freight('atcMast',WHITE,{at:vec(5.8,CAB+6.4,-5.6)}),lamp(5.8,CAB+16.5,-5.6,.5,.6,.5,RED_LIGHT,'ball'),lamp(6.1,CAB+15.8,-5.6,.3,.3,.3,RED_LIGHT,'ball')],['roof'],{hulls:[hull(5.8,CAB+11,-5.6,1.2,9.4,1.2)]}))
  for(const [k,a] of [0,1,2,3].entries())members.at(-3).parts.push(lamp(Math.sin(a*1.57+.8)*10.2,CAB+6.75,Math.cos(a*1.57+.8)*10.2,.4,.3,.4,k%2?RED_LIGHT:WHITE_LIGHT,'ball'))
  const tower=kit.structure({name:'Tower',category:'structure',x,y:FLOOR,z,yaw:0,members})
  kit.city.flightTower=tower
  kit.place('Airport control tower',x,z,'tower')
  return tower
}
// The twelve panes as six thin boxes.
function glassHulls(){
  return [0,1,2,3,4,5].map(i=>{
    const a=i/6*Math.PI*2,q=part(0,0,0,1,1,1,0).q.clone().setFromAxisAngle(vec(0,1,0),a)
    return {p:vec(Math.sin(a)*8.1,CAB+3,Math.cos(a)*8.1),s:vec(8.6,3.8,.3),q}
  })
}
