// Sky, smoke, dust, sparks and glass for the canvas fallback. These are
// painted with the 2D context, tested against the depth of the solid city.
import { vec, TAU, cssColor } from './common.js'
import {CLEARED} from '../render/visor.js'
import { near } from './software-solids.js'

const temp=vec()

// Smoke and dust, and light on top. The vision mask leaves a hint of dust.
export function drawSprites(renderer,ctx,fx,view){
  const air=1-CLEARED*(view.mask??0)
  const sprite=(p,s,q,color,mat,spin,alpha,name)=>renderer.imageAt(ctx,p,s,q,color,mat,spin,mat===40?alpha*air:alpha,name)
  ctx.save()
  renderer.instances(fx.alpha,sprite)
  ctx.globalCompositeOperation='lighter'
  renderer.instances(fx.glow,sprite)
  ctx.restore()
}
// The two dark looks. A veil over the finished picture of the city takes the
// place of the light that this renderer does not calculate. Flames, tracers
// and lamps are painted on top and shine all the more.
const DARK={night:{veil:'#070b1cb8',sky:'#04071aeb',weapon:'#070b1c70'},storm:{veil:'#0d141c7a',sky:'#1b242ddb',weapon:'#0d141c4d'}}
const channels=hex=>[1,3,5,7].map(i=>parseInt(hex.slice(i,i+2),16))
// Between two looks the veil lies between theirs. By day there is none, so it only gets thinner.
function veilOf(a,b,share){
  const from=channels(a??b),to=channels(b??a)
  if(!a)from[3]=0
  if(!b)to[3]=0
  return '#'+from.map((v,i)=>Math.round(v+(to[i]-v)*share).toString(16).padStart(2,'0')).join('')
}
export function darkFor(view){
  const {light}=view??{}
  if(!light)return DARK[view?.look]??null
  const a=DARK[light.from.id],b=DARK[light.to.id]
  return a||b?Object.fromEntries(['veil','sky','weapon'].map(k=>[k,veilOf(a?.[k],b?.[k],light.share)])):null
}
// Colours only what has been painted into this canvas so far.
export function veil(c,color,w,h){
  c.globalCompositeOperation='source-atop'
  c.fillStyle=color
  c.fillRect(0,0,w,h)
  c.globalCompositeOperation='source-over'
}
export function drawSky(renderer,c){
  const sky=renderer.images.sky,d=renderer.forward
  const turn=Math.atan2(d.x,-d.z)/TAU+.466
  const width=renderer.f*TAU,height=width*.5
  const x=renderer.w*.5-((turn+1)%1)*width,y=renderer.h*.5+renderer.f*Math.asin(d.y)-height*.543
  c.fillStyle=d.y>0?'#184675':'#33708f'
  c.fillRect(0,0,renderer.w,renderer.h)
  for(let i=-1;i<=1;i++){
    const left=x+width*i
    if(left<renderer.w&&left+width>0)c.drawImage(sky,left,y,width+1,height)
  }
  const horizon=y+height*.543
  c.fillStyle='#607f946e'
  c.fillRect(0,Math.max(0,horizon),renderer.w,renderer.h)
  const dark=darkFor(renderer.view)
  if(dark)veil(c,dark.sky,renderer.w,renderer.h)
}
export function drawImageAt(renderer,c,p,s,q,color,mat,spin,alpha,name){
  if(alpha<=.005)return
  c.globalAlpha=Math.min(1,alpha)
  if(name==='rod'){
    const delta=vec(0,s.y*.5,0).applyQuaternion(q)
    const a=renderer.project(temp.subVectors(p,renderer.eye).sub(delta),vec())
    const b=renderer.project(temp.subVectors(p,renderer.eye).add(delta),vec())
    if(a.z<near||b.z<near)return
    c.strokeStyle=cssColor(color)
    c.lineWidth=Math.max(.85,s.x*renderer.f/Math.sqrt(a.z*b.z))
    c.beginPath()
    c.moveTo(renderer.w*.5+renderer.f*a.x/a.z,renderer.h*.5+renderer.f*a.y/a.z)
    c.lineTo(renderer.w*.5+renderer.f*b.x/b.z,renderer.h*.5+renderer.f*b.y/b.z)
    c.stroke()
    return
  }
  const v=renderer.project(temp.subVectors(p,renderer.eye),renderer.center)
  if(v.z<near || !renderer.visible(v,s.x*.5))return
  const x=renderer.w*.5+renderer.f*v.x/v.z,y=renderer.h*.5+renderer.f*v.y/v.z,r=s.x*.5*renderer.f/v.z
  if(r<.34 || r>renderer.w*3)return
  if(mat===40&&r>12){
    // Avoid toggling an entire plume when its centre crosses a building.
    // Sample projected coverage against the existing city depth buffer.
    const z=1/Math.max(near,v.z-s.x*.22)
    let total=0,clear=0
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const u=Math.floor(x+i*r*.46),t=Math.floor(y+j*r*.46*s.y/s.x)
      if(u<0||u>=renderer.w||t<0||t>=renderer.h)continue
      total++
      if(renderer.depth[t*renderer.w+u]<=z)clear++
    }
    if(total&&!clear)return
    if(total)c.globalAlpha*=clear/total
  }else if(x>=0&&x<renderer.w&&y>=0&&y<renderer.h&&renderer.depth[(y|0)*renderer.w+(x|0)]>1/Math.max(near,v.z-s.x*.46))return
  const hex=cssColor(color)
  if(mat===37&&name!=='billboard'){
    // Fractured glazing has an orientation, unlike its separate glint.
    // Project both pane axes so the visible sliver narrows as it spins.
    temp.set(1,0,0).applyQuaternion(q)
    const ax=temp.dot(renderer.right)*r,ay=-temp.dot(renderer.up)*r
    temp.set(0,1,0).applyQuaternion(q)
    const bx=temp.dot(renderer.right)*r*s.y/s.x,by=-temp.dot(renderer.up)*r*s.y/s.x
    c.fillStyle=hex
    c.beginPath()
    c.moveTo(x-ax-.63*bx,y-ay-.63*by)
    c.lineTo(x+.72*ax-bx,y+.72*ay-by)
    c.lineTo(x+ax+.34*bx,y+ay+.34*by)
    c.lineTo(x-.46*ax+bx,y-.46*ay+by)
    c.fill()
    return
  }
  if(mat===40 || mat===41){
    c.save();c.translate(x,y);c.rotate(spin)
    const h=r*s.y/s.x
    c.drawImage(mat===41?renderer.fire:q.z<0?renderer.dust:renderer.smoke,-r,-h,r*2,h*2);c.restore()
    return
  }
  if(mat===45){
    c.strokeStyle=hex;c.lineWidth=Math.max(1,r*.014)
    c.beginPath();c.arc(x,y,r*.89,0,TAU);c.stroke()
    return
  }
  if(mat===46){
    c.save();c.translate(x,y);c.rotate(spin);c.scale(1,s.y/s.x)
    const flare=c.createRadialGradient(0,0,0,0,0,r)
    flare.addColorStop(0,'#ffffea');flare.addColorStop(.21,hex+'a0');flare.addColorStop(1,hex+'00')
    c.fillStyle=flare;c.fillRect(-r,-r,r*2,r*2);c.restore()
    return
  }
  const gradient=c.createRadialGradient(x,y,0,x,y,r)
  if(mat===44){
    gradient.addColorStop(0,'#000')
    gradient.addColorStop(.31,'#040012')
    gradient.addColorStop(.38,'#f5cbff')
    gradient.addColorStop(.47,'#ad56ffbb')
  }else{
    gradient.addColorStop(0,mat===43?'#fff':hex)
    gradient.addColorStop(.26,hex+'8e')
  }
  gradient.addColorStop(1,hex+'00')
  c.fillStyle=gradient;c.fillRect(x-r,y-r,r*2,r*2)
}
