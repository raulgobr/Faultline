import {vec,clamp} from './common.js'
import {cell} from './crowd-grid.js'
import {MOOD,interrupt} from './crowd-mood.js'
import {walled} from './soldier-boxes.js'
import {findPost,planWay} from './soldier-cover.js'
import {VOLLEY,refill,reload} from './soldier-fire.js'

// What one soldier decides, about four times a second. Nobody runs without a
// post to run to, and while one team runs the other one shoots. How he moves
// and aims on every step in between is in soldier-moves.js.
export const DUTY={JUMP:0,SETTLE:1,RUN:2,HIDE:3,PEEK:4,OPEN:5,TRAVEL:6,AID:7,SEARCH:8,FLEE:9,DOOR:10}
const {JUMP,SETTLE,RUN,HIDE,PEEK,OPEN,TRAVEL,AID,SEARCH,FLEE,DOOR}=DUTY
// They want to be this close, bound by bound, and march along the streets when
// they are further away than FAR.
const CLOSE=20,FAR=78,BOUND=11,MARCH=2.6
const AID_WITHIN=15,HELD=6
export const flat=(a,b)=>Math.sqrt((a.x-b.x)**2+(a.z-b.z)**2)
const change=(s,duty,time)=>{
  s.duty=duty
  s.since=time
  s.stall=s.burst=0
  s.gap=1e9
  if(duty!==RUN&&duty!==AID)s.steps=0
}

// Along the streets: straight on, or from corner to corner around the blocks.
function wayTo(crowd,a,s,target){
  if(!walled(crowd,a.p,target,.6)){
    s.node=s.last=null
    s.goal.copy(target)
    return
  }
  if(!s.node||flat(a.p,s.node.p)<1.6){
    const here=s.node,options=here?here.open||here.links:crowd.blocks.get(cell(a.p.x,a.p.z))?.corners||crowd.nodes
    let best=Infinity,next=null
    for(const n of options){
      if(!n||n===s.last)continue
      const cost=flat(a.p,n.p)*(here?.4:1)+flat(n.p,target)
      if(cost<best&&!walled(crowd,a.p,n.p,.2)){best=cost;next=n}
    }
    s.last=here
    s.node=next||crowd.nearest(a.p)
  }
  s.goal.copy(s.node.p)
}
function wayLeft(a,s){
  if(!s.steps)return flat(a.p,s.goal)
  let d=flat(a.p,s.way[s.step])
  for(let i=s.step+1;i<s.steps;i++)d+=flat(s.way[i-1],s.way[i])
  return d
}
// No progress for a second and a half: something is in the way.
function stuck(a,s){
  const gap=wayLeft(a,s)
  s.stall=gap>s.gap-.14?s.stall+1:0
  s.gap=gap
  return s.stall>HELD
}

function flee(crowd,a,s,zone,time){
  const x=a.p.x-zone.x,z=a.p.z-zone.z,side=z*zone.dx-x*zone.dz,sign=Math.sign(side)||1
  const out=zone.half+7-Math.abs(side)
  s.goal.set(a.p.x-zone.dz*sign*out,a.p.y,a.p.z+zone.dx*sign*out)
  // Walls on that side: take the street corner that is best out of it.
  if(walled(crowd,a.p,s.goal,.4)){
    let best=-Infinity
    for(const n of crowd.blocks.get(cell(a.p.x,a.p.z))?.corners||[]){
      const worth=zone.escape(n.p,a.p)
      if(worth>best&&!walled(crowd,a.p,n.p,.1)){best=worth;s.goal.copy(n.p)}
    }
  }
  change(s,FLEE,time)
  s.until=time+1.2
  s.post.obj=null
}

