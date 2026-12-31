import {seeded,part,TAU,ID,MAT as M} from '../common.js'
import {ROOM,wallParam} from '../room-kinds.js'
import {Kit} from '../furniture-kit.js'
import {kitchenRow,rug,shelf,picture} from '../furniture-basics.js'
import {T,STONE,PINE,SIDING,fine,box,member,turned,turnBox,wall,openings,gable,slope,turnSlope,chimney} from './hills-carpentry.js'

// The timber houses of Fernhill. A house is a dozen light panels: two halves of
// the front and of the back, two gables, the slopes of the roof, a porch, a
// garage, a chimney and what is inside. A shell takes out the panels it hits, a
// tank drives through, and the roof comes down once its walls are gone.
//
// Houses of one form and one paint share their panels, so forty of them cost no
// more memory than the dozen that differ.

const paint=(clad,trim,roof,shutter,door,more)=>({clad,trim,roof,shutter,door,ridge:roof,...more})
export const paints={
  white:paint(0xe8e4d8,0xf2efe6,0x4a4d50,0x2f4a44,0xa03a2c),
  butter:paint(0xe2cf96,0xf3eee0,0x5f4a3b,0x5b4a36,0x2f5277),
  sage:paint(0x9fb08d,0xefe9da,0x4d4a45,0x4d5b45,0xc98b3a),
  sky:paint(0x9cb6c9,0xf0eee6,0x46505a,0x35495c,0xb0402f),
  rust:paint(0x96483a,0xeae0cd,0x4b4642,0x3a2f2a,0xe0d6bd),
  slate:paint(0x65798a,0xe9e7e0,0x3f4347,0xd9d5c8,0xd9a13b),
  rose:paint(0xd6ab98,0xf2ece0,0x57443c,0x6d4a40,0x37594a),
  cream:paint(0xece0c4,0xf4f0e5,0x6b3f33,0x7a3f33,0x33475a)
}
const win=(x,y=1.55,w=1.05,h=1.35)=>({x,y,w,h})

// Openings by wall, measured from the middle of the panel they sit in. `cut` is
// where the two halves of the front and the back meet.
export const forms={
  // One floor, a porch along the whole front.
  cottage:{W:10.6,D:7.6,h:2.75,rise:2.5,cut:.9,porch:{wide:9.6,deep:2.1},garage:1,
    fl:[win(-3.2),win(-1.1),{x:2.2,door:1}],fr:[win(-.6),win(1.3)],bl:[win(-1.3),win(1.2)],br:[win(-1.6),{x:1.5,door:1}],
    left:[win(-1.5),win(1.5)],right:[win(-1.8)]},
  // Two floors with shutters, a small roof over the door.
  colonial:{W:10.4,D:7.8,h:5.3,rise:2.35,cut:1.1,porch:{wide:2.9,deep:1.5},garage:-1,floors:2,
    fl:[win(-3.0),win(-.8),{x:1.95,door:1},win(-3.0,4.15),win(-.8,4.15),win(1.95,4.15)],
    fr:[win(-.7),win(1.35),win(-.7,4.15),win(1.35,4.15)],
    bl:[win(-1.7),win(1.5),win(-1.7,4.15),win(1.5,4.15)],br:[win(-1.6),{x:1.2,door:1},win(-1.6,4.15),win(1.2,4.15)],
    left:[win(-1.8,4.15),win(1.8,4.15)],right:[win(-1.7),win(1.7),win(-1.7,4.15),win(1.7,4.15)]},
  // Long and low.
  ranch:{W:14.2,D:7.4,h:2.6,rise:1.65,cut:-1.2,porch:{wide:5.2,deep:1.7,x:-2.6},garage:1,
    fl:[win(-1.9,1.5,1.3,1.2),win(-.3,1.5,1.3,1.2),{x:2.1,door:1}],fr:[win(-2.3),win(-.2),win(2.3,1.5,1.45,1.2)],
    bl:[win(-1.3),win(1.2)],br:[win(-2.6),{x:.2,door:1,w:1.5},win(2.7)],left:[win(0)],right:[win(1.4)]},
  // The gable looks at the street, with two dormers' worth of light below it.
  farmhouse:{W:10.8,D:7.4,h:5.2,rise:3.1,cut:.6,porch:{wide:7.2,deep:2.2,side:1},garage:0,floors:2,
    fl:[win(-1.8),win(1.4),win(-1.8,4.1),win(1.4,4.1)],fr:[win(-1.2),win(1.2),win(-1.2,4.1),win(1.2,4.1)],
    bl:[win(-1.6),win(1.4),win(0,4.1)],br:[win(-1.4),{x:1.2,door:1},win(0,4.1)],
    left:[win(-1.9),win(1.9),win(0,4.1)],right:[win(-2.3),{x:0,door:1},win(2.3),win(-1.9,4.1),win(0,4.1),win(1.9,4.1),win(0,6.35,.8,1.0)]},
  // A steep roof that comes down over the porch, with a dormer in it.
  bungalow:{W:9.8,D:8.2,h:2.7,rise:3.3,cut:1,porch:{wide:9.0,deep:2.2},garage:0,dormer:true,
    fl:[win(-3.0),win(-.9),{x:1.95,door:1}],fr:[win(-.4,1.55,1.3)],bl:[win(-1.6),win(1.3)],br:[win(-1.2),{x:1.2,door:1}],
    left:[win(-1.6),win(1.6)],right:[win(-1.6),win(1.6),win(0,4.1,.9,1.1)]}
}

