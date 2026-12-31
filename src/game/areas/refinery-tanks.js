import {rot,part,seeded,TAU,ID,MAT as M} from '../common.js'
import {paint,box,can,bar,pipe,lying,shaped,fine,thin,lamp,railing,ladder,words,hull,roundHull,member} from './refinery-parts.js'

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
// Rust that has run down from the rim and from the seams: long tongues that
// end in a point.
const TONGUES=[paint.rust,paint.scale,0x8a5c3c,0xa88a68]
function stains(rng,d,h,a,half,much){
  const list=[],r=d*.5+.006
  for(let i=0;i<much;i++){
    const b=a+(rng()-.5)*half*1.9,seam=Math.floor(rng()*(h/2.35-1))*2.35+2.35,from=rng()<.62?h-.25:Math.min(seam,h-.25)
    const long=Math.min(from-.3,.7+rng()*rng()*h*.55),color=TONGUES[Math.floor(rng()*4)]
    for(let k=0;k<2;k++){
      const c=b+(rng()-.5)*.9/d,down=long*(k?.35+.5*rng():1)
      list.push(thin(part(Math.sin(c)*r,from-down*.5,Math.cos(c)*r,.12+rng()*.34,down,.03,color,M.METAL,rot(0,c,Math.PI),'cone')))
    }
  }
  return list
}

// A tank with a floating roof, or under a shallow cone. The wall consists of
// four or eight plates. Whoever breaks through it reaches the oil.
export function storageTank({d,h,roof='float',color=paint.white,band=null,fuel=20,level=.72,stairs=0,name=null,rust=4,seed=1}){
  const rng=seeded(seed*977+13),n=d>17?8:4,shape='worksPlate'+n,half=Math.PI/n,members=[]
  for(let i=0;i<n;i++){
    const a=TAU*i/n,wall=(y,w,high,tint)=>shaped(shape,0,y,0,d+w,high,d+w,tint,a)
    const parts=[wall(h*.5,0,h,color),wall(h-.1,.34,.26,paint.dull),wall(.16,.3,.32,paint.stone)]
    if(band)parts.push(wall(h-1.5,.05,1.5,band))
    for(let y=2.35;y<h-1;y+=2.35)parts.push(fine(thin(wall(y,.028,.05,0xb9b2a0))))
    parts.push(...stains(rng,d,h,a,half,rust))
    if(i%2===0)parts.push(lamp(Math.sin(a)*(d*.5+.3),h+.5,Math.cos(a)*(d*.5+.3)))
    members.push(member('wall'+i,[],parts,{hulls:plateHulls(d,h,h*.5,a,half),mass:4+d*h*.018,hp:90}))
  }
  // The oil itself. Nothing is seen of it until a plate is gone.
  const deep=h*level,oil=roof==='float'?deep:h*.8
  members.push(member('oil',[],[can(0,oil*.5+.1,0,d-.8,oil,0x15120f,M.PLAIN)],{hulls:roundHull(0,oil*.5+.1,0,d-.8,oil),mass:40,hp:60,fuel,vessel:{kind:'oil',d,h}}))
  members.push(roof==='float'?floatingRoof(d,h,deep,n):coneRoof(d,h,n))
  const side=stairs+.35
  if(d>17)members.push(member('stairs',['wall'+wallAt(side+.4,n)],[
    fine(shaped('worksStair',0,h*.5,0,d,h,d,paint.yellow,stairs)),
    box(Math.sin(stairs+1.3)*(d*.5+.5),h-.05,Math.cos(stairs+1.3)*(d*.5+.5),1.9,.1,1.5,paint.iron,M.METAL,spin(stairs+1.3))
  ],{hulls:[hull(Math.sin(side)*(d*.5+.6),h*.45,Math.cos(side)*(d*.5+.6),1,h*.9,1,spin(side))],mass:.9,hp:30}))
  else members[0].parts.push(ladder(0,0,d*.5+.02,h))
  if(name){
    const at=stairs-1.2,w=Math.min(d*.42,name.length*1.25)
    members[wallAt(at,n)].parts.push(words(name,Math.sin(at)*(d*.5+.03+w*w/d*.24),h*.63,Math.cos(at)*(d*.5+.03+w*w/d*.24),w,w/name.length*1.35,paint.teal,spin(at)))
  }
  return members
}
export const wallAt=(a,n)=>((Math.round(a/TAU*n)%n)+n)%n

function floatingRoof(d,h,y,n){
  const parts=[can(0,y,0,d-.5,.5,paint.dark),can(0,y+.06,0,d-1.3,.5,paint.dull),can(0,y+.09,0,d*.72,.48,0x87786a),
    can(0,y+.1,0,d*.12,.5,paint.zinc)]
  for(let i=0;i<10;i++){
    const a=TAU*i/10,r=d*.43
    parts.push(fine(can(Math.sin(a)*r,y+.42,Math.cos(a)*r,.9,.3,paint.zinc,M.METAL,'drum')))
  }
  for(let i=0;i<6;i++){
    const a=TAU*(i+.5)/6
    parts.push(fine(box(Math.sin(a)*d*.2,y+.345,Math.cos(a)*d*.2,.12,.03,d*.33,paint.rust,M.METAL,spin(a))))
  }
  // The rolling stairs from the rim to the middle of the roof.
  parts.push(bar([d*.46,h-.2,0],[d*.06,y+.6,0],.42,paint.yellow))
  return member('roof',['oil'],parts,{hulls:roundHull(0,y,0,d-.6,.6),mass:8+d*.5,hp:70})
}
function coneRoof(d,h,n){
  const rise=d*.075,parts=[part(0,h+rise*.5,0,d+.3,rise,d+.3,paint.cream,M.METAL,ID,'cone'),can(0,h+rise*.95,0,1.6,.6,paint.zinc,M.METAL,'drum'),
    can(d*.2,h+rise*.85,d*.1,.8,1.1,paint.zinc,M.METAL,'drum'),railing(0,h,0,d*1.0)]
  for(let i=0;i<12;i++){
    const a=TAU*i/12
    parts.push(fine(bar([Math.sin(a)*d*.49,h+.06,Math.cos(a)*d*.49],[Math.sin(a)*.6,h+rise*.97,Math.cos(a)*.6],.09,paint.zinc)))
  }
  return member('roof',Array.from({length:n/2},(_,i)=>'wall'+i*2),parts,{needs:Math.max(1,n/4),hulls:roundHull(0,h+rise*.3,0,d,rise*.6),mass:3+d*.22,hp:60})
}

