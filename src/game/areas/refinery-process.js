import {rot,part,ID,MAT as M} from '../common.js'
import {paint,QUARTER,box,can,bar,pipe,lying,shaped,fine,thin,lamp,fence,ladder,deck,hazard,hull,member} from './refinery-parts.js'

// The tall things of Cinder Point: distillation columns, furnaces, chimneys and
// the flare, and the coolers and racks between them. Every builder returns the
// members of one structure, from the ground up, so that whatever loses its hold
// comes down in lengths. The cat cracker has a file of its own.

// A distillation column in lengths of about nine metres. The upper lengths can
// be slimmer. Its vapour leaves at the top and runs down the side in one pipe.
export function column({d=4,h=42,slim=.78,color=paint.silver,fuel=11,turn=0}){
  const n=Math.max(3,Math.round(h/9)),each=h/n,members=[],away=[Math.cos(turn),Math.sin(turn)]
  for(let i=0;i<n;i++){
    const y=i*each,narrow=i>=n*.55,w=narrow?d*slim:d,next=i+1>=n*.55?d*slim:d,parts=[]
    parts.push(can(0,y+each*.5,0,w,each,color))
    if(i===0)parts.push(can(0,1.1,0,d+.5,2.2,paint.concrete,M.CONCRETE),can(0,2.4,0,d+.3,.4,paint.rust))
    // Bands of the cladding, one per sheet.
    for(let k=1;k<4;k++)parts.push(fine(can(0,y+each*k/4,0,w+.05,.07,paint.dull)))
    if(next!==w)parts.push(can(0,y+each-.5,0,w+.02,.4,paint.zinc))
    const wide=w+2.5
    if(i<n-1)parts.push(...deck(0,y+each-1.2,0,wide,i%2===0))
    else parts.push(...deck(0,y+each-.9,0,wide),part(0,y+each,0,w,w*.62,w,color,M.METAL,ID,'orb'))
    parts.push(ladder(-away[1]*(w*.5+.12),y+(i?-.9:.4),away[0]*(w*.5+.12),each,Math.atan2(-away[1],away[0])))
    // The big pipe at the side, and a thinner one behind it.
    const x=away[0]*(d*.5+.75),z=away[1]*(d*.5+.75),big=Math.min(1.1,d*.21)
    if(i<n-1)parts.push(can(x,y+each*.5,z,big,each,paint.zinc,M.METAL,'drum'),can(-x*.98,y+each*.5,-z*.98,.3,each,i%2?paint.rust:paint.dull,M.METAL,'drum'))
    else parts.push(...pipe([[0,y+each,0],[0,y+each+w*.5+.9,0],[x,y+each+w*.5+.9,z],[x,y,z]],big,paint.zinc),thin(can(0,y+each+w*.5+1.5,0,.3,.8,0xff3a22,M.GLOW,'rod')))
    if(i>0&&i%2)parts.push(...pipe([[x,y+each*.4,z],[x*1.9,y+each*.4,z*1.9],[x*1.9,y-each*.3,z*1.9]],.34,paint.rust))
    members.push(member('length'+i,i?['length'+(i-1)]:[],parts,{mass:2.5+d*each*.16,hp:75,hulls:[hull(0,y+each*.5,0,w*.9,each,w*.9)],
      ...i===1?{fuel,burst:'gas',vessel:{kind:'column',d,h:each*2}}:i===n-1?{burst:'steam'}:{}}))
  }
  return members
}

// Crude oil is heated in tall steel boxes that stand on short legs over their
// burners, each with a stack of its own.
export function heater({w=11,d=7,h=11,stack=17,fuel=10}={}){
  const parts=[box(0,2.4+h*.5,0,w,h,d,paint.dull),box(0,2.4+h+1.2,0,w*.72,2.6,d*.62,paint.rust),box(0,2.2,0,w+.5,.4,d+.5,paint.iron)]
  for(let i=-2;i<=2;i++)for(const s of [-1,1]){
    parts.push(box(i*w*.235,2.4+h*.5,s*(d*.5+.12),.28,h,.3,paint.iron),box(i*w*.235,1.1,s*d*.42,.45,2.2,.45,paint.concrete,M.CONCRETE))
    // The burners under the floor light up the ground at night.
    if(i<2)parts.push(thin(part((i+.5)*w*.235,1.98,s*d*.25,.5,.22,.5,0xff8a30,M.GLOW)))
  }
  for(const s of [-1,1])parts.push(box(0,2.4+h*.6,s*(d*.5+.7),w+.4,.12,1.3,paint.iron),fence(-w*.27,2.46+h*.6,s*(d*.5+1.3),w*.5),fence(w*.27,2.46+h*.6,s*(d*.5+1.3),w*.5),
    lamp(w*.4,2.4+h*.6+1.4,s*(d*.5+1.2)))
  parts.push(...pipe([[-w*.5,2.4+h*.8,0],[-w*.5-1.4,2.4+h*.8,0],[-w*.5-1.4,.6,0]],.5,paint.silver),ladder(w*.5+.1,.4,0,h+2,QUARTER))
  const top=2.4+h+2.5
  return [member('firebox',[],parts,{mass:62,hp:100,fuel,vessel:{kind:'heater',d:(w+d)*.5,h},hulls:[hull(0,2.4+h*.5,0,w,h,d),hull(0,1.2,0,w,2.4,d*.8)]}),
    member('stack',['firebox'],[can(0,top+stack*.5,0,1.9,stack,paint.zinc),can(0,top+stack-.8,0,2,1.6,paint.soot),can(0,top+.8,0,2.6,1.6,paint.rust),...deck(0,top+stack*.6,0,4)],
      {mass:7,hp:45,burst:'steam'})]
}

