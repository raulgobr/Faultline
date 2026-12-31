import {ID,MAT as M,link,part,placed,rot,vec} from './common.js'

// A landing craft for heavy vehicles: a flat hull with an open deck between
// high side walls, the wheelhouse at the stern and a ramp on hinges for a bow.
// Bow along +X and water line at y 0, like the other boats. The ramp is a
// model of its own that starts at the hinge.
export const HINGE=14.2,DECK=2.6,RAMP=5
// Craft under way at the same time, and half the length and beam of the
// water that a hull pushes along.
export const FLEET=4,HALF=[17,5.1]
// Where vehicles can stand on the deck.
export const WELL={from:-8.7,to:HINGE-.5}
// Where the gun on the roof of the wheelhouse sits.
export const GUN=vec(-10.1,8.15,3.1)
const WALL=4.22
const HULL=0x6b7478,SHADE=0x596165,PLATE=0x3f4548,DARK=0x23272a,RUST=0x5d3d2b,WORN=0x4c4a46
const WHITE=0xc9ccc6,AMBER=0xd69a35,BLACK=0x17191b,PANE=0x0c1317
const LYING=rot(0,0,Math.PI/2),ACROSS=rot(Math.PI/2,0,0)

// `fine` names the closest look at which a part is worth drawing: 0 always,
// 1 from the next quay, 2 from the deck itself.
class Yard{
  constructor(){this.parts=[]}
  add(fine,x,y,z,w,h,d,color,mat=M.METAL,q=ID,shape='box'){
    const a=part(x,y,z,w,h,d,color,mat,q,shape)
    a.fine=fine
    this.parts.push(a)
    return a
  }
  // Stops shots, and can be torn off.
  solid(...a){return Object.assign(this.add(0,...a),{solid:true})}
  // Belongs to the hull for good.
  keel(...a){return Object.assign(this.solid(...a),{hull:true})}
  skin(...a){return Object.assign(this.add(...a),{hull:true})}
  beam(fine,from,to,width,color,shape='rod'){
    this.parts.push(Object.assign(link(from,to,width,color,M.METAL,shape),{fine}))
  }
  put(parts,p,q=ID){this.parts.push(...placed(parts,p,q))}
}

// Stencilled figures out of straight bars, as they are sprayed on a hull.
// Every bar is its place in halves of the width and height, and whether it lies.
const BARS=[[0,1,1],[1,.5,0],[1,-.5,0],[0,-1,1],[-1,-.5,0],[-1,.5,0],[0,0,1]]
const FIGURES={0:[0,1,2,3,4,5],1:[1,2],2:[0,1,6,4,3],3:[0,1,6,2,3],4:[5,6,1,2],5:[0,5,6,2,3],
  6:[0,5,4,3,2,6],7:[0,1,2],8:[0,1,2,3,4,5,6],9:[0,1,2,3,5,6]}
function stencil(text,height){
  const y=height*.5,x=height*.26,line=height*.15
  return [...text].flatMap((letter,i)=>FIGURES[letter].map(k=>{
    const [a,b,lies]=BARS[k],at=(i-(text.length-1)*.5)*height*.86
    const bar=part(at+a*x,b*y,0,lies?x*1.5:line,lies?line:y*.93,.03,WHITE,M.PLAIN)
    bar.fine=1
    return bar
  }))
}

