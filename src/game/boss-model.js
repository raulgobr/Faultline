import {MAT as M,ID,UP,vec,quat,rot,part,clamp} from './common.js'
import {bossPieces,HIPS,RING,TRUNNION,HINGES,NECK,BORE,LENS,CHIN,RAM,SHIN} from './boss-mesh.js'

// Goliath, put together from the meshes in boss-mesh.js: eighteen bodies that the
// solver knows as moving solids. boss-walk.js sets the hull and the legs, boss-guns.js
// everything above the ring.
const PAINT=0x465154,PLATE=0x787d70,STUD=0x5d6257,FRAME=0x24282a,YELLOW=0xd2921a,WHITE=0xcfcbbb
const RUBBER=0x1b1d1f,CHROME=0xb4babd,SLATE=0x383f41,VISOR=0xff7a2a,LAMP=0xfff0d2,BEACON=0xff1a10
const COLD=[30,26,25],HOT=[250,112,26]
const ALONG=rot(Math.PI*.5),FLIPPED=rot(0,0,Math.PI)
export const COILS=5
const at=([x,y,z])=>vec(x,y,z)
const box=(p,s,q=ID)=>({p:at(p),s:at(s),q})

// The colour of a hot grille, from black iron to orange. See finish 3 in device.js.
export function glowing(heat){
  const t=clamp(heat,0,1)**.7
  let c=0
  for(let i=0;i<3;i++)c=c<<8|Math.round(COLD[i]+(HOT[i]-COLD[i])*t)
  return c
}
const HEAT=3,TURNED=8

