import {BIOME,biomeAt} from './terrain.js'
import {placeNear} from './wildlife-land.js'
import {lotAt} from './country-cover-field.js'

// Who lives where: [tribe, kinds, x, z, metres that the group stays around it].
// A number behind a kind is its size: last year's calves and piglets. Every
// place is looked for nearby, so the shape of the hills may change. Most of them
// lie within sight of a road, a village or the lake, where somebody meets them.
const many=(name,n)=>Array(n).fill(name)
export const HOMES=[
  ['deer',['stag','stag',...many('hind',7),...many('hind .7',3)],-245,-1330,90],['deer',['stag',...many('hind',5),...many('hind .68',2)],-625,-1330,85],['deer',['stag',...many('hind',7),...many('hind .72',2)],-540,-1075,80],
  ['deer',['stag','stag',...many('hind',7),...many('hind .66',2)],115,-1240,60],['deer',['stag',...many('hind',5),'hind .7'],490,-1085,70],['deer',['stag','stag',...many('hind',7)],-965,-745,90],
  ['deer',many('stag',4),-330,-1700,90],
  ['roe',many('roe',4),1125,-1205,60],['roe',many('roe',3),-420,-905,60],['roe',many('roe',4),385,-1290,70],['roe',many('roe',3),1090,-850,70],['roe',many('roe',4),-1120,-1010,80],
  ['boar',[...many('boar',4),...many('boar .42',4)],-845,-1270,70],['boar',[...many('boar',3),...many('boar .5',3)],-190,-1235,60],['boar',many('boar',6),1010,-1290,70],
  ['fox',['fox'],-610,-900,110],['fox',['fox'],235,-1225,60],['fox',['fox'],1015,-1130,70],['fox',['fox'],-900,-655,90],['fox',['fox'],1075,-1010,90],
  ['hare',many('hare',3),1055,-1115,55],['hare',many('hare',3),534,-933,45],['hare',many('hare',2),300,-1250,45],['hare',many('hare',2),-945,-690,50],['hare',many('hare',2),70,-1205,40],
  ['bear',['bear'],-395,-1165,70],['bear',['bear'],520,-1215,80],['bear',['bear'],-660,-1600,90],
  ['wolf',many('wolf',6),-760,-1420,120],['wolf',many('wolf',4),360,-1690,120]
]
const LIKES={deer:[BIOME.MEADOW,BIOME.CROP,BIOME.WOOD],roe:[BIOME.CROP,BIOME.MEADOW],boar:[BIOME.WOOD],fox:[BIOME.MEADOW,BIOME.WOOD,BIOME.CROP],hare:[BIOME.CROP,BIOME.MEADOW],bear:null,wolf:[BIOME.WOOD,BIOME.MEADOW]}
// Nobody would ever see a deer in the maize, or a hare in the wheat.
const TALL=new Set(['maize','sunflower']),HIGH=new Set([...TALL,'wheat'])
export function suits(tribe){
  const list=LIKES[tribe],hides=tribe==='deer'||tribe==='roe'?TALL:HIGH
  return list?(x,z)=>list.includes(biomeAt(x,z))&&!hides.has(lotAt(x,z)?.crop):null
}
// How shy they are: metres at which somebody who walks quietly is noticed, and at
// which they run. `near` is the room that they keep between each other.
export const NATURES={
  deer:{notice:78,flee:36,near:3.0,spread:15,rest:.22,drinks:true},roe:{notice:66,flee:32,near:3.4,spread:9,rest:.18,drinks:true},
  boar:{notice:42,flee:21,near:1.7,spread:7,rest:.25,drinks:false},fox:{notice:58,flee:26,near:3,spread:3,rest:.12,drinks:true},
  hare:{notice:34,flee:11,near:2.4,spread:9,rest:.3,drinks:false},bear:{notice:55,flee:0,near:4,spread:3,rest:.15,drinks:true},
  wolf:{notice:95,flee:42,near:2.4,spread:7,rest:.2,drinks:true}
}
// The groups with a place for every one of them.
export function* settle(land,rng){
  for(const [tribe,kinds,x,z,reach] of HOMES){
    const like=suits(tribe),home=placeNear(land,x,z,reach*.8,rng,like)??placeNear(land,x,z,reach*2.5,rng)
    if(home)yield {tribe,kinds,home:{...home,reach},like}
  }
}
