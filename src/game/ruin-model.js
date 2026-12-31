import {vec,quat,rot,part,link,seeded,ID,UP,MAT as M,TAU,clamp} from './common.js'

const stone=[0xc3b9a8,0xafa598,0x958f89,0x80776e,0x988875,0x69625a,0x595450]
const brick=[0x9a624b,0xae7350,0x895b4d,0xa58571,0x775345]
const frame=[0x4e5658,0x72787c,0x322d2a,0x6a5142,0x8b8177]
const char=[0x5c5148,0x4e4745,0x413b36,0x52453d]
const cache=new WeakMap()
const bases=new WeakMap()

// The original footprint is still exposed when most of the tower has
// toppled across the road. Keep low fragments flush with the solid ground.
export function foundationParts(b,level){
  let lod=bases.get(b)
  if(!lod)bases.set(b,lod=[])
  if(lod[level])return lod[level]
  const {x,z,w,d,base,nx,nz,dx,dz}=b
  const rng=seeded(6263+Math.imul(b.index+1,72677))
  const pick=list=>list[Math.floor(rng()*list.length)]
  const parts=lod[level]=[part(x,base+.009,z,w,.032,d,level===2?0x68605a:0x3c3530,M.WALL)]
  if(level===2)return parts
  const edges=[],cracks=[]
  // Leave the expansion joints and broken edges of the individual bays.
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    const cx=x+(i+.5-nx*.5)*dx,cz=z+(j+.5-nz*.5)*dz
    const turn=(rng()-.5)*.038
    const c=pick([0x7d7367,0x6a6158,0x82796e,0x8d8276,0x605852])
    const surface=base+.056+rng()*.042
    parts.push(part(cx,surface-.048,cz,dx-.09,.096,dz-.11,c,M.CONCRETE,rot(0,turn)))
    if(rng()<.54)cracks.push(vec(cx,surface,cz))
    if(i>0&&j>0&&i<nx-1&&j<nz-1)continue
    const sx=cx+(i===0?-.44:i===nx-1?.44:0)*dx
    const sz=cz+(j===0?-.44:j===nz-1?.44:0)*dz
    const spread=.32+rng()*.52
    const edge=vec(sx,surface,sz)
    edges.push(edge)
    parts.push(part(sx+(rng()-.5)*.9,surface+.05,sz+(rng()-.5)*.9,dx*spread*.74,
      .18+rng()*.26,dz*(1-spread*.75)*.59,pick(stone),M.WALL,rot(.07,rng()*TAU,.04),'glass'))
    if(rng()<.79)parts.push(part(sx,surface+.09,sz,.66,.29,.63,pick(stone),M.CONCRETE,rot(.18,turn,.08)))
  }
  if(level===1||!edges.length)return parts
  // Spend some of the close-up chip budget on fissures running in from
  // the slab joints and bent anchors left in the column footings.
  const limit=parts.length+Math.ceil((w+d)*4)
  for(const p of cracks){
    const u=rng()<.5?-1:1,v=rng()<.5?-1:1
    let at=p.clone().add(vec(u*dx*.47,0,v*dz*.43))
    for(let i=0;i<3;i++){
      const end=at.clone().add(vec(-u*(.42+.87*rng()),0,-v*(.21+.95*rng())))
      parts.push(link(at,end,.055-i*.013,0x39332e,M.WALL,'box'))
      at=end
    }
  }
  for(const p of edges){
    if(rng()>.42)continue
    for(const sign of [-1,1]){
      const start=p.clone().add(vec(.17*sign,.02,-.16))
      const bend=start.clone().add(vec((rng()-.5)*.12,.26+rng()*.21,.04))
      const tip=bend.clone().add(vec((rng()-.5)*.23,.04+rng()*.12,rng()*.26))
      parts.push(link(start,bend,.044,0x655043,M.METAL),link(bend,tip,.04,0x794f37,M.METAL))
    }
  }
  for(let i=0;parts.length<limit;i++){
    const origin=pick(edges),angle=rng()*TAU,distance=.22+rng()**2*3.84
    const px=origin.x+Math.sin(angle)*distance,pz=origin.z+Math.cos(angle)*distance
    const inside=Math.abs(px-x)<w*.5&&Math.abs(pz-z)<d*.5
    const m=.12+(1-distance*.18)*rng()**2*1.18
    const beam=i%13===0
    const red=!beam&&rng()<(b.residential?.38:.08)
    const size=red?Math.min(.4,m):m,h=beam?.11:size*.29
    parts.push(part(px,base+(inside?.072:0)+h*.38,pz,beam?m*2.7:size,h,beam?.17:size*.56,
      pick(beam?frame:red?brick:stone),beam?M.METAL:M.WALL,
      rot((rng()-.5)*.19,angle,(rng()-.5)*.15),beam||red?'box':'glass'))
  }
  return parts
}

