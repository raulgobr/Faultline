import {GAITS,newPose,newStance,pose} from './livestock-rig.js'
import {NATURE_OF,RIGS} from './livestock-kinds.js'

// The few poses in which an animal is one baked mesh, for everybody who sees it
// from more than forty metres away. The names of a gait end in the moment of it.
const GRAZERS=['stand','graze','lie','walk0','walk1','walk2','walk3','run0','run1','run2','run3']
const PETS=['stand','sit','walk0','walk1','run0','run1','run2']
const BIRDS=['stand','graze','run0','run1']
export const POSES={cow:GRAZERS,sheep:GRAZERS,goat:GRAZERS,horse:GRAZERS.filter(p=>p!=='lie'),collie:[...PETS,'lie'],labrador:PETS,terrier:PETS,cat:[...PETS,'lie'],hen:BIRDS,rooster:BIRDS}
export const roundsOf=(kind,gait)=>POSES[kind].reduce((n,p)=>n+(p.startsWith(gait)&&p.length===gait.length+1),0)

// Sets what the legs do at a speed: which gait, how far they reach, how high they lift.
const slow=.05
export function stride(s,kind,speed){
  const {walk,trot,run,stride:[a,b,c]}=NATURE_OF[kind],gait=speed<(walk+trot)*.5?GAITS.walk:speed<(trot+run)*.42?GAITS.trot:GAITS.run
  const round=speed<trot?a+(b-a)*Math.max(0,(speed-walk)/(trot-walk)):b+(c-b)*Math.min(1,(speed-trot)/(run-trot)),go=Math.min(1,speed/slow/12)
  s.gait=gait
  s.duty=gait.duty
  s.round=round
  s.reach=round*gait.duty*.5*go
  s.lift=gait.lift*go
  s.rock=gait===GAITS.run?.1*go:0
  s.bob=(gait===GAITS.run?.035:gait===GAITS.trot?.022:.008)*go
  return round
}
const still={
  stand:{},graze:{down:1},lie:{lie:1,down:-.05},sit:{sit:1}
}
export function posed(kind,name){
  const s=newStance(),moving=/^(walk|run)(\d)$/.exec(name)
  if(moving){
    const [,gait,k]=moving,{off}=GAITS[gait]
    stride(s,kind,NATURE_OF[kind][gait])
    s.off=off.slice()
    s.phase=Number(k)/roundsOf(kind,gait)
    if(gait==='run'&&!RIGS[kind].bird){s.nod=-.12;s.raise=.35}
    if(RIGS[kind].bird)s.flap=gait==='run'?.8:0
  }else Object.assign(s,still[name])
  return pose(kind,s,newPose())
}
