import {ID,MAT as M,TAU,part,rot,seeded,vec} from '../common.js'
import {furnish,terrace} from './oldtown-street.js'
import {BULB,garland} from './pier-kit.js'
import {piece} from './meridian-halls-models.js'
import {WAYS,shoreAt} from './meridian-halls-shore.js'
import {FLOOR,SIDES,ground,STEEL,STONE,WARM,WHITE,hull,lamp,member,slopeHull} from './meridian-halls-tools.js'

// The open places of Meridian: the steps at the channel with the great ring, the square
// before the opera, and the park with its lake.
const RING=1.6                           // the model of the ring is 15 m high
const LAWN=0x5d7c3f,WATER=0x6f9fa8
const fine=a=>Object.assign(a,{fine:true})
export function bench(kit,x,z,turn){
  kit.prop('bench',x,z,vec(1.9,.98,.62),[part(0,.49,0,1.9,.98,.62,0x6b4a33,M.WOOD,ID,'oldBench')],rot(0,turn),null,FLOOR).mass=.07
}
// From afar the box around a flag would be a slab as high as a house, so it is left out.
function flag(kit,x,z,color){
  kit.prop('mast',x,z,vec(.24,10,.24),[fine(piece('mhFlag',color))],rot(0,-.5),null,FLOOR).mass=.14
}
// Strings of bulbs from post to post. The bulbs only glow; the one in the middle counts
// as a lamp (render/lamp-field.js) and lights what is below, until somebody knocks the
// posts over or the power fails.
function festoon(kit,points){
  for(let i=1;i<points.length;i++){
    const o=garland(kit,...points[i-1],...points[i],{h:4.8,floor:FLOOR})
    o.parts.push(part(0,o.s.y*.5-.13-Math.min(1.5,o.s.x*.09),0,.11,.11,.11,BULB,M.GLOW,ID,'ball'))
  }
}
const TINTS=[0x1f6f8b,0xe8a33d,0xa8322a,0xe9e4d6]

// ---- the steps: tiers of stone that look at the water, and the ring in its pool ----
export function steps(kit,{x,z}){
  const tier=(px,w,h)=>{const a=part(x+px,FLOOR+h/2,z,w,h,62,0xcdc4b2,M.CONCRETE);kit.fixed(a,Object.assign(part(x+px-w/2+.16,FLOOR+h+.006,z,.3,.012,62,0xa8452f,M.PLAIN),{cosmetic:true}));kit.solid(a)}
  // No tier is higher than a step that somebody can take.
  for(let i=0;i<6;i++)tier(24+i*3+(18-i*3)/2,18-i*3+2,(i+1)*.36)
  kit.box(x-8,FLOOR+.004,z,56,.02,74,0xb9ae99,M.PAVING)
  for(let i=0;i<5;i++)kit.box(x-8,FLOOR+.016,z+(i-2)*15,56,.01,.5,0x8d3a28,M.PLAIN)
  const pool=[part(0,.2,0,29,.4,29,0xd8d0c0,M.CONCRETE,ID,'barrel'),part(0,.42,0,28,.03,28,WATER,M.GLASS,ID,'barrel')],jets=[]
  for(let i=0;i<16;i++){const a=i/16*TAU;jets.push(fine(piece('mhJet',0xe4f1f3,{at:vec(Math.cos(a)*11.4,.4,Math.sin(a)*11.4),k:[1.3,1.2+.5*(i%2),1.3],mat:M.PLAIN})))}
  kit.structure({name:'The Great Ring',category:'structure',halls:true,x:x-4,z,y:FLOOR,yaw:Math.PI/2,members:[
    member('pool',40,240,[...pool,...jets],[],{burst:'water',hulls:[hull(0,.2,0,25,.4,25)]}),
    member('ring',38,260,[piece('mhBand',STEEL,{mat:M.METAL,at:vec(0,.3,0),k:[RING,RING,RING]}),...SIDES.map(s=>lamp(0,1.36*RING+.3,s*.9*RING,3,.08,.4))],['pool'],{hulls:ringHulls()})]})
  for(let i=0;i<7;i++)flag(kit,x-38,z+(i-3)*9,TINTS[i%4])
  for(const s of SIDES)for(let i=0;i<5;i++){
    kit.tree(x-26+i*11,z+s*39.5,1.15+.1*(i%3));kit.box(x-26+i*11,FLOOR+.03,z+s*39.5,2.6,.03,2.6,0x6c5a45,M.PAVING)
    if(i%2)bench(kit,x-20.5+i*11,z+s*37.6,s>0?Math.PI:0)
  }
  for(const s of SIDES)for(const r of [0,1])bench(kit,x-20+r*30,z+s*19.5,s>0?Math.PI:0)
  // Flowers around the pool, a cafe on one side and stalls on the other.
  const own={...kit,rng:seeded(0x57e9)}
  for(let i=0;i<8;i++){const a=(i+.5)/8*TAU;furnish.planter(own,x-4+Math.cos(a)*19,z+Math.sin(a)*19,-a,2.4)}
  for(const r of [0,1])terrace(own,x-24+r*2.5,z+26+r*4.4,4,6.4,0,0,r?0x1f6f8b:0xb8442a)
  for(let i=0;i<4;i++)furnish.stall(own,x-22+i*8,z-28.5,0,i*3+1)
  festoon(own,[[x-27,z+23.4],[x-17.6,z+33.6],[x-8,z+23.4],[x+1.4,z+33.6]])
  festoon(own,[[x-26,z-24.8],[x-14,z-24.8],[x-2,z-24.8],[x+6,z-24.8]])
  kit.place('The Great Ring',x-4,z,'landmark')
  kit.place('The Steps',x-22,z+14,'crowd')
}
// The band stands in a circle of twelve boxes.
function ringHulls(){
  const K=RING,list=[hull(0,.9*K,0,2.6*K,1.6*K,2.6*K)]
  for(let i=0;i<12;i++){const a=(i+.5)/12*TAU;list.push({p:vec(Math.cos(a)*6.4*K,7.5*K+Math.sin(a)*6.4*K,0),s:vec(.9*K,3.5*K,1.9*K),q:rot(0,0,a)})}
  return list
}