const CLAPBOARD=.19               // tonnes a metre of wall one storey high
const wallMass=(w,h)=>CLAPBOARD*w*h/2.75*.55
const roofMass=(w,l)=>.024*w*l
// A light panel gives way to one good hit.
// A bolt in the living room takes the walls on both sides of it.
const weak=mass=>30+10*Math.sqrt(mass)
// Nailed boards: they come apart at the first landing and break where they hit.
const timber=(id,parts,mass,hulls,on,more)=>member(id,parts,mass,hulls,on,{hp:weak(mass),joint:.3,brittle:true,...more})

function shell(f,look){
  const {W,D,h,rise,cut}=f,z=D/2-T/2,list=[],half=W/2
  const holes=side=>(f[side]??[]).map(a=>a.door?{...a,door:look.door}:a)
  // Front and back, each in two panels that meet at `cut`.
  for(const [id,k,x0,x1,out] of [['fl',0,-half,cut,0],['fr',0,cut,half,1],['bl',2,cut,half,0],['br',2,-half,cut,1]]){
    const w=x1-x0,x=(x0+x1)/2,s=k?-1:1
    list.push(timber(id,turned(wall(w,h,look,holes(id),{corners:[!out,out]}),k,x,s*z),wallMass(w,h),[box(x,h/2,s*z,w,h,T+.05)]))
  }
  for(const [id,s] of [['left',-1],['right',1]]){
    const parts=[...wall(D-2*T,h,look,[],{corners:[0,0]}),...gable(D,rise,look,h),...openings(holes(id),look)]
    list.push(timber(id,turned(parts,s>0?1:3,s*(half-T/2)),wallMass(D,h+rise*.5),
      [box(s*(half-T/2),h/2,0,T+.05,h,D-2*T),box(s*(half-T/2),h+rise*.22,0,T+.05,rise*.44,D*.72)]))
  }
  return list
}

