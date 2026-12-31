import {Matrix4} from 'three'
import {ID,MAT as M,TAU,UP,clamp,link,part,placed,quat,rot,vec} from './common.js'

// Builders for the members of a structure, see steelwork.js. Those in the first half
// return {parts,hulls,mass}, to be spread into a member:
//   {id:'mast',on:['foot'],...lattice(vec(0,2,0),vec(0,40,0),2.4)}
//   {id:'deck',on:[...],...join(platform(0,12,0,8,8),railing([...]),stairs(a,b,1.2))}
// Those in the second half return whole lists of members, to be spread into `members`.
// Points are in the frame of the structure, y=0 is the ground, y points up.
//
// Trim that nobody sees from 150 metres carries `fine`. A lattice of 30 m has about 90
// parts, 30 of them near by only.

const STEEL=0x7b8084,DARK=0x3c4043,GRATE=0x55595b
const fine=a=>Object.assign(a,{fine:true})
const hull=(p,s,q=ID,round=false)=>round?{p,s,q,round}:{p,s,q}
const along=(a,b)=>quat().setFromUnitVectors(UP,b.clone().sub(a).normalize())

// Several pieces as one.
export function join(...pieces){
  return {parts:pieces.flatMap(a=>a.parts),hulls:pieces.flatMap(a=>a.hulls),mass:pieces.reduce((sum,a)=>sum+(a.mass??0),0)}
}
// The same piece somewhere else, turned by q.
export function moved(a,p,q=ID){
  return {...a,parts:placed(a.parts,p,q),
    hulls:a.hulls.map(h=>({...h,p:h.p.clone().applyQuaternion(q).add(p),q:q.clone().multiply(h.q)}))}
}
export function beam(a,b,w,h=w,{color=STEEL,mat=M.METAL}={}){
  const q=upright(a,b),s=vec(w,a.distanceTo(b),h),p=a.clone().lerp(b,.5)
  return {parts:[{p,s,q,color,mat,shape:'box',param:0}],hulls:[hull(p,s,q)],mass:Math.max(.05,s.x*s.y*s.z*.62)}
}
// Turns y into the direction from a to b and keeps z as level as it can be, so that
// the sides of a slanting beam look sideways and up.
function upright(a,b){
  const y=b.clone().sub(a).normalize()
  const x=Math.abs(y.y)>.999?vec(1):vec().crossVectors(UP,y).normalize(),z=vec().crossVectors(x,y)
  return quat().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z))
}

// A truss from a to b with four chords: masts, booms, portals. `top` is its width at
// b, `depth` the other side of its section, `bay` the length of a field.
export function lattice(a,b,width,{depth=width,top=1,bay=width*1.45,chord=Math.max(.09,width*.085),color=STEEL,mat=M.METAL,brace=chord*.62}={}){
  const q=upright(a,b),long=a.distanceTo(b),n=Math.max(1,Math.round(long/bay)),parts=[]
  const corner=(k,t)=>{
    const w=1+(top-1)*t,x=[-1,1,1,-1][k%4],z=[-1,-1,1,1][k%4]
    return vec(x*width*.5*w,long*t,z*depth*.5*w).applyQuaternion(q).add(a)
  }
  for(let k=0;k<4;k++){
    parts.push(link(corner(k,0),corner(k,1),chord,color,mat,'box'))
    for(let i=0;i<n;i++){
      const up=(i+k)%2===0
      parts.push(link(corner(up?k:k+1,i/n),corner(up?k+1:k,(i+1)/n),brace,color,mat,'box'))
      if(i)parts.push(fine(link(corner(k,i/n),corner(k+1,i/n),brace,color,mat,'box')))
    }
  }
  const w=Math.max(1,(1+top)*.5),s=vec(width*w+chord,long,depth*w+chord)
  return {parts,hulls:[hull(a.clone().lerp(b,.5),s,q)],mass:Math.max(.2,long*(width+depth)*.24*(1+top)*.5)}
}

