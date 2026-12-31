import {vec,rot,part,link,placed,seededChoice,ID,MAT as M} from './common.js'

// Structures that give a working waterfront its outline: container cranes, a
// power station, a suspension bridge, building sites and moored vessels.
// The numbers are ways of building in materials/skyline.js.
const BLANK=6.5,CARGO=9.3,CABIN=10.5
const solid=(x,y,z,w,h,d,color,style=BLANK,shape='box',q=ID)=>part(x,y,z,w,h,d,color,M.FAR,q,shape,style)
const strut=(a,b,width,color)=>({...link(a,b,width,color,M.FAR,'box'),param:BLANK,fine:true})
const beacon=(x,y,z)=>({...part(x,y,z,.9,.9,.9,0xff4a2c,M.GLOW),fine:true})

// A ship-to-shore gantry with its boom `reach` metres over the water, at -Z.
export function craneParts(x,z,rng,reach=46){
  const color=seededChoice(rng,[0x2f5f86,0xb8502f,0x39627f]),out=[],raised=rng()<.3
  for(const s of [-1,1]){
    for(const d of [0,22])out.push(solid(x+s*9,19,z+d,1.7,38,1.7,color))
    out.push(solid(x+s*9,37,z+11,1.5,2.2,24,color),solid(x+s*9,12,z+11,1.2,1.6,22,color))
    out.push(strut(vec(x+s*9,13,z),vec(x+s*9,36,z+22),.8,color))
  }
  for(const d of [0,22])out.push(solid(x,39,z+d,19,2,1.6,color),solid(x,3,z+d,19,1.8,1.8,color))
  out.push(solid(x,41,z+20,5,2.6,40,color),solid(x,45.5,z+27,7,6,12,0xd4d2c8))
  const tip=raised?vec(x,83,z-12):vec(x,41,z-reach)
  out.push(strut(vec(x-2,41,z),tip.clone().add(vec(-2,0,0)),2,color),strut(vec(x+2,41,z),tip.clone().add(vec(2,0,0)),2,color))
  for(const s of [-1,1])out.push(strut(vec(x+s*8,39,z),vec(x+s*1.5,63,z+3),1.1,color))
  out.push(strut(vec(x,63,z+3),tip.clone().lerp(vec(x,41,z),.25),.5,color),strut(vec(x,63,z+3),vec(x,42,z+38),.5,color))
  out.push(beacon(x,64,z+3))
  return out
}

export function powerStation(x,z,rng){
  const brick=0x7d5244,out=[
    solid(x,15,z,96,30,38,brick,3.4),solid(x-20,36,z+4,52,12,26,brick,3.4),
    solid(x+34,21,z-4,22,42,30,0x868a8b),solid(x-10,2.5,z-26,60,5,10,0x6f7274)
  ]
  for(let i=0;i<4;i++){
    const h=86+rng()*5,cx=x-39+i*19
    out.push(solid(cx,h*.5,z+8,6.4,h,6.4,i<3?0x9d8570:0xb7b2a6,BLANK,'drum'))
    out.push({...solid(cx,h-4,z+8,6.7,3.4,6.7,0x4b3f39,BLANK,'drum'),fine:true},beacon(cx,h+.6,z+8))
  }
  for(let i=0;i<3;i++)out.push(solid(x+60+i*17,5,z-6,14,10,14,0xc3c2b8,BLANK,'barrel'))
  return out
}

