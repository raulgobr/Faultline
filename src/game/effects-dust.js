import {vec,rand,clamp,pick,TAU} from './common.js'
import {groundAt} from './world.js'
import {SMOKE,DUST,DOWN} from './effects-kinds.js'
import {spawn} from './effects-sprites.js'

const at=vec(),flow=vec(),rotorAxis=vec(),path=vec()

// Negative heat selects mineral dust in the smoke shader. Long-lived fines
// (-2) use broad, nearly level sheets under the denser rolling front (-1).
export function billow(fx,p,v,size,life,opacity,stretch,delay=0,fine=false,source=p){
  const rng=fx.silt
  // The street-wide cloud is a real volume in the new renderer. Sprites
  // then only add the small, fresh folds at the seams that shed them.
  const thin=fx.volumetric&&size>5?.34:1
  if(thin<1&&rng()>.5)return
  const s=spawn(fx,SMOKE,p,v)
  s.size=thin<1?size*.62:size
  s.life=thin<1?Math.min(life,3.4):life
  s.opacity=opacity*(thin<1?.8:1);s.stretch=stretch
  s.age=-delay
  s.guided=true
  s.sweptFrom.copy(source)
  s.heat=fine?-2:-1
  s.seed=rng()
  s.angle=(rng()-.5)*(fine?.26:.62)
  s.spin=(rng()-.5)*.49
  s.color=DUST[Math.floor(rng()*DUST.length)]
  fx.cloudCount++
}

export function dust(fx,p,r,normal,force=1){
  if(fx.cloudCount>=14+fx.quality*14)return
  const rng=fx.silt,count=Math.ceil(clamp(r*.69,1.5,9)*force*(.61+fx.quality*.195)),phase=rng()*TAU
  // Keep breakup dust close enough to join across neighbouring bays.
  // A ground normal supplies a little updraft, never a vertical jet.
  for(let i=0;i<count;i++){
    const a=phase+TAU*(i+rng()*.32)/count
    flow.set(Math.cos(a),0,Math.sin(a))
    if(normal)flow.addScaledVector(normal,.38)
    at.copy(p).addScaledVector(flow,(.08+.31*rng())*r)
    at.y=Math.max(fx.street(at)+.36,at.y)
    flow.multiplyScalar(Math.min(9,r*(.39+.47*rng())))
    flow.y=(p.y-groundAt(p.x,p.z)>8?-.29:.14)*r+rng()*1.75
    billow(fx,at,flow,r*(1.68+rng()*.92),2.32+rng()*2.9,.45+rng()*.24,.57+rng()*.41,.09*rng(),false,p)
  }
}

// The pressure front of a blast lifts a low, fast ring off the street. It
// hugs the ground, thins as it spreads and leaves the fireball in view.
export function shockRing(fx,p,r){
  const rng=fx.silt,ground=fx.street(p),height=Math.max(0,p.y-ground)
  if(height>r*.9)return
  const count=Math.ceil((9+r*.85)*(.45+fx.quality*.28)),phase=rng()*TAU
  for(let i=0;i<count;i++){
    const a=phase+TAU*(i+rng()*.5)/count,c=Math.cos(a),s=Math.sin(a),reach=r*(.3+.16*rng())
    at.set(p.x+c*reach,0,p.z+s*reach)
    at.y=fx.street(at)+.5+rng()*.5
    const speed=r*(1.9+.95*rng())
    const cloud=spawn(fx,SMOKE,at,flow.set(c*speed,.35+rng()*1.1,s*speed))
    cloud.size=r*(.5+.26*rng());cloud.life=1.9+1.7*rng();cloud.opacity=.6+.2*rng();cloud.stretch=.4+.2*rng()
    cloud.heat=-1;cloud.drag=2.7;cloud.guided=true
    cloud.sweptFrom.copy(p).y=Math.max(ground+.6,Math.min(p.y,ground+2))
    cloud.angle=(rng()-.5)*.3;cloud.spin=(rng()-.5)*.3;cloud.seed=rng()
    cloud.color=DUST[Math.floor(rng()*DUST.length)]
  }
}

export function collapseDust(fx,p,r,normal,section){
  const rng=fx.silt,span=clamp(Math.max(r,Math.min(18,(section?.s?.x||0)*.5)),7,23)
  const low=p.y-groundAt(p.x,p.z)<span*.75,phase=rng()*TAU
  fx.breakPoint.copy(p)
  fx.breakTime=fx.time
  // A common dense centre joins the outflow while it spreads across
  // several bays. Stagger the outer lobes and entrained lighter material.
  billow(fx,p,flow.set(.4,low?1.7:-3.8,-.4),span*3.1,7.9,.59,.56,0,true)
  const count=5+fx.quality*2
  for(let i=0;i<count;i++){
    const angle=phase+TAU*(i+rng()*.38)/count
    flow.set(Math.cos(angle),0,Math.sin(angle))
    if(normal)flow.addScaledVector(normal,.31)
    at.copy(p).addScaledVector(flow,span*(.32+rng()*.37))
    at.y=Math.max(fx.street(at)+.32,p.y+span*(low?.06+rng()*.16:(rng()-.67)*.31))
    flow.multiplyScalar(span*(low?.62:.35)*(.73+.59*rng()))
    flow.y=low?1.4+rng()*3.2:-span*(.15+.38*rng())
    billow(fx,at,flow,span*(1.69+rng()*.78),4.4+2.6*rng(),.66+.16*rng(),.51+.27*rng(),.14*rng(),false,p)
    if(i%3===0){
      at.y+=span*.16
      billow(fx,at,flow.multiplyScalar(.48),span*(2.2+rng()*.64),9.5+5*rng(),.39,.66,.23+.39*rng(),true,p)
    }
  }
}

