import {vec,part,rot,ID,TAU,MAT as M} from '../common.js'
import {piece} from './pier-shapes.js'

// Furniture of the amusement park: stalls, strings of bulbs, benches, fences.
// Each is one loose prop with its real weight, so that a car, a blast or the big
// wheel takes it along. Everything stands on y=0 and faces +Z.
export const CORAL=0xd0604c,SUN=0xdfa83f,TEAL=0x46958f,CREAM=0xeadfc4,SKY=0x5381ad,ROSE=0xd4919c,MINT=0x9dc2ad
export const PAINTS=[CORAL,SUN,TEAL,SKY,ROSE,MINT]
export const BULB=0xffcf7e,STEEL=0x37464c,WOOD=0xa9825a,WHITE=0xf0ebdf
export const cosmetic=a=>Object.assign(a,{cosmetic:true})
export const facing=q=>typeof q==='number'?rot(0,q):q
// A wall that a structure or a prop is solid with, as a plain box.
export const hull=(x,y,z,w,h,d,q=ID)=>({p:vec(x,y,z),s:vec(w,h,d),q})

// Stripes of an awning or a tent, along x.
export function stripes(w,d,y,z,a,b,pitch,n=Math.max(4,Math.round(w/.55)),thick=.07){
  const q=rot(pitch),list=[]
  for(let i=0;i<n;i++)list.push(part((i-(n-1)/2)*w/n,y,z,w/n+.004,thick,d,i%2?a:b,M.PLAIN,q))
  return list
}
export function bulbRow(w,y,z,step=.42,size=.1){
  const n=Math.max(2,Math.round(w/step)),list=[]
  for(let i=0;i<=n;i++)list.push(cosmetic(part((i/n-.5)*w,y,z,size,size,size,BULB,M.GLOW,ID,'ball')))
  return list
}

export function bench(kit,x,z,yaw=0,color=TEAL){
  const parts=[],detail=[]
  for(const s of [-1,1]){
    parts.push(part(s*.86,.23,0,.09,.46,.52,STEEL,M.METAL),part(s*.86,.66,-.27,.09,.52,.08,STEEL,M.METAL,rot(-.16)))
    detail.push(part(s*.86,.66,.02,.08,.06,.5,STEEL,M.METAL))
  }
  for(let i=0;i<3;i++)parts.push(part(0,.47,(i-1)*.17,2.1,.05,.14,color,M.WOOD))
  for(let i=0;i<2;i++)parts.push(part(0,.68+i*.2,-.26-i*.03,2.1,.14,.05,color,M.WOOD,rot(-.16)))
  kit.prop('bench',x,z,vec(2.1,.94,.66),parts,rot(0,yaw),detail).mass=.05
}
export function bin(kit,x,z,color=TEAL){
  kit.prop('bin',x,z,vec(.56,1.02,.56),[part(0,.45,0,.54,.9,.54,color,M.METAL,ID,'drum'),part(0,.93,0,.6,.1,.6,STEEL,M.METAL,ID,'drum'),
    part(0,.99,0,.34,.05,.34,0x15191b,M.PLAIN,ID,'drum')]).mass=.04
}

// Two posts with a sagging string between them. Bulbs, pennants or both.
export function garland(kit,x0,z0,x1,z1,{h=4.6,flags=false,colors=[CORAL,SUN],floor=.22}={}){
  const long=Math.hypot(x1-x0,z1-z0),yaw=Math.atan2(-(z1-z0),x1-x0),dip=Math.min(1.5,long*.09)/.1
  const parts=[],detail=[]
  for(const s of [-1,1])parts.push(part(s*long*.5,h*.5,0,.11,h,.11,CREAM,M.METAL,ID,'rod'),
    part(s*long*.5,.24,0,.34,.48,.34,STEEL,M.CONCRETE,ID,'drum'),part(s*long*.5,h+.08,0,.2,.2,.2,SUN,M.METAL,ID,'ball'))
  const at=vec(0,h-.06,0)
  parts.push(piece('wire',0x2c3033,M.PLAIN,{at,sx:long,sy:dip,sz:9}))
  if(flags)detail.push(piece('pennantsA',colors[0],M.PLAIN,{at,sx:long,sy:dip*.62,sz:1}),piece('pennantsB',colors[1],M.PLAIN,{at,sx:long,sy:dip*.62,sz:1}))
  // The bulbs of a long string are not longer than those of a short one.
  else for(let i=0,n=Math.max(1,Math.round(long/9));i<n;i++){
    const t=(i+.5)/n,mid=vec((t-.5)*long,h-.13-.4*dip*t*(1-t),0),slope=Math.atan(.4*dip*(2*t-1)/long)
    detail.push(piece('bulbs',BULB,M.GLOW,{at:mid,q:rot(0,0,slope),sx:long/n,sy:9.5,sz:9.5}))
  }
  const o=kit.prop('lantern',(x0+x1)/2,(z0+z1)/2,vec(long,h,.3),parts,rot(0,yaw),detail,floor)
  o.mass=.16
  o.hulls=[-1,1].map(s=>part(s*long*.5,0,0,.16,h,.16,0))
  return o
}
// Strings along a path from post to post.
export function strings(kit,points,options){
  for(let i=1;i<points.length;i++)garland(kit,...points[i-1],...points[i],{...options,flags:options?.mix?i%2===0:options?.flags})
}

