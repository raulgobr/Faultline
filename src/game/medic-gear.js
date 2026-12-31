import {MAT as M,vec,quat,part,link,clamp,UP} from './common.js'
import {Mesh,merge,sheet,block,steps,lathe} from './automotive-mesh.js'
import {displayed} from './motion.js'
import {TAG} from './tracks.js'

// What paramedics carry about: a wheeled stretcher, their bags, and sheets
// over the dead. The head end of a stretcher is its front, at -z.
export const RAISED=.84,LOWERED=.3,LENGTH=1.05
const STEEL=0xb9bfc2,RUBBER=0x15181c,PAD=0x23425e,LINEN=0xe8ebe9,BLANKET=0xd8b04a,STRAP=0x20262b
const BAG=0xd9541e,STRIPE=0xeef2d8,SHROUD=0xdfe3e2,LEVELS=6

// ---- Cloth over a body that lies on its back
// Each entry holds up the cloth: x, z, height and radius.
const HEAD=[[0,-.82,.2,.085]]
const BODY=[...[-.6,-.42,-.24,-.06].flatMap((z,i)=>[-1,0,1].map(k=>[k*(.15-.012*i),z,(k?.19:.225)-.012*i,.05])),
  [-.09,.1,.17,.08],[.09,.1,.17,.08],
  ...[.24,.4,.56,.7].flatMap((z,i)=>[-1,1].map(k=>[k*(.095+.012*i),z,.155-.012*i,.055])),
  [-.12,.83,.23,.035],[.12,.83,.23,.035]]
const drape=(props,x,z,slope)=>{
  let y=-1
  for(const [px,pz,h,r] of props)y=Math.max(y,h-slope*Math.max(0,Math.hypot(x-px,z-pz)-r))
  return y
}
// `floor` is where the cloth lies flat, `hem` how far it reaches to the sides.
function cloth(props,from,to,hem,floor,slope){
  return sheet(steps(-1,1,16),steps(from,to,26),(u,z)=>{
    const x=u*hem*(1+.05*Math.sin(z*7.3)+.03*Math.sin(z*17+u*2)),lift=drape(props,x,z,slope)
    // Loose cloth never lies quite flat, and falls in folds beside the body.
    const fold=.007*Math.sin(x*31+z*9)+.005*Math.sin(z*23-x*13)
    return [x,Math.max(floor(x,z)+Math.max(0,fold)*.8,lift+fold),z]
  },{up:true,h:.012,k:.012})
}
const edge=x=>.09-.55*Math.max(0,Math.abs(x)-.25)

// A blanket over a real body, arms and all, see medic-rider.js. It lies on
// these ridges: from x, z, height and radius to the same at their other end.
const RIDGES=[[0,-.6,.41,.27,0,.02,.37,.25],...[-1,1].flatMap(s=>[[s*.24,-.5,.32,.1,s*.24,.17,.255,.085],
  [s*.1,0,.355,.14,s*.1,.45,.34,.13],[s*.1,.45,.34,.13,s*.105,.82,.285,.11],[s*.12,.86,.385,.08,s*.13,.93,.385,.08]])]
// The rails at its sides are RAIL from the middle.
const SOFT=1.25,RAIL=.306,HEM=.345,FOOT=1.03
function over(x,z,lift=0){
  let y=.185
  for(const [ax,az,ah,ar,bx,bz,bh,br] of RIDGES){
    const dx=bx-ax,dz=bz-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1)
    const d=Math.hypot(x-ax-dx*t,z-az-dz*t),r=ar+(br-ar)*t
    y=Math.max(y,ah+(bh-ah)*t-SOFT*(d<r?d*d/(2*r):d-r/2))
  }
  // Beside the body and beyond the feet it hangs down over the edge.
  const side=clamp((Math.abs(x)-RAIL)/(HEM-RAIL),0,1),end=clamp((z-.97)/(FOOT-.97),0,1),k=Math.max(side*side,end*end)
  y+=.006*Math.sin(x*31+z*9)+.005*Math.sin(z*23-x*13)
  return y*(1-k)+.045*k+lift
}
const WIDTH=[-HEM,-.332,-RAIL,...steps(-.26,.26,12),RAIL,.332,HEM]
const blanket=(rows,lift)=>sheet(WIDTH,rows,(x,z)=>[x,over(x,z,lift),z],{up:true,h:.012,k:.012})

