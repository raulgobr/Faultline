import {ALLEYS,arrivalPath,departurePath,glide,onTaxiway,paceOf,typesFor} from './airtraffic-plan.js'
import {advance,dress} from './airtraffic-motion.js'

// The airport has been open for a while when the player first looks at it. Some have
// just left their stands, others come home, one is about to land and one to start. They
// are put there along their ways, so that no minute has to be played in advance.
const GONE=[['climb',1350],['lineup'],['taxiout',-520],['taxiout',40],['pushback']]   // metres along taxiway A
const HOME=[['landed',620,560],['approach',-3550,920],['taxi',690,920],['crossing',1215,560]]  // and the crossing
const ROLL=11                     // m/s

function put(t,plane,path,s,state,more){
  Object.assign(plane,{path,s,state,k:0,since:12,next:path.gates.filter(g=>g.s<s).length,on:s>path.join&&s<path.off,joined:t.time-60,...more})
  advance(plane,Infinity,1e-3)
  dress(plane,60)
  plane.was.p.copy(plane.p)
  plane.was.q.copy(plane.q)
}

export function begin(t){
  const docked=()=>[...t.stands.values()].filter(a=>a.state==='docked')
  for(const [state,x] of GONE){
    // Nobody can be on A to the east of the lane that he came out of.
    const from=t.pick(docked().filter(a=>x===undefined||state==='climb'||a.stand.lane[0]==='P'&&ALLEYS[a.stand.lane].out>x+90))
    if(!from)continue
    if(state==='pushback'){t.push(from);continue}
    const {plane}=from,{type}=plane,path=departurePath(type,plane.stand,undefined,t.ways++)
    Object.assign(from,{plane:null,state:'free',since:t.time})
    if(state==='climb')put(t,plane,path,path.line+x,state,{v:paceOf(type).climb*.94,h:60,vy:8,born:true})
    else if(state==='lineup')put(t,plane,path,path.line,state,{since:0})
    else put(t,plane,path,onTaxiway(path,x),state,{v:ROLL})
  }
  for(const [state,x,exit] of HOME){
    // Only who stops in time for that crossing.
    const kinds=a=>typesFor(a.stand).filter(type=>paceOf(type).exit<=exit)
    const to=t.pick([...t.stands.values()].filter(a=>a.state==='free'&&ALLEYS[a.stand.lane].into<(state==='taxi'?x-120:exit)&&kinds(a).length))
    if(!to)continue
    const {stand}=to,type=t.pick(kinds(to)),pace=paceOf(type),plane=t.make(type),path=arrivalPath(type,stand,exit)
    Object.assign(to,{plane,state:'arriving',since:t.time})
    Object.assign(plane,{stand,slot:t.slot(exit),down:t.time-(state==='landed'?9:80)})
    t.planes.push(plane)
    if(state==='approach')put(t,plane,path,path.touch+x,state,{v:pace.climb,h:glide(-x),since:5})
    else if(state==='landed')put(t,plane,path,path.touch+x,state,{v:Math.sqrt(Math.max(900,pace.land**2-2*pace.stop*x)),since:7,cleared:true})
    else put(t,plane,path,state==='taxi'?onTaxiway(path,x):path.zero-x,'taxi',{v:ROLL})
  }
}