// Each pass has its own seed. Growth lifts pieces as the solid terraces
// rise underneath, without rerolling the rubble when the camera moves.
export function ruinParts(ruin,level=0){
  const {levels}=modelsOf(ruin)
  return levels[level]??new RuinBuilder(ruin,level).finish()
}

// The same model, a handful of fragments at a time, for a pile that may be drawn
// a few frames late. It shows the pile as it was when the work began, no matter
// how it grows in the meantime.
export const HANDFUL=64
export class RuinBuilder{
  constructor(ruin,level){
    this.models=modelsOf(ruin)
    this.level=level
    this.parts=this.models.levels[level]
    // Close up, the site details come on top of the model for a distance.
    this.under=level===0&&!this.parts?new RuinBuilder(ruin,1):null
    this.stages=null
    this.stage=this.next=0
  }
  // Adds about a handful of fragments. Returns true when the model is ready.
  step(){
    if(this.parts&&!this.stages)return true
    if(this.under&&!this.under.step())return false
    const {pile}=this.models
    if(!this.stages){
      this.parts=this.under?this.under.parts.slice():[]
      this.first=this.parts.length
      this.stages=pile.steps.length?layers(pile,this.level,this.parts):[]
    }
    const {stages,parts}=this,full=parts.length+HANDFUL
    for(;this.stage<stages.length;this.stage++,this.next=0){
      const [count,lay]=stages[this.stage]
      while(this.next<count){
        if(parts.length>=full)return false
        lay(this.next++)
      }
    }
    if(pile.elevated)confineToSlab(pile,parts,this.first)
    this.models.levels[this.level]=parts
    this.stages=null
    return true
  }
  finish(){
    while(!this.step());
    return this.parts
  }
}
function modelsOf(ruin){
  const {revision,p,s,steps,materials}=ruin
  let models=cache.get(ruin)
  if(models?.revision!==revision){
    const pile={...ruin,p:p.clone(),s:s.clone(),steps:steps.slice(),materials:materials?.slice()}
    cache.set(ruin,models={revision,pile,levels:[]})
  }
  return models
}

// On the street a little loose scree can spill over the lip and disappear
// into the pavement. On a roof keep every oriented fragment above the
// underside and on the surviving tile, even when viewed from the floor below.
function confineToSlab({p,s},parts,start){
  const x=vec(),y=vec(),z=vec(),half=vec()
  for(let i=start;i<parts.length;i++){
    const a=parts[i]
    x.set(a.s.x,0,0).applyQuaternion(a.q)
    y.set(0,a.s.y,0).applyQuaternion(a.q)
    z.set(0,0,a.s.z).applyQuaternion(a.q)
    const margin=a.shape==='glass'||a.shape==='rock'?.58:.5
    for(const k of ['x','y','z'])half[k]=(Math.abs(x[k])+Math.abs(y[k])+Math.abs(z[k]))*margin
    const scale=Math.min(1,s.x*.5/half.x,s.z*.5/half.z,(s.y+.16)*.5/half.y)
    a.s.multiplyScalar(scale)
    half.multiplyScalar(scale)
    for(const k of ['x','z'])a.p[k]=clamp(a.p[k],p[k]-.5*s[k]+half[k],p[k]+.5*s[k]-half[k])
    a.p.y=clamp(a.p.y,p.y+half.y,p.y+s.y+.16-half.y)
  }
}

