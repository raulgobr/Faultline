import {PITCH} from './common.js'
import {laneIndex,clearTurn,turnOptions,turnerRoom,blockEnd} from './road-course.js'
import {overrun} from './traffic-grid.js'
import {arcRoom} from './obstacles.js'
import {halting,light} from './signals.js'

// Bumper to bumper distance in a standing queue, and how far past the middle
// of a junction the last bumper has to be to leave the crosswalk usable.
const spacing=1.95,box=6.2
// The same distance behind a driver who cannot go on. It leaves enough road
// for a three-point turn.
export const stuckGap=4.4
// Seconds of green light after which a refused driver takes another way.
const patience=2.6

// First car of a lane that has reached this point.
function firstPast(lane,at){
  let lo=0,hi=lane.length
  while(lo<hi){
    const m=(lo+hi)>>1
    if(lane[m].along<at)lo=m+1
    else hi=m
  }
  return lo
}

// Metres to spare in the block beyond a junction once everyone who is on the
// way there has stopped, at the tail of a queue or at the next stop line.
// Whoever would not fit waits at the line and keeps the junction clear.
function spare(car,lane,i,crossing,end){
  let need=car.s.z+spacing
  for(;i<lane.length;i++){
    const other=lane[i],half=other.s.z*.5,rear=other.along-half
    if(rear>=end)break
    if(other===car||other.active)continue
    const inside=other.along+half>crossing-11
    if(!inside&&other.turn)continue
    if(inside&&other.velocity<1.2){
      end=rear-(other.nerve?.mode==='wait'?stuckGap-spacing:0)
      break
    }
    need+=other.s.z+spacing
  }
  return end-need-crossing-box
}

// Debris that has come to rest shortens the block for whoever drives in.
function endOfRoad(car,grid,axis,street,sign,across,crossing){
  let end=blockEnd(axis,street,sign,crossing)
  if(grid.first[street]>grid.last[street])return end
  const key=axis?'x':'z',side=axis?'z':'x'
  for(const h of grid.streets[street]){
    if(h.owner||h.resting===false||h.bottom>car.s.y)continue
    const near=h.p[key]*sign-(axis?h.rx:h.rz),far=h.p[key]*sign+(axis?h.rx:h.rz)
    if(near<end&&far>crossing-3&&Math.abs(h.p[side]-across)<(axis?h.rz:h.rx)+car.s.x*.5+.2)end=near-3
  }
  return end
}

export function roomAhead(car,crossing,grid){
  const lane=car.peers
  if(lane[car.slot]!==car)return Infinity
  const across=car.axis?car.p.z:car.p.x
  return spare(car,lane,car.slot+1,crossing,endOfRoad(car,grid,car.axis,car.street,car.sign,across,crossing))
}

export function roomInto(car,turn,grid){
  const lane=grid.lanes[laneIndex(turn.street,turn.sign)]
  const crossing=Math.round(turn.origin/PITCH)*PITCH*turn.sign
  const end=endOfRoad(car,grid,1-car.axis,turn.street,turn.sign,turn.corner*car.sign,crossing)
  return spare(car,lane,firstPast(lane,crossing-11),crossing,end)
}

// Can the whole turn be driven without touching debris?
const arcFree=(car,turn,pos,grid)=>grid.quiet(car)||
  arcRoom(car,turn,grid,pos-turn.enter,turn.enter-pos+turn.length+1.5)===Infinity

// A driver who may go but has no room, or cannot turn, looks for another way
// out instead of holding up the whole lane.
function reconsider(car,turn,crossing,pos,side,grid){
  let best=turn,most=turn?roomInto(car,turn,grid):-1
  const options=turnOptions(car,pos,side,crossing,grid)
  if(turn&&options.through&&roomAhead(car,crossing,grid)>=0)return null
  for(const option of options.turns){
    if(turn&&option.street===turn.street&&option.sign===turn.sign)continue
    const room=roomInto(car,option,grid)
    if(room<0||!arcFree(car,option,pos,grid))continue
    if(room>most||turn?.left&&!option.left){most=room;best=option}
  }
  return best
}

const HASTE=2.75
// Distance to a line this driver has to respect, or Infinity. Claims the
// junction for a turn as soon as the way through is clear.
export function lineRoom(car,crossing,gap,pos,key,side,time,braking,grid,look,dt){
  const line=crossing*car.sign,v=car.velocity
  // Without lights everybody halts, and then the streets go in quick turns.
  const unlit=grid?.unlit?.[grid.junction(car,Math.round(crossing/PITCH))]===1,beat=unlit?time*HASTE:time
  const state=car.axis?light(beat,1,line,car.p.z):light(beat,0,car.p.x,line)
  let {turn}=car
  let stop=state===0||state===1&&gap>=v*v/(2*braking)
  if(turn?.committed)return Infinity
  if((unlit||grid?.power&&!grid.power.signalled(car.axis?line:car.p.x,car.axis?car.p.z:line))&&halting(car,crossing,gap,time))stop=true
  if(turn){
    if(gap<29){
      // The last chance for a left turn is the end of the green light, when
      // the oncoming cars have stopped.
      if(stop&&state===1&&turn.left&&gap<1.6)stop=false
      if(!stop&&(!clearTurn(car,turn,key,side,grid)||grid&&(roomInto(car,turn,grid)<0||gap<8&&!arcFree(car,turn,pos,grid))))stop=true
      // Commit before the line, also when the next look comes later.
      if(!stop&&gap<.27+v*(look-dt)){
        turn.committed=true
        if(grid)grid.claims[turn.junction]=car
      }
    }
  }else if(!stop&&grid&&gap<26){
    const junction=grid.junction(car,Math.round(crossing/PITCH))
    const claimed=grid.claims[junction]
    // A right turn on the opposite approach never crosses this lane.
    if(claimed&&(claimed.axis!==car.axis||claimed.sign===car.sign||claimed.turn?.left)||
      grid.inBox[junction]&(2-car.axis)||roomAhead(car,crossing,grid)<0)stop=true
  }
  // Whoever has driven past the line goes on. Whoever stands there waits.
  if(!stop||gap<-.12&&!turn&&(v>=.5||gap<-overrun))return Infinity
  if(grid&&state===2&&gap<1.6&&v<.3){
    car.denied+=look
    if(car.denied>patience){
      car.denied=0
      car.refused++
      car.turn=reconsider(car,turn,crossing,pos,side,grid)
    }
  }
  return Math.max(0,gap)
}

// Someone who turns into or across this lane belongs to another lane until
// the turn is complete, and may have to stop halfway.
export function claimRoom(car,pos,fx,fz,grid){
  const n=Math.round(pos/PITCH)
  if(!grid||Math.abs(pos-n*PITCH)>18)return Infinity
  const other=grid.claims[grid.junction(car,n)]
  if(!other||other===car||other.active)return Infinity
  return Math.max(0,turnerRoom(car,other,fx,fz)-.7)
}