// ---- before the opera ----
export function operaSquare(kit,{x,z}){
  // A wall of white stone with the name, low enough to sit on, and light from below.
  for(const s of SIDES){
    const o=kit.prop('sign',x-40,z+s*21,vec(.5,1.5,7.4),[part(0,.75,0,.5,1.5,7.4,WHITE,M.PLAIN),{...kit.sign('OPERA',0,0,0,5.6,.9,0x8f5233,rot(0,-Math.PI/2)),p:vec(-.27,.8,0)},part(0,.04,0,.9,.06,7.6,WARM,M.GLOW)],ID,null,FLOOR)
    o.mass=6
  }
  for(let i=0;i<9;i++){
    const dz=(i-4)*9.6
    if(Math.abs(dz)>24)flag(kit,x-37,z+dz,i%2?0x8c1a26:0xa3603f)
    if(Math.abs(i-4)>1)kit.tree(x-31,z+dz,.95+.08*(i%3))
  }
  for(const s of SIDES)for(const r of [0,1,2])bench(kit,x-36+r*5,z+s*(12+r*3.4),s>0?Math.PI:0)
  const own={...kit,rng:seeded(0x0be7)}
  for(const s of SIDES){
    for(const r of [0,1,2])furnish.planter(own,x-38.5+r*5.2,z+s*(9.4+r*3.4),s*.58,2.4)
    const o=kit.prop('statue',x-30,z+s*33,vec(2,4,2),[piece(s>0?'mhRings':'mhWalker',s>0?0xb98a4a:0x53645a,{mat:M.METAL})],rot(0,-s),null,FLOOR);o.mass=3
  }
  kit.place('Opera Square',x-34,z,'crowd')
}