// Four sheets, two to each side of the ridge. Each lies on its wall, on the
// gable and on the wall inside, and stays up on two of them.
function roof(f,look){
  const {W,D,h,rise,cut}=f,out=.45,over=.5,pitch=rise/(D/2)
  const half=W/2+out,list=[],middle=f.floors===2?'upstairs':'inside'
  for(const [id,back,x0,x1,on] of [
    ['roofL',0,-half,cut,['fl','left',middle]],['roofR',0,cut,half,['fr','right',middle]],
    ['roofBL',1,cut,half,['bl','right',middle]],['roofBR',1,-half,cut,['br','left',middle]]]){
    const [a,b]=back?[-x1,-x0]:[x0,x1]
    const sheet=slope({x0:a,x1:b,eaveY:h-over*pitch,eaveZ:D/2+over,ridgeY:h+rise,look,ends:back?[x1===half,x0===-half]:[x0===-half,x1===half],cap:!back})
    const {parts,hull}=back?turnSlope(sheet,2):sheet
    if(f.dormer&&id==='roofL')parts.push(...dormer(f,look,(x0+x1)/2+.2))
    list.push(timber(id,parts,roofMass(b-a,hull.s.y),[hull],on,{needs:2}))
  }
  return list
}
// A window that looks out of the roof. Its own ridge runs toward the street.
function dormer({D,h,rise},look,x){
  const w=2,deep=D/2*.72,z=D/2*.62,y=h+rise*.30-.1,plain={...look,shutter:0}
  const list=[...turned(wall(w,1.5,plain,[win(0,.86,1.05,1.0)]),0,x,z,y),...turned(gable(w,.75,look,1.5),0,x,z,y)]
  for(const s of [-1,1])list.push(part(x+s*(w/2-.05),y+.75,z-deep/2,.1,1.5,deep,look.clad,SIDING))
  for(const [k,x0,x1,ends] of [[1,-.3,deep-.1,[1,0]],[3,.1-deep,.3,[0,1]]])list.push(...turned(
    slope({x0,x1,eaveY:1.32,eaveZ:w/2+.25,ridgeY:2.27,look,ends,cap:k===1,rafters:false,gutter:false}).parts,k,x,z,y))
  return list
}

function porch(f,look){
  const {wide,deep,x=0,side=0}=f.porch,at=(side?f.W:f.D)/2,k=side?1:0,z=at+deep,list=[]
  const small=wide<4,low=2.42,high=Math.min(f.h-.05,small?2.95:2.86)
  list.push(part(x,.12,at+deep/2,wide,.24,deep,look.deck??0x9c8a72,M.WOOD),part(x,.09,z+.28,1.7,.18,.6,STONE,M.CONCRETE))
  const posts=small?2:Math.max(3,Math.round(wide/2.6)+1)
  const spots=Array.from({length:posts},(_,i)=>x-wide/2+.12+i*(wide-.24)/(posts-1))
  for(const px of spots)list.push(part(px,1.3,z-.12,.13,2.2,.13,look.trim),fine(part(px,2.3,z-.12,.22,.09,.22,look.trim)))
  list.push(part(x,low-.05,z-.12,wide+.1,.18,.12,look.trim))
  if(!small)for(let i=0;i<spots.length-1;i++){
    const middle=(spots[i]+spots[i+1])/2
    // The way to the door stays open.
    if(Math.abs(middle-x-(f.porch.gap??0))<spots[1]-spots[0]&&i===Math.floor((spots.length-1)/2))continue
    list.push(part(middle,.62,z-.12,spots[1]-spots[0]-.13,.72,.07,look.trim,M.PLAIN,ID,'pickets'))
  }
  const sheet=slope({x0:x-wide/2-.25,x1:x+wide/2+.25,eaveY:low-.02,eaveZ:z+.28,ridgeY:high,ridgeZ:at-.02,look,cap:false,rafters:!small,thick:.08})
  list.push(...sheet.parts)
  if(!small)list.push(...bench(x-wide/2+1.5,at+.55))
  const hulls=[...spots.map(px=>box(px,1.2,z-.12,.16,2.4,.16)),sheet.hull,box(x,.12,at+deep/2,wide,.24,deep)]
  return timber('porch',turned(list,k),.36+.05*wide,hulls.map(h=>turnBox(h,k)),side?['right']:['fl','fr'])
}
const bench=(x,z)=>[part(x,.72,z,1.5,.06,.48,0x7c5a3c,M.WOOD),part(x,1.0,z-.23,1.5,.42,.05,0x7c5a3c,M.WOOD),
  fine(part(x-.66,.48,z,.07,.48,.44,0x6a4c33,M.WOOD)),fine(part(x+.66,.48,z,.07,.48,.44,0x6a4c33,M.WOOD))]