// One comrade at a time looks after somebody who cannot stand.
function wounded(army,a,s){
  for(const b of army.men){
    if(b===a||b.dead||!b.injury?.down||b.injury.pause<.9||flat(a.p,b.p)>AID_WITHIN)continue
    if(army.men.some(c=>c.soldier?.friend===b)||!planWay(army.crowd,a,b.p))continue
    return b
  }
  return null
}
function tend(army,a,s,time){
  const friend=!s.pressed&&wounded(army,a,s)
  if(!friend)return false
  s.friend=friend
  change(s,AID,time)
  s.until=time+9
  return true
}
function release(a,s){
  s.friend=null
  if(a.act===MOOD.TREATING)interrupt(a)
}
function aid(a,s,time){
  const b=s.friend
  if(b.dead||!b.injury||time>s.until){
    release(a,s)
    change(s,SETTLE,time)
  }else if(s.step===s.steps-1)s.way[s.step].copy(b.p)
}

// Pairs comb the corners around the place where the enemy was seen last.
function search(army,a,s,time){
  const {crowd,threat}=army,{squad}=s
  if(s.duty!==SEARCH){release(a,s);change(s,SEARCH,time);s.post.obj=null;s.node=null}
  const leader=squad.men.find(b=>!b.dead&&b.soldier?.pair===s.pair)??a
  if(leader!==a){
    const f=leader.face
    s.goal.set(leader.p.x-f.x*1.9+f.z*1.1,a.p.y,leader.p.z-f.z*1.9-f.x*1.1)
    s.behind=flat(a.p,s.goal)>4
    if(s.behind)wayTo(crowd,a,s,leader.p)
    return
  }
  const sweep=squad.sweep[s.pair]
  if(!sweep.node){
    const x=threat.x,z=threat.z,corners=crowd.blocks.get(cell(x,z))?.corners||[crowd.nearest(threat)]
    sweep.node=corners[s.pair%corners.length]
    sweep.until=0
  }
  if(flat(a.p,sweep.node.p)<2.2||stuck(a,s)){
    sweep.until||=time+2.2+1.6*a.trait
    if(time<sweep.until&&s.stall<HELD){s.goal.copy(a.p);return}
    // On to the next corner, away from the others and not back again.
    let best=Infinity,next=null
    for(const n of sweep.node.open||sweep.node.links){
      const taken=squad.sweep.some(o=>o!==sweep&&(o.node===n||o.last===n))
      const cost=Math.abs(flat(n.p,threat)-28)+(n===sweep.last?60:0)+(taken?90:0)+crowd.rng()*9
      if(cost<best){best=cost;next=n}
    }
    sweep.last=sweep.node
    sweep.node=next||sweep.node
    sweep.until=0
    s.stall=0
    s.gap=1e9
    s.node=null
  }
  wayTo(crowd,a,s,sweep.node.p)
}

// The enemy is inside a building. Two pairs line up on both sides of the way
// in. DOORS sets army.entrance to b=>floorPlan(b).door, and until then nobody
// knows where the door is.
function lineUp(army,a,s,time){
  const {crowd}=army,{inside}=crowd.arena,door=inside&&army.entrance?.(inside.tower)
  if(!door||s.team!==0||flat(a.p,door.p)>46)return false
  if(s.duty!==DOOR){change(s,DOOR,time);s.post.obj=null;s.node=null}
  const side=s.pair?1:-1,{p,dir,width}=door,row=.6+.75*(s.index&1)
  const x=p.x-dir.x*1.05+dir.z*side*(width*.5+row),z=p.z-dir.z*1.05-dir.x*side*(width*.5+row)
  goal.set(x,a.p.y,z)
  wayTo(crowd,a,s,goal)
  return true
}
const goal=vec()

