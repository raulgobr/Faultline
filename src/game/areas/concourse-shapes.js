import {ID,MAT as M,part,vec} from '../common.js'
import {BAY,DECK,FORK,PIER,ROOFS,SHOP,SLAB,THICK,WAVE,brow} from './concourse-plan.js'
import {FLIGHT} from './concourse-ways.js'
import {ROOFED,TRAIN} from './concourse-rail.js'

// The baked shapes of the terminal: where the middle of each box lies in the frame that
// it was drawn in, and its size, in metres. tools/models/concourse*.mjs draws them,
// `stand` puts one in its place. Roofs are longer in z than they need to be, because
// planks run along the longest side of a part.
const box=(x0,x1,y0,y1,z0,z1)=>({p:[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2],s:[x1-x0,y1-y0,z1-z0]})
const B=BAY/2,L=PIER.long/2,LOW=DECK-SLAB,{run,flat,belt}=FLIGHT
const roof=([a,b])=>box(-B,B,0,WAVE+THICK+brow(a),a,b)
const ceiling=([a,b])=>box(-B,B,-.4,WAVE+brow(a),(a+b)/2-B-.2,(a+b)/2+B+.2)

export const BOX={
  cncRoofA:roof(ROOFS[0]),cncRoofB:roof(ROOFS[1]),cncRoofC:roof(ROOFS[2]),
  cncCeilA:ceiling(ROOFS[0]),cncCeilB:ceiling(ROOFS[1]),cncCeilC:box(-B,B,-.4,WAVE,3,32),
  cncCrownF:box(-7.2,7.2,0,FORK+3.6,-8.2,8.2),cncCrownB:box(-7.2,7.2,0,FORK+3,-8.2,8.2),
  cncTrunk:box(-.62,.62,0,12,-.62,.62),
  // Glass fronts of a bay: with doors, without, half of the high part, and its top.
  cncDoors:box(-B,B,0,LOW,-.3,.3),cncLow:box(-B,B,0,LOW,-.2,.2),
  cncGrid:box(-B/2,B/2,0,14,-.2,.2),cncBrow:box(-B,B,-1,WAVE+.1,-.35,.35),cncLens:box(-B,B,0,WAVE,-.03,.03),
  cncSlot:box(-B,B,0,WAVE+.3,1,3),
  // The wall to the aircraft on the lower floor, and the edge of a floor.
  cncBack:box(-B,B,0,LOW,-.3,.3),
  // The polished floor of a bay, 20 metres deep, and that of a length of a pier.
  cncFloor:box(-B,B,-.06,.012,-10,10),pierFloor:box(-12,12,-.06,.012,-L,L),
  // A length of a pier: one side of its lower floor, the glass of the upper one, the roof.
  pierBase:box(-.4,.4,0,LOW,-L,L),pierGlass:box(-.3,.3,DECK,PIER.eaves,-L,L),pierGate:box(-.3,.3,DECK,PIER.eaves,-L,L),
  pierRoof:box(-13.2,13.2,PIER.eaves-.5,PIER.crown+.6,-L,L),pierCeil:box(-12.6,12.6,PIER.eaves-.5,PIER.crown,-13.3,13.3),
  // Ways: flights go up along +z, a walkway is one length of a pier.
  cncEscalator:box(-belt/2-.32,belt/2+.32,-.9,DECK+1.1,-flat-.3,run+flat+.3),cncTreads:box(-belt/2,belt/2,-.25,DECK+.02,-.02,run+.02),
  cncStairs:box(-1.62,1.62,-.4,DECK+1.15,-.3,run+.05),cncWalk:box(-2.2,2.2,0,1.02,-L,L),cncWalkEnd:box(-2.2,2.2,0,1.02,-1.1,.01),
  cncPallets:box(-.56,.56,0,.03,-L-.01,L+.01),cncSoffit:box(-B,B,-.2,.02,-10,10),
  // What stands on the floors.
  cncIsland:box(-2.25,2.25,0,3.35,-5.7,5.7),cncLane:box(-2.1,2.5,0,2.45,-4.15,4.15),cncCarousel:box(-7.85,7.85,0,3.1,-2.65,2.65),
  cncGateDesk:box(-2.45,4.8,0,3.15,-2.15,.85),cncKiosk:box(-.35,.35,0,1.95,-.3,.3),cncInfo:box(-2.56,2.56,0,3.95,-2.56,2.56),
  cncBoard:box(-5.65,5.65,-1.8,1.95,-.2,.2),cncPlanter:box(-1.75,1.75,0,.75,-1.75,1.75),
  cncShop:box(-SHOP.wide/2-.3,SHOP.wide/2+.3,0,SHOP.high+.8,-SHOP.deep/2-.4,SHOP.deep/2+.15),
  cncCounter:box(-3.35,3.35,0,3.2,-.85,1.15),cncWc:box(-4.65,4.65,0,3.15,-2.35,2.35),cncRacer:box(-5.1,5.1,-1.75,2,-4.6,4.5),
  // In front of the hall: a car of the airport train, its nose, a bay of a roof.
  cncTrain:box(-TRAIN.long/2,TRAIN.long/2,.02,TRAIN.top+.24,-1.56,1.56),cncNose:box(0,TRAIN.nose,.2,TRAIN.top+.02,-1.52,1.52),
  cncCanopy:box(-ROOFED.long/2,ROOFED.long/2,0,ROOFED.high+.95,-ROOFED.deep/2,ROOFED.deep/2)
}
// One of them with the origin of its frame at (x,y,z), stretched by kx, ky and kz.
export function stand(name,x,y,z,color,{mat=M.PLAIN,q=ID,kx=1,ky=1,kz=1,param=0,raw='box'}={}){
  const {p,s}=BOX[name.replace('+','')],o=vec(p[0]*kx,p[1]*ky,p[2]*kz).applyQuaternion(q)
  return Object.assign(part(x+o.x,y+o.y,z+o.z,s[0]*kx,s[1]*ky,s[2]*kz,color,mat,q,name,param),{raw})
}
