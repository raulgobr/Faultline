import {vec} from './common.js'
import {SPANS,along,RAIL} from './viaduct-route.js'
import {BLOCK,blocks} from './viaduct.js'
import {blame} from './score.js'

// Which spans still carry a train. The steel belongs to steelwork.js. Here is
// only a list of the spans that have come down, brought up to date whenever
// something on the line has changed.
const place={},DOWN=vec(0,-1),CRUSHING=1e4

// A span that has left its place is gone for good.
export function loseSpan(line,i){
  if(line.gone[i])return
  line.gone[i]=1
  // A train that falls there later is the doing of whoever broke the track.
  line.foreign[i]=line.arena.unpaid?1:0
  const {arena}=line,{from,length}=SPANS[i],first=!line.broken
  along(from+length/2,place)
  const at=vec(place.x,RAIL,place.z)
  line.broken=true
  arena.emit('trackBreak',at,length*.3,null,line)
  if(first)arena.emit('notice',at.clone(),1,null,{text:'Track broken',sub:'The Loop Line has stopped',tone:'warn'})
}

const standing=(block,id)=>!!block?.ids.get(id)?.standing
export function watchTrack(line){
  const {arena}=line,{structures}=arena
  if(!structures?.list)return
  const steel=line.steel??=structures.list.filter(s=>s.def.block!==undefined&&s.name==='viaduct')
  let known=0
  for(let i=0;i<steel.length;i++)known+=steel[i].revision
  if(known===line.known)return
  line.known=known
  for(const s of line.steel){
    const k=s.def.block,next=line.steel[(k+1)%blocks],i=(k+1)%blocks*BLOCK
    // The last span rests on the girder of the next structure.
    if(standing(s,'b'+i)&&!standing(next,'g'+i)){
      const shoe=s.ids.get('b'+i)
      blame(arena,next.unpaid,()=>structures.strike(shoe,CRUSHING,shoe.p.clone(),DOWN))
    }
    for(let n=0;n<BLOCK;n++)if(!line.gone[k*BLOCK+n]&&!standing(s,'s'+(k*BLOCK+n)))
      blame(arena,s.unpaid,()=>loseSpan(line,k*BLOCK+n))
  }
}
