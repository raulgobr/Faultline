import {rot,vec,part,TAU,ID,MAT as M} from '../common.js'
import {works} from './works-models.js'
import {RUNS,STAIR} from './refinery-shapes.js'
import {paint,box,can,bar,pipe,lying,shaped,fine,thin,lamp,railing,ladder,deck,words,hull,roundHull,member} from './refinery-parts.js'

// What is stored at Cinder Point: oil in round tanks, liquid gas in spheres and
// bullets, town gas under a bell. Each builder returns the members of one
// structure. `fuel` is the radius in metres to which its contents blow up.
const spin=a=>rot(0,a)

// Boxes along the curve of one plate.
function plateHulls(d,h,y,a,half){
  const list=[],n=half>.5?4:3,step=2*half/n,r=d*.5
  for(let i=0;i<n;i++){
    const b=a-half+step*(i+.5),w=2*r*Math.tan(step*.5)
    list.push(hull(Math.sin(b)*r,y,Math.cos(b)*r,w,h,.36,spin(b)))
  }
  return list
}
// Rust runs down from the rim and the seams. The metal itself draws it, see
// render/materials/tanks.js. The whole number of a wall tells it apart from the
// others, says whether it is one of four and has a painted band, the fraction how far
// the rust has come.
const weathered=(shell,wall,n,band,rust)=>Object.assign(shell,{param:RUNS+wall%256+(n===4?256:0)+(band?512:0)+Math.min(.95,rust/16)})

// A tank with a floating roof, or under a shallow cone. The wall consists of
// four or eight plates. Whoever breaks through it reaches the oil.
export function storageTank({d,h,roof='float',color=paint.white,band=null,fuel=20,level=.72,stairs=0,name=null,rust=4,seed=1}){
  const n=d>17?8:4,half=Math.PI/n,wide=d/(n===8?34:14),members=[]
  for(let i=0;i<n;i++){
    const a=TAU*i/n,parts=[weathered(works('tankWall'+n,color,{q:spin(a),k:[wide,h/15,wide]}),seed*8+i,n,band,rust)]
    // The painted band has fewer corners than the wall, so it keeps a hand's breadth off.
    if(band)parts.push(shaped('worksPlate'+n,0,h-1.55,0,d+.16,1.5,d+.16,band,a))
    if(i%2===0)parts.push(lamp(Math.sin(a)*(d*.5+.3),h+.5,Math.cos(a)*(d*.5+.3)))
    members.push(member('wall'+i,[],parts,{hulls:plateHulls(d,h,h*.5,a,half),mass:4+d*h*.018,hp:90}))
  }
  // The oil itself. Nothing is seen of it until a plate is gone.
  const deep=h*level,oil=roof==='float'?deep:h*.8
  members.push(member('oil',[],[can(0,oil*.5+.1,0,d-.8,oil,0x15120f,M.PLAIN)],{hulls:roundHull(0,oil*.5+.1,0,d-.8,oil),mass:40,hp:60,fuel,vessel:{kind:'oil',d,h}}))
  members.push(roof==='float'?floatingRoof(d,h,deep,n):coneRoof(d,h,n))
  const side=stairs+.35,ladders=a=>[0,1].map(i=>ladder(Math.sin(a)*(d*.5+.2),h*.5*i,Math.cos(a)*(d*.5+.2),h*.5+(i?.9:0),a))
  if(d>17)members.push(member('stairs',['wall'+wallAt(side+.4,n)],d<24?ladders(side):winding(d,h,stairs),
    {hulls:[hull(Math.sin(side)*(d*.5+.6),h*.45,Math.cos(side)*(d*.5+.6),1,h*.9,1,spin(side))],mass:.9,hp:30}))
  else members[0].parts.push(...ladders(0))
  // What is bolted to the wall falls with the plate that carries it.
  const fix=(shape,a,k)=>members[wallAt(a,n)].parts.push(works(shape,color,{at:vec(Math.sin(a)*d*.5,0,Math.cos(a)*d*.5),q:spin(a),k}))
  const small=Math.min(1,d/12)
  fix('tankFoot',stairs-.3,small)
  for(const a of d>17?[stairs+2.1,stairs+4.3]:[stairs+2.4])fix('tankRiser',a,[small,h/15,1])
  if(name){
    const at=stairs-1.2,w=Math.min(d*.42,name.length*1.25)
    members[wallAt(at,n)].parts.push(words(name,Math.sin(at)*(d*.5+.03+w*w/d*.24),h*.63,Math.cos(at)*(d*.5+.03+w*w/d*.24),w,w/name.length*1.35,paint.teal,spin(at)))
  }
  return members
}
export const wallAt=(a,n)=>((Math.round(a/TAU*n)%n)+n)%n
// Four flights that follow the wall up to the gangway below the rim.
const winding=(d,h,from)=>[0,1,2,3].map(i=>fine(works('tankStair',paint.yellow,{at:vec(0,i*h*.241),q:spin(from+i*STAIR.turn/4),k:[d/34,h/15*.963,d/34]})))