// What stands in the bund after the fire: torn plates around a black floor.
export function burntTank(d,h,gone=[]){
  const n=8,parts=[can(0,.14,0,d,.28,paint.soot,M.PLAIN)],members=[]
  for(let i=0;i<n;i++)if(!gone.includes(i)){
    const a=TAU*i/n,high=h*(.3+.32*Math.abs(Math.sin(i*2.1+d)))
    members.push(member('stump'+i,[],[shaped('worksTorn8',0,high*.5,0,d,high,d,i%3?paint.char:paint.scale,a)],
      {hulls:plateHulls(d,high*.7,high*.35,a,Math.PI/n),mass:12+d*high*.05,hp:520,joint:2}))
  }
  members.push(member('floor',[],parts,{hulls:roundHull(0,.14,0,d,.28),mass:200,hp:5000}))
  return members
}

// Liquid gas under pressure: a ball on eight legs in four pairs.
export function sphere({d,fuel=24,color=paint.white,name=null}){
  const r=d*.5,middle=r+2.6,members=[],legs=[]
  for(let i=0;i<4;i++){
    const foot=k=>{const a=TAU*(i*2+k)/8+TAU/16;return [Math.sin(a)*r*.96,Math.cos(a)*r*.96]}
    const [ax,az]=foot(0),[bx,bz]=foot(1),parts=[]
    for(const [x,z] of [[ax,az],[bx,bz]])parts.push(can(x,middle*.5,z,.62,middle,paint.white,M.METAL,'drum'),can(x,.8,z,1.05,1.6,paint.concrete,M.CONCRETE,'drum'))
    parts.push(bar([ax,1.4,az],[bx,middle*.86,bz],.13,paint.zinc),bar([bx,1.4,bz],[ax,middle*.86,az],.13,paint.zinc))
    legs.push('legs'+i)
    members.push(member('legs'+i,[],parts,{mass:2.4,hp:55,hulls:[[ax,az],[bx,bz]].map(([x,z])=>hull(x,middle*.5,z,.7,middle,.7))}))
  }
  const parts=[part(0,middle,0,d,d,d,color,M.METAL,ID,'orb'),can(0,middle,0,d+.16,.3,paint.dull),
    ...topDeck(0,middle+r,0,Math.min(5,d*.3)),...pipe([[0,middle+r+.2,0],[0,middle+r+1.6,0],[r+1.1,middle+r+1.6,0],[r+1.1,.6,0]],.36,paint.zinc),
    shaped('worksStair',0,middle*.5+r*.25,0,d+1.6,middle+r*.5,d+1.6,paint.yellow,2.2)]
  if(name)for(const s of [0,1])parts.push(words(name,0,middle+1.2,(s?-1:1)*(r+.12),d*.46,1.5,paint.red,spin(s*Math.PI)))
  members.push(member('ball',legs,parts,{needs:3,mass:46,hp:80,fuel,burst:'gas',vessel:{kind:'gas',d,h:middle+r},
    hulls:[hull(0,middle,0,d*.78,d*.6,d*.78),hull(0,middle,0,d*.5,d*.94,d*.5),hull(0,middle,0,d*.96,d*.3,d*.44),hull(0,middle,0,d*.44,d*.3,d*.96)]}))
  return members
}
const topDeck=(x,y,z,d)=>[can(x,y+.05,z,d,.14,paint.iron),railing(x,y+.1,z,d),lamp(x,y+1.7,z,.4),can(x,y+.9,z,.7,1.6,paint.zinc,M.METAL,'drum')]

// Long pressure vessels on saddles, side by side under one manifold.
export function bullets({count=4,length=21,d=3.6,pitch=5.6,fuel=13}){
  const members=[]
  for(let i=0;i<count;i++){
    const z=(i-(count-1)*.5)*pitch,y=1.5+d*.5,parts=[lying(0,y,z,d,length-d*.6,i%2?paint.white:paint.cream)]
    for(const s of [-1,1])parts.push(part(s*(length*.5-d*.3),y,z,d*.62,d,d,i%2?paint.white:paint.cream,M.METAL,ID,'orb'),
      box(s*length*.3,.85,z,1.1,1.7,d*.86,paint.concrete,M.CONCRETE),thin(lying(s*length*.3,y,z,d+.05,.5,paint.red)))
    parts.push(can(0,y+d*.5+.4,z,.7,1,paint.zinc,M.METAL,'drum'),fine(box(0,y+d*.5+.05,z,length*.5,.1,1.1,paint.iron)),
      ...pipe([[length*.16,y+d*.5,z],[length*.16,y+d*.5+1.3,z],[length*.16,y+d*.5+1.3,-(count*.5)*pitch]],.26,paint.zinc))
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
