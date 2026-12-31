// What hangs on the fronts of towers: fire escapes, balconies, air conditioners,
// pipes, lamps and flags.
//
// The simple versions belong to the parts of a tile, so they fall and vanish
// with their storey. A part that has a rich twin names its kind in `hang`, and
// near the player the close-up of its bay carries the twin instead, see
// closeMount() in close-bays.js. The models are in tools/models/escapes*.mjs.
import {H,ID,MAT as M,part,placed,rot,seeded,vec} from './common.js'
import {closeMount,isPane,NORMALS,RIGHT_HALF} from './close-bays.js'
import {closeUps} from './close-ups.js'

const half=rot(0,Math.PI)
const WINDOW=1.3                 // middle of the right window of a home
const irons=[0x32383c,0x2c332f,0x43302b,0x4b5150,0x2a343b]
const casings=[0xd6cbb5,0xc9c3b2,0xe3dfd4,0xb9b2a0],whites=[0xe9e8e2,0xdedfdd]
const pipes=[0x4c4f4d,0x3c4541,0x5a3f36,0x6f7471]
const cloths=[0x1c3f63,0x55304f,0x20574f,0xa9782a,0x35532f]
const woods=[0x3f4f46,0x5d2b27,0x2f4258,0x6b5a45]
const trim=a=>Object.assign(a,{cosmetic:true,detail:true,fadeTrim:1})
const choice=(list,t)=>list[Math.floor(t*list.length)%list.length]
function dice(b,k){
  const next=seeded(b.index*7919+k*65537+31)
  next()
  return next()
}
export const ironOf=b=>choice(irons,dice(b,3))

// ---- In every tile, at any distance ----------------------------------------
// How far the front of a tower reaches out in the middle of a bay: some have a
// rib there. Matches makeTower().
const ribOf=b=>b.style===5?.695:b.style>1?.465:.18
// Whether nothing stands close to this side.
function isClear(b,side,towers){
  const [x,z]=NORMALS[side]
  return !towers.some(t=>{
    if(t===b)return false
    const dx=t.x-b.x,dz=t.z-b.z,ahead=x?dx*x-(b.w+t.w)*.5:dz*z-(b.d+t.d)*.5
    return ahead>-1&&ahead<8&&(x?Math.abs(dz)<(b.d+t.d)*.5:Math.abs(dx)<(b.w+t.w)*.5)
  })
}
// The bays of one side of the building from left to right, as in Site.
function onSide(b,side,visit){
  const turn=rot(0,side*Math.PI*.5)
  for(const {f,tiles} of b.rows)for(const tile of tiles){
    const {i,j}=tile,pane=tile.parts.find(a=>isPane(a)&&Math.abs(a.q.dot(turn))>.99)
    if(!pane)continue
    const at=[i,b.nz-1-j,b.nx-1-i,j][side]
    const middle=side%2?vec(pane.p.x,tile.p.y,tile.p.z):vec(tile.p.x,tile.p.y,pane.p.z)
    visit(f,at,tile,parts=>tile.parts.push(...placed(parts,middle,pane.q)))
  }
}
// A stack of balconies on one free side of a house, and its rain pipe.
function dressHouse(b,towers){
  const free=[1,3,2].filter(side=>isClear(b,side,towers))
  if(free.length&&dice(b,11)<.7){
    const side=free[Math.floor(dice(b,12)*free.length)],n=side%2?b.nz:b.nx
    const first=1+Math.floor(dice(b,13)*(n-2)),color=ironOf(b),columns=[first,n-1-first]
    onSide(b,side,(f,at,tile,hang)=>{
      if(!f||!columns.includes(at))return
      tile.parts=tile.parts.filter(a=>a.hang!=='cooler')
      hang([trim({...part(0,-1.905,.83,4.06,.15,1.34,color,M.METAL,ID,'frontBalcony'),hang:'balcony'})])
    })
  }
  const color=choice(pipes,dice(b,14))
  for(const side of [0,1,2,3]){
    const n=side%2?b.nz:b.nx,at=n>4&&dice(b,15+side)<.5?n-2:1
    onSide(b,side,(f,k,tile,hang)=>{
      if(k===at)hang([trim({...part(-2.6,0,.285,.12,H,.12,color,M.METAL,ID,'rod'),hang:'pipe'})])
    })
  }
}
// Flags over the entrance of an office of stone.
function dressOffice(b){
  if(b.style<2||b.style>4||dice(b,21)>.62)return
  const color=choice(cloths,dice(b,22)),out=ribOf(b)-.18
  for(const side of [0,2])onSide(b,side,(f,at,tile,hang)=>{
    if(f===1&&at>0&&at<4)hang([trim({...part(0,.35,1.5+out,.25,2.2,1.9,color,M.METAL,ID,'wallFlag'),hang:'flag'})])
  })
}
export function fitFronts(towers){
  for(const b of towers)if(b.rows.length){
    b.fitted=true
    if(b.residential)dressHouse(b,towers)
    else dressOffice(b)
  }
}