// Two portal towers, a stiffening truss and parabolic cables from a to b.
export function suspensionBridge(a,b){
  const out=[],along=b.clone().sub(a),length=along.length(),deck=26,top=92,sag=58
  const color=0x6d8288,at=(t,y,s)=>a.clone().addScaledVector(along,t).add(vec(s*8,y,0))
  const middle=at(.5,deck,0)
  out.push(solid(middle.x,deck,middle.z,19,1.6,length+160,0x575d61),solid(middle.x,deck-3.2,middle.z,15,3.4,length+160,color))
  const t0=.2,t1=.8
  for(const t of [t0,t1]){
    for(const s of [-1,1]){
      const p=at(t,0,s)
      out.push(solid(p.x,top*.5-2,p.z,4.4,top+4,6.4,color),beacon(p.x,top+1,p.z))
    }
    const p=at(t,0,0)
    for(const y of [18,58,top-4])out.push(solid(p.x,y,p.z,15,5,4.4,color))
    out.push(solid(p.x,-1.5,p.z,32,7,17,0x8d8a82))
  }
  const height=t=>t<t0?deck+(top-deck)*Math.pow(t/t0,1.25):t>t1?deck+(top-deck)*Math.pow((1-t)/(1-t1),1.25):
    top-sag*(1-((t-.5)/(.5-t0))**2)
  for(const s of [-1,1])for(let i=0;i<30;i++){
    const u=i/30,v=(i+1)/30
    out.push(strut(at(u,height(u),s),at(v,height(v),s),1.1,color))
    if(height(v)>deck+3)out.push(strut(at(v,deck,s),at(v,height(v),s),.36,color))
  }
  return out
}

// A concrete frame that has reached half its height, and the crane over it.
export function towerCrane(x,z,h,rng){
  const out=[],yellow=0xc08a2c,q=rot(0,rng()*6.28),spin=v=>v.applyQuaternion(q).add(vec(x+17,0,z))
  for(let y=4;y<h;y+=4)out.push(solid(x,y,z,26,.5,22,0xa7a49b))
  for(const [i,j] of [[-1,-1],[-1,1],[1,-1],[1,1],[0,-1],[0,1]])out.push(solid(x+i*12,h*.5,z+j*10,.9,h,.9,0x9a978f))
  out.push(solid(x+3,h*.5+3,z,8,h+6,7,0x8f8d86))
  const mast=h+34
  out.push(solid(x+17,mast*.5,z,2,mast,2,yellow),beacon(x+17,mast+9,z))
  out.push(strut(spin(vec(0,mast,16)),spin(vec(0,mast,-54)),1.5,yellow))
  out.push(strut(spin(vec(0,mast,0)),spin(vec(0,mast+8,0)),1.3,yellow))
  for(const d of [-36,14])out.push(strut(spin(vec(0,mast+8,0)),spin(vec(0,mast+.6,d)),.35,yellow))
  const weight=spin(vec(0,mast-1.6,14))
  out.push({...solid(weight.x,weight.y,weight.z,3,3,4,0x8d8a82),fine:true})
  return out
}

// Moored craft, bow along local X. The water line lies at -3.6.
export function vessel(rng,x,z,q){
  const y=-3.6,kind=rng(),out=[]
  if(kind<.36){
    const hull=seededChoice(rng,[0x23282c,0x5a2f28,0x2b3d4d])
    out.push(solid(0,y+.8,0,24,2.6,7.8,hull,BLANK,'drum'),solid(-1,y+3.2,0,11,2.4,5.4,0xd8d3c6,CABIN),solid(2,y+5.6,0,4.6,2.5,4.2,0xe2ded2,CABIN),
      solid(-4.6,y+5.8,0,1.8,3.4,1.8,seededChoice(rng,[0xb4532f,0x2f3b46]),BLANK,'drum'))
  }else if(kind<.72){
    out.push(solid(0,y+.9,0,46,3,12,seededChoice(rng,[0x3a322d,0x5b3a2f,0x2d3338])))
    if(rng()<.6)out.push(solid(-2,y+5,0,36.6,5.2,9.8,0x8a8f90,CARGO))
    else out.push(solid(0,y+3,0,36,1.6,9,0x8a7a62))
  }else{
    out.push(solid(0,y+1.4,0,44,4,11.6,seededChoice(rng,[0x24425c,0x9b4a2a,0x2e4a44]),BLANK,'drum'),solid(-1,y+5,0,37,3.2,10,0xdcd8cc,CABIN),
      solid(-2,y+8,0,29,2.8,8.4,0xe0dcd1,CABIN),solid(11,y+10.6,0,5,2.6,6,0xe6e2d8,CABIN),solid(-9,y+11.4,0,2.6,4.2,2.6,0x2b3035,BLANK,'drum'))
  }
  return placed(out.map(a=>({...a,fine:true})),vec(x,0,z),q)
}