function hull(yard){
  yard.keel(-1.5,.9,0,27.4,3.3,9,HULL)
  yard.keel(13.2,1.85,0,2,1.4,9,HULL)
  // The forefoot rakes back below the ramp.
  yard.skin(0,13.15,.55,0,2.1,.2,8.96,SHADE,M.METAL,rot(0,0,.62))
  yard.skin(0,12.1,-.35,0,1.2,.9,8.96,DARK)
  yard.skin(0,-1.5,.02,0,27.5,.66,9.06,DARK)
  yard.skin(0,2.7,DECK-.03,0,23.1,.07,7.9,PLATE)
  for(const s of [-1,1]){
    yard.skin(0,-.5,2.28,4.58*s,29.5,.24,.2,DARK)
    yard.skin(1,-.5,1.2,4.55*s,29.4,.14,.12,SHADE)
    // Tracks and tyres have worn the paint off in two lanes.
    yard.skin(1,2.6,DECK+.008,1.32*s,22.4,.012,1.15,WORN)
  }
  yard.skin(1,2.4,DECK+.012,0,22.2,.012,.12,AMBER,M.PLAIN)
  for(let i=0;i<6;i++)for(const z of [-3.1,0,3.1])yard.skin(2,-6.4+3.6*i,DECK+.02,z,.3,.05,.3,DARK,M.METAL,ID,'drum')
}
function walls(yard){
  for(const s of [-1,1]){
    yard.solid(2.55,3.75,WALL*s,22.9,2.4,.5,HULL)
    yard.solid(11.4,5.55,WALL*s,5.2,1.2,.5,HULL)
    yard.add(0,8.35,5.32,WALL*s,1.5,.2,.48,HULL,M.METAL,rot(0,0,.72))
    yard.add(1,.2,5,WALL*s,17.4,.12,.64,SHADE)
    yard.add(1,11.4,6.2,WALL*s,5.3,.12,.64,SHADE)
    for(let i=0;i<11;i++)yard.add(1,-7.6+2.06*i,3.72,(WALL+.32)*s,.13,2.3,.16,SHADE)
    for(let i=0;i<8;i++)yard.add(2,-7+2.7*i,3.7,(WALL-.3)*s,.1,2.1,.12,SHADE)
    // Scuppers, and what the rain has washed out of them.
    for(let i=0;i<5;i++){
      yard.add(2,-6.4+4.4*i,DECK+.12,(WALL+.26)*s,.62,.2,.02,BLACK,M.PLAIN)
      yard.skin(2,-6.3+4.4*i,1.72,4.51*s,.26,.9,.02,RUST)
    }
    for(const x of [-10.4,-3.2,4,11.2]){
      yard.skin(1,x,1.75,4.8*s,.92,.34,.92,0x1b1c1e,M.TIRE,ACROSS,'drum')
      yard.beam(2,vec(x,2.1,4.8*s),vec(x,4.9,(WALL+.33)*s),.045,DARK)
    }
    // Rams that hold the ramp, and the lamps that light it.
    yard.beam(1,vec(9.6,4.5,3.86*s),vec(13.6,3.1,3.86*s),.22,SHADE,'drum')
    yard.add(1,13.3,6.4,WALL*s,.26,.24,.34,DARK)
    yard.add(1,13.16,6.38,(WALL-.02)*s,.05,.13,.22,0xffd998,M.GLOW)
    yard.add(2,-4.2,4.4,(WALL-.33)*s,.18,.1,.08,0xffd08a,M.GLOW)
  }
}
function house(yard,number){
  yard.solid(-12,3.55,0,6.2,2,8.5,HULL)
  yard.add(0,-12,4.6,0,6.4,.12,8.8,PLATE)
  // Wheelhouse to starboard, funnels to port.
  yard.solid(-11.3,5.8,1.9,3.9,2.4,3.9,SHADE)
  yard.add(0,-11.2,7.06,1.9,4.5,.16,4.5,HULL)
  yard.add(0,-9.33,6.2,1.9,.08,1,3.6,PANE)
  for(const s of [-1,1])yard.add(0,-10.9,6.2,1.9+1.97*s,2.9,1,.08,PANE)
  yard.add(1,-13.28,6.2,1.9,.08,.9,2.6,PANE)
  for(const z of [.75,1.9,3.05])yard.add(1,-9.29,6.2,z,.08,1.02,.1,SHADE)
  yard.add(1,-9,6.78,1.9,.7,.06,4.3,DARK,M.METAL,rot(0,0,-.18))
  yard.add(2,-12.7,5.45,3.88,.85,1.7,.05,HULL)
  for(const z of [-2.7,-1.4]){
    yard.add(0,-13.1,5.65,z,.62,2,.62,SHADE,M.METAL,ID,'drum')
    yard.add(1,-13.2,6.8,z,.5,.5,.5,BLACK,M.METAL,rot(0,0,.35),'drum')
  }
  yard.add(1,-10.6,4.95,-2.1,1.5,.6,2.6,SHADE)
  for(const x of [-9.7,-14.4])yard.add(1,x,5,-3.7,.62,1.3,.62,WHITE,M.PLAIN,LYING,'drum')
  for(const s of [-1,1]){
    yard.add(1,-10,6.85,1.9+2.22*s,.34,.26,.2,DARK)
    yard.add(1,-9.9,6.85,1.9+2.34*s,.18,.16,.06,s>0?0x35ff70:0xff3a30,M.GLOW)
    yard.put(stencil(number,1.15),vec(-12,3.6,4.27*s),s>0?ID:rot(0,Math.PI,0))
  }
}
function rigging(yard){
  // Mast with the radar and the masthead light.
  yard.add(0,-12.6,8.9,1.9,.2,3.6,.2,HULL,M.METAL,ID,'drum')
  yard.add(1,-12.6,9.5,1.9,.12,.1,2.2,SHADE)
  yard.add(1,-12.3,9.75,1.9,.2,.18,1.7,WHITE,M.PLAIN)
  yard.add(1,-12.6,10.8,1.9,.18,.2,.18,0xfff4da,M.GLOW)
  yard.beam(2,vec(-12.6,10.5,1.9),vec(-14.8,4.7,.4),.035,DARK)
  yard.beam(2,vec(-12.6,10.5,1.9),vec(-14.8,4.7,3.4),.035,DARK)
  // Searchlight.
  yard.add(1,-9.7,7.42,.6,.44,.4,.44,DARK,M.METAL,LYING,'drum')
  yard.add(1,-9.48,7.42,.6,.32,.05,.32,0xfff6e2,M.GLOW,LYING,'drum')
  // Heavy machine gun behind a shield.
  const {x,y,z}=GUN
  yard.add(1,x-.2,7.5,z,.14,.8,.14,DARK,M.METAL,ID,'drum')
  yard.add(1,x+.12,y,z,.07,.9,1,SHADE,M.METAL,rot(0,0,-.12))
  yard.add(1,x-.15,y-.05,z,.85,.2,.18,BLACK)
  yard.add(1,x+.85,y+.02,z,.09,1.3,.09,BLACK,M.METAL,LYING,'drum')
  // Rails around the engine deck.
  for(const z of [-4.25,4.25])yard.beam(1,vec(-15,5.6,z),vec(-9,5.6,z),.06,WHITE)
  yard.beam(1,vec(-15,5.6,-4.25),vec(-15,5.6,4.25),.06,WHITE)
  for(let i=0;i<5;i++)for(const z of [-4.25,4.25])yard.beam(2,vec(-15+1.5*i,4.6,z),vec(-15+1.5*i,5.6,z),.06,WHITE)
  for(let i=1;i<4;i++)yard.beam(2,vec(-15,4.6,-4.25+2.1*i),vec(-15,5.6,-4.25+2.1*i),.06,WHITE)
}