// A pipe through the points, with elbows and flanges.
export function pipe(points,radius,{color=0x8d9294,mat=M.METAL,flange=6}={}){
  const parts=[],hulls=[]
  let mass=0
  points.forEach((b,i)=>{
    if(i>0&&i<points.length-1)parts.push(part(b.x,b.y,b.z,radius*2.04,radius*2.04,radius*2.04,color,mat,ID,'ball'))
    if(!i)return
    const a=points[i-1],long=a.distanceTo(b)
    parts.push(link(a,b,radius*2,color,mat,'drum'))
    hulls.push(hull(a.clone().lerp(b,.5),vec(radius*1.8,long,radius*1.8),along(a,b)))
    for(let k=1;k<=Math.floor(long/flange);k++){
      const at=a.clone().lerp(b,k*flange/(long+flange*.5))
      parts.push(fine({...part(at.x,at.y,at.z,radius*2.5,.12,radius*2.5,color,mat,along(a,b),'drum')}))
    }
    mass+=long*radius*radius*1.1
  })
  return {parts,hulls,mass:Math.max(.05,mass)}
}

// A flight of steps with stringers and handrails, from the foot `a` to the head `b`.
export function stairs(a,b,width=1,{color=STEEL,tread=GRATE,rail=0xb79a3a}={}){
  const q=upright(a,b),run=vec(b.x-a.x,0,b.z-a.z),side=vec().crossVectors(UP,run).normalize(),parts=[]
  const n=Math.max(2,Math.round(Math.abs(b.y-a.y)/.21)),yaw=rot(0,Math.atan2(run.x,run.z))
  for(const s of [-1,1]){
    const off=side.clone().multiplyScalar(s*width*.5),up=vec(0,1.02,0)
    parts.push(link(a.clone().add(off),b.clone().add(off),.08,color,M.METAL,'box'))
    parts.push(fine(link(a.clone().add(off).add(up),b.clone().add(off).add(up),.05,rail,M.METAL,'rod')))
    for(let i=0;i<=n;i+=5)parts.push(fine(rod(a.clone().lerp(b,i/n).add(off),1.02,.04,rail)))
  }
  for(let i=0;i<n;i++){
    const p=a.clone().lerp(b,(i+.5)/n)
    parts.push(fine(part(p.x,p.y,p.z,width,.04,run.length()/n*.95+.03,tread,M.METAL,yaw)))
  }
  const long=a.distanceTo(b)
  // One sloping slab: it carries a walker better than a hundred small steps.
  return {parts,hulls:[hull(a.clone().lerp(b,.5).add(vec(0,-.06,0)),vec(width,long,.14),q)],mass:.06*long*width+.05}
}
const rod=(p,h,w,color)=>part(p.x,p.y+h*.5,p.z,w,h,w,color,M.METAL,ID,'rod')

// Posts and two rails through the points. Nothing solid.
export function railing(points,{h=1.08,gap=1.9,color=0xb79a3a}={}){
  const parts=[]
  points.forEach((b,i)=>{
    if(!i)return
    const a=points[i-1],n=Math.max(1,Math.round(a.distanceTo(b)/gap))
    for(const y of [h,h*.52])parts.push(fine(link(a.clone().add(vec(0,y)),b.clone().add(vec(0,y)),.045,color,M.METAL,'rod')))
    for(let k=i===1?0:1;k<=n;k++)parts.push(fine(rod(a.clone().lerp(b,k/n),h,.045,color)))
  })
  return {parts,hulls:[],mass:.01*parts.length}
}
export function ladder(a,h,{yaw=0,color=0x9a9d9f}={}){
  const x=vec(.24).applyQuaternion(rot(0,yaw)),parts=[]
  for(const s of [-1,1])parts.push(fine(rod(a.clone().addScaledVector(x,s),h,.05,color)))
  for(let y=.3;y<h;y+=.6)parts.push(fine(link(a.clone().sub(x).setY(a.y+y),a.clone().add(x).setY(a.y+y),.035,color,M.METAL,'rod')))
  return {parts,hulls:[],mass:.012*h}
}
// A deck of grating with its frame. (x,y,z) is the middle of its upper face.
export function platform(x,y,z,w,d,{rail=true,color=GRATE,frame=STEEL,thick=.22}={}){
  const parts=[part(x,y-.04,z,w,.08,d,color,M.METAL)]
  for(const s of [-1,1]){
    parts.push(part(x,y-thick*.5-.06,z+s*(d-.16)*.5,w,thick,.16,frame,M.METAL),part(x+s*(w-.16)*.5,y-thick*.5-.06,z,.16,thick,d,frame,M.METAL))
  }
  const a={parts,hulls:[hull(vec(x,y-.14,z),vec(w,.28,d))],mass:.09*w*d}
  const [l,r,n,f]=[x-w*.5+.06,x+w*.5-.06,z-d*.5+.06,z+d*.5-.06]
  return rail?join(a,railing([vec(l,y,n),vec(r,y,n),vec(r,y,f),vec(l,y,f),vec(l,y,n)])):a
}