let shapes=null
export function gearShapes(){
  if(shapes)return shapes
  const rail=(x,y,z,l)=>block([x,y,z],[.032,.032,l],.012),bar=(y,z,w=.56)=>block([0,y,z],[w,.03,.03],.012)
  // Turned about an axle across the stretcher.
  const wheel=(x,y,z)=>lathe([[0,-.015],[.05,-.015],[.056,-.02],[.075,-.013],[.075,.013],[.056,.02],[.05,.015],[0,.015]],10)
    .map(v=>{[v[0],v[1],v[2]]=[v[1]+x,y-v[0],v[2]+z];[v[3],v[4]]=[v[4],-v[3]]})
  const tyres=y=>merge(...[-.62,.62].flatMap(z=>[-1,1].map(s=>wheel(s*.25,y,z))))
  const meshes={
    litterFrame:merge(...[-1,1].map(s=>merge(rail(s*.27,0,0,2.42),rail(s*.29,.14,.12,.86),
      ...[-.24,.46].map(z=>block([s*.29,.07,z],[.022,.14,.022],.008)))),...[-1,-.5,0,.5,1].map(z=>bar(-.01,z))),
    litterPad:block([0,.055,0],[.5,.08,1.94],.035),
    litterWheels:tyres(.075),
    litterPillow:block([0,.125,-.78],[.4,.07,.3],.03),
    // Turned down over the chest. Head and shoulders stay free.
    litterBlanket:blanket([...steps(-.5,.97,24),1.01,FOOT],0),
    litterStrap:merge(...[-.2,.44].map(z=>blanket(steps(z-.03,z+.03,2),.009))),
    shroud:cloth([...HEAD,...BODY],-1.06,.98,.5,()=>.012,1.15),
    shroudOnLitter:cloth([...HEAD,...BODY].map(([x,z,h,r])=>[x,z,h+.09,r]),-.99,.95,.33,edge,1.5),
    medicBag:block([0,.15,0],[.24,.27,.46],.05),
    medicBagTrim:merge(block([0,.19,0],[.25,.035,.47],.01),...[-1,1].map(s=>block([s*.121,.12,0],[.012,.1,.1],.004))),
    medicBagGrip:merge(block([0,.32,0],[.035,.02,.2],.008),...[-.09,.09].map(z=>block([0,.295,z],[.03,.05,.02],.006)))
  }
  shapes={}
  for(const [name,mesh] of Object.entries(meshes)){
    const box=mesh.bounds()
    shapes[name]={mesh:mesh.pack(box),box}
  }
  return shapes
}
const piece=(name,color,mat=M.PLAIN)=>{
  const {p,s}=gearShapes()[name].box
  return part(...p,...s,color,mat,undefined,name)
}

// ---- Part lists. They never change, so everybody shares them.

// The legs fold as the deck goes down. A few steps between up and down do.
const folded=[]
function chassis(height){
  const i=Math.round(clamp((height-LOWERED)/(RAISED-LOWERED),0,1)*LEVELS)
  if(folded[i])return folded[i]
  const h=LOWERED+(RAISED-LOWERED)*i/LEVELS,reach=Math.sqrt(.8**2-(h-.1)**2)
  const legs=[-1,1].flatMap(s=>[-1,1].map(k=>link(vec(s*.25,.09,k*.62),vec(s*.25,h-.02,k*(.62-reach)),.03,STEEL,M.METAL)))
  return folded[i]=[...legs,piece('litterWheels',RUBBER,M.PLAIN)]
}
let bare=null
const deck=()=>bare??=[piece('litterFrame',STEEL,M.METAL),piece('litterPad',PAD),piece('litterPillow',LINEN)]
let made=null
const tucked=()=>made??=[...deck(),piece('litterBlanket',BLANKET),piece('litterStrap',STRAP)]
const covered=()=>[...deck(),piece('shroudOnLitter',SHROUD)]
const bagParts=()=>[piece('medicBag',BAG),piece('medicBagTrim',STRIPE),piece('medicBagGrip',STRAP)]
let bagModel=null,shroudModel=null