function floatingRoof(d,h,y,n){
  const k=(d-.5)/33.5,parts=[works('tankFloat',0x87786a,{at:vec(0,y),k:[k,1,k]})]
  // The rolling stairs from the rim to the middle of the roof.
  parts.push(works('worksFlight',paint.yellow,{at:vec(d*.26,(y+h)*.5+.1),k:[d*.4/3.6,(h-y-.9)/4,.8]}))
  return member('roof',['oil'],parts,{hulls:roundHull(0,y,0,d-.6,.6),mass:8+d*.5,hp:70})
}
function coneRoof(d,h,n){
  const rise=d*.075,k=(d+.3)/16.3,parts=[works('tankCone',paint.cream,{at:vec(0,h),k:[k,rise/1.2,k]})]
  // Wider ones have a gangway with a railing of its own.
  if(d<17)parts.push(railing(0,h,0,d))
  return member('roof',Array.from({length:n/2},(_,i)=>'wall'+i*2),parts,{needs:Math.max(1,n/4),hulls:roundHull(0,h+rise*.3,0,d,rise*.6),mass:3+d*.22,hp:60})
}

// What stands in the bund after the fire: torn plates around a black floor.
export function burntTank(d,h,gone=[]){
  const n=8,parts=[can(0,.22,0,d,.44,paint.soot,M.PLAIN)],members=[]
  for(let i=0;i<n;i++)if(!gone.includes(i)){
    const a=TAU*i/n,high=h*(.3+.32*Math.abs(Math.sin(i*2.1+d)))
    members.push(member('stump'+i,[],[shaped('worksTorn8',0,high*.5,0,d,high,d,i%3?paint.char:paint.scale,a)],
      {hulls:plateHulls(d,high*.7,high*.35,a,Math.PI/n),mass:12+d*high*.05,hp:520,joint:2}))
  }
  members.push(member('floor',[],parts,{hulls:roundHull(0,.22,0,d,.44),mass:200,hp:5000}))
  return members
}

// Liquid gas under pressure: a ball on eight legs in four pairs.
export function sphere({d,fuel=24,color=paint.white,name=null}){
  const r=d*.5,middle=r+2.6,members=[],legs=[],k=d/19
  for(let i=0;i<4;i++){
    const foot=k=>{const a=TAU*(i*2+k)/8+TAU/16;return [Math.sin(a)*r*.96,Math.cos(a)*r*.96]}
    legs.push('legs'+i)
    members.push(member('legs'+i,[],[works('ballLegs',color,{q:spin(TAU*(i+.5)/4),k:[k,middle/12.1,k]})],
      {mass:2.4,hp:55,hulls:[foot(0),foot(1)].map(([x,z])=>hull(x,middle*.5,z,.7,middle,.7))}))
  }
  // Its stairs stand on posts of their own and end at the gangway round its middle.
  const wide=(r+1.25)/17.84,up=[0,1,2,3].map(i=>fine(works('tankStair',paint.yellow,{at:vec(0,middle*i/4),q:spin(1.1+i*STAIR.turn/4),k:[wide,middle/15,wide]})))
  for(let i=1;i<=4;i++){
    const a=1.1+i*STAIR.turn/4-.03
    for(const o of [.05,.8])up.push(fine(can(Math.sin(a)*(r+1.25+o*.55),middle*i/8-.1,Math.cos(a)*(r+1.25+o*.55),.13,middle*i/4-.2,paint.yellow,M.METAL,'rod')))
  }
  const parts=[part(0,middle,0,d,d,d,color,M.METAL,ID,'orb'),works('ballTrim',color,{at:vec(0,middle),k}),...deck(0,middle+r+.12,0,Math.min(5,d*.3)),
    ...pipe([[1.1,middle+r+1.6,1],[r+1.6,middle+r+1.6,1],[r+1.6,.6,1]],.3,paint.zinc),...up]
  if(name)for(const s of [0,1])parts.push(words(name,0,middle+2.6,(s?-1:1)*(Math.sqrt(r*r-6.76)+.3),d*.46,1.5,paint.red,spin(s*Math.PI)))
  members.push(member('ball',legs,parts,{needs:3,mass:46,hp:80,fuel,burst:'gas',vessel:{kind:'gas',d,h:middle+r},
    hulls:[hull(0,middle,0,d*.78,d*.6,d*.78),hull(0,middle,0,d*.5,d*.94,d*.5),hull(0,middle,0,d*.96,d*.3,d*.44),hull(0,middle,0,d*.44,d*.3,d*.96)]}))
  return members
}