function garage(f,look){
  const s=f.garage,w=4.1,d=6.3,h=2.45,rise=1.25,x=s*(f.W/2+w/2),z=f.D/2-d/2-.7,plain={...look,shutter:0}
  const parts=[
    ...turned(wall(w,h,plain,[]),0,x,z+d/2-T/2),...turned(gable(w,rise,plain,h),0,x,z+d/2-T/2),
    ...turned(wall(w,h,plain,[win(0)]),2,x,z-d/2+T/2),...turned(gable(w,rise,plain,h),2,x,z-d/2+T/2),
    ...turned(wall(d-2*T,h,plain,[win(0)],{corners:[0,0]}),s>0?1:3,x+s*(w/2-T/2),z),
    part(x,1.1,z+d/2+.02,3.0,2.2,.06,look.trim),
    part(x,1.05,z+d/2+.05,2.75,2.08,.05,0xdedace,M.LOUVER),
    fine(part(x,1.75,z+d/2+.085,2.3,.3,.02,0x6f8791,M.GLASS)),
    // Things that people keep in a garage.
    fine(part(x-s*.6,.5,z-d/2+.6,1.8,1,.6,0x8a6a48,M.WOOD)),fine(part(x+s*1.2,.75,z-1.2,.5,1.5,1.7,0x5d7a86,M.METAL)),
    fine(part(x,1.35,z-d/2+.35,2.4,.05,.4,0x8a6a48,M.WOOD)),fine(part(x-.7,1.6,z-d/2+.35,.4,.42,.32,0xb5653a))
  ]
  const hulls=[box(x,h/2,z+d/2-T/2,w,h,T+.1),box(x,h/2,z-d/2+T/2,w,h,T+.1),box(x+s*(w/2-T/2),h/2,z,T+.1,h,d)]
  const lid=[],shapes=[]
  for(const k of [1,3]){
    const flip=k===1?[-(z+d/2+.35),-(z-d/2-.3)]:[z-d/2-.3,z+d/2+.35]
    const sheet=slope({x0:flip[0],x1:flip[1],eaveY:h-.25,eaveZ:w/2+.4,ridgeY:h+rise,look,cap:k===1,rafters:false})
    const {parts:p,hull}=turnSlope(sheet,k,x,0)
    lid.push(...p)
    shapes.push(hull)
  }
  return [timber('garage',parts,.85,hulls,[],{hp:62}),timber('garageRoof',lid,.55,shapes,['garage'])]
}