// A chimney of cast concrete. It narrows from length to length and wears the
// red and white of everything that aircraft have to avoid.
export function chimney({h=66,d=6.4}={}){
  const n=Math.round(h/11),each=h/n,members=[]
  for(let i=0;i<n;i++){
    const w=d*(1-.42*i/n),y=i*each,red=i>=n-3&&(n-i)%2===1,parts=[can(0,y+each*.5,0,w,each,i<n-3?0xb2aca0:red?0xb8412f:0xd9d2c4,M.CONCRETE)]
    parts.push(can(0,y+.12,0,w+.16,.24,0x8f897e,M.CONCRETE))
    if(i===0)parts.push(box(0,2,w*.5,2.4,4,.5,paint.iron),can(0,.5,0,w+1.8,1,paint.stone,M.CONCRETE))
    if(i===n-1){
      parts.push(can(0,y+each-.9,0,w+.03,1.8,paint.soot,M.CONCRETE),...deck(0,y+each-3,0,w+2.6))
      for(const s of [-1,1])parts.push(thin(can(s*(w*.5+.9),y+each-1.6,0,.5,.6,0xff3a22,M.GLOW,'rod')))
    }else if(i===n-3)parts.push(...deck(0,y+each-1,0,w+2.6,false))
    parts.push(ladder(w*.5+.05,y,0,each,QUARTER,paint.zinc))
    members.push(member('ring'+i,i?['ring'+(i-1)]:[],parts,{mass:14+w*each*.55,hp:120,burst:'dust',...i===n-1&&{vent:{y:h+.5,r:w*.3}},hulls:[hull(0,y+each*.5,0,w*.88,each,w*.88)]}))
  }
  return members
}

// The flare: a lattice tower around the pipe, and the drum at its foot. The
// flame itself is drawn by refinery-effects.js at `tip`.
export const FLARE={h:58}
export function flare({fuel=12}={}){
  const members=[],n=5,each=FLARE.h/n
  for(let i=0;i<n;i++){
    const y=i*each,w=6.4-i*.95,parts=[shaped('worksLattice',0,y+each*.5,0,w,each,w,i%2?0xd8d2c4:0xb8412f),can(0,y+each*.5,0,.95,each,paint.rust,M.METAL,'drum')]
    parts.push(ladder(.7,y,0,each,QUARTER))
    if(i===2||i===n-1)parts.push(...deck(0,y+each-1.5,0,w+1.4))
    if(i===0)for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]])parts.push(box(x*w*.47,.4,z*w*.47,1.5,.8,1.5,paint.concrete,M.CONCRETE))
    if(i===n-1)parts.push(can(0,FLARE.h+1.2,0,1.5,2.6,paint.soot),can(0,FLARE.h+2.3,0,2.1,.3,paint.rust))
    members.push(member('mast'+i,i?['mast'+(i-1)]:[],parts,{mass:5-i*.6,hp:60,...i===n-1&&{tip:FLARE.h+2.5},hulls:[hull(0,y+each*.5,0,w*.8,each,w*.8)]}))
  }
  members.push(member('drum',[],[lying(8.6,2.6,0,3,8,paint.white),part(4.6,2.6,0,1.8,3,3,paint.white,M.METAL,ID,'orb'),part(12.6,2.6,0,1.8,3,3,paint.white,M.METAL,ID,'orb'),
    box(6.2,.6,0,1,1.2,2.6,paint.concrete,M.CONCRETE),box(11,.6,0,1,1.2,2.6,paint.concrete,M.CONCRETE),...pipe([[4,2.6,0],[1.2,2.6,0],[.2,2.6,0]],.7,paint.rust)],
  {mass:12,hp:60,fuel,burst:'gas',vessel:{kind:'drum',d:5,h:4.4,x:8.6},hulls:[hull(8.6,2.4,0,9.4,3.4,2.7)]}))
  return members
}

