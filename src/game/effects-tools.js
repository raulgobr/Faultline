import {clamp,vec} from './common.js'
import {GLOW,SMOKE} from './effects-kinds.js'
import {hue} from './effects-lights.js'
import {SLOT} from './cutter.js'

// What one sees of the arc cutter and of the grip of a gravity well. The beam starts out
// red and turns white as the device gets hot, stutters when there is little left of it,
// and dies. After that the muzzle glows and steams until it is cold. Tools that rest cost
// nothing here.
const FLASH=.13               // seconds that one sees a sweep along a row of columns
const WISPS=4,STEAM=0xc9ccc9
const at=vec()

// A colour between two others.
const between=(a,b,t,bit)=>Math.round((a>>bit&255)*(1-t)+(b>>bit&255)*t)<<bit
const blend=(a,b,t)=>between(a,b,t,16)|between(a,b,t,8)|between(a,b,t,0)

export function drawRay(fx,arena,muzzle){
  const {glow}=fx,{beam:end,cutterHeat:heat=0,time=0}=arena,tired=clamp(heat*5-4,0,1)
  const beat=1-.6*tired*Math.max(0,Math.sin(time*97)*Math.sin(time*41))
  fx.beam(glow,muzzle,end,(.028+.016*heat)*beat,0xffede5,beat,31,3)
  fx.beam(glow,muzzle,end,.082+.05*heat,blend(0xff390c,0xffb04a,heat),.41*beat)
  fx.beam(glow,muzzle,end,.17+.12*heat,blend(0xff290a,0xff8a24,heat),.087*beat)
  if(arena.beamFree)return
  fx.billboard(glow,end,fx.software?4.2:1.1,0xff4a14,GLOW,.83*beat,0,1,0,0,5)
  // The street beside it does not flicker along.
  fx.lit.add(end,34,hue.RED,18)
}
// What the beam leaves behind: a bright line along the columns of a sweep, and the hot muzzle.
export function drawEmbers(fx,arena,player,muzzle){
  const row=arena.cutterRow
  if(arena.cutterHot&&player.weapon===SLOT&&!player.craft)smoulder(fx,arena,muzzle)
  if(!row||arena.time-row.at>FLASH)return
  const left=1-(arena.time-row.at)/FLASH
  fx.beam(fx.glow,row.a,row.b,.03+.05*left,0xffe3c4,left,31,3)
  fx.beam(fx.glow,row.a,row.b,.34*left,0xff5a1e,.4*left)
}
function smoulder(fx,{time,cutterHeat:heat},muzzle){
  fx.billboard(fx.glow,muzzle,(fx.software?.5:.2)+.16*heat,0xff5a1e,GLOW,.5*heat)
  for(let i=0;i<WISPS;i++){
    const age=time*1.15+i/WISPS,t=age%1,seed=(Math.floor(age)*.37+i*.21)%1
    at.copy(muzzle)
    at.x+=(seed-.5)*.24*t
    at.y+=.03+.44*t
    at.z+=(seed*7%1-.5)*.24*t
    fx.billboard(fx.alpha,at,.09+.36*t,STEAM,SMOKE,.42*heat*(1-t)*Math.min(1,t*6),seed*6.28,1,t,seed)
  }
}

// A thin arc from the well to each of the police that it has caught, see well-units.js.
export function drawGrip(fx,{p,caught,age}){
  for(const u of caught.keys()){
    if(!(u.hp>0)||!u.body)continue
    const beat=.5+.5*Math.sin(age*31+u.p.x)
    fx.beam(fx.glow,p,u.p,.05,0xd9bcff,.3+.45*beat)
    fx.beam(fx.glow,p,u.p,.24,0x8a4dff,.1+.12*beat)
  }
}