function shed(fx,o,v){
  const rng=fx.silt,{p,s,q}=o,width=clamp(Math.max(s.x,s.z),4,31)
  // Dust trails the lower, torn edges as the section rotates. Inherit
  // just part of its velocity so the air remains behind the masonry.
  at.set((rng()-.5)*s.x,-s.y*.43,(rng()-.5)*s.z).applyQuaternion(q).add(p)
  at.y=Math.max(fx.street(at)+.5,at.y)
  flow.copy(v).multiplyScalar(.29).clampLength(0,10)
  flow.y=Math.min(-1,flow.y)
  billow(fx,at,flow,width*(.77+.47*rng()),2.8+rng()*2.1,.48,.76+.47*rng())
}
export function shedDust(fx,arena){
  const rng=fx.silt,reach=(144+fx.quality*51)**2,near=o=>o.p.distanceToSquared(fx.eye)<=reach
  let remaining=3+fx.quality*2
  if(arena.falling)for(const o of arena.falling){
    if(!remaining)break
    if(!o.hanging&&o.velocity&&near(o)){shed(fx,o,o.velocity);remaining--}
  }
  if(remaining&&arena.settling)for(const r of arena.settling){
    if(fx.banks.has(r)||!near(r))continue
    fx.banks.add(r)
    at.copy(r.p).y+=r.s.y+.58
    billow(fx,at,flow.set(.83,2.1,-.38),clamp(Math.max(r.s.x,r.s.z),5,18)*1.89,10.6+rng()*4.3,.46,.54,.27,true)
    remaining--
    break
  }
  if(remaining&&arena.rubble){
    // Sample a lone section every pulse. Under a chain collapse rotate
    // the same allowance through the larger set of moving bodies.
    const stride=Math.max(1,Math.ceil(fx.descending/remaining)),phase=fx.shedPhase++
    let moving=0
    for(const o of arena.rubble){
      if(o.kind!=='section'||!(o.beforeV?.y< -2.4))continue
      if(remaining&&(phase+moving)%stride===0&&near(o)){shed(fx,o,o.beforeV);remaining--}
      moving++
    }
    fx.descending=moving
  }
}

// Concentrate the budget on fast mineral fronts. Sweep the entire path
// since the previous probe, including the initial offset at detachment.
export function guideDust(fx,arena){
  const list=fx.sprites,count=list.length
  if(!count||!arena.physics?.ray)return
  let remaining=3+fx.quality*4
  for(let i=0;i<count&&remaining;i++){
    const a=list[fx.dustCursor++%count]
    if(!a.guided||a.age<0||fx.time<a.probeAt||a.age>a.life*.86||a.size<2.1)continue
    const dense=a.opacity*a.size*(1-a.age/a.life)>4,from=a.sweptFrom
    path.subVectors(a.p,from)
    const distance=path.length()
    if(distance<.025)continue
    path.multiplyScalar(1/distance)
    const hit=arena.physics.ray(from,path,distance+clamp(a.size*.093,.13,1.53))
    remaining--
    a.probeAt=fx.time+(dense?.069:.218)
    if(hit&&hit.normal.lengthSq()>.5)deflect(fx,a,hit,distance,arena.revision)
    from.copy(a.p)
  }
  fx.dustCursor%=count
}
// Keep the leading surface outside the wall. Transfer some blocked speed
// along the plane rather than bouncing the puff.
function deflect(fx,a,hit,distance,revision){
  const n=hit.normal,closing=-a.v.dot(n)
  if(closing<=0)return
  const before=a.v.length()
  a.v.addScaledVector(n,closing)
  if(Math.abs(n.y)<.8){
    const side=a.v.x*n.z-a.v.z*n.x
    const slip=(side===0?(a.seed>.5?1:-1):Math.sign(side))*closing*.46
    a.v.x+=n.z*slip
    a.v.z-=n.x*slip
    a.v.y+=closing*.11
  }
  a.v.clampLength(0,before)
  if(hit.dist<distance+.09)a.p.copy(hit.p).addScaledVector(n,.12)
  a.flowNormal.copy(n)
  a.flowLimit=hit.p.dot(n)+.09
  a.blockedUntil=fx.time+.24
  a.wallRevision=revision
}

export function downwash(fx,arena){
  for(const unit of arena.response?.units||[]){
    if(unit.kind!=='helicopter'||unit.hp<=0)continue
    const shaft=clamp(unit.rotorPower??1,0,1)
    if(shaft<.18)continue
    rotorAxis.copy(DOWN)
    if(unit.q)rotorAxis.applyQuaternion(unit.q)
    if(rotorAxis.y>-.25)continue
    const floor=arena.physics?.ray?.(unit.p,rotorAxis,19,unit)
    if(!floor||floor.dist<1||floor.normal.y<.5)continue
    const r=(1-floor.dist/20)*shaft*shaft*Math.max(0,-rotorAxis.dot(floor.normal))
    if(r<.025)continue
    for(let j=0;j<Math.ceil(3*shaft);j++){
      const a=rand(0,TAU)
      flow.set(Math.cos(a),.12,Math.sin(a))
      at.copy(floor.p).addScaledVector(flow,(4+Math.random()*2)*shaft)
      flow.x+=rotorAxis.x*.64
      flow.z+=rotorAxis.z*.64
      fx.puff(at,flow.multiplyScalar(24*r),2.3+2.9*shaft,1.24,pick(DUST),SMOKE,.5*r)
    }
  }
}
