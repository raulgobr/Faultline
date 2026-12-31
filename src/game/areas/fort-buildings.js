import {Color} from 'three'
import {ID,MAT as M,part,placed,rot,vec} from '../common.js'
import {shaped,steel,turned} from './fort-shapes.js'
import {DEEP,GALV,IVORY,OLIVE,SAND,STONE} from './fort-steel.js'
import {badge} from './fort-works.js'
import {PLAIN,isPane} from '../window-holes.js'
import {west} from './west-models.js'

// The buildings of Fort Calder: brick barracks with a porch and a green roof
// of sheet steel, the mess hall and the headquarters.
const BRICK=[0x8b4d3a,0x7d4636,0x945a42],GREEN=0x465343,SHUTTER=0x3d5040,SIDES=[-1,1]
const cosmetic=a=>Object.assign(a,{cosmetic:true})
// They stand free, so every front has a street door that opens.
const ALL=[0,1,2,3]

// Brick walls with sash windows on every storey, as on the old houses in town,
// but without shops: `plain` keeps the ground floor like the ones above it.
function bricks(b,color){
  b.residential=b.plain=true
  const pier=new Color(color).multiplyScalar(.86).getHex()
  for(const row of b.rows)for(const t of row.tiles)for(const a of t.parts.slice()){
    // The columns at the doors move aside, clear of the windows and their shutters.
    if(t.wall&&(a.structural||a.pillar&&a.s.x===.68))a.p.add(vec(-.2).applyQuaternion(a.q))
    if(a.pillar&&t.wall)brickPier(a,pier)
    else if(a.structural)Object.assign(a,{color:STONE,mat:M.CONCRETE})
    if(!isPane(a))continue
    a.param+=row.f?64:64+PLAIN
    a.color=color
    // Shutters upstairs, where no door is in the way of them. Below there are sills.
    t.parts.push(...placed(row.f?[cosmetic(west('fortShutters',0,0,0,SHUTTER))]:[-1.3,1.3].map(u=>cosmetic(part(u,-1.36,.24,1.75,.12,.2,IVORY,M.CONCRETE))),a.p,a.q))
  }
}
// The ribs and the columns at the doors stand hardly out of the wall.
function brickPier(a,color){
  a.mat=M.BRICK
  a.color=color
  if(a.s.z>.9)a.s.z=.62
  else if(a.s.z>.8)a.s.z=.56
}
// A model of one bay, stretched along its own x to the width that it covers.
function wide(a,k,x,y,z,q){
  a.s.x*=k
  a.p.applyQuaternion(q).add(vec(x,y,z))
  a.q=q
  return a
}
// A roof with its ridge along x. Each bay carries its own two sheets, so the
// roof comes down bay by bay with what is under it.
function pitchedRoof(b,color,rise=3){
  const half=b.d/2+.55,l=Math.hypot(half,rise),tilt=Math.atan2(rise,half),crown=[]
  for(let i=0;i<b.nx;i++){
    const x=(i+.5-b.nx/2)*b.dx,end=i===0?-1:i===b.nx-1?1:0,w=b.dx+(end?.4:0)
    for(const s of SIDES)crown.push(steel(x+end*.2,rise/2+.1,s*half/2,w,l,color,M.METAL,rot(-s*(Math.PI/2-tilt)),.1),
      cosmetic(wide(west('fortGutter',0,0,0,DEEP),w/5.2,x+end*.2,.12,s*(half+.02),s>0?ID:turned(2))))
    crown.push(cosmetic(part(x+end*.2,rise+.14,0,w,.14,.5,color,M.METAL)))
  }
  for(const s of SIDES){
    crown.push(cosmetic(part(s*(b.w/2-.1),rise/2,0,b.d,rise,.3,0xc9c1ab,M.LOUVER,turned(1),'fortPrism')),
      cosmetic(part(s*(b.w/2+.1),rise*.4,0,1.1,1.1,.1,DEEP,M.METAL,turned(1),'drum')),
      cosmetic(part(s*(b.w/2-.02),.08,0,b.d+.2,.2,.34,IVORY,M.CONCRETE,turned(1))))
  }
  // Chimneys and roof lights break the long line.
  for(const u of [-b.w*.31,b.w*.19])crown.push(west('fortChimney',u,rise+.2,-1.1,b.rows[0].tiles[0].parts[0].color,M.BRICK))
  for(let i=0;i<b.nx;i+=2)for(const s of SIDES)crown.push(cosmetic(west('fortDormer',(i+1-b.nx/2)*b.dx,rise*.4,s*half*.66,color,M.METAL,s>0?ID:turned(2))))
  // Rain comes down in a pipe at every corner.
  const drop=(b.top-b.base)/12
  for(const u of SIDES)for(const s of SIDES){
    const a=west('fortPipe',0,0,0,DEEP)
    a.s.y*=drop
    a.p.set(a.p.x,a.p.y*drop,a.p.z).applyQuaternion(s>0?ID:turned(2)).add(vec(u*(b.w/2-.34),b.base-b.top,s*(b.d/2-.02)))
    a.q=s>0?ID:turned(2)
    crown.push(cosmetic(a))
  }
  b.crown=placed(crown,vec(b.x,b.top,b.z))
}
// Posts under the canopy that dressBuilding hangs along the front, and steps.
function porch(b,s=1){
  const tiles=b.rows[0].tiles.filter(t=>t.j===(s>0?b.nz-1:0)&&t.i>0&&t.i<b.nx-1)
  // The thin posts inside the turned ones are what one runs into.
  for(const t of tiles)t.parts.push(...placed([...SIDES.map(e=>part(e*2.4,1.6,1.86,.1,3.2,.1,IVORY,M.WOOD)),cosmetic(west('fortPorch',0,0,0,IVORY,M.WOOD))],
    vec(t.p.x,b.base,b.z+s*(b.d/2-.18)),s>0?ID:turned(2)))
}