// Two of the crew: one behind the gun, one who watches the ramp. They stand
// too far off for anything but their outline to show.
const CLOTH=0x4d523c,KIT=0x3b3f2f,SKIN=0xa87e62
function sailor(yard,x,y,z,reach){
  const at=(a,b,c)=>vec(x+a,y+b,z+c)
  for(const s of [-1,1]){
    yard.beam(1,at(-.05,0,.12*s),at(0,.86,.1*s),.17,CLOTH)
    yard.beam(2,at(0,1.42,.24*s),at(reach,reach>.5?1.2:.98,.17*s),.12,CLOTH)
  }
  for(const a of yard.parts.slice(-4))a.mat=M.PLAIN
  yard.add(1,x,y+1.16,z,.27,.62,.42,KIT,M.PLAIN,ID,'drum')
  yard.add(2,x+.02,y+1.6,z,.2,.25,.19,SKIN,M.PLAIN,ID,'ball')
  yard.add(1,x,y+1.69,z,.29,.24,.27,CLOTH,M.PLAIN,ID,'ball')
}

export function landerParts(number='21'){
  const yard=new Yard()
  hull(yard)
  walls(yard)
  house(yard,number)
  rigging(yard)
  sailor(yard,GUN.x-1.15,7.14,GUN.z,.75)
  sailor(yard,-9.4,4.66,-3.1,.2)
  return yard.parts
}
// Lying along +X from the hinge, with the driving surface at y 0. When it is
// raised, its underside is the bow of the craft.
export function rampParts(number='21'){
  const yard=new Yard(),x=RAMP*.5
  yard.keel(x,-.13,0,RAMP,.24,7.5,HULL)
  yard.skin(0,RAMP+.18,-.07,0,.5,.07,7.2,DARK)
  yard.skin(1,RAMP-.16,-.1,0,.3,.26,7.52,AMBER,M.STRIPE)
  for(const s of [-1,1]){
    yard.skin(0,x,.02,3.72*s,RAMP,.34,.16,SHADE)
    yard.skin(1,x-.1,.004,1.32*s,RAMP-.5,.012,1.15,WORN)
    yard.skin(1,.05,-.12,2.6*s,.4,.36,.9,DARK)
  }
  for(let i=0;i<9;i++)yard.skin(1,.4+.5*i,.02,0,.07,.05,6.9,SHADE)
  for(const z of [-3,-1.1,1.1,3])yard.skin(1,x,-.32,z,RAMP-.2,.16,.14,SHADE)
  for(const at of [.5,RAMP-.9])yard.skin(1,at,-.32,0,.16,.16,7.3,SHADE)
  // Its feet are at the hinge and it faces forward once the ramp is up.
  yard.put(stencil(number,1.3).map(a=>Object.assign(a,{hull:true})),vec(x+.1,-.41,0),
    rot(Math.PI/2,0,0).premultiply(rot(0,Math.PI/2,0)))
  return yard.parts
}

// The same parts without what nobody can see from this far, by the square of
// the distance. Damage replaces the whole list, and the shorter ones with it.
const NEAR=75*75,MIDDLE=210*210
const looks=new WeakMap()
export function detailed(parts,d2){
  if(d2<NEAR)return parts
  let look=looks.get(parts)
  if(!look)looks.set(parts,look=[parts.filter(a=>!(a.fine>1)),parts.filter(a=>!(a.fine>0))])
  return look[d2<MIDDLE?0:1]
}
