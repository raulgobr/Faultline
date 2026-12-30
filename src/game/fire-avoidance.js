import {clamp,vec} from './common.js'

const eye=vec(),ray=vec()

// Ignition is a one-shot warning. Later arrivals also see the nearest live
// flame on their level. Retest cover locally, including after a wall breaks.
export function avoidFire(crowd,a,wish){
  const {arena,time}=crowd,{p}=a
  let nearest=Infinity,fire,radius
  for(const f of arena.fx.fires){
    if(f.life<=0||f.p.y>p.y+2.35||f.p.y<p.y-1.42)continue
    const r=f.r*Math.min(1,f.life*.84)
    const x=p.x-f.p.x,z=p.z-f.p.z
    const d2=x*x+z*z
    if(d2>(r+3.1)**2||d2>=nearest)continue
    fire=f
    nearest=d2
    radius=r+.45
  }
  if(!fire){
    if(a.heatSight)a.heatSight=null
    return
  }
  const seen=a.heatSight??={}
  if(seen.fire!==fire||seen.revision!==arena.revision||time>=seen.next){
    eye.copy(p).y+=1.17
    ray.subVectors(fire.p,eye)
    const reach=ray.length()
    seen.hidden=reach>.1&&!!arena.physics?.ray?.(eye,ray.normalize(),reach-.08,fire.obj,true)
    seen.fire=fire
    seen.next=time+.12
    seen.revision=arena.revision
  }
  if(seen.hidden)return
  const d=Math.sqrt(nearest)
  let nx=d>.001?(p.x-fire.p.x)/d:a.face.x
  let nz=d>.001?(p.z-fire.p.z)/d:a.face.z
  if(!nx&&!nz)nx=1
  // Keep the walker's destination. Deflect the incoming component along
  // the nearer tangent and push outward if caught within the hot zone.
  const inward=-(nx*wish.x+nz*wish.z)
  const bend=clamp((radius+2.5-d)/2,0,1)*Math.max(0,inward)
  const push=bend+Math.max(0,radius-d)*5
  const side=Math.sign(nx*wish.z-nz*wish.x)||(a.id%2?1:-1)
  wish.x+=nx*push-nz*side*bend
  wish.z+=nz*push+nx*side*bend
  if(d<radius){
    a.threat.copy(fire.p)
    a.wait=0
    a.panic=Math.max(a.panic,.64)
  }
}
