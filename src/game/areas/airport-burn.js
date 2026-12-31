import {clamp,vec} from '../common.js'
import {sooty} from './refinery-burst.js'

// What is left of an aircraft is black around the place where a tank went up, and
// clean at its nose and tail. Called with the event of the tank.
const REACH=1.35,DARKEST=.93
const at=vec()

export function scorch(arena,p,size,member){
  const hull=member?.structure
  if(hull?.category!=='aircraft')return
  for(const w of arena.structures.wrecks){
    if(w.structure!==hull||!w.body)continue
    // A new list of parts is a new shape for the renderer, see movers.js.
    w.parts=w.parts.map(a=>{
      const far=at.copy(a.p).applyQuaternion(w.q).add(w.p).distanceTo(p)
      const k=clamp(1.25-far/(size*REACH),0,DARKEST)
      return k>.04?{...a,color:sooty(a.color,k)}:a
    })
    // A piece that breaks again is put together from its members, see wreckOf().
    let n=0
    for(const m of w.members)for(const list of ['parts','marks'])
      if(m[list])m[list]=m[list].map(a=>({...a,color:w.parts[n++]?.color??a.color}))
  }
}
