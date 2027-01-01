import {MAT as M,ID,TAU,rot,vec} from '../common.js'
import {pine} from './pinewood-models.js'
import {pile,trunk} from './pinewood-logs.js'
import {boardStack} from './pinewood-boards.js'
import {burner,dustHouse,gate,hall,loadedTrailer,logCrane} from './pinewood-mill.js'
import {village,conifer,firewood,growth,park,patch,puddle,table} from './pinewood-town.js'
import {logCabin} from './pinewood-cabins.js'
import {camp,lookout} from './pinewood-camp.js'
import {northLine} from '../north-line.js'
import {BELT,FLOOR,HALL,LEFT,LINE,PILES,POND,RIGHT,SAW_AT} from './pinewood-plan.js'

// Pinewood, a timber town in the forest: the sawmill between its yards, the log
// cabins east of it, the shops and the camp across Timber Road, the rangers on
// the corner. Where things are stands in pinewood-plan.js.
const DUST=0xc9ab78,EARTH=0x6b5b46

// Ground of the mill: trodden earth, lanes that the lorries have ploughed up, bark
// and sawdust where wood is cut, grass only at the edges.
function yard(kit){
  const {rng}=kit,put=(name,u,v,k=1)=>growth(kit,name,u,v,k)
  // Bare earth wherever there is work. Each sheet lies a little higher than the
  // one before, or they would flicker where two of them meet.
  for(const [i,[u,v,w,d]] of [[-884,-1094,112,86],[-950,-1143,88,40],[-962,-1047,66,51],[-822,-1112,51,101],[-872,-1037,74,32],[-962,-1098,66,62]].entries())
    kit.box(u,.262+i*.004,v,w,.004,d,EARTH,M.PLAIN,rot(0,i%2*Math.PI),'pineYard')
  let level=0
  const lane=(x0,z0,x1,z1,wide=7)=>{
    const dx=x1-x0,dz=z1-z0,long=Math.hypot(dx,dz)+wide*.7,q=rot(0,Math.atan2(dx,dz)),x=(x0+x1)/2,z=(z0+z1)/2
    kit.box(x,.29+(level+=.002),z,wide,.004,long,EARTH,M.PLAIN,q,'pineLane')
    kit.box(x,.322,z,wide,.004,long*.94,0x3d2f22,M.PLAIN,q,'pineHaul')
  }
  lane(-884,-1016,-884,-1064);lane(-884,-1064,-930,-1066);lane(-930,-1066,-941,-1120);lane(-941,-1120,-938,-1160)
  lane(-884,-1064,-838,-1066);lane(-838,-1066,-836,-1158);lane(-836,-1158,-938,-1160);lane(-930,-1066,-988,-1068)
  for(const [u,v,w,d] of [[-884,-1064,15,13],[-934,-1068,14,13],[-838,-1066,14,14],[-836,-1156,13,12],[-938,-1158,14,12],[-951,-1097,16,16],[-918,-1142,16,15]])patch(kit,u,v,w,d,'pineMud',.286)
  for(const [u,v,w,d,t] of [[-886,-1040,3.4,1.5,1.5],[-882.6,-1052,2.6,1.2,1.6],[-908,-1065.6,4,1.7,.1],[-938.6,-1092,3,1.6,1.2],[-836.8,-1100,3.6,1.5,1.5],[-880,-1159.4,4.4,1.8,0]])puddle(kit,u,v,w,d,t)
  // Bark, sawdust and wet spots, trodden into the earth.
  for(let i=0;i<44;i++){
    const u=-988+rng()*184,v=-1158+rng()*130,k=1.6+rng()*4.5
    if(Math.abs(u-HALL.x)<28&&Math.abs(v-HALL.z)<12||Math.hypot(u-POND.x,v-POND.z)<20)continue
    kit.box(u,.316,v,k*(1+rng()),.004,k,i%4===1?0x9a7d55:[0x4f4034,0x42362b,0x5b4a3b][i%3],M.PLAIN,rot(0,rng()*3),'pineBark')
  }
  // What grows where nobody drives, and the stumps of what stood here.
  for(let i=0;i<46;i++){
    const u=rng(),side=i%4,along=side<2?[-994+196*u,side?-1162.4:-1021.6]:[side===2?-994.6:-797.6,-1162+140*u]
    if(Math.abs(along[0]+884)>12||side>1)put(['fern','fern','juniper','fern','thicket','fern','stub'][i%7],along[0]+rng()*1.6,along[1]+(side===0?1:-1)*rng(),.8+rng()*.6)
  }
  for(let i=0;i<12;i++)put(i%4?'stub':'fern',-928+i*4.7+rng()*2,-1161.5+(i%3)*2.2,.7+rng()*.5)
  kit.box(HALL.x,FLOOR,HALL.z,HALL.bays*HALL.bay+3,.05,HALL.wide+2.4,0x8f897c,M.CONCRETE)
  // Sawdust lies thick under the saw and thins out towards the yard.
  for(const [u,v,r,h] of [[SAW_AT-1.6,LINE-1.5,2.2,.6],[RIGHT-13.5,BELT.z-2.1,1.9,.5],[-868,-1115.4,3,.7],[-871,-1121,2.6,.5]])
    kit.box(u,FLOOR+.03,v,r*2,h,r*1.7,DUST,M.PLAIN,rot(0,rng()*3),'orb')
  for(const [u,v,w,d] of [[SAW_AT-.8,LINE+.5,8,5],[RIGHT-9,LINE-2.4,7,4.4],[LEFT+8,LINE+2,5,4],[RIGHT-13.5,LINE+1.6,5,4]])kit.box(u,FLOOR+.036,v,w,.012,d,DUST,M.PLAIN,rot(0,rng()*3),'pineDust')
  kit.box(LEFT-4,FLOOR+.02,LINE+2,7,.012,6,DUST,M.PLAIN,ID,'pineDust')
}
function pond(kit){
  const {x,z,rx,rz}=POND,{rng}=kit
  kit.box(x,.262,z,rx*2+2.4,.03,rz*2+2.4,0x4d4334,M.PLAIN,ID,'drum')
  kit.box(x,.283,z,rx*2,.03,rz*2,0x1c2a22,M.GLASS,ID,'drum')
  // Trunks lie in the water until something moves them.
  for(let i=0;i<13;i++){
    const u=rng()*TAU,k=Math.sqrt(rng())*.66
    const a={long:6*(.92+.1*rng()),color:0x5d4836,thick:.96,turn:rng()*TAU,name:i%2?'pineLogA':'pineLogB'}
    const q=rot(0,.35+(rng()-.5)*.5).multiply(rot(0,0,TAU/4)),o=trunk(null,a,vec(x+Math.sin(u)*k*rx,.33,z+Math.cos(u)*k*rz),q)
    kit.city.props.push(o)
  }
}
// Lorries that wait for their load or bring it, the machine that fells the trees,
// the office at the gate and the cars of those who work here.
function traffic(kit){
  const load=(x,z,turn)=>pile(kit,x,z,{turn,wide:4,rows:4,floor:1.56,stakes:false})
  loadedTrailer(kit,-916,-1050,-.06,load)
  loadedTrailer(kit,-960,-1067.4,.03,load)
  park(kit,-926.6,-1049.4,TAU/4,'lorry')
  park(kit,-850,-1070,TAU/4,'lorry')
  park(kit,-832,-1112,0,'lorry')
  // Anybody can take the harvester, it stands at the edge of the wood.
  park(kit,-905,-1160,2.2,'harvester')
  logCabin(kit,{x:-908,z:-1031,yaw:TAU/4,panels:1,antlers:true,name:'Mill office'})
  for(const [i,x] of [-874,-870.4,-866.8,-859.6,-856].entries())park(kit,x,-1030,i%2?0:TAU/2,['suv','hatch','van','suv','car'][i])
  firewood(kit,-912.6,-1036,.1)
  table(kit,-898,-1026,.3)
  // Bark, slabs and stumps that nobody has cleared away.
  for(const [x,z,w,h,d] of [[-931,-1149,9,2.6,6],[-925,-1134,5,1.4,4],[-908,-1147,6,1.5,4.4]])kit.box(x,.2,z,w,h,d,0x5a4433,M.BARK,rot(0,x),'orb')
  for(const [x,z,t] of [[-899,-1112,.2],[-894,-1113.4,-.1],[-889.4,-1116,1.5]])kit.prop('slabs',x,z,vec(3.6,1.4,2.7),[pine('pineSlabs',0,0,0,0x9a7850,M.WOOD)],rot(0,t),null,FLOOR).mass=1.6
}
export function pinewood(kit){
  yard(kit)
  pond(kit)
  hall(kit)
  dustHouse(kit)
  burner(kit)
  logCrane(kit)
  gate(kit)
  traffic(kit)
  for(const [i,a] of PILES.entries())pile(kit,a.x,a.z,{wide:7+(i%3),rows:5+(i%2)})
  // The packs of boards wait in rows to be fetched, the best under a roof.
  for(const [i,x] of [-852,-846,-828,-822,-812,-806].entries())for(let k=0;k<7;k++)if((i*5+k*3)%8>1)boardStack(kit,x,-1152+k*12.4,1+(i+k)%3,i%2?.02:-.03)
  for(let i=0;i<3;i++)boardStack(kit,BELT.to+3+i*4.6,LINE-3,1+i%2,TAU/4)
  // Spruces that were left standing along the street and in the corners.
  for(const [x,z] of [[-996,-1020],[-990,-1026],[-977,-1021],[-938,-1023],[-926,-1021],[-917,-1026],[-862,-1022],[-851,-1026],[-840,-1021],[-826,-1025],[-812,-1022],[-800,-1030],[-797,-1046],[-803,-1072],[-798,-1096],[-802,-1118],[-997,-1066],[-996,-1132]])conifer(kit,x,z)
  village(kit)
  camp(kit)
  lookout(kit)
  kit.structure(northLine())
  kit.place('PINEWOOD TIMBER',HALL.x,HALL.z,'landmark')
  kit.place(kit.area.name,(kit.area.left+kit.area.right)*28,(kit.area.top+kit.area.bottom)*28)
}
