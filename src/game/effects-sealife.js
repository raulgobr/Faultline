import {rand,vec} from './common.js'
import {SMOKE,signed} from './effects-kinds.js'

// The breath of a whale or a dolphin: a column of fine spray that stands over the
// water for a moment and drifts away. `size` is its height in metres.
const at=vec(),v=vec()
const cues={
  seaBlow(fx,p,size=1){
    if(fx.eye&&fx.eye.distanceToSquared(p)>420**2)return
    const many=size>2?9:3
    for(let i=0;i<many;i++){
      const k=i/many
      at.set(p.x+signed()*.08*size,p.y+k*size*.45,p.z+signed()*.08*size)
      v.set(signed()*.16*size,size*(1.15-.5*k)*rand(.8,1.2),signed()*.16*size)
      const s=fx.puff(at,v,size*rand(.16,.3)*(.7+.6*k),rand(.9,1.7)*(size>2?1.5:.55),0xe6eef1,SMOKE,.34,0,rand(1.3,2.1))
      if(s)s.spray=true
    }
  }
}
export const seaEffects={cues}