// Open stall with a counter, a striped awning and its name in lights.
export function stall(kit,x,z,yaw,text,color,{w=3.4,d=2.5,floor=.22,second=CREAM,goods=SUN}={}){
  const h=2.72,parts=[
    part(0,.52,d*.5-.1,w,1.04,.14,color,M.WOOD),part(0,1.07,d*.5-.06,w+.1,.08,.5,WOOD,M.WOOD),
    part(0,1.36,-d*.5+.05,w,2.72,.1,second,M.WOOD),part(0,.09,0,w,.12,d,WOOD,M.WOOD),part(0,h+.05,-.1,w+.1,.1,d+.1,color,M.PLAIN),
    part(0,h+.5,d*.5-.02,w*.96,.72,.12,color,M.PLAIN),kit.sign(text,0,h+.5,d*.5+.05,Math.min(w*.86,.34*text.length),.42,WHITE),
    ...stripes(w+.3,1.35,h-.12,d*.5+.5,color,second,.42)]
  const detail=[...bulbRow(w*.94,h+.92,d*.5+.02,.36),...bulbRow(w*.94,h+.1,d*.5+.05,.36)]
  for(const s of [-1,1]){
    parts.push(part(s*(w*.5-.05),1.36,0,.1,2.72,d,second,M.WOOD))
    detail.push(part(s*w*.27,1.34,d*.5-.05,.5,.46,.34,goods,M.PLAIN),part(s*w*.27,1.62,d*.5-.05,.54,.08,.38,WHITE,M.PLAIN))
  }
  detail.push(part(0,1.9,-d*.5+.13,w*.8,.05,.26,WOOD,M.WOOD))
  for(let i=0;i<5;i++)detail.push(part((i-2)*w*.16,2.05,-d*.5+.16,.22,.26,.2,PAINTS[i],M.PLAIN,ID,'drum'))
  const o=kit.prop('stall',x,z,vec(w,3.6,d),parts,facing(yaw),detail,floor)
  o.mass=.85
  o.hulls=[part(0,-1.27,d*.5-.1,w,1.06,.3,0),part(0,-.44,-d*.5+.05,w,2.72,.12,0),part(0,.98,0,w,.14,d,0),
    ...[-1,1].map(s=>part(s*(w*.5-.05),-.44,0,.12,2.72,d,0))]
  return o
}
// A hut to stand in, for tickets or for changing at the beach.
export function hut(kit,x,z,yaw,color,{text=null,w=2.1,h=2.35,d=2,floor=.22}={}){
  const parts=[part(0,h*.5,0,w,h,d,color,M.WOOD),part(0,h*.44,d*.5+.02,w*.4,h*.82,.06,WHITE,M.WOOD)]
  for(const s of [-1,1])parts.push(part(s*w*.27,h+.27,0,w*.68,.09,d+.4,WHITE,M.WOOD,rot(0,0,-s*.68)))
  for(let i=0;i<4;i++)parts.push(part(0,h+.05+i*.15,0,w*(.94-i*.25),.16,d*.98,color,M.WOOD))
  if(text)parts.push(part(0,h*.72,d*.5+.06,w*.84,.52,.07,SUN,M.PLAIN),kit.sign(text,0,h*.72,d*.5+.1,w*.72,.3,0x3b2b24),
    part(0,h*.42,d*.5+.05,w*.5,.42,.05,0x1c2428,M.GLASS))
  const detail=text?bulbRow(w*.8,h*.72+.32,d*.5+.1,.3,.09):[part(w*.13,h*.42,d*.5+.07,.05,.05,.05,SUN,M.METAL,ID,'ball')]
  const o=kit.prop('hut',x,z,vec(w,h+.7,d),parts,facing(yaw),detail,floor)
  o.mass=.55
  return o
}
// White pickets in lengths of up to twelve metres.
export function fence(kit,x0,z0,x1,z1,{h=1.05,color=WHITE,most=12}={}){
  const long=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.round(long/most)),w=long/n-.15,yaw=Math.atan2(-(z1-z0),x1-x0)
  for(let i=0;i<n;i++){
    const t=(i+.5)/n,parts=[part(0,h*.32,0,w,.08,.05,color,M.WOOD),part(0,h*.78,0,w,.08,.05,color,M.WOOD)],detail=[]
    for(let k=0,m=Math.round(w/3);k<=m;k++)parts.push(part((k/m-.5)*w,h*.52,0,.11,h*1.04,.11,color,M.WOOD))
    for(let k=0,m=Math.round(w/.32);k<m;k++)detail.push(part(((k+.5)/m-.5)*w,h*.5,.04,.09,h*.94,.03,color,M.WOOD))
    kit.prop('fence',x0+(x1-x0)*t,z0+(z1-z0)*t,vec(w,h*1.04,.12),parts,rot(0,yaw),detail).mass=.09
  }
}
export function flagpole(kit,x,z,color,{h=9,floor=.22}={}){
  const parts=[part(0,h*.5,0,.12,h,.12,WHITE,M.METAL,ID,'rod'),part(0,h+.09,0,.24,.24,.24,SUN,M.METAL,ID,'ball'),part(0,.2,0,.5,.4,.5,STEEL,M.CONCRETE,ID,'drum')]
  for(let i=0;i<5;i++)parts.push(part(.32+i*.44,h-.62+Math.sin(i*1.3)*.05,Math.sin(i*1.25+x)*.11,.46,1-.07*i,.03,i%2?color:WHITE,M.PLAIN,rot(0,Math.cos(i*1.25+x)*-.28)))
  const o=kit.prop('flag',x,z,vec(.3,h,.3),parts,ID,null,floor)
  o.mass=.12
}
export function parasol(kit,x,z,color,{floor=.3,r=1.35}={}){
  const parts=[part(0,1.1,0,.06,2.3,.06,WHITE,M.METAL,ID,'rod')]
  for(let i=0;i<8;i++){
    const a=(i+.5)/8*TAU
    parts.push(part(Math.sin(a)*r*.5,2.18,Math.cos(a)*r*.5,r*.78,.05,r*1.04,i%2?color:WHITE,M.PLAIN,rot(.32,a)))
  }
  kit.prop('parasol',x,z,vec(.3,2.4,.3),parts,rot(.06*((x*7|0)%3-1),x),null,floor).mass=.012
}
export function deckchair(kit,x,z,yaw,color,floor=.3){
  const parts=[part(0,.36,.12,.58,.04,.72,color,M.PLAIN,rot(.16)),part(0,.68,-.46,.58,.04,.86,color,M.PLAIN,rot(.92))]
  for(const s of [-1,1])parts.push(part(s*.31,.4,-.1,.04,.05,1.25,WOOD,M.WOOD,rot(.55)),part(s*.31,.26,.06,.04,.05,1.02,WOOD,M.WOOD,rot(-.5)))
  kit.prop('deckchair',x,z,vec(.66,.95,1.1),parts,rot(0,yaw),null,floor).mass=.008
}
// A gate of two towers and a beam with a name on both sides.
export function arch(kit,x,z,yaw,text,{w=13,h=8.4,color=CORAL,second=SUN,name=text,size=null}={}){
  const lattice=s=>{
    const parts=[part(s*w*.5,.35,0,1.9,.7,1.9,CREAM,M.CONCRETE)]
    for(let i=0;i<4;i++)parts.push(part(s*w*.5,.7+(i+.5)*(h-.7)/4,0,1.25,(h-.7)/4-.06,1.25,i%2?second:color,M.PLAIN))
    for(let i=0;i<5;i++)for(const f of [-1,1])parts.push(cosmetic(part(s*w*.5,1.1+i*(h-1.4)/4.6,f*.67,.17,.17,.17,BULB,M.GLOW,ID,'ball')))
    return parts
  }
  const letters=size??Math.min(w*.8,.72*text.length),beam=[part(0,h+.75,0,w+2.2,1.75,.62,color,M.PLAIN),part(0,h+1.72,0,w+2.5,.16,.8,CREAM,M.PLAIN),
    part(0,h-.18,0,w+2.5,.16,.8,CREAM,M.PLAIN)]
  for(const f of [-1,1]){
    beam.push(kit.sign(text,0,h+.78,f*.33,letters,1.05,WHITE,rot(0,f>0?0:Math.PI)))
    for(let i=0,n=Math.round(w/.8);i<=n;i++)for(const y of [h-.18,h+1.72])beam.push(cosmetic(part((i/n-.5)*(w+2),y,f*.43,.15,.15,.15,BULB,M.GLOW,ID,'ball')))
  }
  for(const s of [-1,1])beam.push(part(s*w*.5,h+2.4,0,1.5,1.3,1.5,second,M.PLAIN,ID,'cone'),part(s*w*.5,h+3.3,0,.07,1.2,.07,WHITE,M.METAL,ID,'rod'),
    part(s*w*.5+.42,h+3.6,0,.8,.45,.03,color,M.PLAIN))
  return kit.structure({name,category:'structure',x,z,yaw,members:[
    {id:'left',parts:lattice(-1),mass:3.2,on:[]},{id:'right',parts:lattice(1),mass:3.2,on:[]},
    {id:'beam',parts:beam,mass:2.6,on:['left','right'],needs:2,hulls:[hull(0,h+.77,0,w+2.2,2,.7)]}]})
}
