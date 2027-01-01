// The tour plays with the same keys and mouse as the pilot of the play test. It
// knows exactly where the player stands and looks, so it can hit a person at
// ten metres, follow a staircase and keep a tank on the road.
import {slotOf} from '../../src/game/slots.js'
import {views} from '../../src/map-view.js'
import {Pilot,heading,plaza,upright} from './pilot.mjs'
import {cityClock,clockIn} from './tour-slack.mjs'
import {pause} from './wait.mjs'

const wrap=angle=>Math.atan2(Math.sin(angle),Math.cos(angle))
const flat=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2])
// The button and the square of the closest map that shows a point. The bridges
// have buttons of another kind.
export function mapOf(x,z){
  const shows=v=>Math.abs(x-v.x)<v.r-4&&Math.abs(z-v.z)<v.r-4
  return Object.entries(views).filter(([name,v])=>!name.startsWith('bridge')&&shows(v)).sort((a,b)=>a[1].r-b[1].r)[0]??null
}
const aligned=.004,patience=1.7 // seconds without coming nearer

export class Hands extends Pilot{
  // `limit`: how old the city may get in this chapter.
  async state(){
    const state=await this.driver.evaluate(()=>window.__tour.state())
    if(state?.time>this.limit)throw Error('The chapter took longer than '+this.limit+' s of the city')
    return state
  }
  // The mouse and the keys reach the city with the next frame, not before.
  frame(count=2){
    return this.driver.evaluate(count=>new Promise(done=>{
      const next=()=>count-->0?window.__tour.raf(next):done()
      next()
    }),count)
  }

  // The game stops the view just short of straight down. There the heading
  // hardly matters any more, and one step to the side turns it right round.
  async face(yaw,pitch,ms=120){
    const slope=Math.max(-upright,Math.min(upright,pitch))
    for(let round=0;round<9;round++){
      const now=await this.state()
      const errors=[wrap(yaw-now.yaw),slope-now.pitch]
      if(Math.abs(errors[0])*Math.cos(now.pitch)<aligned&&Math.abs(errors[1])<aligned)return now
      await this.turn(...errors,round?0:ms)
      await this.frame()
    }
    throw Error('The view did not turn to the target')
  }
  async aim(target,ms){
    const {eye:[x,y,z]}=await this.state(),{yaw,pitch}=heading({x,y,z},target)
    return this.face(yaw,pitch,ms)
  }
  // Aim at something that moves. `where` runs in the page and returns a point.
  async follow(where,arg,ms=0){
    const target=await this.driver.evaluate(where,arg)
    if(!target)return null
    await this.aim(target,ms).catch(()=>{})
    return target
  }
  async capture(pitch){
    await this.until(h=>h.locked,1200,'').catch(async()=>{
      await this.press('KeyL')
      await this.until(h=>h.locked,1500,'The game did not capture the mouse')
    })
    const {yaw}=await this.state()
    return this.face(yaw,pitch??0,0)
  }
  // `tool` counts from one, like TOOLS in common.js. Four blades share the key 6, and each
  // press of it takes the next one.
  async equip(tool){
    const key=slotOf(tool-1)+1
    for(let i=0;i<5;i++){
      const {weapon}=await this.state()
      if(weapon===tool-1)return
      await this.press('Digit'+key)
      await this.reach(s=>s.weapon!==weapon,1500,'Key '+key+' did not change the tool')
    }
    throw Error('Key '+key+' never brought tool '+tool)
  }
  // Hold the trigger until this many shots left the barrel. The pause after each of them
  // begins anew, so slow frames cannot change the count.
  async shots(count){
    let fired=0,last=(await this.state()).cooldown
    await this.fire(0,()=>this.reach(({cooldown})=>{
      if(cooldown>last+.1)fired++
      last=cooldown
      return fired>=count
    },6000,'The weapon did not fire '+count+' times'))
  }
  // Space takes off and C comes down. Up to 0.16.0 there was F for both.
  async takeOff(){
    if((await this.state()).flying)return
    await this.hold(['Space'],0,()=>this.reach(s=>s.flying&&!s.grounded,2500,'Space did not take off'))
  }
  async land(){
    return this.hold(['KeyC'],0,()=>this.reach(s=>s.grounded&&!s.flying,9000,'C did not bring the player to the ground'))
  }
  // Whoever is seen pays for this as he does for a jump on the map, see reappear(). So R
  // goes on until it works.
  async returnToPlaza(){
    const home=s=>Math.hypot(s.eye[0]-plaza.x,s.eye[2]-plaza.z)<2&&Math.abs(wrap(s.yaw-plaza.yaw))<.02,end=clockIn(60)
    for(;;){
      await this.press('KeyR')
      const state=await this.reach(home,1500,'R did not return the player to the plaza').catch(error=>{if(Date.now()>end)throw error})
      if(state)return state
    }
  }
  // Like `until`, for the state of the city.
  async reach(test,ms,message){
    const end=clockIn(ms/1000)
    for(;;){
      const state=await this.state()
      if(state&&test(state))return state
      if(Date.now()>end)throw Error(message)
      await pause(35)
    }
  }

