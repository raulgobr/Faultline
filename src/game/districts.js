import {PITCH,clamp,vec} from './common.js'
import {AREAS,CENTRAL,NORTH,areaAt,landAt} from './world.js'
import {DISTRICTS} from './districts-list.js'
import {Watch} from './districts-lines.js'

// Which districts of the city still work, `arena.districts`:
//
//   .list        those of this city, each {id,name,lines,needs,heart,weak,operation,box,
//                floors,fallen,down,at,why}. `lines` are {id,state,p,since}, `box` is where
//                the district lies, `floors` and `fallen` count those of its buildings,
//                `at` is when it fell and `why` by what: 'lines', 'heart' or 'floors'
//   .down        how many have fallen
//   .of(id)      one of them, .at(x,z) the one at a place, .near(x,z) the nearest
//   .hides(p)    whether a place lies in a fallen one, where nobody looks for the player
//   .dry(p)      whether hydrants and mains give no water there
//   .left(d)     how many more lines have to go
//   .cut(id,line,p,dead)   a line goes, for good if `dead`
//   .mend(id,line)         it works again, unless it is dead or the district is down
//   .revision    grows with every change
//
// A line is 'on', 'cut' (a branch, which a van repairs, see repairs.js) or 'dead' (its heart
// is gone). A district falls with more than half of its lines, with a heart that lies in it, or
// with half of its floors, and never comes back: dark, dry, and nobody repairs anything there.
// What cuts a line, and what a cut does to the blocks and the pipes, is in districts-lines.js.
// Events, all with the place and size 1: `lineCut` and `lineBack` with {district,line} and
// `districtDown` with the district.
export const ON='on',CUT='cut',DEAD='dead'
const HALF=.5             // of the floors
const LANDS={central:CENTRAL,north:NORTH}

function boxOf(id){
  const {left,right,top,bottom}=LANDS[id]??AREAS.find(a=>a.id===id)
  return LANDS[id]?{left,right,top,bottom}:{left:left*PITCH,right:right*PITCH,top:top*PITCH,bottom:bottom*PITCH}
}

export class Districts{
  constructor(arena,player){
    this.name='districts'
    this.arena=arena
    this.player=player
    this.revision=0
    this.watch=null              // what looks after the lines, see districts-lines.js
    const known=new Set((arena.areas??[]).map(a=>a.id)),{expanded}=arena.city??{}
    this.list=DISTRICTS.filter(({id})=>id==='central'||id==='north'&&expanded||known.has(id)).map(row=>({...row,
      lines:row.lines.map(id=>({id,state:ON,p:null,since:0})),box:boxOf(row.id),floors:0,fallen:0,down:false,at:0,why:''}))
  }
  get down(){return this.list.reduce((n,d)=>n+d.down,0)}
  of(id){return this.list.find(d=>d.id===id)??null}
  at(x,z){
    const land=landAt(x,z)
    return this.of(land===CENTRAL?'central':land===NORTH?'north':areaAt(x,z)?.id)
  }
  near(x,z){
    let best=this.at(x,z),least=Infinity
    if(!best)for(const d of this.list){
      const {left,right,top,bottom}=d.box,far=Math.hypot(x-clamp(x,left,right),z-clamp(z,top,bottom))
      if(far<least){least=far;best=d}
    }
    return best
  }
  hides(p){return !!this.at(p.x,p.z)?.down}
  dry(p){
    const district=this.at(p.x,p.z)
    return !!district&&!!this.watch?.dry(district)
  }
  left(d){return d.down?0:Math.max(0,d.needs-d.lines.filter(l=>l.state!==ON).length)}

  cut(id,line,p=null,dead=false){
    const district=this.of(id),l=district?.lines.find(l=>l.id===line)
    if(!l||l.state===DEAD||l.state===CUT&&!dead)return false
    const worked=l.state===ON
    l.state=dead?DEAD:CUT
    if(p)l.p=vec(p.x,p.y??0,p.z)
    this.revision++
    if(worked){
      l.since=this.arena.time
      this.arena.emit('lineCut',l.p?.clone()??this.middle(district),1,null,{district,line:l})
    }
    if(dead&&district.heart===line)this.fall(district,'heart')
    else if(!this.left(district))this.fall(district,'lines')
    return true
  }
  mend(id,line){
    const district=this.of(id),l=district?.lines.find(l=>l.id===line)
    if(l?.state!==CUT||district.down)return false
    l.state=ON
    this.revision++
    this.arena.emit('lineBack',l.p?.clone()??this.middle(district),1,null,{district,line:l})
    return true
  }
  // Floors of its buildings that lie on the ground by now.
  raze(district,fallen){
    district.fallen=fallen
    if(district.floors&&fallen>=district.floors*HALF)this.fall(district,'floors')
  }
  fall(district,why){
    if(district.down)return
    Object.assign(district,{down:true,at:this.arena.time,why})
    this.revision++
    this.arena.emit('districtDown',this.middle(district),1,null,district)
  }
  middle({box:{left,right,top,bottom}}){return vec((left+right)/2,0,(top+bottom)/2)}
  step(){this.watch?.step()}
  event(kind,p,size,dir,obj){this.watch?.event(kind,p,size,obj)}
  dispose(){
    this.watch?.dispose()
    this.arena=this.player=this.watch=null
  }
}

export function createDistricts(arena,player){
  const districts=arena.districts=new Districts(arena,player)
  // All that the lines hang on is there by now, see the order in systems.js.
  districts.watch=new Watch(districts)
  return districts
}
