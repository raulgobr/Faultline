import {vec,rot,part,ID,MAT as M,link} from './common.js'
import {coach} from './automotive-coach.js'
import {wheelParts} from './automotive-wheels.js'
import {tankerStyle} from './automotive-truck.js'
import {armyStyle,lorryStyle} from './automotive-lorry.js'

// Part lists for the road vehicles. A car is about thirty instances of large
// shared meshes: painted shell, black trim, cage, glass, lamps and wheels.
export const PAINT=[0xebe4da,0xbfbfc1,0x444955,0x41586e,0x873230,0xcacccd,0x1b2537,0x414446,0x282f2e,0x245572]
export const RUBBER=0x15181e,STEEL=0x9c9d9a,DARK=0x272f39
export const reverse=rot(0,Math.PI)
// Painted and numbered panels are filled in for each car.
export const paintSlot=-1,loadSlot=-2,plateSlot=36,taxiSlot=34
const LOADS=[0x9a5a34,0x36506b,0x744036,0x3a6865,0x80837e,0x9b9785,0x5f4335,0x43594a,0x87683a,0x4f5e6e]
const TRIM=0x14171b

// Close views of a moving car see the cabin at its physical depth behind
// the tinted glass. Reuse the same offscreen pass as occupied windows.
export function cabin(serial,style,driver){
  const {base,seat:{head,x:side,z:shift,dash,width}}=style
  const inside=[]
  const item=(x,y,z,w,h,d,c,shape='box',q=ID)=>inside.push(part(x,y-base,z+shift,w,h,d,c,0,q,shape))
  for(const x of [-side,side]){
    item(x,head-.267,.211,.471,.503,.133,0x2a2b31,'trim',rot(.107))
    item(x,head,.239,.278,.212,.118,0x343338,'trim')
    if(!style.cargo)item(x,head-.062,1.091,.258,.172,.12,0x303136,'trim')
  }
  item(0,head+.09,-.42,.251,.071,.043,0x171b23,'trim')
  item(0,dash,-.87,width,.134,.42,0x26282a)
  item(-side,dash+.004,-.51,.364,.36,.25,0x1b1b1d,'ring',rot(-.39))
  if(driver){
    const {skin,coat}=driver,start=inside.length
    item(-side,head-.49,-.082,.4,.6,.25,coat,'tee',reverse)
    for(const [shape,color] of [['face',skin],['hairCrop',0x302725],['features',0x2b211f]])
      item(-side,head,-.132,.168,.262,.21,color,shape,reverse)
    const limb=(from,to,w,c,shape,cap)=>{
      const a=link(to,from,w,c,0,shape)
      a.s.y+=cap*w
      inside.push(a)
      return a
    }
    for(const s of [-1,1]){
      const shoulder=vec(-side+s*.185,head-.25-base,shift-.086)
      const elbow=vec(-side+s*.235,head-.43-base,shift-.29)
      const hand=vec(-side+s*.156,dash+.087-base,shift-.5)
      limb(shoulder,elbow,.112,coat,'thigh',.706)
      const lower=limb(elbow,hand,.08,coat,'shin',.833)
      inside.push(part(hand.x,hand.y,hand.z-.05,.07,.18,.1,skin,0,lower.q.clone(),s<0?'handRight':'handLeft'))
    }
    for(let i=start;i<inside.length;i++)inside[i].rider=true
  }
  for(const a of inside){a.cabin=15000+serial;a.param=1}
  return inside
}