const STYLE={furniture:0x8a6a4c,wood:0xa47c55,fronts:0xe5e1d4,worktop:0x4a4744,splash:0xe7e4da,fridge:0xc9ccce,tableTop:0xa0764f,chair:0x5b4636}
const SOFAS=[0x5a6b66,0x9a5a3c,0x47525e,0xb7aa95,0x6e4f45],COVERS=[0x55697a,0x9b4c3a,0x6b7b63,0xe6e2d8]
// Rooms: a wall from side to side with a way through, one across it, the
// furniture of a living room in front and a kitchen behind.
function inside(f,rng){
  const {W,D}=f,h=Math.min(f.h,2.7),k=new Kit(.12),w=W-2*T-.1,z=-.5,code=wallParam(1,14)
  const partition=(x,zz,wide,deep)=>k.at(0,0).put('box',x,h/2-.06,zz,wide,h-.1,deep,0xffffff,M.ROOM,code)
  partition(-w/4-.45,z,w/2-.9,.12)
  partition(w/4+.45,z,w/2-.9,.12)
  partition(w*.1,(z-D/2)/2,.12,D/2+z-T*2)
  k.at(-W*.27,z+.1).model('sofa',0,0,.5,SOFAS[Math.floor(rng()*5)],{variant:Math.floor(rng()*8)})
  picture(k,1.6,1.1,.7,Math.floor(rng()*64))
  k.at(-W*.27,z+2.2)
  rug(k,2.6,1.7,0x9a4a38,Math.floor(rng()*64))
  k.model('roundTable',0,0,0,STYLE.tableTop,{variant:2,wide:.8,high:.6,deep:.8})
  k.at(W*.27,z+.08)
  shelf(k,1.6,2.0,.31,STYLE.furniture,0,Math.floor(rng()*16))
  k.at(W*.27,z+2)
  k.model('roundTable',0,0,0,STYLE.tableTop,{variant:2})
  for(const s of [-1,1])k.at(W*.27+s*.8,z+2,s*-TAU/4).model('chair',0,0,0,STYLE.chair)
  k.at(W*.3,z-.08,TAU/2)
  kitchenRow(k,()=>.5,3,STYLE)
  k.at(-W*.28,-D/2+T+.1).model('bedding',0,0,1.09,COVERS[Math.floor(rng()*4)],{variant:3})
  for(const a of k.parts)if(a.param!==code)a.fine=true
  const hulls=[box(-w/4-.45,h/2,z,w/2-.9,h,.16),box(w/4+.45,h/2,z,w/2-.9,h,.16),box(w*.1,h/2,(z-D/2)/2,.16,h,D/2+z-T*2),
    box(-W*.27,.42,z+.55,2.1,.8,.9),box(W*.3,.5,z-.45,3,.95,.66)]
  return timber('inside',k.parts,.75,hulls,[],{hp:70})
}
// The upper floor, with its beds.
function upstairs(f,rng){
  const {W,D}=f,y=2.78,k=new Kit(y+.1),w=W-2*T-.06,d=D-2*T-.06,code=wallParam(8,1)
  const slab=part(0,y,0,w,.2,d,PINE,M.WOOD),list=[slab]
  k.put('box',0,1.1,-.2,w,2.2,.12,0xffffff,M.ROOM,code)
  k.at(-W*.27,D/2-T-.1,TAU/2).model('bedding',0,0,1.09,COVERS[Math.floor(rng()*4)],{variant:1})
  k.at(W*.27,D/2-T-.1,TAU/2).model('bedding',0,0,1.09,COVERS[Math.floor(rng()*4)],{variant:5})
  k.at(W*.1,-.1).box(ROOM.CABINET,0,1.05,.3,1.8,2.1,.6,STYLE.furniture,4)
  k.at(-W*.3,-D/2+1.6).model('bathtub',0,0,0,0xffffff)
  for(const a of k.parts)if(a.param!==code)a.fine=true
  return timber('upstairs',[...list,...k.parts],1.1,[box(0,y,0,w,.22,d),box(0,y+1.1,-.2,w,2.1,.16)],['fl','fr','bl','br','inside'],{needs:3,hp:75})
}

const built=new Map()
// `turn` picks the furniture. The same three always give the same panels.
export function timberHouse(name,color,mirror=0){
  const key=name+':'+color+':'+mirror
  let house=built.get(key)
  if(house)return house
  const f={...forms[name]},look=paints[color],rng=seeded(911+key.length*37+name.length*7)
  if(mirror)f.garage=-f.garage
  const members=[...shell(f,look),inside(f,rng),...f.floors===2?[upstairs(f,rng)]:[],...roof(f,look),porch(f,look)]
  if(f.garage)members.push(...garage(f,look))
  const side=f.garage?-f.garage:-1
  if(f.garage||!f.porch.side)members.push(chimney(side*(f.W/2+.35),-.2,f.h+f.rise+.75))
  built.set(key,house={members,form:f,look})
  return house
}
