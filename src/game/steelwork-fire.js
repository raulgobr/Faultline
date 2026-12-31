import {UP,clamp,vec} from './common.js'
import {blame} from './score.js'

// Members with fuel in them. A leak burns and eats its way on, a member that breaks
// goes up, and the blast reaches the next one.

export function burning(sys,m,p,n){}
export function rupture(sys,m,p){
  sys.fuses.push({m,p:m.p.clone(),at:sys.arena.time+sys.arena.range(.05,.3),unpaid:!!sys.arena.unpaid})
}
export function advanceFires(sys){
  const {arena,fuses}=sys
  for(let i=fuses.length-1;i>=0;i--){
    const f=fuses[i]
    if(arena.time<f.at)continue
    fuses.splice(i,1)
    const {m,p}=f
    blame(arena,f.unpaid,()=>{
      arena.emit('tankRupture',p.clone(),m.fuel,UP,m)
      arena.emit('petrolBlast',p.clone(),clamp(m.fuel*.62,5,22),UP,m)
      arena.blast(p,m.fuel)
      arena.emit('ignite',p.clone(),m.fuel*.5)
    })
  }
}
