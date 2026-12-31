import {ID,MAT as M,TAU,part,placed,rot,vec} from '../common.js'
import {CLAY,SLATE} from './oldtown-roofs.js'
import {paints} from './oldtown-cottages.js'
import {wallOf} from './oldtown-houses.js'

// Closed rows of plain houses round the outer blocks, one structure per row.
// Two houses share three members to keep hundreds of metres of them cheap: a
// front with one end wall, a back with the other, and the roof that needs both.
const FACADE=M.FACADE+2,quarter=TAU/4,glass=0x24343d,socle=0x8b8274
const PAIR=16.8,DEEP=7.2,HOUSE=PAIR/2,RISE=2.9,YARD=4.4
const fine=(...a)=>Object.assign(part(...a),{fine:true})
const roofOf=tile=>(tile>>16)>(tile&255)+40?CLAY:SLATE
// Walls are thin boxes to the physics, so somebody can stand between them.
const solidWalls=parts=>parts.filter(a=>a.mat===FACADE).map(a=>({p:a.p,s:a.s,q:a.q}))
const box=(x,y,z,w,h,d)=>({p:vec(x,y,z),s:vec(w,h,d),q:ID})
const pane=(x,z,w,h,color,suite,turn)=>Object.assign(part(x,h/2,z,w,h,.3,color,FACADE,rot(0,turn),'box',65),{suite})

function front(n,h,tones){
  const face=DEEP/2,out=[]
  tones.forEach((paint,k)=>{
    const x=(k-.5)*HOUSE,door=x+(k?1:-1)*HOUSE/8
    out.push(pane(x,face-.15,HOUSE,h,paint.color,1+(97+(n*2+k)%16)*36,0),part(x,.52,face+.02,HOUSE,1.04,.08,socle,M.CONCRETE),
      part(door,1.78,face+.06,1.62,3.56,.16,paint.trim),part(door,1.3,face+.14,1.12,2.44,.08,paint.door),
      fine(door,2.82,face+.15,1.06,.44,.05,0xffd08a,M.GLOW),fine(door,.32,face+.35,1.5,.2,.7,0x9a9184,M.CONCRETE))
  })
  for(const x of [-PAIR/2+.15,0,PAIR/2-.15])out.push(part(x,h/2,face-.1,.28,h,.4,tones[0].trim))
  out.push(part(0,h-.02,face+.02,PAIR,.24,.42,tones[0].trim),pane(PAIR/2-.15,0,DEEP-.6,h,tones[1].color,1+(97+n%16)*36+6,quarter))
  return out
}
const back=(n,h,tones)=>[pane(0,.15-DEEP/2,PAIR,h,tones[0].color,1+(97+n%16)*36+12,Math.PI),
  pane(.15-PAIR/2,0,DEEP-.6,h,tones[0].color,1+(97+n%16)*36+18,-quarter)]

// Behind the back wall and gone with it: two kitchens under one lean-to roof,
// garden walls, a fence with a gate, and washing or a bush. `last` closes the row.
const cloths=[0xe8e2d2,0x7fa3b8,0xc9685a]
function yard(n,tones,last){
  const z=-DEEP/2,end=z-YARD+.08,out=[],hulls=[box(0,1.5,z-1.6,6.84,3,3.2)]
  tones.forEach((paint,k)=>{
    const s=k?1:-1,x=s*1.72,wall=wallOf(paint.color)
    out.push(part(x,1.35,z-1.6,3.4,2.7,3.2,paint.color,wall),part(x,2.86,z-.8,3.4,.34,1.6,paint.color,wall),
      part(x+s*.6,1.12,z-3.22,.95,2.2,.06,paint.door),part(x-s*.75,1.6,z-3.21,.8,.9,.05,glass,M.GLASS))
    const fence=part(s*(PAIR/4+.65),.78,end,PAIR/2-1.3,1.1,.1,0x6b5238,M.WOOD)
    out.push(fence)
    hulls.push(fence)
  })
  out.push(part(0,3.03,z-1.62,7.1,.14,3.6,tones[0].tile,M.ROOF,rot(-.2),'box',roofOf(tones[0].tile)))
  for(const s of last?[-1,1]:[-1]){
    const wall=part(s*(PAIR/2-.12),.9,z-YARD/2,.24,1.8,YARD,0x8a5542,M.BRICK)
    out.push(wall)
    hulls.push(wall)
  }
  if(n%2)for(let i=0;i<3;i++)out.push(fine(-6.6+i*.9,.66,z-2.4+(i&1)*.7,1.3,1,1.3,[0x657766,0x72806a,0x5c6e61][i],M.TREE,rot(-.45,i*2.4+n),'leaf',n*3+i))
  else out.push(fine(5.9,1.95,z-2.2,3.8,.02,.02,0xd8d2c4),...[4.1,7.75].map(x=>fine(x,1.05,z-2.2,.08,2.1,.08,0x6b5238,M.WOOD)),
    ...cloths.map((color,i)=>fine(4.8+i*1.1,1.5,z-2.2,.8,.86,.03,color)))
  return {parts:out,hulls:hulls.map(({p,s,q})=>({p,s,q}))}
}