// Cooling cells: louvred boxes with a fan in a flared stack on the roof.
export function coolers({cells=4,w=9.4,h=8.4}={}){
  const members=[]
  for(let i=0;i<cells;i++){
    const x=(i-(cells-1)*.5)*w,parts=[box(x,.5,0,w,1,w+1,paint.concrete,M.CONCRETE),box(x,1+h*.5,0,w-.1,h,w,0x8d9a93,M.LOUVER),box(x,h+1.15,0,w,.3,w+.4,paint.iron),
      shaped('worksFunnel',x,h+2.5,0,w*.86,2.6,w*.86,paint.cream),part(x,h+3.72,0,w*.8,.12,w*.8,paint.dark,M.VENT,ID,'drum')]
    for(const s of [-1,1])parts.push(fence(x-w*.25,h+1.3,s*(w*.5+.1),w*.5),fence(x+w*.25,h+1.3,s*(w*.5+.1),w*.5),bar([x-w*.5,1,s*(w*.5+.1)],[x+w*.5,h+1,s*(w*.5+.1)],.2,paint.rust))
    if(i===0)parts.push(ladder(x-w*.5-.1,0,0,h+2,-QUARTER))
    parts.push(lamp(x,h+2.6,w*.5+.1),...pipe([[x,2,w*.5+1.6],[x,h*.7,w*.5+1.6],[x,h*.7,w*.5]],.7,paint.green))
    members.push(member('cell'+i,[],parts,{mass:26,hp:70,burst:'steam',vent:{x,y:h+4,r:w*.3,white:true},hulls:[hull(x,h*.5+.6,0,w,h+1.2,w),hull(x,h+2.4,0,w*.7,2.8,w*.7)]}))
  }
  return members
}

// A rack: portal frames, and between them bundles of pipes on two levels. It
// runs along x. `wide` names the gaps that span a street, `y` the lower level.
const RUNS=[[-2.3,.66,paint.silver],[-1.35,.42,paint.zinc],[-.6,.42,paint.rust],[.25,.6,paint.white],[1.1,.34,paint.green],[1.75,.34,paint.zinc],[2.45,.5,paint.silver]]
export function pipeRack({from,to,bent=9,skip=[],y=6.4,high=true,lit=true}){
  const feet=[from]
  // Feet stand every `bent` metres, but never on what `skip` names.
  for(let x=from;x<to-.5;){
    let next=Math.min(to,x+bent)
    for(const [a,b] of skip)if(next>a&&next<b)next=x<a-.6?a:Math.min(to,b)
    feet.push(next)
    x=next
  }
  const members=[],top=high?y+3:y+.2
  feet.forEach((x,i)=>{
    const parts=[]
    const kerb=skip.some(([a,b])=>Math.abs(x-a)<.5||Math.abs(x-b)<.5)
    for(const s of [-1,1]){
      parts.push(box(x,top*.5,s*3.2,.42,top,.42,paint.teal),box(x,.3,s*3.2,.9,.6,.9,paint.concrete,M.CONCRETE))
      if(kerb)parts.push(hazard(x,1.3,s*3.2,.5,1.4,.5),hazard(x,y-.3,s*2,.42,.52,2))
    }
    parts.push(box(x,y-.3,0,.36,.5,6.8,paint.teal))
    if(high)parts.push(box(x,y+2.7,0,.36,.5,6.8,paint.teal))
    for(const s of [-1,1])parts.push(fine(bar([x,y-2,s*3.2],[x,y-.4,s*1.6],.16,paint.teal)))
    if(lit&&i%2===0)parts.push(lamp(x,y-.7,2.2,.36))
    members.push(member('bent'+i,[],parts,{mass:2.4,hp:45,hulls:[hull(x,top*.5,-3.2,.5,top,.5),hull(x,top*.5,3.2,.5,top,.5),hull(x,y-.3,0,.5,.6,6.8),...high?[hull(x,y+2.7,0,.5,.6,6.8)]:[]]}))
  })
  for(let i=1;i<feet.length;i++){
    const a=feet[i-1],b=feet[i],length=b-a,x=(a+b)*.5,parts=[],hulls=[hull(x,y+.25,0,length,.7,5.4)]
    for(const [z,d,color] of RUNS)parts.push(lying(x,y+d*.5-.04,z,d,length+.02,color,'x',M.METAL,'drum'))
    if(high){
      for(const [z,d,color] of RUNS)if(d<.6||z>0)parts.push(lying(x,y+2.96+d*.5,-z,d,length+.02,color===paint.silver?paint.dull:color,'x',M.METAL,'drum'))
      hulls.push(hull(x,y+3.2,0,length,.6,5.4))
    }
    // Across a street the bundle hangs in a truss.
    if(length>bent+1)for(const s of [-1,1]){
      parts.push(shaped('worksLattice',a+length*.25,y+1.3,s*3.2,length*.5,2.7,.5,paint.teal),shaped('worksLattice',a+length*.75,y+1.3,s*3.2,length*.5,2.7,.5,paint.teal))
    }else for(const s of [-1,1])parts.push(box(x,y-.32,s*3.2,length,.34,.24,paint.teal))
    members.push(member('pipes'+i,['bent'+(i-1),'bent'+i],parts,{needs:2,mass:1.2+length*.55,hp:40,hulls,burst:i%3===1?'steam':'gas'}))
  }
  return members
}