export function buildGoliath(owner){
  const bodies=[]
  let body=null
  const add=(a,{near=false,cast=false}={})=>{
    body.full.push(a)
    if(!near)body.distant.push(a)
    if(cast)body.casters.push(a)
    return a
  }
  const piece=(name,color,mat=M.METAL,how={})=>{
    const {p,s}=bossPieces()[name].box
    const a=part(...p,...s,color,mat,ID,name,how.param??0)
    if(how.q){a.p.applyQuaternion(how.q);a.q=how.q}
    return add(a,how)
  }
  const shape=(p,s,color,mat,name='barrel',how={})=>add(part(...p,...s,color,mat,how.q??ID,name,how.param??0),how)
  // `s` is about the size of the body, for blasts. `mass` counts when it falls apart.
  const make=(zone,s,mass,hulls,work)=>{
    body={kind:'boss',zone,boss:owner,military:true,p:vec(),q:quat(),v:vec(),s:at(s),mass,hp:1,maxHp:1,
      hulls,full:[],distant:[],casters:[],parts:null}
    work(body)
    body.parts=body.full
    // How far it reaches from its own middle, see placeOthers() in render-scene.js.
    if(zone==='gun'||zone==='hull')body.wide=19
    // Boxes instead of folded sheets, for the renderer without a graphics card.
    body.plain=hulls.map(h=>part(h.p.x,h.p.y,h.p.z,h.s.x,h.s.y,h.s.z,zone==='gun'||zone==='foot'?FRAME:PLATE,M.PLAIN,h.q))
    bodies.push(body)
    return body
  }
  const near={near:true},cast={cast:true}

  const hull=make('hull',[8.2,4.6,16],70,[box([0,0,.4],[8.1,4.3,12.4]),box([0,-.3,-7],[5.4,2.4,2.4]),
    ...HIPS.map(([x,y,z])=>box([x,y,z],[3.2,2.9,3]))],body=>{
    piece('goHull',PAINT,M.METAL,cast)
    piece('goHullPlates',PLATE)
    piece('goHullStuds',STUD,M.METAL,near)
    piece('goHullFrame',FRAME,M.METAL,cast)
    piece('goHullVents',SLATE,M.METAL,near)
    piece('goHullHazard',YELLOW,M.PLAIN)
    piece('goHullMark',WHITE,M.PLAIN)
    body.stern=piece('goHullGlow',0,M.DEVICE,{param:HEAT})
    for(const s of [-1,1]){
      shape([s*3.4,1.75,-6.1],[.26,.16,.26],LAMP,M.GLOW,'barrel',near)
      shape([s*3.5,.9,7.5],[.2,.3,.2],BEACON,M.GLOW,'barrel',near)
    }
    // Twin cannons under the bow, one pair on each side.
    body.chins=CHIN.map(origin=>{
      const parts=[shape([0,0,0],[1.3,1.1,1.3],FRAME,M.METAL,'orb'),shape([0,.1,-.3],[1,.7,1.3],PAINT,M.METAL,'trim',near)]
      for(const s of [-1,1])parts.push(shape([s*.26,-.05,-1.7],[.17,2.5,.17],FRAME,M.METAL,'barrel',{q:ALONG}),
        shape([s*.26,-.05,-2.75],[.26,.5,.26],SLATE,M.METAL,'barrel',{q:ALONG,near:true}))
      return {origin:at(origin),q:quat(),yaw:0,pitch:0,flash:0,parts:parts.map(a=>({a,p:a.p.clone(),q:a.q}))}
    })
  })
  const deck=make('deck',[7,4.2,9.4],34,[box([0,1.95,-.1],[6.8,2.8,8.8]),box([0,4.3,1.3],[6.4,1.6,3.2]),box([0,5.4,3.5],[2.4,3.4,1.2])],body=>{
    piece('goDeck',PAINT,M.METAL,cast)
    piece('goDeckPlates',PLATE)
    piece('goDeckStuds',STUD,M.METAL,near)
    piece('goDeckFrame',FRAME,M.METAL,cast)
    piece('goDeckHazard',YELLOW,M.PLAIN)
    piece('goRacks',PLATE,M.METAL,cast)
    piece('goTubes',0x0d0f10,M.PLAIN)
    body.funnels=[-.72,.72].map(x=>shape([x,6.94,3.55],[.74,.08,.74],0,M.DEVICE,'barrel',{param:HEAT+TURNED}))
    shape([-1.9,8.02,3.5],[.26,.3,.26],BEACON,M.GLOW)
    shape([-2.62,6.5,3.5],[.12,.7,.12],SLATE,M.METAL,'rod',near)
  })
  const gun=make('gun',[1.8,1.8,13],16,[box([0,0,-6.2],[1.4,1.4,13]),box([0,.1,.1],[2,1.9,2.2])],body=>{
    piece('goBarrel',FRAME,M.METAL,cast)
    piece('goSleeve',PAINT,M.METAL,cast)
    body.coils=Array.from({length:COILS},(_,i)=>shape([0,0,-7.65-i*.7],[1.3,.3,1.3],0,M.DEVICE,'barrel',{q:ALONG,param:HEAT+TURNED}))
    body.throat=shape([0,0,-12.5],[.66,.1,.66],0,M.DEVICE,'barrel',{q:ALONG,param:HEAT+TURNED})
  })
  const wings=[-1,1].map(side=>make('wing',[.7,2.6,4.7],3,[box([side*.25,0,-2.4],[.52,2.6,4.6])],body=>{
    // Turned round its long axis the right one becomes the left one.
    const q=side>0?ID:FLIPPED
    piece('goWing',PLATE,M.METAL,{q,cast:true})
    piece('goWingStuds',STUD,M.METAL,{q,near:true})
    piece('goGrille',FRAME,M.METAL,{q})
    body.glow=piece('goGrilleHeat',0,M.DEVICE,{q,param:HEAT})
    body.side=side
  }))
  const head=make('head',[3.6,2.6,4.6],7,[box([0,0,-2.2],[3.4,2.2,4.2])],body=>{
    piece('goHead',PAINT,M.METAL,cast)
    piece('goHeadPlates',PLATE)
    piece('goHeadFrame',FRAME,M.METAL,cast)
    piece('goVisor',VISOR,M.GLOW)
    body.lens=shape(LENS,[1.52,.16,1.52],LAMP,M.GLOW,'barrel',{q:ALONG})
  })
  const legs=HIPS.map((hip,i)=>{
    const thigh=make('thigh',[2.6,8.4,2.8],13,[box([0,-3.8,0],[2.2,7,2.5])],body=>{
      piece('goThigh',PAINT,M.METAL,cast)
      piece('goThighPlates',PLATE)
      piece('goThighStuds',STUD,M.METAL,near)
      piece('goThighFrame',FRAME)
      // The ram that bends the knee: a cylinder on the thigh, its rod on the shin.
      body.ram={cylinder:shape([0,0,0],[.66,3,.66],SLATE,M.METAL,'barrel'),rod:shape([0,0,0],[.36,3,.36],CHROME,M.METAL,'barrel')}
      for(const a of Object.values(body.ram))a.q=quat()
    })
    const shin=make('shin',[2.4,SHIN+1,2.6],14,[box([0,0,0],[2.8,2.5,2.6]),box([0,-3.7,.1],[2,5,2.4]),box([0,-9.4,-.1],[1.4,6.4,1.9])],body=>{
      body.knee=piece('goKnee',FRAME,M.METAL,cast)
      piece('goKneePlates',PLATE)
      piece('goShin',PAINT,M.METAL,cast)
      piece('goShinPlates',PLATE)
      piece('goShinStuds',STUD,M.METAL,near)
      piece('goShinFrame',FRAME)
      piece('goRod',CHROME)
    })
    const foot=make('foot',[5.2,1.6,5.2],9,[box([0,-.95,0],[4.6,.66,4.6])],()=>{
      piece('goFoot',RUBBER,M.METAL,cast)
      piece('goToes',PAINT,M.METAL)
      piece('goFootHazard',YELLOW,M.PLAIN)
    })
    for(const o of [thigh,shin,foot])o.leg=i
    return {hip:at(hip),thigh,shin,foot,knee:vec(),ankle:vec()}
  })
  return {hull,deck,gun,wings,head,legs,bodies}
}

