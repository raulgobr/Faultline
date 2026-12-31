import {MAT as M,ID,rot} from './common.js'
import {coach} from './automotive-coach.js'
import {Mesh,merge,block,vertex} from './automotive-mesh.js'

// The patrol car wears the saloon's pressings, stretched onto its own longer
// chassis so that the wheel openings land on its axles.
const K=[1.09,1.11,1.0632],SHIFT=-.0316
const WHITE=0xf0f0ea,TRIM=0x14171b,HEAD=0xfff3d9,STOP=0xca2a19
const DARK=0x2a3136,BLACK=0x101419,IRON=0x44484a,BLUE=0x104483
const FLASH=0xff241d,AZURE=0x176eff,COLD=0xcadfff
const SIDES=[-1,1]
const solid=new Set(['Shell','Glass'])
export const fit=([x,y,z])=>[x*K[0],y*K[1],z*K[2]+SHIFT]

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
  for(const side of SIDES)for(const [piece,color] of [['Head',HEAD],['Stop',STOP]]){
    const {p,s,yaw}=lamp[piece],[x,y,z]=fit(p)
    box(side*x,y,z,s[0]*K[0],s[1]*K[1],s[2],color,M.GLOW,rot(0,side*yaw),'saloon'+piece+(side>0?'R':'L'))
  }
  const tail=fit(body.skin.on(body.skin.length,spec.plates[1]))
  box(0,tail[1],tail[2]+.003,.35,.165,.014,0xf0c478,M.PLAIN,ID,'trim')
  const {house}=body,along=house.find(['z',-.05]),glass=house.row(house.find(['r',.36]),.12,.012)
  return {
    roof:roofHeight(),side:fit(body.skin.on(body.skin.find(['z',.1]),.54))[0],
    // Where a lamp can sit against the foot of the rear screen.
    rear:{at:fit(glass),q:rot(-Math.asin(glass[4]))}
  }
}
export function roofHeight(){
  const {body}=coach('saloon')
  return fit(body.roof(body.house.find(['z',-.05]),0))[1]
}

// ---- What makes it a police car. Each shape has a rich twin for close views,
// see tools/models/ambulance-patrol.mjs, that is built on the same measures.
export const BAR={y:[.44,.66],z:-2.575,x:.479}
export const LAMPS={wide:1.24,deep:.276,lift:.1,z:-.05,at:n=>.078+n*.151}
export const SPOT=[-.9,1.22,-.86],AERIAL=[-.592,1.05,1.945]
const TEXT={y:.6,z:.02,wide:1.2}

// Strokes from x,y to x,y on a grid of four by six.
const strokes={P:'0006 0646 4643 4303',O:'0006 0646 4640 4000',L:'0600 0040',I:'0646 2620 0040',C:'4606 0600 0040',E:'4606 0600 0040 0333'}
// A place on the flank of the car, from metres along it and above the road.
export function onFlank(side,z,y,lift){
  const {skin}=coach('saloon').body,p=skin.on(skin.find(['z',(z-SHIFT)/K[2]]),y/K[1],lift)
  const [x,h,l]=fit(p)
  return [side*x,h,l,side*p[3],p[4],p[5]]
}
function marks(){
  const mesh=new Mesh(),text='POLICE',k=TEXT.wide/(text.length*6-2),w=k*.5
  for(const side of SIDES)[...text].forEach((c,i)=>{
    const at=(x,y)=>{
      const p=onFlank(side,TEXT.z+side*(TEXT.wide/2-(6*i+x)*k),TEXT.y+(y-3)*k,.007)
      return vertex(p,p.slice(3),x,y)
    }
    for(const [a,b,c1,d] of strokes[c].split(' ').map(s=>[...s].map(Number))){
      const l=Math.hypot(c1-a,d-b),x=(c1-a)/l*w/k,y=(d-b)/l*w/k
      mesh.quad(at(a-x+y,b-y-x),at(c1+x+y,d+y-x),at(c1+x-y,d+y+x),at(a-x-y,b-y+x))
    }
  })
  return mesh
}
let shapes=null
export function patrolShapes(){
  if(shapes)return shapes
  const roof=roofHeight(),y=roof+LAMPS.lift,rail=(h,w)=>block([0,h,BAR.z],[w,.04,.04],.014)
  const meshes={
    patrolBar:merge(rail(BAR.y[0],1.5),rail(BAR.y[1],1.5),rail(.87,.96),...SIDES.flatMap(s=>[
      block([s*BAR.x,.62,-2.555],[.075,.64,.1],.02),block([s*.75,.55,BAR.z],[.036,.2,.036],.012)])),
    patrolLamps:merge(block([0,y-.052,LAMPS.z],[LAMPS.wide,.05,LAMPS.deep],.012),block([0,y+.05,LAMPS.z],[LAMPS.wide,.014,LAMPS.deep*.94],.005),
      ...SIDES.map(s=>block([s*.384,y-.1,LAMPS.z],[.11,.08,.205],.012))),
    // Spotlight at the driver's pillar, aerial on the boot.
    patrolGear:merge(block(SPOT,[.13,.13,.12],.045),
      ...Array.from({length:4},(_,i)=>block([AERIAL[0],AERIAL[1]+.125+i*.25,AERIAL[2]+.037+i*.075],[.01,.25,.01],.003))),
    patrolMarks:marks()
  }
  shapes={}
  for(const [name,mesh] of Object.entries(meshes)){
    const box=mesh.bounds()
    shapes[name]={mesh:mesh.pack(box),box}
  }
  return shapes
}

// ---- The model for buildUnit(). `wheel` is the one all units share.
export function patrol(m,wheel){
  const {box,hull,muzzle,flash}=m,all=patrolShapes()
  const piece=(name,color,mat,flags)=>{
    const {p,s}=all[name].box
    return Object.assign(box(...p,...s,color,mat,ID,name),flags)
  }
  hull(0,.63,0,1.98,.75,4.88,65)
  hull(0,1.27,.28,1.74,.65,2.53,19)
  for(const z of [-1.52,1.51])hull(0,.24,z,2.04,.48,.67,8)
  box(0,.4,.02,1.3,.28,3.9,DARK)
  const {roof,rear}=patrolBody(box,BLUE),y=roof+LAMPS.lift
  piece('patrolBar',DARK,M.PLAIN);piece('patrolLamps',BLACK,M.METAL)
  piece('patrolGear',DARK,M.PLAIN,{thin:true,near:true});piece('patrolMarks',WHITE,M.PLAIN,{thin:true})
  for(const s of SIDES){
    const colour=s<0?FLASH:AZURE,group=+(s>0)
    for(const z of [-1.52,1.51])wheel(m,s,.862,z,.372,.226,IRON,{face:'steel',rim:.64})
    // On the push bar, at the foot of the rear screen, and on the roof.
    flash(s*.3,.765,BAR.z-.012,.17,.055,.03,colour,group,ID,'ledModule')
    flash(s*rear.at[0],rear.at[1],rear.at[2],.319,.06,.023,colour,group,rear.q,'ledModule')
    for(let n=0;n<4;n++)flash(s*LAMPS.at(n),y+.007,LAMPS.z,.143,.07,.236,n?s>0?AZURE:FLASH:COLD,group,ID,'ledModule')
  }
  muzzle(0,1.854,-.24)
}