function settle(army,a,s,time){
  const {crowd,threat}=army,d=flat(a.p,threat)
  if(d>FAR){change(s,TRAVEL,time);return}
  // One search per step is enough. The others think again on the next one.
  if(army.sought===crowd.tick){s.thinkAt=time;return}
  army.sought=crowd.tick
  s.range=clamp(Math.min(s.range,d),CLOSE,60)
  if(findPost(army,a,threat,s.range)){
    change(s,RUN,time)
    s.until=time+9
    s.blind=0
    return
  }
  s.shunned=null
  // Nothing to hide behind. Fire from here, or look for a better place.
  if(!s.sees&&d>CLOSE+6){change(s,TRAVEL,time);return}
  change(s,OPEN,time)
  s.until=time+1.8+crowd.rng()*1.4
}

export function think(army,a,s){
  const {crowd}=army,{time}=crowd
  s.pressed=time<s.pressedUntil
  refill(s,time)
  const zone=crowd.danger.strip(a.p.x,a.p.z)
  if(zone){release(a,s);flee(crowd,a,s,zone,time);return}
  if(s.duty===FLEE){
    if(time<s.until)return
    change(s,SETTLE,time)
  }
  if(s.duty===AID){aid(a,s,time);return}
  if(army.hunting){
    if(!lineUp(army,a,s,time))search(army,a,s,time)
    return
  }
  if(crowd.arena.inside&&lineUp(army,a,s,time))return
  const d=flat(a.p,army.threat)
  switch(s.duty){
    case RUN:run(a,s,time);break
    case HIDE:hide(army,a,s,time,d);break
    case PEEK:peek(army,a,s,time);break
    case OPEN:if(time>s.until&&s.burst<=0)change(s,SETTLE,time);break
    case TRAVEL:
      if(d<FAR-6&&(s.sees||time-s.since>MARCH)){s.range=d;change(s,SETTLE,time)}
      else{
        if(stuck(a,s)){s.node=null;s.stall=0}
        wayTo(crowd,a,s,army.threat)
      }
      break
    default:if(s.duty!==SETTLE)change(s,SETTLE,time)
  }
  if(s.duty===SETTLE)settle(army,a,s,time)
}
function run(a,s,time){
  const {post}=s
  if(!post.stands||time>s.until||stuck(a,s)){
    s.shunned=post.obj
    post.obj=null
    change(s,SETTLE,time)
    return
  }
  if(flat(a.p,post.hide)>.45)return
  change(s,HIDE,time)
  s.restUntil=time+.25+a.trait*.7
}
function flanked(post,threat){
  const x=threat.x-post.hide.x,z=threat.z-post.hide.z
  return x*post.tx+z*post.tz<.6*Math.sqrt(x*x+z*z)
}
function hide(army,a,s,time,d){
  const {squad,post}=s,rested=time-s.since
  if(!post.stands){post.obj=null;change(s,SETTLE,time);return}
  if(s.burst>0)return
  reload(a,s,time)
  if(rested>.4&&tend(army,a,s,time))return
  // Bound forward with the own team, or away from a post that shows nothing.
  // Someone who flies around the cover is no longer kept out by it.
  if(rested>.8&&flanked(post,army.threat)){
    s.range=Math.max(CLOSE,d)
    change(s,SETTLE,time)
    return
  }
  if(s.blind>1||s.team===squad.turn&&rested>1.2+a.trait&&s.bursts>0&&d>CLOSE+5&&!s.reloadUntil){
    s.range=Math.max(CLOSE,d-BOUND)
    s.shunned=post.obj
    s.bursts=0
    change(s,SETTLE,time)
    return
  }
  if(time<s.restUntil||s.reloadUntil||army.firing>=VOLLEY)return
  army.firing++
  change(s,PEEK,time)
  s.until=time+2.8
  s.seenHere=false
}
function peek(army,a,s,time){
  if(s.sees)s.seenHere=true
  if(s.burst>0||tend(army,a,s,time))return
  const done=s.bursts>=2+(s.index&1),blind=!s.sees&&time-s.since>1.1
  if(!done&&!blind&&time<s.until&&s.magazine>0)return
  s.blind=s.seenHere?0:s.blind+1
  change(s,HIDE,time)
  s.restUntil=time+.6+army.crowd.rng()*1.3
}