// Seat the broad, modeled fragments against the same nested rectangles as
// the solid cover. Check the corners AND the places where a tilted edge
// leaves a higher tread. An overhanging tip can clear several lower treads
// even if the centre of its plate is resting on the heap.
const corners=Array.from({length:8},()=>vec())
function bedFragment({p,s,q},ruin,clearance){
  const {steps,elevated}=ruin,base=steps[0],crest=steps.at(-1)
  let hx=0,hy=0,hz=0
  for(let i=0;i<8;i++){
    const v=corners[i].set(i&1?s.x:-s.x,i&2?s.y:-s.y,i&4?s.z:-s.z)
      .multiplyScalar(.5).applyQuaternion(q)
    hx=Math.max(hx,v.x)
    hy=Math.max(hy,v.y)
    hz=Math.max(hz,v.z)
  }
  // On narrow and elevated deposits also keep the plate on its slab.
  const scale=Math.min(1,(base.s.x-.02)*.5/hx,(base.s.z-.02)*.5/hz,
    elevated?(base.s.y+clearance)*.5/hy:1)
  s.multiplyScalar(scale)
  hy*=scale
  const dx=base.s.x*.5-hx*scale-.004,dz=base.s.z*.5-hz*scale-.004
  p.x=clamp(p.x,base.p.x-dx,base.p.x+dx)
  p.z=clamp(p.z,base.p.z-dz,base.p.z+dz)
  for(const v of corners){
    v.x=p.x+v.x*scale
    v.z=p.z+v.z*scale
    v.y*=scale
  }
  let ceiling=crest.p.y+crest.s.y*.5-hy
  for(let i=1;i<steps.length;i++){
    const lower=steps[i-1],top=lower.p.y+lower.s.y*.5
    if(ceiling+hy<=top)break
    const t=steps[i],w=t.s.x*.5,d=t.s.z*.5
    if(Math.abs(p.x-t.p.x)+hx*scale<=w&&Math.abs(p.z-t.p.z)+hz*scale<=d)continue
    const l=t.p.x-w,r=t.p.x+w,b=t.p.z-d,f=t.p.z+d
    for(let k=0;k<8;k++){
      const v=corners[k]
      if(v.y+ceiling<=top)continue
      if(v.x<=l||v.x>=r||v.z<=b||v.z>=f){
        ceiling=top-v.y
        continue
      }
      for(let bit=1;bit<=4;bit*=2){
        const u=corners[k^bit]
        if(u.y>=v.y)continue
        let fraction=1
        if(u.x<l||u.x>r)fraction=((u.x<l?l:r)-v.x)/(u.x-v.x)
        if(u.z<b||u.z>f)fraction=Math.min(fraction,((u.z<b?b:f)-v.z)/(u.z-v.z))
        if(fraction<1)ceiling=Math.min(ceiling,top-v.y+(v.y-u.y)*fraction)
      }
    }
  }
  p.y=Math.min(p.y,ceiling+Math.min(clearance,hy*1.9))
}

// Lay some of the long slabs across a shoulder instead of balancing
// their midpoint at a corner where the opposite end would be buried.
function shoulder(slab,steps){
  const {p,s}=slab,base=steps[0],crest=steps.at(-1)
  const x=Math.abs(p.x-base.p.x)-base.s.x*.5
  const z=Math.abs(p.z-base.p.z)-base.s.z*.5
  const out=x>z?'x':'z',across=x>z?'z':'x'
  const side=Math.sign(p[out]-base.p[out])||1
  const tip=crest.p[out]+side*crest.s[out]*.5
  const toe=base.p[out]+side*base.s[out]*.5
  const rise=crest.p.y+crest.s.y*.5-base.p.y-base.s.y*.5
  const offset=Math.max(0,(crest.s[across]-s.x)*.5)
  p[across]=clamp(p[across],crest.p[across]-offset,crest.p[across]+offset)
  const fraction=.5+slab.q.x*.28
  p[out]=tip+(toe-tip)*fraction
  p.y=crest.p.y+crest.s.y*.5-rise*fraction+.17
  const slope=Math.atan2(rise,Math.abs(tip-toe))*side
  slab.q=rot(slope,(x>z?Math.PI*.5:0)+slab.q.y*.074,slab.q.z*.047)
}

