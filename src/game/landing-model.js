import {ID,MAT as M,part,placed,rot,vec} from './common.js'
import {PIECES} from './landing-pieces.js'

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
const HULL=0x6b7478,SHADE=0x596165,PLATE=0x3f4548,DARK=0x23272a
const WHITE=0xc9ccc6
const LYING=rot(0,0,Math.PI/2),ABOUT=rot(0,Math.PI,0)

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
  put(parts,p,q=ID){this.parts.push(...placed(parts,p,q))}
  // A baked piece with all its fittings, see landing-pieces.js. Those that
  // repeat are moved along the ship and turned round for the other side. The
  // plain box behind it stops the shots and throws the shadow from afar. `box`
  // keeps a piece whole where a hull breaks.
  piece(name,{x=0,y=0,z=0,turned=false,color=HULL}={}){
    const [a,b,c,w,h,d]=PIECES[name]
    const made=this.add(0,a+x,b+y,turned?-c:c+z,w,h,d,color,M.METAL,turned?ABOUT:ID,name)
    return Object.assign(made,{thin:true,box:made.s})
  }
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
  for(let i=0;i<8;i++)yard.piece('landerDeck',{x:-8.85+23.1*(i+.5)/8,color:PLATE,turned:i%2>0}).hull=true
  // Every third plate of the side carries a tyre.
  for(let i=0;i<10;i++)for(const s of [-1,1])
    yard.piece(i%3===1?'landerFender':'landerSide',{x:-15.2+2.74*(i+.5),turned:s<0}).hull=true
  yard.piece('landerStern').hull=true
}
function walls(yard){
  for(const s of [-1,1]){
    yard.solid(2.55,3.75,WALL*s,22.9,2.4,.5,HULL)
    yard.solid(11.4,5.55,WALL*s,5.2,1.2,.5,HULL)
    yard.add(0,8.35,5.32,WALL*s,1.5,.2,.48,HULL,M.METAL,rot(0,0,.72))
    for(let i=0;i<8;i++)yard.piece(i%3===(s>0?1:2)?'landerLocker':'landerBay',{x:-8.9+22.9*(i+.5)/8,turned:s<0})
    yard.piece(s>0?'landerBow':'landerBowPort')
    // The lamps that light the ramp and the deck.
    yard.add(1,13.29,6.42,WALL*s-.02*s,.03,.24,.34,0xffd998,M.GLOW)
    yard.add(2,-4.2,4.4,(WALL-.33)*s,.18,.1,.08,0xffd08a,M.GLOW)
  }
}
function house(yard,number){
  yard.solid(-12,3.55,0,6.2,2,8.5,HULL)
  yard.add(0,-12,4.6,0,6.4,.12,8.8,PLATE)
  yard.piece('landerHouse')
  yard.piece('landerEngine')
  // Wheelhouse to starboard, funnels to port.
  yard.solid(-11.3,5.8,1.9,3.9,2.4,3.9,SHADE)
  yard.add(0,-11.2,7.06,1.9,4.5,.16,4.5,HULL)
  yard.piece('landerBridge',{color:SHADE})
  for(const s of [-1,1]){
    yard.add(1,-9.98,6.85,1.9+2.24*s,.18,.16,.14,s>0?0x35ff70:0xff3a30,M.GLOW)
    yard.put(stencil(number,1.15),vec(-12,3.6,4.285*s),s>0?ID:rot(0,Math.PI,0))
  }
}
function rigging(yard){
  // Mast with the radar and the masthead light, then the searchlight.
  yard.piece('landerRoof')
  yard.add(1,-12.6,10.72,1.9,.18,.2,.18,0xfff4da,M.GLOW)
  yard.add(1,-9.53,7.46,.6,.4,.03,.4,0xfff6e2,M.GLOW,LYING,'drum')
  // Heavy machine gun behind a shield.
  yard.piece('landerGun')
}

// Two of the crew: one behind the gun, one who watches the ramp.
const TAN=0xa87e62
const sailor=(yard,name,x,y,z)=>Object.assign(yard.piece(name,{x,y,z,color:TAN}),{fine:1,mat:M.PLAIN})

export function landerParts(number='21'){
  const yard=new Yard()
  hull(yard)
  walls(yard)
  house(yard,number)
  rigging(yard)
  sailor(yard,'landerGunner',GUN.x-1.15,7.14,GUN.z)
  sailor(yard,'landerHand',-9.4,4.66,-3.1)
  return yard.parts
}
// Lying along +X from the hinge, with the driving surface at y 0. When it is
// raised, its underside is the bow of the craft.
export function rampParts(number='21'){
  const yard=new Yard(),x=RAMP*.5
  yard.keel(x,-.13,0,RAMP,.24,7.5,HULL)
  yard.piece('landerRamp').hull=true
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