// --- shells -----------------------------------------------------------------------
// Two crossed boxes come close to a circle, one is enough for a thin one.
function roundHulls(x,y,z,r,h){
  const p=vec(x,y,z)
  if(r<2)return [hull(p,vec(r*1.78,h,r*1.78),ID,true)]
  return [ID,rot(0,TAU/8)].map(q=>hull(p,vec(r*1.68,h,r*1.68),q,true))
}
// One ring of a round shell that stands upright, with its foot at (x,y,z). It looks
// hollow where it has broken off. `wall` is the thickness of the shell.
export function cylinder(x,y,z,r,h,{color=0xa9a39a,mat=M.CONCRETE,wall=mat===M.METAL?.03:.32,band=null}={}){
  const mid=y+h*.5,concrete=mat!==M.METAL,parts=[part(x,mid,z,r*2,h,r*2,color,mat,ID,'barrel')]
  // Dark discs in the ends. The next ring covers them.
  const inner=Math.max(.2,r-wall)*2
  for(const end of [y+.004,y+h-.004])parts.push({...part(x,end,z,inner,.05,inner,concrete?0x1d1a18:0x17191a,M.WALL,ID,'barrel'),cosmetic:true})
  if(band!==null)parts.push(part(x,y+h-.16,z,r*2+.24,.26,r*2+.24,band,M.METAL,ID,'barrel'))
  return {parts,hulls:roundHulls(x,mid,z,r,h),mass:Math.max(.3,TAU*r*wall*h*(concrete?2.4:7.85)),hollow:wall}
}
// Rings on top of each other as members: [{id:'stack0',...},{id:'stack1',on:['stack0']}...].
export function rings(id,x,y,z,h,{r=2,top=r,ring=7,on=[],each=()=>({}),...look}={}){
  const n=Math.max(1,Math.round(h/ring)),step=h/n
  return Array.from({length:n},(_,i)=>({id:id+i,on:i?[id+(i-1)]:on,joint:1.4,
    ...cylinder(x,y+i*step,z,r+(top-r)*(i+.5)/n,step,{...look,...each(i,n)})}))
}
// Legs in the corners of a rectangle of w by d metres, from y up to h. Every leg is a
// member of its own, with the bracing to the next one.
export function legs(id,w,d,h,{x=0,y=0,z=0,thick=.5,on=[],brace=true,color=STEEL,mat=M.METAL,open=0}={}){
  const at=k=>vec(x+[-1,1,1,-1][k%4]*w*.5,y,z+[-1,-1,1,1][k%4]*d*.5)
  return [0,1,2,3].map(k=>{
    const a=at(k),b=a.clone().setY(h),next=at(k+1)
    const leg=open?lattice(a,b,open,{color,mat}):beam(a,b,thick,thick,{color,mat})
    if(brace){
      const n=Math.max(1,Math.round((h-y)/Math.max(w,d)/.9)),step=(h-y)/n,half=a.clone().lerp(next,.5)
      for(let i=0;i<n;i++){
        const lo=y+i*step+.3,hi=y+(i+1)*step-.3
        // Each half of the crosses belongs to the leg it starts from.
        leg.parts.push(link(a.clone().setY(lo),half.clone().setY((lo+hi)*.5),thick*.36,color,mat,'box'),link(a.clone().setY(hi),half.clone().setY((lo+hi)*.5),thick*.36,color,mat,'box'))
        const back=a.clone().lerp(at(k+3),.5)
        leg.parts.push(link(a.clone().setY(lo),back.clone().setY((lo+hi)*.5),thick*.36,color,mat,'box'),link(a.clone().setY(hi),back.clone().setY((lo+hi)*.5),thick*.36,color,mat,'box'))
      }
    }
    leg.parts.push(part(a.x,y+.14,a.z,thick*2,.28,thick*2,0x8f8b84,M.CONCRETE))
    return {id:id+k,on,...leg}
  })
}