const stack=(x,y,z)=>[part(x,y,z,.8,1.9,1.1,0x8a5542,M.BRICK),part(x,y+1,z,.96,.14,1.26,0x55504a,M.CONCRETE),
  fine(x,y+1.25,z-.25,.26,.4,.26,0xa4553a,M.PLAIN,ID,'drum'),fine(x,y+1.25,z+.25,.26,.4,.26,0xa4553a,M.PLAIN,ID,'drum')]

// The ridge runs along the street, with a dormer for every house. `ends` tells
// on which side the gable is to be seen.
function ridged(h,tones,ends){
  const lean=Math.atan2(RISE,DEEP/2),slope=Math.hypot(RISE,DEEP/2)+.45,{tile,trim}=tones[0],out=[part(0,h+.1,0,PAIR,.2,DEEP+.2,trim)]
  for(const s of [-1,1])out.push(part(0,h+.2+RISE/2,s*DEEP/4,PAIR+.04,.18,slope,tile,M.ROOF,rot(s*lean),'box',roofOf(tile)))
  out.push(part(0,h+RISE+.32,0,PAIR+.04,.16,.3,tile),...stack(0,h+RISE+.5,-.6))
  tones.forEach((paint,k)=>{
    const x=(k-.5)*HOUSE
    out.push(part(x,h+1.3,2.3,1.5,1.7,1.7,paint.color),part(x,h+1.4,3.17,1,1.1,.05,glass,M.GLASS),part(x,h+2.22,2.35,1.84,.12,2,tile,M.PLAIN,rot(.16)))
  })
  ends.forEach((open,e)=>{
    if(!open)return
    const x=(e?1:-1)*(PAIR/2-.15),{color}=tones[e]
    for(let k=0;k<5;k++)out.push(part(x,h+.16+(k+.5)*RISE/5,0,.3,RISE/5+.01,DEEP*(1-(k+.62)/5),color,wallOf(color)))
    for(const s of [-1,1])out.push(part(x*1.022,h+.04+RISE/2,s*DEEP/4,.12,.44,slope,trim,M.PLAIN,rot(s*lean)))
  })
  return {parts:out,hulls:[box(0,h+RISE*.28,0,PAIR,RISE*.56,DEEP),box(0,h+RISE*.78,0,PAIR,RISE*.44,DEEP*.46)]}
}
// Every house shows its own gable to the street.
function gabled(h,tones){
  const rise=3.6,lean=Math.atan2(rise,HOUSE/2),slope=Math.hypot(rise,HOUSE/2)+.4,out=[part(0,h+.1,0,PAIR,.2,DEEP+.2,tones[0].trim)]
  tones.forEach((paint,k)=>{
    const x=(k-.5)*HOUSE,{tile,trim,color}=paint
    for(const s of [-1,1]){
      out.push(part(x+s*HOUSE/4,h+.2+rise/2,0,slope,.18,DEEP+.6,tile,M.ROOF,rot(0,0,-s*lean),'box',roofOf(tile)),
        part(x+s*HOUSE/4,h+.04+rise/2,DEEP/2+.1,slope,.42,.12,trim,M.PLAIN,rot(0,0,-s*lean)))
      const steps=s>0?6:4
      for(let i=0;i<steps;i++)out.push(part(x,h+.16+(i+.5)*rise/steps,s*(DEEP/2-.17),HOUSE*(1-(i+.62)/steps),rise/steps+.01,.3,color,wallOf(color)))
    }
    out.push(part(x,h+rise+.3,0,.3,.16,DEEP+.6,tile),part(x,h+rise*.36,DEEP/2+.02,1.2,1.4,.08,trim),part(x,h+rise*.36,DEEP/2+.07,.92,1.12,.04,glass,M.GLASS))
  })
  out.push(...stack(0,h+1.6,-1.4))
  return {parts:out,hulls:[box(0,h+rise*.28,0,PAIR,rise*.56,DEEP),...[-1,1].map(s=>box(s*HOUSE/2,h+rise*.78,0,HOUSE*.46,rise*.44,DEEP))]}
}