// Where the bodies hang on each other.
export const joints={ring:at(RING),trunnion:at(TRUNNION),neck:at(NECK),hinges:HINGES.map(at),bore:at(BORE),lens:at(LENS)}

const way=vec(),from=at(RAM.from),to=vec()
// The ram between thigh and shin follows the knee, `knee` is the angle between both
// limbs: 0 when they are in one line.
export function poseRam(thigh,length,bend){
  const {cylinder,rod}=thigh.ram,c=Math.cos(bend),s=Math.sin(bend),[,y,z]=RAM.to
  to.set(0,-length+y*c-z*s,y*s+z*c)
  const long=way.subVectors(to,from).length()
  way.divideScalar(long)
  cylinder.q.setFromUnitVectors(UP,way)
  rod.q.copy(cylinder.q)
  cylinder.s.y=Math.min(3,long*.72)
  rod.s.y=long
  cylinder.p.copy(from).addScaledVector(way,cylinder.s.y*.5)
  rod.p.copy(from).addScaledVector(way,long*.5)
}
export function poseChin(chin){
  for(const {a,p,q} of chin.parts){
    a.p.copy(p).applyQuaternion(chin.q).add(chin.origin)
    a.q=a.turned??=quat()
    a.q.multiplyQuaternions(chin.q,q)
  }
}
// Everything that glows: the grilles of the radiators, the coils along the barrel.
export function heat(model,vents,charge,idle){
  for(const w of model.wings)w.glow.color=glowing(Math.max(idle*.35,vents))
  model.hull.stern.color=glowing(idle)
  for(const f of model.deck.funnels)f.color=glowing(.25+idle*.5)
  model.gun.coils.forEach((a,i)=>{a.color=glowing(clamp(charge*COILS*1.05-i,0,1))})
  model.gun.throat.color=glowing(clamp(charge*2-1,0,1))
}