// ---- Things in the world. `reach` is the radius for the view test.

const thing=(parts,reach)=>({kind:'gear',p:vec(),q:quat(),parts,reach,shown:true})
export const newBag=()=>thing(bagModel??=bagParts(),.4)
export const newShroud=()=>thing(shroudModel??=[piece('shroud',SHROUD)],1.2)

// A stretcher follows whoever pulls it, like a trailer: its front stays at
// their hands and its rear end swings in behind.
export class Litter{
  constructor(){
    this.deck=thing(deck(),1.3)
    this.legs=thing(chassis(RAISED),1.2)
    this.p=vec()
    this.dir=vec(0,0,-1)
    this.height=RAISED
    // What lies under the blanket or the sheet, and the person that it is with
    // the joints from where they were picked up. `lifted` goes from 0 to 1.
    this.load=this.rider=null
    this.from=new Float64Array(48)
    this.lifted=1
  }
  carry(load){
    this.load=load
    this.deck.parts=!load?deck():load.shroud?covered():tucked()
  }
  clear(){
    if(this.rider)this.rider.carried=null
    this.rider=null
    this.lifted=1
    this.carry(null)
  }
  // Raise or lower the deck, at most .8 m/s. Returns true when it is there.
  level(height,dt){
    this.height+=clamp(height-this.height,-.8*dt,.8*dt)
    return Math.abs(height-this.height)<.01
  }
  // Put one end at (x, z), 1 for the head and -1 for the feet. The rest follows.
  pull(x,z,end=1){
    const bx=this.p.x-this.dir.x*LENGTH*end-x,bz=this.p.z-this.dir.z*LENGTH*end-z,l=Math.hypot(bx,bz)
    if(l<.05)return
    this.dir.set(-bx/l*end,0,-bz/l*end)
    this.p.x=x-this.dir.x*LENGTH*end
    this.p.z=z-this.dir.z*LENGTH*end
  }
  // The place of a hand on it, or of somebody beside it.
  at(side,along,out){
    const {p,dir}=this
    return out.set(p.x-dir.z*side+dir.x*along,p.y,p.z+dir.x*side+dir.z*along)
  }
  // Pose both parts. On the floor of the ambulance the legs are folded away.
  settle(ground,stowed=false){
    const {deck,legs,p,dir}=this
    this.p.y=ground
    deck.q.setFromAxisAngle(UP,Math.atan2(-dir.x,-dir.z))
    legs.q.copy(deck.q)
    legs.p.set(p.x,ground,p.z)
    deck.p.set(p.x,ground+(stowed?.16:this.height),p.z)
    legs.shown=!stowed
    legs.parts=chassis(this.height)
  }
}

// ---- Drawing, for both renderers

export const eachThing=(arena,visit,context)=>{
  const gear=arena.response?.medics?.gear
  if(gear)for(const o of gear)if(o.shown)visit(o,context)
}
const NEAR=140,SHADE=60
export function placeGear(scene,arena,view,cast){
  const {eye,moving,shadowObjects,tracks}=scene
  eachThing(arena,o=>{
    const {p,q}=displayed(o,view),dx=p.x-eye.x,dy=p.y-eye.y,dz=p.z-eye.z,d2=dx*dx+dy*dy+dz*dz
    if(d2>NEAR*NEAR)return
    if(cast&&d2<SHADE*SHADE)shadowObjects.place(scene.model(o.parts),p,q)
    const into=scene.closeTo(d2,o.reach)?moving.close:moving
    if(scene.visible(dx,dy,dz,o.reach))into.place(scene.model(o.parts),p,q,tracks.follow(o,p,q)*TAG)
  })
}