// Collects the panels of one style. The tables hold indices into the same
// ordered set, so every level of detail follows the actual damage.
export class StyleSheet{
  constructor(){
    this.pieces=[];this.trim=[];this.spokes=[];this.lights=[];this.steering=[]
    this.outline=[];this.road=[];this.upgrades=[]
  }
  // Seen at every distance. "far" replaces the shape beyond 40 m and "low"
  // beyond 80 m, where only parts marked road or outline are drawn.
  piece(a,{far,low,outline,road,...flags}={}){
    Object.assign(a,flags)
    if(low)a.low=low
    if(far){
      this.upgrades.push({item:a,near:a.shape,far})
      a.shape=far
    }
    if(outline)this.outline.push(a)
    if(outline||road)this.road.push(a)
    this.pieces.push(a)
    return a
  }
  detail(a,flags){
    this.trim.push(Object.assign(a,flags))
    return a
  }
  wheel(x,y,z,r,width,{steered=z<0,...look}={}){
    const {tyre,barrel,disc,mount}=wheelParts(x,y,z,r,width,look)
    this.piece(tyre,{far:'tyreFar',low:'rod',road:true,rolling:true,mount})
    this.piece(barrel,{far:'rimFar',rolling:true,mount})
    this.detail(disc,{rolling:true,spoke:true,thin:true})
    this.spokes.push({spoke:disc,angle:x*2+z})
    if(steered)this.steering.push({x,z,parts:[tyre,barrel,disc]})
    this.roll=r
  }
  finish(base,size,hulls,more){
    const full=[...this.pieces,...this.trim],index=a=>full.indexOf(a)
    for(const a of [...full,...(more.caster?[more.caster]:[])])a.p.y-=base
    for(const h of hulls)h.p.y-=base
    return {...more,base,roll:this.roll,s:vec(...size),hulls,pieces:this.pieces,trim:this.trim,
      outline:this.outline.map(index),road:this.road.map(index),lights:this.lights.map(index),
      steering:this.steering.map(({x,z,parts})=>({x,z,indices:parts.map(index),
        core:parts.filter(a=>this.pieces.includes(a)).map(index)})),
      spokes:this.spokes.map(({spoke,angle})=>({i:index(spoke),angle})),
      upgrades:this.upgrades.map(({item,near,far})=>({i:index(item),near,far}))}
  }
}
export const hull=(y,z,w,h,d,weight,x=0,flags)=>({p:vec(x,y,z),s:vec(w,h,d),q:ID,weight,...flags})

