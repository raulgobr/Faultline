import {MAT as M,ID,rot} from './common.js'
import {coach} from './automotive-coach.js'

// The patrol car wears the saloon's pressings, stretched onto its own longer
// chassis so that the wheel openings land on its axles.
const K=[1.09,1.11,1.0632],SHIFT=-.0316
const WHITE=0xf0f0ea,TRIM=0x14171b,HEAD=0xfff3d9,STOP=0xca2a19
const solid=new Set(['Shell','Glass'])
const fit=([x,y,z])=>[x*K[0],y*K[1],z*K[2]+SHIFT]

// Parts seen only up close are marked near, and far takes their place. The
// Canvas fallback draws boxes, so it skips the pieces that share one.
export function patrolBody(box,livery){
  const {boxes,lamp,body,spec}=coach('saloon')
  const mesh=(piece,color,mat,flags,level='')=>{
    const {p,s}=boxes[piece],size=s.map((v,k)=>v*K[k])
    return Object.assign(box(...fit(p),...size,color,mat,ID,'saloon'+piece+level),{thin:!solid.has(piece)},flags)
  }
  for(const [piece,color] of [['Shell',WHITE],['Black',TRIM],['Lens',0x7a1015]]){
    mesh(piece,color,M.CAB,{near:true})
    mesh(piece,color,M.CAB,{far:true},'Far')
  }
  mesh('Cage',WHITE,M.CAB)
  mesh('Seals',TRIM,M.PLAIN)
  mesh('Glass',0x15232c,M.GLASS,{param:2})
  for(const piece of ['Bonnet','Nose','Tail'])mesh(piece,WHITE,M.CAB,{near:true})
  mesh('Bright',0xc9ccce,M.CAB,{near:true})
  mesh('Livery',livery,M.CAB,{near:true})
  // The light shell is coarser, so its livery stands off a little further.
  mesh('Livery',livery,M.CAB,{far:true}).s.x*=1.02
  for(const side of [-1,1])for(const [piece,color] of [['Head',HEAD],['Stop',STOP]]){
    const {p,s,yaw}=lamp[piece],[x,y,z]=fit(p)
    box(side*x,y,z,s[0]*K[0],s[1]*K[1],s[2],color,M.GLOW,rot(0,side*yaw),'saloon'+piece+(side>0?'R':'L'))
  }
  const tail=fit(body.skin.on(body.skin.length,spec.plates[1]))
  box(0,tail[1],tail[2]+.003,.35,.165,.014,0xf0c478,M.PLAIN,ID,'trim')
  const {house}=body,along=house.find(['z',-.05]),glass=house.row(house.find(['r',.36]),.12,.012)
  return {
    roof:fit(body.roof(along,0))[1],side:fit(body.skin.on(body.skin.find(['z',.1]),.54))[0],
    // Where a lamp can sit against the foot of the rear screen.
    rear:{at:fit(glass),q:rot(-Math.asin(glass[4]))}
  }
}