// Long pressure vessels on saddles, side by side under one manifold.
export function bullets({count=4,length=21,d=3.6,pitch=5.6,fuel=13}){
  const members=[]
  for(let i=0;i<count;i++){
    const z=(i-(count-1)*.5)*pitch,y=1.5+d*.5,color=i%2?paint.white:paint.cream
    const parts=[lying(0,y,z,d,length-d*.6,color),works('bulletTrim',color,{at:vec(0,0,z),k:[length/21,1,d/3.6]})]
    for(const s of [-1,1])parts.push(thin(lying(s*length*.18,y,z,d+.05,.5,paint.red)))
    parts.push(...pipe([[length*.16,y+d*.5,z],[length*.16,y+d*.5+1.3,z],[length*.16,y+d*.5+1.3,-(count*.5)*pitch]],.26,paint.zinc))
    members.push(member('bullet'+i,[],parts,{mass:19,hp:70,fuel,burst:'gas',vessel:{kind:'bullet',d:d*1.6,h:d+1.5,z},hulls:[hull(0,y,z,length,d*.86,d*.86),hull(0,.8,z,length*.7,1.6,d*.7)]}))
  }
  return members
}

// The old gas works: a bell that rises with its contents inside a guide frame.
export function gasHolder({d=38,h=33,full=.62,fuel=27}){
  const members=[],n=6,bays=2,r=d*.5+1.5,frame=0x51705f,tall=h
  for(let i=0;i<n;i++){
    const parts=[],hulls=[]
    for(let k=0;k<bays;k++){
      const a=TAU*(i*bays+k)/(n*bays),b=TAU*(i*bays+k+1)/(n*bays),x=Math.sin(a)*r,z=Math.cos(a)*r,u=Math.sin(b)*r,w=Math.cos(b)*r
      const mid=(a+b)*.5,wide=2*r*Math.sin((b-a)*.5),mx=(x+u)*.5,mz=(z+w)*.5
      parts.push(shaped('worksLattice',x,tall*.25,z,1.15,tall*.5,1.15,frame,a),shaped('worksLattice',x,tall*.75,z,.95,tall*.5,.95,frame,a),
        can(x,tall+.3,z,1.2,.7,paint.dull,M.METAL,'drum'))
      for(const y of [tall*.34,tall*.67,tall-.4])parts.push(shaped('worksLattice',mx,y,mz,wide,.95,.5,frame,mid))
      for(let j=0;j<3;j++){
        const y0=tall*.335*j+.5,y1=tall*.335*(j+1)-.6
        parts.push(fine(bar([x,y0,z],[u,y1,w],.09,frame)),fine(bar([u,y0,w],[x,y1,z],.09,frame)))
      }
      if(k===0)parts.push(lamp(x,tall+.9,z,.4))
      hulls.push(hull(x,tall*.5,z,.9,tall,.9),hull(mx,tall-.4,mz,wide,.9,.5,spin(mid)),hull(mx,tall*.5,mz,wide,.9,.5,spin(mid)))
    }
    members.push(member('frame'+i,[],parts,{hulls,mass:9,hp:80}))
  }
  const y=tall*full,top=d-.8
  const parts=[can(0,y*.25,0,d,y*.5,paint.rust),can(0,y*.72,0,top,y*.5,0x7d4d33),part(0,y*.97,0,top,3,top,0x8a5b3e,M.METAL,ID,'orb'),
    can(0,y*.5,0,d+.5,.5,paint.dull),can(0,.5,0,d+1.1,1,paint.concrete,M.CONCRETE)]
  for(let i=0;i<12;i++){
    const a=TAU*i/12
    parts.push(fine(box(Math.sin(a)*(top*.5+.1),y*.72,Math.cos(a)*(top*.5+.1),.24,y*.5,.3,paint.scale,M.METAL,spin(a))),
      box(Math.sin(a)*(r-.7),y*.97,Math.cos(a)*(r-.7),.5,.6,1.3,paint.iron,M.METAL,spin(a)))
  }
  members.push(member('bell',[],parts,{hulls:roundHull(0,y*.5,0,d*1.02,y),mass:70,hp:110,fuel,burst:'gas',vessel:{kind:'bell',d,h:y}}))
  return members
}