function carStyle(kind,model){
  const {name,spec,boxes,lamp,body}=coach(model),sheet=new StyleSheet()
  const taxi=kind==='cab'
  const mesh=(piece,color,mat)=>{
    const {p,s}=boxes[piece]
    return part(p[0],p[1],p[2],s[0],s[1],s[2],color,mat,ID,name+piece)
  }
  const levels=(piece,low)=>({far:name+piece+'Far',low:low&&name+piece+'Low'})
  // The floor and drivetrain close off the view through the wheel openings.
  const {length}=spec
  sheet.piece(part(0,spec.floor??.33,0,spec.keel??1.24,.26,length-1,0x15191c))
  sheet.piece(mesh('Shell',paintSlot,M.CAB),{...levels('Shell',true),outline:true,coachwork:true})
  sheet.piece(mesh('Cage',paintSlot,M.CAB),{...levels('Cage',true),outline:true,thin:true})
  sheet.piece(mesh('Glass',0x15232c,M.GLASS),{...levels('Glass',true),outline:true,cabin:true,glazed:true,param:2})
  sheet.piece(mesh('Black',TRIM,M.CAB),{...levels('Black'),coachwork:true,thin:true})
  sheet.piece(mesh('Lens',0x7a1015,M.CAB),{...levels('Lens'),coachwork:true,thin:true})
  for(const side of [-1,1])for(const [piece,color] of [['Head',0xfff3d9],['Stop',0xca2a19]]){
    const {p,s,yaw}=lamp[piece]
    const a=part(side*p[0],p[1],p[2],s[0],s[1],s[2],color,M.GLOW,rot(0,side*yaw),name+piece+(side>0?'R':'L'))
    sheet.piece(a,{low:'lamp',road:true})
    if(piece==='Stop')sheet.lights.push(a)
  }
  for(const h of spec.hubs)for(const side of [-1,1])sheet.wheel(side*spec.track,h.y,h.z,h.r,spec.tyre,{rim:spec.rim/2/h.r,...spec.wheel})
  sheet.detail(mesh('Seals',TRIM,M.PLAIN),{thin:true,frame:true})
  // Polished trim wears the paint material, because only that one can bend.
  sheet.detail(mesh('Bright',0xc9ccce,M.CAB),{coachwork:true,thin:true})
  sheet.detail(mesh('Bonnet',paintSlot,M.CAB),{loose:true,hood:true,thin:true,torn:name+'BonnetTorn'})
  const bumper=spec.bumpers?0x23262a:paintSlot
  sheet.detail(mesh('Nose',bumper,M.CAB),{loose:true,thin:true,torn:name+'NoseTorn'})
  sheet.detail(mesh('Tail',bumper,M.CAB),{loose:true,thin:true,torn:name+'TailTorn'})
  const sign=(x,y,z,w,h,slot,c,q=ID)=>sheet.detail(part(x,y,z,w,h,.006,c,M.SIGN,q,'box',slot))
  for(const [dir,a,y,sink] of [[-1,0,spec.plates[0],-.006],[1,body.skin.length,spec.plates[1],.012]]){
    const z=body.skin.on(a,y)[2]-dir*sink
    sheet.detail(part(0,y,z,.33,.155,.014,0xf0c478,0,ID,'trim'))
    sign(0,y-.004,z+dir*.0085,.29,.074,plateSlot,0x1d2631,dir===1?ID:reverse)
  }
  if(taxi)taxiKit(sheet,spec,body,sign)
  const {s,hulls,mass}=spec.physics
  return sheet.finish(s[1]/2,s,hulls.map(h=>hull(...h)),{mass,seat:spec.seat,cargo:spec.cargo,
    caster:Object.assign(mesh('Cast',0,M.CAB),{coachwork:true})})
}

function taxiKit(sheet,spec,body,sign){
  const z=.16,top=body.roof([body.house.find(['z',z])][0],0)[1]
  sheet.piece(part(0,top+.035,z,.78,.05,.24,0x202326,0,ID,'trim'))
  sheet.piece(part(0,top+.135,z,.74,.15,.2,0xffc34a,M.GLOW,ID,'trim'),{outline:true})
  for(const dir of [-1,1]){
    sign(0,top+.134,z+dir*.103,.52,.12,taxiSlot,0x161b1f,dir>0?ID:reverse)
    sheet.detail(part(dir*.902,.75,.12,.02,.085,1.9,0x1b1916,M.STRIPE))
    sign(dir*.914,.6,-.27,.56,.13,taxiSlot,0x161b1f,rot(0,dir*Math.PI/2))
  }
}

export const models={car:'saloon',cab:'saloon',suv:'suv',hatch:'hatch',van:'van'}
// What the rest of the traffic drives, once cabs, SUVs and tankers are dealt.
export const commuter=n=>n%7===1?'van':n%4===2?'hatch':'car'
const styles=new Map()
// Long and heavy ones: they need more road for a turn and to stop.
const trucks={tanker:tankerStyle,lorry:lorryStyle,armytruck:armyStyle}
export const isTruck=({kind})=>kind==='tanker'||kind==='lorry'||kind==='armytruck'
export function styleOf(kind){
  let style=styles.get(kind)
  if(!style)styles.set(kind,style=trucks[kind]?.()??carStyle(kind,models[kind]||'saloon'))
  return style
}
export function panel(a,paint,serial){
  const piece={...a,p:a.p.clone(),s:a.s.clone()}
  if(a.color===paintSlot)piece.color=paint
  else if(a.color===loadSlot)piece.color=LOADS[serial%LOADS.length]
  if(a.cabin)piece.cabin=15000+serial
  if(a.mat===M.SIGN&&a.param===plateSlot)piece.param+=serial%12
  return piece
}