// --- ready-made -------------------------------------------------------------------
// A chimney of rings with painted bands and a walkway near the mouth.
export function chimney(id,x,z,h,{r=clamp(h*.055,1.2,5),color=0xb1a99d,bands=[0xb3392c,0xd9d4ca],painted=4,mat=M.CONCRETE,...rest}={}){
  const list=rings(id,x,0,z,h,{r,top:r*.62,ring:clamp(h/7,5,9),mat,color,...rest,
    each:(i,n)=>n-i<=painted&&bands?{color:bands[(n-i)%2]}:{}})
  const last=list.at(-1),wide=r*.62+.9,y=h-1.6,ring=[]
  for(let k=0;k<=12;k++)ring.push(vec(x+Math.cos(k/12*TAU)*wide,y,z+Math.sin(k/12*TAU)*wide))
  last.parts.push(part(x,y-.06,z,wide*2+.1,.1,wide*2+.1,GRATE,M.METAL,ID,'barrel'),part(x,h+.05,z,r*1.32,.3,r*1.32,DARK,M.METAL,ID,'barrel'),
    ...railing(ring).parts,part(x+wide,y+1.4,z,.22,.3,.22,0xff3a26,M.GLOW,ID,'ball'))
  return list
}
// A tank for liquids that burn. One member: when it breaks, it goes up.
export function fuelTank(id,x,z,r,h,{y=0,fuel=clamp(r*1.7+5,9,24),color=0xd8d6ce,on=[],hp=clamp(60+r*16,90,240),steps=true}={}){
  const shell=cylinder(x,y,z,r,h,{color,mat:M.METAL,wall:.05}),{parts}=shell,top=y+h,edge=[]
  parts.push(part(x,top+r*.05,z,r*1.96,r*.1,r*1.96,color,M.METAL,ID,'barrel'),part(x,top+r*.13,z,r*1.1,r*.08,r*1.1,color,M.METAL,ID,'barrel'))
  for(const k of [.28,.6,.97])parts.push(part(x,y+h*k,z,r*2.03,.14,r*2.03,0xb4b2aa,M.METAL,ID,'barrel'))
  for(let k=0;k<=14;k++)edge.push(vec(x+Math.cos(k/14*TAU)*(r-.1),top,z+Math.sin(k/14*TAU)*(r-.1)))
  parts.push(...railing(edge,{gap:4}).parts)
  if(steps){
    // The stairs wind up along the shell.
    const n=Math.max(6,Math.round(h/.55)),turn=h/(r+.45)/.9
    let last=null
    for(let k=0;k<=n;k++){
      const a=.6+turn*k/n,p=vec(x+Math.cos(a)*(r+.45),y+h*k/n,z+Math.sin(a)*(r+.45))
      parts.push(fine(part(p.x,p.y,p.z,.8,.05,.32,GRATE,M.METAL,rot(0,-a))))
      const rail=p.clone().add(vec(Math.cos(a)*.38,1,Math.sin(a)*.38))
      if(last)parts.push(fine(link(last,rail,.05,0xb79a3a,M.METAL,'rod')))
      last=rail
    }
  }
  return [{id,on,...shell,mass:shell.mass+r*r*h*.35,hp,fuel}]
}