// Six bays long, three deep, two or three storeys.
export function barracks(kit,x,z,name,levels,n){
  const b=kit.tower(x,z,{nx:6,nz:3,levels,style:2,fronts:ALL,site:{kind:'barracks',name,color:OLIVE,tint:BRICK[n%3]}})
  bricks(b,BRICK[n%3])
  porch(b)
  pitchedRoof(b,GREEN)
  return b
}
export function messHall(kit,x,z){
  const b=kit.tower(x,z,{nx:6,nz:5,levels:2,style:2,fronts:ALL,site:{kind:'barracks',name:'MESS HALL',color:OLIVE,tint:BRICK[1]}})
  bricks(b,BRICK[1])
  porch(b)
  pitchedRoof(b,GREEN,4.2)
  // The kitchen lets out its steam at the back.
  b.crown.push(...placed([part(6,3.4,-6.2,1.1,3.4,1.1,GALV,M.METAL,ID,'drum'),part(6,5.2,-6.2,1.5,.3,1.5,GALV,M.METAL,ID,'cone'),
    part(8.4,3.2,-6.2,.8,2.9,.8,GALV,M.METAL,ID,'drum')],vec(b.x,b.top,b.z)))
  return b
}
// Offices from the ground up: no shops here either.
function lobby(b){
  b.plain=true
  for(const t of b.rows[0].tiles)for(const a of t.parts)if(isPane(a))a.param+=PLAIN
}
// The headquarters looks east over the parade ground, towards the gate.
export function headquarters(kit,x,z){
  const b=kit.tower(x,z,{nx:5,nz:6,levels:4,style:4,fronts:ALL,site:{kind:'civic',name:'HEADQUARTERS',color:DEEP,tint:0xcdbf9d}})
  const front=[],at=b.w/2
  lobby(b)
  // Panels of one bay each, so that they fall with the wall that carries them.
  for(let i=0;i<b.nz;i++){
    const z=(i+.5-b.nz/2)*b.dz
    front.push(part(at-.1,1.25,z,.4,2.3,b.dz-.04,DEEP,M.METAL),part(at-.1,2.45,z,.5,.12,b.dz,SAND,M.METAL))
  }
  for(const [k,word] of ['CALDER','COMMAND'].entries())front.push(...placed([kit.sign(word,0,1.25,.13,4.6,1.15,IVORY)],vec(at,0,(k?-1:1)*(b.dz+.1)),turned(1)))
  for(const s of SIDES)front.push(...placed([badge(0,0,0,1.5)],vec(at+.12,1.3,s*2.6*b.dz),turned(1)))
  // Aerials on the roof.
  front.push(part(-5,7,-6,.2,14,.2,GALV,M.METAL,ID,'rod'),part(-5,14.2,-6,.24,.28,.24,0xff3f19,M.GLOW,ID,'ball'),
    shaped('fortDish',-4,3.6,7,IVORY,M.METAL,rot(-.5,2),1.9),part(-4,1.6,7,.5,3.2,.5,GALV,M.METAL,ID,'drum'),
    shaped('fortDish',2,3,-9,IVORY,M.METAL,rot(-.6,-1),1.4),part(2,1.3,-9,.4,2.6,.4,GALV,M.METAL,ID,'drum'))
  b.crown.push(...placed(front,vec(b.x,b.top,b.z)))
  return b
}