// ---- The close-ups ---------------------------------------------------------
const hang=(shape,x,y,z,w,h,d,color=0xb8b8b4,q=ID)=>part(x,y,z,w,h,d,color,M.METAL,q,shape)
// Pieces that are modelled in the frame of the whole bay, moved by x, y and z.
// The cube is BAY_BOX in tools/models/escapes-kit.mjs.
const onBay=(shape,color,x=0,y=0,z=0,q=ID)=>hang(shape,x,y,1+z,5.2,5.2,5.2,color,q)

// Every other storey is the same model half turned around the middle of the
// landing, at z=1.07, because the flights change lanes.
function escapeParts(site,color){
  const deck=shape=>onBay(shape,color),lane=shape=>site.f%2?deck(shape):onBay(shape,color,0,0,.14,half)
  const out=[deck('escapeCage'),lane('escapeSlats'),site.top?deck('escapeGoose'):lane('escapeFlight')],life=site.dice(31)
  if(site.f===1)out.push(deck('escapeDrop'))
  if(life<.42)out.push(lane('escapeClutter'))
  if(life>.3&&life<.6)out.push(deck('escapeWashing'))
  return out
}
function cooler(site,x,k){
  const t=site.dice(k),old=t<.6
  return hang(old?'coolerOld':'coolerNew',x,-1.075,.26,.83,.44,.55,choice(old?casings:whites,site.dice(k+1)))
}
// Small things on the two windows of a home and on the wall beside them.
// The old town has its own, see areas/oldtown-houses.js.
const isBlind=(parts,right)=>parts.some(a=>a.shape==='brickBlind'&&(a.glassEdge===RIGHT_HALF)===right)
const isHome=b=>b.residential&&!b.tints&&(b.fitted||b.use==='housing')
function homeParts(site,taken,parts){
  const {f,b}=site,out=[],guards=f===1&&site.house(41)<.55,flowers=parts.some(a=>a.shape==='brickFlowers')
  if(!f||taken.balcony||taken.escape)return out
  const color=ironOf(b)
  for(const [k,x] of [[1,-WINDOW],[2,WINDOW]]){
    if(k===2&&taken.cooler||isBlind(parts,k===2))continue
    if(guards){out.push(onBay('windowGuard',color,x));continue}
    const t=site.dice(50+k)
    if(t<.13)out.push(cooler(site,x,60+k*2))
    else if(!flowers&&t<.18+.2*site.house(42))out.push(hang('windowFlowers',x,-1.35,.55,1.28,.2,.27,choice(woods,site.house(43))))
  }
  if(!site.last&&site.dice(55)<.07)out.push(onBay('wallDish',0xc9cbc8,2.24,.3))
  return out
}
const pipeAt=(site,color)=>hang(site.top?'downpipeHead':site.f?'downpipe':'downpipeFoot',-2.6,0,.285,.12,H,.12,color)
// Lamps on the pillars beside an entrance, and what watches over it.
function officeParts(site,parts){
  const {b,f}=site,out=[]
  if(f===1&&b.style===1&&!site.first&&site.house(44)<.6&&site.at%2)out.push(onBay('wallCamera',0xb8b8b4,0,-1.2))
  if(f>1&&b.style===1&&site.house(45)<.45&&site.dice(56)<.3)
    out.push(hang('coolerSplit',site.dice(57)<.5?-WINDOW:WINDOW,-1.62,.46,.86,.62,.32,choice(whites,site.dice(58))))
  const pillar=!f&&parts.find(a=>a.pillar&&Math.abs(a.s.x-.68)<.01&&Math.abs(a.s.z-.84)<.01)
  if(pillar)out.push(onBay(b.style===2||b.style===4?'wallLantern':'wallWasher',0xb8b8b4,-2.02,.72,.69))
  return out
}
const twin={
  balcony:a=>[{...a,shape:'frontBalcony+',fadeTrim:0}],
  flag:a=>[{...a,shape:'wallFlag+',fadeTrim:0}]
}
// `parts` is what is drawn in this bay so far. Without the models, as on the
// simplest graphics, it stays that way.
export function fitBay(site,parts){
  if(!closeUps.has('frontBalcony'))return null
  const taken={},rest=[],own=[]
  for(const a of parts){
    if(!a.hang){rest.push(a);continue}
    if(!taken[a.hang])own.push(a)
    taken[a.hang]??=a
  }
  const out=[]
  for(const a of own)if(twin[a.hang])rest.push(...twin[a.hang](a))
  if(taken.escape)out.push(...escapeParts(site,taken.escape.color))
  if(taken.cooler)out.push(cooler(site,WINDOW,33))
  if(taken.pipe)out.push(pipeAt(site,taken.pipe.color))
  if(isHome(site.b))out.push(...homeParts(site,taken,rest))
  else if(!site.b.residential&&site.b.fitted)out.push(...officeParts(site,rest))
  return out.length||own.length?[...rest,...site.place(out)]:null
}
closeMount(fitBay)