// What a model consists of: for each kind of fragment how many there are, and
// what puts the next one of them into `parts`. They are laid in this order,
// because all of them draw from the same dice.
function layers(ruin,level,parts){
  const {steps,p,s}=ruin
  const rng=seeded(ruin.seed+Math.imul(level+1,0x7f4a7c15))
  // The number of underlying steps changes as the heap builds. Keep
  // their random draws separate so surface pieces rise in place.
  const fill=seeded(ruin.seed^0x58ab00f)
  const range=(a,b)=>a+(b-a)*rng()
  const pick=list=>list[Math.floor(rng()*list.length)]
  const mix=ruin.materials||[ruin],mixed=mix.length>1
  const material=seeded(ruin.seed^0x2a959779)
  // Keep fragments from every source at each detail level, then allocate
  // the remainder by volume. Fresh material is concentrated at the rim.
  function coating(i,at){
    if(i<mix.length)return mix[i]
    if(!mixed)return mix[0]
    const rim=Math.max(Math.abs(at.x-p.x)/s.x,Math.abs(at.z-p.z)/s.z)
    if(rim>.34&&material()<.68)return ruin.latest
    let m=material()*ruin.volume
    for(const coat of mix)if((m-=coat.volume)<=0)return coat
    return mix.at(-1)
  }
  const area=clamp(s.x*s.z,12,ruin.heap?760:242)
  const rise=Math.min(1,s.y/1.45)
  const extent=Math.min(s.x,s.z)
  const amount=clamp(extent*.115,.54,1.14)
  // Neighbouring structural members retain some of the orientation of
  // their floor frame. The smaller loose material scatters in all directions.
  const bearing=seeded(ruin.seed^0x7341a1)()*Math.PI
  const axis=()=>bearing+Math.floor(rng()*4)*Math.PI*.5+range(-.34,.34)
  const put=(point,w,h,d,color,mat,q,shape='box')=>{
    const a=part(point.x,point.y,point.z,w,h,d,color,mat,q,shape)
    parts.push(a)
    return a
  }
  const local=(a,x,y,z)=>vec(x,y,z).applyQuaternion(a.q).add(a.p)
  const attach=(a,x,y,z,w,h,d,c,mat=M.METAL,q=ID,shape='box')=>
    put(local(a,x,y,z),w,h,d,c,mat,a.q.clone().multiply(q),shape)
  const height=(x,z)=>{
    for(let i=steps.length-1;i>=0;i--){
      const t=steps[i]
      if(Math.abs(x-t.p.x)<=t.s.x*.5 && Math.abs(z-t.p.z)<=t.s.z*.5)return t.p.y+t.s.y*.5
    }
    return p.y
  }
  // Estimate the local slope at the scale of the fragment. The pitch of a
  // broad floor plate follows several risers, while a brick rests on one.
  function seat(u,v,radius){
    const x=p.x+s.x*u,z=p.z+s.z*v
    const l=height(x-radius,z),r=height(x+radius,z)
    const b=height(x,z-radius),f=height(x,z+radius)
    const y=height(x,z)*.56+(l+r+b+f)*.11
    const n=vec(l-r,2*radius,b-f).normalize()
    return {p:vec(x,y,z),q:quat().setFromUnitVectors(UP,n)}
  }
  function scatter(width=.9){
    return seat((rng()-.5)*width,(rng()-.5)*width,.85)
  }

  if(level===2){
    // Occlude the ground between fragments. Broad, overlapping faceted
    // masses create a continuous silhouette even at the cheapest LOD.
    const bottom=steps[0]
    if(ruin.elevated){
      for(const t of steps)put(t.p,t.s.x,t.s.y,t.s.z,0x756961,M.WALL,ID)
    }else put(bottom.p,s.x*.96,Math.max(.09,bottom.s.y*.73),s.z*.96,0x4b4541,M.WALL,ID)
    for(let i=0;i<steps.length;i+=Math.ceil(steps.length/3)){
      const t=steps[i],top=steps[Math.min(steps.length-1,i+Math.ceil(steps.length/3)-1)]
      const start=t.p.y-t.s.y*.5, end=top.p.y+top.s.y*.5
      put(vec(t.p.x,(start+end)*.5-.11,t.p.z),t.s.x*1.14,end-start+.24,t.s.z*1.14,
        char[Math.floor(fill()*char.length)],M.WALL,rot(0,(fill()-.5)*.32),'rock')
    }
    return [[9,i=>{
      const u=(i%3-1)*.29+range(-.04,.04),v=(Math.floor(i/3)-1)*.29+range(-.04,.04)
      const a=seat(u,v,extent*.2)
      a.p.y-=.14
      const coat=coating(i,a.p),sample=mixed&&i<mix.length
      const red=coat.residential&&(sample||material()<.54)
      const glass=sample&&!red
      put(a.p,s.x*range(.39,.59),glass?.097:.42+rise*.31,s.z*range(.36,.52),
        glass||red?coat.color:pick(stone),red?M.BRICK:glass?M.GLASS:M.WALL,
        a.q.multiply(rot(range(-.1,.1),range(-.51,.51),range(-.08,.08))),'rock')
    }]]
  }

  if(level===1){
    // Fill each exposed ledge just below the fractured surface. Preserve
    // the collision height without drawing the sides of a stack of boxes.
    for(const t of steps){
      const tone=t.finish?.residential?brick:stone
      const tint=tone[Math.floor(fill()*tone.length)]
      if(ruin.elevated)put(t.p,t.s.x,t.s.y,t.s.z,tint,M.WALL,ID)
      else put(t.p,t.s.x*.91,t.s.y*1.05,t.s.z*.91,tint,M.WALL,rot(0,(fill()-.5)*.116))
    }
    const nx=Math.ceil(s.x/1.41),nz=Math.ceil(s.z/1.41)
    const rubble=k=>{
      const i=Math.floor(k/nz),j=k%nz
      const a=seat((i+range(.17,.83))/nx-.5,(j+range(.17,.83))/nz-.5,.69)
      const coat=coating(k,a.p),sample=mixed&&k<mix.length
      const red=rng()<(coat.residential?.48:.053)
      const brickFace=coat.residential&&(sample||red)
      const glass=!coat.residential&&(sample||mixed&&material()<.09)
      const panel=rng()<.36
      a.p.y-=range(.0,.06)
      const lump=put(a.p,range(1.45,2.35),panel?range(.23,.48):range(.38,.74),
        range(.86,1.9),pick(red?brick:stone),brickFace?M.BRICK:M.CONCRETE,
        a.q.multiply(rot(range(-.36,.36),panel?axis():rng()*TAU,range(-.25,.25))),
        panel?'box':rng()<.54?'rock':'glass')
      if(brickFace&&(sample||material()<.43))lump.color=coat.color
      if(glass){
        lump.s.y=.069
        lump.mat=M.GLASS
        lump.p.y+=.14
        lump.color=coat.color
        lump.shape='glass'
      }else if(panel)bedFragment(lump,ruin,.35)
    }
    // Large broken floor sections retain their lighter upper screed and
    // the sheared, granular edge where adjoining panels separated.
    const plate=i=>{
      const a=scatter(.79)
      a.p.y+=.18
      const width=range(2.4,4.7)*amount,depth=range(1.1,2.4)*amount
      const slab=put(a.p,width,range(.2,.34),depth,pick(stone),M.CONCRETE,
        a.q.multiply(rot(range(-.14,.18),axis(),range(-.12,.12))))
      if(i%3!==0)shoulder(slab,steps)
      bedFragment(slab,ruin,.31)
      const {x:w,z:d}=slab.s
      slab.plate=true
      attach(slab,-w*.06,slab.s.y*.5,.04,w*.83,.053,d*.94,0xaca59c,M.WALL)
      attach(slab,w*.13,0,-d*.45,w*.72,.41,.69,0x877b6b,M.WALL,rot(.12,.06,.03),'glass')
    }
    const beam=()=>{
      const a=scatter(.78)
      a.p.y+=.26
      const girder=put(a.p,range(2.83,5.9)*amount,.217,.117,pick(frame),M.METAL,
        a.q.multiply(rot(range(-.35,.35),axis(),range(-.17,.17))))
      bedFragment(girder,ruin,.27)
      girder.beam=true
    }
    return [[nx*nz,rubble],[Math.ceil(area/29),plate],[Math.ceil(area/36),beam]]
  }

  // Site-specific details are only generated when someone gets close.
  const broken=i=>{
    const a=parts[i]
    if(a.plate){
      const count=clamp(Math.round(a.s.x*.99),3,6)
      const bend=range(-.4,.4)
      for(let j=0;j<count;j++){
        const x=(j-(count-1)*.5)*Math.min(.31,a.s.x*.72/count)
        const base=local(a,x,0,-a.s.z*.39)
        const elbow=local(a,x+range(-.07,.07),.05,-a.s.z*.5-range(.23,.52))
        const end=elbow.clone().add(vec(bend+range(-.12,.12),range(-.12,.43),-range(.1,.45)).applyQuaternion(a.q))
        parts.push(link(base,elbow,.039,0x453731,M.METAL),link(elbow,end,.035,0x6b4937,M.METAL))
      }
    }else if(a.beam){
      for(const sign of [-1,1])attach(a,0,sign*.122,0,a.s.x,.046,.258,a.color)
      const root=local(a,a.s.x*.5,0,0),tip=local(a,a.s.x*.5+.56,-.24,.326)
      parts.push(link(root,tip,.131,0x453f3b,M.METAL,'box'))
    }
  }

  // Twisted window frames, fractured glazing and surviving mullions.
  const window=i=>{
    const a=scatter(.85), w=range(1.2,2.46), d=range(.89,1.72)
    a.p.y+=.15
    const rail=put(a.p,w,.095,.102,pick(frame),M.METAL,
      a.q.multiply(rot(range(.41,.98),axis(),range(-.3,.3))))
    for(const side of [-1,1]){
      const len=side===1?d:range(.43,.94)*d
      attach(rail,side*(w*.5-.045),0,-len*.5,.095,.09,len,rail.color,M.METAL,rot(0,side*.08))
    }
    attach(rail,w*.23,0,-d,w*.59,.086,.099,rail.color,M.METAL,rot(.16,.09))
    const coat=coating(i,a.p)
    attach(rail,w*.17,.01,-d*.31,w*.66,.075,d*.63,coat.residential?0x50626c:coat.color,
      M.GLASS,rot(.03,.24),'glass')
  }

  // A fringe of small, irregular fragments softens the transition from
  // the exposed aggregate to the pavement. Chips lie on the actual riser.
  const chip=i=>{
    let u=rng()-.5,v=rng()-.5
    const rim=rng()<.36
    if(rim){
      if(rng()<.5)u=Math.sign(u)*range(.44,.5+.74/s.x)
      else v=Math.sign(v)*range(.44,.5+.74/s.z)
    }
    const a=seat(u,v,.24)
    const coat=coating(i,a.p)
    const r=.1+rng()**1.5*(rim?.56:.91),red=rng()<(coat.residential?.49:.053), glass=!red&&rng()<.08
    const width=red?Math.min(.4,r):r*range(.61,1.61)
    const h=red?width*.32:glass?.045:r*range(.19,.62)
    a.p.y=height(a.p.x,a.p.z)+h*.33+(rim?0:Math.min(.055,r*.15))
    put(a.p,width,h,red?width*.54:r*range(.45,1.04),glass?coat.residential?0x526475:coat.color:pick(red?brick:rng()<.2?char:stone),
      glass?M.GLASS:red?M.BRICK:M.WALL,a.q.multiply(rot(range(-.43,.43),rng()*TAU,range(-.43,.43))),
      red&&rng()<.62?'box':rng()<.56?'glass':'rock')
  }
  // Fine, dust-coated scree along the silhouette, concentrated beside
  // the stepped edges. Do not scatter fragments into an empty street.
  const scree=i=>{
    const u=range(-.52,.52),v=range(.39,.5)
    const a=i%2?seat(u,i%4===1?-v:v,.49):seat(i%4===2?-v:v,u,.49)
    a.p.y=height(a.p.x,a.p.z)+.025
    put(a.p,range(.57,1.53),range(.26,.64),range(.52,1.15),pick(stone),M.WALL,
      a.q.multiply(rot(.22*rng(),rng()*TAU,.31*rng())),'rock')
  }
  return [[parts.length,broken],[Math.ceil(area/32),window],[Math.ceil(area*1.56),chip],[Math.ceil(1.95*(s.x+s.z)),scree]]
}