const typeOf=n=>({lift:n%3===1?1:2,gable:n%4===2})
// `count` pairs around (x,z), the first with number n. `yards` tells which of
// them have one.
function terraceRow(kit,x,z,yaw,count,n,yards){
  const members=[],plan=Array.from({length:count},(_,i)=>typeOf(n+i))
  plan.forEach(({lift,gable},i)=>{
    const h=lift*3.9,m=n+i,tones=[paints[m*2%8],paints[(m*2+5)%8]],at=vec((i-(count-1)/2)*PAIR,0,0)
    const lower=o=>!o||o.gable||o.lift<lift,roof=gable?gabled(h,tones):ridged(h,tones,[lower(plan[i-1]),lower(plan[i+1])])
    const add=(id,parts,hulls,more)=>members.push({id:id+i,parts:placed(parts,at),hulls:hulls.map(a=>({...a,p:a.p.clone().add(at)})),brittle:true,on:[],...more})
    const behind=yards[i]?yard(m,tones,!yards[i+1]):{parts:[],hulls:[]},walls={front:front(m,h,tones),back:back(m,h,tones)}
    add('front',walls.front,solidWalls(walls.front),{mass:15*lift,hp:165*lift})
    add('back',[...walls.back,...behind.parts],[...solidWalls(walls.back),...behind.hulls],{mass:15*lift,hp:165*lift})
    add('roof',roof.parts,roof.hulls,{mass:14,hp:170,on:['front'+i,'back'+i],needs:2})
  })
  return kit.structure({name:'OLD TERRACE',category:'structure',x,z,yaw,members})
}

// The ground under a row or a yard, w along the row and d across it.
export const plotOf=(x,z,w,d,yaw)=>Math.abs(Math.sin(yaw))>.5?{x0:x-d/2,x1:x+d/2,z0:z-w/2,z1:z+w/2}:{x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2}
const meets=(a,b)=>a.x0<b.x1&&a.x1>b.x0&&a.z0<b.z1&&a.z1>b.z0
// All rows, each a middle, a number of pairs and a turn. A pair has a yard where
// there is room: at the corners, where two rows meet, the ends go without.
export function buildTerraces(kit,rows,taken){
  const busy=[...taken,...rows.map(([x,z,count,yaw])=>plotOf(x,z,count*PAIR,DEEP,yaw))]
  let n=0
  for(const [x,z,count,yaw] of rows){
    const yards=Array.from({length:count},(_,i)=>{
      const at=vec((i-(count-1)/2)*PAIR,0,-(DEEP+YARD)/2-.1).applyQuaternion(rot(0,yaw)).add(vec(x,0,z)),own=plotOf(at.x,at.z,PAIR,YARD,yaw)
      if(busy.some(b=>meets(own,b)))return false
      busy.push(own)
      kit.box(at.x,.255,at.z,own.x1-own.x0-.3,.06,own.z1-own.z0-.3,0x70834a,M.GRASS)
      return true
    })
    terraceRow(kit,x,z,yaw,count,n,yards)
    n+=count
  }
}
