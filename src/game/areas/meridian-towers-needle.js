import {ID,MAT as M,TAU,clamp,link,part,placed,rot,vec} from '../common.js'
import {FIN,NEEDLE,STEP,model,radius} from './meridian-models.js'
import {BASE,hull} from './meridian-towers-plates.js'

// The needle of Meridian: a concrete shaft on three fins, a pod with a restaurant
// and a deck with a glass floor at 208 m, and a mast that ends at 300 m.
const ORANGE=0xd0582a,CONCRETE=0xc9c3b7,RED=0xb4392c,WHITE=0xe8e5de,GLASS=0x9fc3c6
const CAST=290                   // concrete that was cast ring by ring, see materials/plant.js
const fine=a=>Object.assign(a,{fine:true})
const out=(a,r,y)=>vec(Math.sin(a)*r,y,Math.cos(a)*r)
// The rail of the lift lies over one of the slots, see meridian-lift.js. `h` is the
// height of the cabin above the street.
export const RAIL={angle:TAU/6,off:1.5}
export const railAt=h=>radius(clamp(h+1.4,0,NEEDLE.pod))+RAIL.off

// Two rails on brackets, from one height to another.
function rails(from,to){
  const {angle}=RAIL,side=vec(Math.cos(angle),0,-Math.sin(angle)),list=[],at=(y,s,gap=.42)=>out(angle,radius(y)+gap,y).addScaledVector(side,s*.62)
  for(const s of [-1,1]){
    list.push(link(at(from,s),at(to,s),.16,0x39444a,M.METAL))
    for(let i=0;i<5;i++){const y=from+(i+.5)*(to-from)/5;list.push(fine(link(at(y,s,-.1),at(y,s),.09,0x39444a,M.METAL)))}
  }
  return list
}
function shaft(members){
  const {pieces}=NEEDLE
  for(let i=0;i<pieces;i++){
    const y=(i+.5)*STEP+BASE,r=radius(i*STEP+STEP*.5),parts=[model('ndShaft'+i,CONCRETE,M.CONCRETE,{at:vec(0,i*STEP+BASE,0),param:CAST}),...rails(y-STEP*.5,y+STEP*.5)]
    // A line of light in each of the three slots, and red lamps for the aircraft.
    for(let k=0;k<3;k++){
      const a=(k+.5)*TAU/3,p=out(a,r-.42,y)
      parts.push(fine(part(p.x,p.y,p.z,.07,STEP-.5,.05,0xcfe6ee,M.GLOW,rot(0,a))))
      if(i%4===3){const l=out(a+.16,r+.12,y+STEP*.42);parts.push(part(l.x,l.y,l.z,.34,.34,.34,0xff3a1c,M.GLOW,ID,'ball'))}
    }
    members.push({id:'shaft'+i,parts,hulls:[hull(vec(0,y,0),vec(1.7*r,STEP,1.7*r)),hull(vec(0,y,0),vec(1.7*r,STEP,1.7*r),rot(0,TAU/8))],
      mass:Math.round(320*r*r/50),hp:i?460:640,brittle:true,joint:1.4,on:i?['shaft'+(i-1)]:[],burst:'dust'})
  }
  for(let k=0;k<3;k++){
    const a=k*TAU/3,hulls=[],steps=5,q=rot(0,a)
    for(let i=0;i<steps;i++){
      const at=t=>out(a,FIN.out(t),BASE+FIN.high*t),p=at(i/steps),b=at((i+1)/steps),lean=Math.atan2(Math.hypot(b.x-p.x,b.z-p.z),b.y-p.y)
      hulls.push(hull(p.clone().lerp(b,.5),vec(1.7,p.distanceTo(b),FIN.deep(i/steps)),rot(-lean,a)))
    }
    members.push({id:'fin'+k,parts:[model('ndFin',CONCRETE,M.CONCRETE,{at:vec(0,BASE,0),q})],hulls,mass:380,hp:420,brittle:true,joint:1,on:[]})
  }
  // Above the fins it stands on two of four: the shaft below and the three of them.
  const knot=members.find(m=>m.id==='shaft4')
  knot.on.push('fin0','fin1','fin2')
  knot.needs=2
  return 'shaft'+(pieces-1)
}
const STAIRS=5
const BOTTLES=[0x2f5f3d,0xa4602f,0x7f2319,0xc9c3d0,0x25405e]
// A flight along the core from the deck to the restaurant.
function stairs(a,from,to){
  const run=5.4,rise=to-from,q=rot(0,a+TAU/4),lean=Math.atan2(rise,run),mid=out(a,6.9,(from+to)/2),parts=[],n=22
  const at=(t,h=0,s=0)=>vec(s,from+rise*t+h,(t-.5)*run).applyQuaternion(q).add(vec(mid.x,0,mid.z))
  for(let i=0;i<n;i++){const p=at((i+.5)/n,-.06);parts.push(fine(part(p.x,p.y,p.z,1.7,.07,run/n+.05,0x9a724a,M.WOOD,q)))}
  for(const s of [-.88,.88])parts.push(link(at(0,-.15,s),at(1,-.15,s),.16,WHITE,M.METAL),fine(link(at(0,.95,s),at(1,.95,s),.06,0x39444a,M.METAL)))
  const slope=q.clone().multiply(rot(-lean)),middle=at(.5,-.1)
  return {parts,hull:hull(middle,vec(1.7,.16,Math.hypot(run,rise)),slope)}
}
// Tables at the windows, a bar round the core, lamps over both.
function restaurant(a,y,k){
  const parts=[],put=(r,side,h,w,high,d,color,mat,shape='box',turn=0)=>{
    const p=out(a,r,y+h).add(vec(Math.cos(a)*side,0,-Math.sin(a)*side))
    parts.push(fine(part(p.x,p.y,p.z,w,high,d,color,mat,rot(0,a+turn),shape)))
  }
  for(const s of [-1,1]){
    const u=s*2.5
    const p=out(a,11.5,y).add(vec(Math.cos(a)*u,0,-Math.sin(a)*u))
    parts.push(fine(model('mdDine',0xffffff,M.PLAIN,{at:p,q:rot(0,a+s*.5)})))
    put(11.6,u,2.7,.46,.3,.46,0xffdfa8,M.GLOW,'drum');put(11.6,u,3.3,.03,1.1,.03,0x39444a,M.METAL,'drum')
  }
  if(k!==STAIRS&&k!==STAIRS-1){
    for(const u of [-1.5,-.5,.5,1.5]){put(7.5,u,.74,.4,.08,.4,0x7c3b3a,M.PLAIN,'drum');put(7.5,u,.37,.07,.72,.07,0x39444a,M.METAL,'drum');put(7.5,u,.02,.4,.03,.4,0x39444a,M.METAL,'drum')}
    put(6.6,0,.55,4.6,1.1,.6,0x7a5236,M.WOOD);put(6.6,0,1.12,4.9,.07,.85,0x2f383c,M.PLAIN)
    put(3.95,0,1.75,2.8,2.3,.6,0x4a3426,M.WOOD)
    for(const h of [1.05,1.7,2.35]){
      put(4.43,0,h,2.8,.05,.36,0x6b4a30,M.WOOD);put(4.3,0,h+.5,2.6,.03,.04,0xffd9a0,M.GLOW)
      for(let i=0;i<9;i++)put(4.45,(i-4)*.29,h+.03+(.3+i*5%3*.05)/2,.1,.3+i*5%3*.05,.1,BOTTLES[(i*3+k+Math.round(h*3))%5],M.PLAIN,'drum')
    }
  }
  return parts
}
// Benches and telescopes on the open deck.
function lookout(a,y,k){
  const at=(r,side,h)=>out(a,r,y+h).add(vec(Math.cos(a)*side,0,-Math.sin(a)*side)),q=rot(0,a),parts=[]
  const put=(r,side,h,w,high,d,color,mat,shape='box',turn=q)=>{const p=at(r,side,h);parts.push(fine(part(p.x,p.y,p.z,w,high,d,color,mat,turn,shape)))}
  if(k%2){put(9.2,0,.45,3.4,.1,.6,0x9a724a,M.WOOD);for(const s of [-1,1])put(9.2,s*1.3,.2,.12,.4,.5,0x39444a,M.METAL)}
  else for(const s of [-1,1]){
    put(12.9,s*3,.6,.14,1.2,.14,0x39444a,M.METAL,'drum')
    put(12.95,s*3,1.38,.24,.7,.24,0xd0582a,M.METAL,'drum',q.clone().multiply(rot(TAU/4-.15)))
  }
  return parts
}
function pod(members,last){
  const y=NEEDLE.pod+BASE,sectors=8
  const disc=(h,high,r,color,mat=M.PLAIN,shape='barrel')=>part(0,y+h,0,2*r,high,2*r,color,mat,ID,shape)
  // The cup under the decks, the floors and the core that goes on through them.
  members.push({id:'cup',on:[last],parts:[model('ndCup',WHITE,M.PLAIN,{at:vec(0,y,0)}),disc(8.4,17,3.6,CONCRETE,M.CONCRETE),
    disc(1.58,.4,5.7,0xbdb7ab,M.CONCRETE),disc(6.18,.4,5.7,0xbdb7ab,M.CONCRETE),disc(11.06,1.84,5.85,WHITE)],
    hulls:[hull(vec(0,y-1,0),vec(15,4.4,15)),hull(vec(0,y+1.58,0),vec(10.8,.4,10.8)),...[0,1,2,3].map(i=>hull(vec(0,y+6.18,0),vec(4.5,.4,10.9),rot(0,i*TAU/8))),hull(vec(0,y+8.4,0),vec(6,17,6)),hull(vec(0,y+8.4,0),vec(6,17,6),rot(0,TAU/8))],mass:420,hp:520,brittle:true,joint:1.4,burst:'dust'})
  for(let k=0;k<sectors;k++){
    const a=(k+.5)*TAU/sectors,q=rot(0,a),parts=[],hulls=[]
    const add=(r,h,w,high,d,color,mat,solid=true)=>{
      const p=out(a,r,y+h)
      parts.push(part(p.x,p.y,p.z,w,high,d,color,mat,q))
      if(solid)hulls.push(hull(p.clone(),vec(w,high,d),q))
    }
    const at=r=>2*r*Math.tan(Math.PI/sectors)
    // The open deck: a ring of concrete, then a ring of glass over the void.
    add(9.4,1.6,at(11.6),.4,8.6,0xbdb7ab,M.CONCRETE)
    const pane=out(a,15.2,y+1.62)
    parts.push(part(pane.x,pane.y,pane.z,at(16.4),3,.09,GLASS,M.GLASS,q.clone().multiply(rot(TAU/4))))
    hulls.push(hull(pane,vec(at(16.4),.12,3),q))
    parts.push(model('ndDeck',WHITE,M.PLAIN,{at:vec(0,y,0),q}),model('ndRoof',WHITE,M.PLAIN,{at:vec(0,y,0),q}))
    add(16.74,2.42,at(16.7),1.36,.06,GLASS,M.GLASS)
    // The restaurant above it with its slanting windows. Stairs come up in one sector.
    if(k===STAIRS){
      add(11.5,6.2,at(13.6),.4,5.2,0xbdb7ab,M.CONCRETE)
      const flight=stairs(a,y+1.8,y+6.4)
      parts.push(...flight.parts)
      hulls.push(flight.hull)
    }else add(9.6,6.2,at(12),.4,9,0xbdb7ab,M.CONCRETE)
    parts.push(...restaurant(a,y+6.4,k),...lookout(a,y+1.8,k))
    add(13.9,8.2,at(14.1),3.8,.09,GLASS,M.GLASS)
    const lid=out(a,10.2,y+11)
    hulls.push(hull(lid,vec(at(12),1,10),q))
    members.push({id:'deck'+k,on:['cup'],parts,hulls,mass:46,hp:150,joint:1,brittle:true})
  }
  members.push({id:'neck',on:['cup'],parts:[disc(20.4,9,2.6,CONCRETE,M.CONCRETE),model('ndCup',WHITE,M.PLAIN,{at:vec(0,y+17.1,0),sx:.66,sy:.42,sz:.66})],hulls:[hull(vec(0,y+20.4,0),vec(4.4,9,4.4)),hull(vec(0,y+17,0),vec(15,1,15))],mass:150,hp:320,brittle:true,joint:1.2})
  // Dishes that look over the country, the ends of the radio links.
  const neck=members.at(-1)
  for(let i=0;i<9;i++){
    const a=i*2.4,h=y+18.6+i%3*2.1,wide=i%2?1.7:1.2
    for(const [r,w,d,color] of [[2.9,.16,.5,0x59646a],[3.25,wide,.3,0xe4e6e3],[3.41,wide*.82,.06,0xb9c0c2]]){
      const p=out(a,r,h)
      neck.parts.push(part(p.x,p.y,p.z,w,d,w,color,M.METAL,rot(TAU/4,a),'drum'))
    }
  }
  let on='neck'
  const from=y+24.9,n=7,step=(NEEDLE.top-from)/n
  for(let i=0;i<n;i++){
    const w=2.1-1.7*i/n,h=from+(i+.5)*step
    members.push({id:'mast'+i,on:[on],parts:[model('ndMast',i%2?WHITE:RED,M.METAL,{at:vec(0,h-step*.5,0),sx:w,sy:step,sz:w}),
      ...i<4?[model('ndPanels',0xe9e7e0,M.PLAIN,{at:vec(0,h,0),q:rot(0,i*.4)})]:[],      ...i===n-1?[part(0,h+step*.5+.3,0,.7,.7,.7,0xff3f19,M.GLOW,ID,'ball')]:[]],mass:9-i,hp:120,joint:1})
    on='mast'+i
  }
}
// The gate before the lift, which has to be found from the street.
function gate(kit){
  const q=rot(0,RAIL.angle),r=railAt(0)+2.1,parts=[]
  const put=(x,y,z,w,h,d,color,mat)=>{const p=vec(x,BASE+y,r+z).applyQuaternion(q);parts.push(part(p.x,p.y,p.z,w,h,d,color,mat,q));return p}
  const posts=[-1.75,1.75].map(x=>put(x,1.75,0,.34,3.5,.5,ORANGE,M.METAL))
  put(0,3.72,0,5.4,.5,.6,ORANGE,M.METAL)
  put(0,3.44,0,3,.06,.3,0xffe8bd,M.GLOW)
  put(0,4.5,-.05,5.4,1.05,.2,0x1d2c3a,M.METAL)
  parts.push(...placed([kit.sign('SKY DECK',0,0,0,4.8,.86,0xfff0c4)],vec(0,BASE+4.5,r+.07).applyQuaternion(q),q))
  return {id:'gate',on:[],parts,hulls:posts.map(p=>hull(p,vec(.34,3.5,.5),q)),mass:1.4,hp:45,joint:0}
}
export function needle(kit,{x,z}){
  const members=[]
  pod(members,shaft(members))
  members.push(gate(kit))
  kit.place('The Needle',x,z,'landmark')
  return kit.structure({name:'The Needle',category:'structure',role:'needle',snaps:3,x,z,yaw:Math.PI/2,members})
}