  // Walk or fly over the ground to a point, turning on the way as a player does.
  // The goal may move: then it is a question that is asked again and again. `keys`
  // stay down. Ends near the goal, or says how far it got.
  async walkTo(goal,{near=.7,keys=['KeyW'],seconds=12,pitch=0,stop}={}){
    const ask=typeof goal==='function'?goal:()=>goal
    let best=Infinity,state=await this.state(),arrived=false,at=await ask(),movedAt=state.time
    const over=cityClock(state.time,seconds)
    const way=()=>heading({x:state.eye[0],y:0,z:state.eye[2]},[at[0],0,at[2]]).yaw
    // Even two frames of a sprint are half a metre too far.
    if(at&&flat(state.eye,at)<=near)return {state,arrived:true,left:flat(state.eye,at)}
    if(at)await this.face(way(),pitch,90)
    for(const code of keys)await this.driver.keyDown(code)
    try{
      while(at&&!over(state.time)){
        state=await this.state()
        const left=flat(state.eye,at)
        if(left<=near||stop?.(state)){arrived=true;break}
        if(left<best-.15){best=left;movedAt=state.time}
        else if(state.time-movedAt>patience)break
        await this.lean(way()-state.yaw,pitch-state.pitch)
        if(typeof goal==='function')at=await ask()
      }
    }finally{for(const code of keys)await this.driver.keyUp(code)}
    return {state,arrived,left:at?flat(state.eye,at):null}
  }
  // Fly to a point in the air or beside something at sea, which may move. W only
  // carries the player along the ground, so Space and C correct the height.
  async flyTo(goal,{near=3,seconds=12,fast=60,stop}={}){
    const ask=typeof goal==='function'?goal:()=>goal,down=new Set()
    const keys=async(...wanted)=>{
      for(const code of [...down])if(!wanted.includes(code)){down.delete(code);await this.driver.keyUp(code)}
      for(const code of wanted)if(!down.has(code)){down.add(code);await this.driver.keyDown(code)}
    }
    let state=await this.state(),at=await ask()
    const over=cityClock(state.time,seconds)
    await this.takeOff()
    try{
      while(at&&!over(state.time)){
        state=await this.state()
        const left=flat(state.eye,at),rise=at[1]-state.eye[1]
        if(left<=near&&Math.abs(rise)<1.2||stop?.(state))return {state,arrived:true,left}
        const {yaw}=heading({x:state.eye[0],y:0,z:state.eye[2]},[at[0],0,at[2]]),off=wrap(yaw-state.yaw)
        const ahead=left>near&&(left<8?Math.abs(off)<.3:Math.abs(off)<.9)
        await keys(...(ahead?['KeyW']:[]),...(ahead&&left>fast?['ShiftLeft']:[]),...(Math.abs(rise)>.9?[rise>0?'Space':'KeyC']:[]))
        await this.lean(off,-.1-state.pitch,1)
        at=await ask()
      }
    }finally{await keys()}
    return {state,arrived:false,left:at?flat(state.eye,at):null}
  }
  // Get to a place on the ground however it goes: the map may put the player in
  // the air above a crowded street, and a car may stand in the way.
  async reachSpot(goal,{near=1.5,rounds=4,seconds=6}={}){
    let step=null
    for(let round=0;round<rounds;round++){
      const {flying,eye}=await this.state()
      if(flying&&eye[1]<6)await this.land()
      const far=flat(eye,goal)>14
      step=await this.walkTo(goal,{near,seconds,keys:far?['ShiftLeft','KeyW']:['KeyW']})
      if(step.arrived)break
      await this.hold([round%2?'KeyA':'KeyD'],350)
    }
    return step
  }
  async walk(points,options){
    let step
    for(const [i,point] of points.entries()){
      step=await this.walkTo(point,options)
      if(!step.arrived)return {...step,index:i}
    }
    return {...step,index:points.length}
  }
  // One small correction of the view while the keys stay down. The next look at
  // the state must see it, or slow frames would correct the same error twice.
  async lean(yaw,pitch,most=.5){
    const limit=v=>Math.max(-most,Math.min(most,v))
    const dx=Math.round(-limit(wrap(yaw))/.00208),dy=Math.round(-limit(pitch)/.00208)
    if(dx||dy)await this.driver.nudge(Math.max(-230,Math.min(230,dx)),Math.max(-200,Math.min(200,dy)))
    await this.frame(1)
  }

  // Travel by the map: open it, click on the spot, choose the height, confirm.
  // A click on the sign of a landmark selects the landmark, so then click a
  // little further away and walk the marker back with the arrow keys.
  async jumpTo(x,z,kind='street'){
    const [region,view]=mapOf(x,z)??[]
    if(!region)throw Error('No map shows '+Math.round(x)+', '+Math.round(z))
    let state
    for(const offset of [0,9,-9,18]){
      await this.openMap()
      await this.click('[data-map-region="'+region+'"]')
      const box=await this.driver.evaluate(()=>{
        const {x,y,width,height}=document.getElementById('island').getBoundingClientRect()
        return [x,y,width,height]
      })
      const u=((x+offset-view.x)/view.r+1)/2,v=((z-view.z)/view.r+1)/2
      await this.clickAt(box[0]+box[2]*u,box[1]+box[3]*v)
      for(let i=0;i<Math.abs(offset);i++)await this.press(offset>0?'ArrowLeft':'ArrowRight',12)
      await this.reappear(kind)
      state=await this.state()
      if(flat(state.eye,[x,0,z])<8)return state
    }
    return state
  }
  // Travel to the middle of a bridge. The map has no button for that any more.
  async jumpToBridge(k,kind='air'){
    const [x,z]=await this.driver.evaluate(k=>{
      const decks=__tour.run().arena.bridges.find(b=>b.k===k).units.filter(u=>u.role==='deck').map(u=>u.home??u.p)
      return ['x','z'].map(axis=>decks.reduce((sum,p)=>sum+p[axis],0)/decks.length)
    },k)
    return this.jumpTo(x,z,kind)
  }
  // The button of a district puts the marker on the crossing nearest to its middle.
  async jumpToDistrict(id,kind='street'){
    await this.openMap()
    await this.click('[data-map-region="'+id+'"]')
    await this.reappear(kind)
    return this.state()
  }
}
