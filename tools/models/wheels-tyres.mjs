import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh,lathe,vertex} from '../../src/game/automotive-mesh.js'
import {TAU,sloped,pieces,flanks,asHub,laid} from './wheels-shared.mjs'

// Tyres with real tread: ribs and blocks stand on a dark floor, and the blocks
// of the shoulder run down into the sidewall. The street side is up (+y).
const over=rows=>rows.map(([r,y,nr,ny])=>[r,-y,nr,-ny])

// Letters and figures of the size, as strokes that nobody can read.
function marks(r,h,y,words,wide){
  const mesh=new Mesh()
  for(const [from,letters] of words){
    let a=from
    for(const k of letters){
      const w=h*.62/r
      const stroke=(a0,a1,r0,r1)=>{
        const p=(q,t)=>vertex([q*Math.sin(t),y(q)+.0007,q*Math.cos(t)],[0,1,0],t/TAU,y(q)/wide+.5)
        mesh.quad(p(r0,a0),p(r0,a1),p(r1,a1),p(r1,a0))
      }
      const t=h*.2,s=t/r
      if(k&1)stroke(a,a+s,r-h/2,r+h/2)
      if(k&2)stroke(a+w-s,a+w,r-h/2,r+h/2)
      if(k&4)stroke(a+s*1.1,a+w-s*1.1,r+h/2-t,r+h/2)
      if(k&8)stroke(a+s*1.1,a+w-s*1.1,r-h/2,r-h/2+t)
      if(k&16)stroke(a+s*1.1,a+w-s*1.1,r-t/2,r+t/2)
      a+=k?w*1.32:w*.9
    }
  }
  return mesh
}
const between=rows=>r=>{
  for(let i=1;i<rows.length;i++){
    const [a,y]=rows[i-1],[b,z]=rows[i]
    if(r<=a&&r>=b&&a>b)return y+(z-y)*(a-r)/(a-b)
  }
  return rows.at(-1)[1]
}

// A road tyre. ribs: [from, to, share of the gap, phase] across the tread; skin
// and floor: the shoulder blocks and what lies between them; side: the wall.
export function road({R,W,n,depth,ribs,skin,floor,side,back,gap=.13,slope=.35,words,size}){
  const wide=W,lean=y=>-Math.abs(y)*slope/R,tread=[],dark=[],wall=[]
  const low=R-depth
  dark.push(lathe([[low,-floor[0][1]],[low,floor[0][1]]],n))
  for(const [a,b,cut=0,phase=0] of ribs)for(const s of [-1,1]){
    const rows=[[R,a*s,1,0],[R,b*s,1,0]],set={gap:cut,phase,lean,wide}
    tread.push(pieces(n,rows,set))
    // The flank towards the next groove. Two ribs that touch have none.
    if(!ribs.some(o=>o[0]===b))tread.push(pieces(n,[[R,b*s,0,s],[low,(b+.0008)*s,0,s]],set))
  }
  const top=sloped(skin),deep=sloped(floor),set={gap,lean,wide}
  const inner=[[low,skin[0][1]-.0008,0,-1],[skin[0][0],skin[0][1],0,-1]]
  for(const flip of [x=>x,over]){
    tread.push(pieces(n,flip(top),set),pieces(n,flip(inner),set))
    dark.push(pieces(n,flip([deep[0],...deep.slice(2)]),{wide}))
  }
  tread.push(flanks(n,top.slice(1),deep.slice(1),set))
  wall.push(lathe(side,n),lathe(back.map(([r,y])=>[r,-y]).reverse(),n))
  if(words)wall.push(marks(...size,between(side),words,W))
  return [[F.TYRE,...tread],[F.GAP,...dark],[F.OWN,...wall]].flatMap(([f,...list])=>list.map(m=>[f,m]))
}

export const carTyre=()=>laid(road({R:.335,W:.215,n:34,depth:.0075,
  ribs:[[.0045,.024],[.024,.0492,.12,.5]],
  skin:[[.3345,.0588],[.3335,.08],[.3283,.0925],[.3185,.1]],
  floor:[[.3275,.0575],[.3262,.078],[.3215,.0885],[.3178,.0999]],
  side:[[.3185,.1],[.3015,.1048],[.299,.1064],[.2962,.1064],[.294,.1053],[.275,.1068],[.2555,.1052],[.2515,.1074],[.2455,.1068],[.2385,.0965],[.2165,.0895]],
  back:[[.3185,.1],[.278,.107],[.2165,.0895]],
  size:[.284,.0095],words:[[1.05,[5,15,0,31,9,13,0,7,11]],[1.05+TAU/2,[5,15,0,31,9,13,0,7,11]],[2.5,[13,21,7,0,3,28]],[-.75,[27,14,9,0,22,5]]]}),asHub)

// The inner tyre of a pair, of which only the tread and the shoulders show.
export function truckPair(y){
  const n=28,R=.51,tread=[],rows=(...list)=>sloped(list)
  for(const [a,b] of [[.0015,.0265],[.0385,.0665],[.0785,.108]])for(const s of [-1,1])tread.push([F.TYRE,pieces(n,[[R,a*s,1,0],[R,b*s,1,0]],{gap:.05})])
  const edge=rows([.51,.108],[.496,.1245],[.43,.1345],[.3,.11])
  for(const flip of [x=>x,over])tread.push([F.TYRE,pieces(n,flip(edge))])
  tread.push([F.GAP,lathe([[.497,-.11],[.497,.11]],n)],[F.GAP,lathe([[.2,-.12],[.31,-.12]],20)])
  return tread.map(([finish,mesh])=>[finish,mesh.moved(0,y,0)])
}
// Cross-country tyre: lugs from the middle over the shoulder, one side half a
// pitch behind the other, so that mud falls out of the gaps.
export function lugTyre(){
  const W=.33,n=18,body=[],lugs=[],wide=W
  const top=sloped([[.56,-.012],[.56,.07],[.555,.13],[.533,.1555],[.482,.1625]]),low=sloped([[.529,-.012],[.529,.07],[.5225,.123],[.503,.146],[.4805,.1585]])
  // The lugs lie at an angle in the middle and straight over the shoulder.
  const lean=y=>Math.max(0,.115-Math.abs(y))*1.5
  for(const s of [1,-1]){
    const side=s>0?x=>x:over,set={gap:.44,phase:s>0?0:.5,lean,wide}
    lugs.push([F.TYRE,pieces(n,side(top),set)],[F.TYRE,flanks(n,side(top),side(low),set)])
    lugs.push([F.TYRE,pieces(n,[[.56,-.012*s,0,-s],[.529,-.012*s,0,-s]],set)])
  }
  const wall=[[.4805,.1585],[.4655,.1635],[.4615,.1655],[.4535,.1655],[.4495,.1638],[.42,.1645],[.3785,.153],[.3735,.1555],[.3645,.1545],[.356,.1465],[.325,.13]]
  const floors=[[.529,0],[.5225,.123],[.503,.146],[.4805,.1585]]
  const back=[[.4805,.1585],[.42,.1645],[.325,.13]],flip=rows=>rows.map(([r,y])=>[r,-y]).reverse()
  body.push([F.TYRE,lathe([...flip(floors),...floors.slice(1)],36)],[F.OWN,lathe(wall,34)],[F.OWN,lathe(flip(back),24)])
  body.push([F.OWN,marks(.412,.017,between(wall),[[.5,[5,15,0,31,9,13,0,7,11]],[.5+TAU/2,[5,15,0,31,9,13,0,7,11]],[2.4,[13,21,7,0,3,28]]],W)])
  return laid([...lugs,...body],asHub)
}