// ---- the park ----
function near(px,pz,line){
  let least=Infinity
  for(let i=1;i<line.length;i++){
    const [ax,az]=line[i-1],[bx,bz]=line[i],t=Math.max(0,Math.min(1,((px-ax)*(bx-ax)+(pz-az)*(bz-az))/((bx-ax)**2+(bz-az)**2)))
    least=Math.min(least,Math.hypot(px-ax-(bx-ax)*t,pz-az-(bz-az)*t))
  }
  return least
}
const PLAY={x:31,z:-31,r:8.6},BRIDGES=[1.05,1.05+Math.PI]
// Lanterns stand beside every second piece of the ways around the lake, away from the water.
const LIGHTS=WAYS.slice(0,3).flatMap(way=>way.slice(1).flatMap(([bx,bz],i)=>{
  if(i%2)return []
  const [ax,az]=way[i],mx=(ax+bx)/2,mz=(az+bz)/2,dx=bx-ax,dz=bz-az,k=(mx*dz>mz*dx?2.2:-2.2)/Math.hypot(dx,dz)
  return [[mx+dz*k,mz-dx*k]]
}))
const free=(px,pz,gap)=>LIGHTS.every(([a,b])=>Math.hypot(a-px,b-pz)>2.8)&&Math.hypot(px,pz)>shoreAt(Math.atan2(-pz,px))+gap&&WAYS.every(w=>near(px,pz,w)>2.6)&&Math.hypot(px-PLAY.x,pz-PLAY.z)>PLAY.r+2.4
function trees(kit,x,z){
  const rng=seeded(0x9a7c),placed=[]
  for(let i=0;i<900&&placed.length<38;i++){
    const px=(rng()-.5)*84,pz=(rng()-.5)*84
    if(!free(px,pz,3.2)||placed.some(([a,b])=>Math.hypot(a-px,b-pz)<5.4))continue
    placed.push([px,pz])
    kit.tree(x+px,z+pz,.9+rng()*.55)
  }
  // Beds of flowers where the ways part.
  for(const [px,pz] of [[-30,-4],[6,-28.5],[28,6],[-1,30]])for(let i=0;i<12;i++){const a=i*2.4,r=.45*Math.sqrt(i);kit.fixed(part(x+px+Math.cos(a)*r,FLOOR+.26,z+pz+Math.sin(a)*r,.56,.46,.56,[0xc23b52,0xe0a92e,0xe9e4ee,0x7a63b8][(i+Math.round(px))%4&3],M.GRASS,rot(0,a),i%3?'geranium':'lavender'))}
}
function island(kit,x,z){
  const K=.64
  kit.fixed(part(x,FLOOR-.1,z,13,1.1,13,LAWN,M.GRASS,ID,'ball'))
  kit.solid(part(x,FLOOR+.1,z,9.4,.5,9.4,LAWN,M.GRASS,ID,'barrel'))
  kit.structure({name:'Tea Pavilion',category:'structure',halls:true,x,z,y:FLOOR+.3,yaw:.4,members:[
    member('stem',9,150,[piece('mhStem',WHITE,{k:[K,K,K],mat:M.CONCRETE})],[],{brittle:true,hulls:[hull(0,2.4,0,.8,4.8,.8)]}),
    member('roof',11,120,[piece('mhCanopy',WHITE,{k:[K,K,K],mat:M.CONCRETE}),...SIDES.map(s=>lamp(s*.9,4.3,0,.2,.1,1.2))],['stem'],{brittle:true,hulls:[hull(0,10.1*K,0,9.1,.7,9.1),hull(0,8.4*K,0,3.4,1.2,3.4)]})]})
  BRIDGES.forEach((a,i)=>{
    const r0=5.4,r1=shoreAt(a)+1.1,mid=(r0+r1)/2,k=(r1-r0)/10
    const hulls=[-3.4,0,3.4].map((u,n)=>{const y=u?.78:1.34;return n===1?hull(0,1.2,0,3.4*k,.3,2.1):slopeHull(vec(Math.sign(u)*1.6*k,1.36,0),vec(Math.sign(u)*5*k,.05,0),2.1,.3)})
    kit.structure({name:'Red Bridge '+(i+1),category:'structure',halls:true,x:x+Math.cos(a)*mid,z:z-Math.sin(a)*mid,y:FLOOR,yaw:a,members:[member('arch',3.2,75,[piece('mhArch',0xb0301f,{k:[k,1,1]})],[],{hulls})]})
  })
}
function playground(kit,x,z){
  const px=x+PLAY.x,pz=z+PLAY.z
  kit.box(px,FLOOR+.012,pz,PLAY.r*2,.03,PLAY.r*2,0xb4613c,M.PLAIN,ID,'barrel')
  kit.box(px-2,FLOOR+.03,pz+1,7,.012,7,0x2f7f8c,M.PLAIN,ID,'barrel')
  const one=(name,shape,dx,dz,turn,color,mass,hp,hulls,mat=M.PLAIN)=>kit.structure({name,category:'structure',halls:true,x:px+dx,z:pz+dz,y:FLOOR,yaw:turn,members:[member('all',mass,hp,[fine(piece(shape,color,{mat}))],[],{hulls})]})
  one('Climbing Net','mhClimber',-3.4,2.8,0,0xd8dcdc,.5,60,[hull(0,2.7,0,.5,5.4,.5),hull(0,1,0,3,1.6,3)],M.METAL)
  one('Slide','mhSlide',3.6,-2.6,.5,0xe3b02c,1.4,70,[hull(0,2.35,0,2,.14,2),hull(0,4.3,0,2.6,.5,2.6),...SIDES.flatMap(a=>SIDES.map(b=>hull(a*.9,1.9,b*.9,.16,3.8,.16))),hull(2.2,1.3,-1.1,1.6,2.2,1.9),slopeHull(vec(-.9,2.3,0),vec(-3.1,0,0),.8,.2)])
  one('Swings','mhSwing',2.6,4.6,.9,0xb0382c,.5,50,[hull(0,2.62,0,4.8,.14,.14),...SIDES.map(s=>hull(s*2.5,1.3,0,.5,2.6,1.7))],M.METAL)
}
export function park(kit,{x,z}){
  kit.box(x,FLOOR-.012,z,87.6,.03,87.6,LAWN,M.GRASS)
  ground(kit,x,z,62,[piece('mhWays',0xffffff,{at:vec(x,FLOOR,z)}),piece('mhBank',STONE,{at:vec(x,FLOOR,z)})])
  kit.fixed(piece('mhLake',WATER,{at:vec(x,FLOOR+.026,z),mat:M.GLASS}))
  trees(kit,x,z)
  island(kit,x,z)
  playground(kit,x,z)
  for(const [px,pz,turn] of [[-31,8,1.3],[-19,-22.6,.5],[10,-26.8,0],[27,-15,-1],[30,8.4,-1.5],[10,30.6,Math.PI],[-9,29,2.9],[21,-36,.8],[39,-24,-1.6]])bench(kit,x+px,z+pz,turn)
  for(const [px,pz] of LIGHTS)furnish.lantern(kit,x+px,z+pz)
  kit.place('Lake Park',x-20,z+22,'crowd')
}
