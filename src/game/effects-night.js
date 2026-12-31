import {BEAM} from './helicopter-shapes.js'
import {vec,quat} from './common.js'
import {lighting} from './looks.js'
import {displayed} from './motion.js'
import {hue} from './effects-lights.js'
import {billboard} from './effects-draw.js'
import {GLOW,CORE} from './effects-kinds.js'
import {carries,drawSearchlight,stepSearchlight} from './searchlights.js'

// Lights that things carry through the dark: searchlights of the helicopters,
// head lamps of the nearest vehicles, position lights of aircraft, and the
// lamp of the craft that the player flies or steers. By day none of this runs.
const HEADLAMPS=5,NEAR=62
const FRONT=vec(),DIPPED=vec(0,-.085,-1).normalize()
const p0=vec(),way=vec(),place=vec(),turn=quat()
const nearest=Array.from({length:HEADLAMPS},()=>({o:null,d:0}))
// Red on the left, green on the right, a white flash at the tail.
const POSITIONS=[[vec(-3.17,-.5,-.42),0xff2a1c],[vec(3.17,-.5,-.42),0x35ff8a]],TAIL=vec(0,2.82,8.94)
export const darkness=look=>{const {night,storm}=lighting(look);return Math.max(night,storm*.6)}

function step(fx,dt,arena){
  const r=arena.response
  if(!r||!(darkness(arena.look??fx.look)>0))return
  for(const u of r.units)if(carries(u))stepSearchlight(u,r,arena,dt)
}
function draw(fx,arena,view){
  fx.look=view.look
  const dark=darkness(view.look),r=arena.response
  if(!dark)return
  for(const u of r?.units??[])if(carries(u)){
    drawSearchlight(fx,u,view,dark)
    drawPositions(fx,u,view,arena.time)
  }
  drawCraft(fx,r?.player,arena,view,dark)
  headlamps(fx,arena,view,dark)
}
function drawPositions(fx,u,view,time){
  const {p,q}=displayed(u,view),far=p0.copy(p).distanceTo(view.eye),size=Math.max(.42,far*.0046)
  for(const [at,color] of POSITIONS)billboard(fx.glow,place.copy(at).applyQuaternion(q).add(p),size,color,CORE,.62)
  if((time*1.1+(u.band??0))%1<.09)billboard(fx.glow,place.copy(TAIL).applyQuaternion(q).add(p),size*1.9,0xf4f8ff,CORE,.95)
}

// The craft of the player shines where he looks. A car has its head lamps.
const CRAFT={helicopter:{nose:vec(...BEAM),power:4200,cosine:Math.cos(.105),reach:210,glare:.0013},
  jet:{nose:vec(0,-.7,-6),power:5200,cosine:Math.cos(.09),reach:240,glare:.0008},
  boat:{nose:null,power:2300,cosine:Math.cos(.13),reach:150,glare:.0014}}
const SHAPES={fighter:'jet',plane:'jet',helicopter:'helicopter',boat:'boat',lander:'boat'}
function drawCraft(fx,player,arena,view,dark){
  const o=player?.craft?.obj,lamp=CRAFT[SHAPES[o?.kind]]
  if(!lamp||!o.p)return
  if(o.kind==='helicopter')drawPositions(fx,o,view,arena.time)
  const {p,q}=displayed(o,view)
  if(lamp.nose)p0.copy(lamp.nose).applyQuaternion(q).add(p)
  else p0.copy(p).addScaledVector(player.dir,o.s.x*.3).setY(p.y+o.s.y*.5+1.4)
  way.copy(player.dir)
  const hit=arena.physics?.ray(p0,way,lamp.reach,o),reach=hit?Math.min(lamp.reach,hit.p.distanceTo(p0)*1.2+8):lamp.reach
  fx.lit.beam(p0,way,lamp.power*dark,hue.WHITE,lamp.cosine,reach,lamp.glare)
}

// Real light in front of the few cars close by. The others have a picture of
// it on the road, see ground-light.js, which nobody can tell apart from afar.
// A car needs somebody at the wheel, and has to stand on its wheels.
const shines=o=>o.p&&!o.wrecked&&!(o.damage>.5)&&!(o.hp<=0)&&o.occupied!==false&&!o.abandoned&&o.kind!=='tank'&&
  o.q.x*o.q.x+o.q.z*o.q.z<.1
function keep(o,d){
  if(d>=nearest[HEADLAMPS-1].d)return
  let i=HEADLAMPS-1
  const last=nearest[i]
  while(i>0&&nearest[i-1].d>d){nearest[i]=nearest[i-1];i--}
  last.o=o;last.d=d
  nearest[i]=last
}
function headlamps(fx,arena,view,dark){
  const {x,y,z}=view.eye
  for(const n of nearest){n.o=null;n.d=NEAR*NEAR}
  const look=o=>{if(shines(o))keep(o,(o.p.x-x)**2+(o.p.y-y)**2+(o.p.z-z)**2)}
  arena.cars?.forEach(look)
  for(const u of arena.response?.units??[])if(u.wheels?.length&&u.kind!=='helicopter'&&u.kind!=='fighter')look(u)
  for(const n of nearest){
    const {o,d}=n
    if(!o)continue
    n.o=null      // this list outlives the city
    const {p,q}=displayed(o,view),fade=Math.min(1,3-3*Math.sqrt(d)/NEAR)
    FRONT.set(0,-o.s.y*.1,-o.s.z*.5-.12).applyQuaternion(q).add(p)
    way.copy(DIPPED).applyQuaternion(turn.copy(q))
    fx.lit.beam(FRONT,way,58*dark*fade,hue.LAMP,.855,36,.0011)
  }
}
export const nightEffects={step,draw}
