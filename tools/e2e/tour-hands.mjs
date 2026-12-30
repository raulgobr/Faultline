// The tour plays with the same keys and mouse as the pilot of the play test. It
// knows exactly where the player stands and looks, so it can hit a person at
// ten metres, follow a staircase and keep a tank on the road.
import {Pilot,heading} from './pilot.mjs'
import {pause} from './wait.mjs'

const wrap=angle=>Math.atan2(Math.sin(angle),Math.cos(angle))
const flat=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2])
// The map shows these squares, see `views` in src/map.js.
const views={central:{x:0,z:0,r:257},north:{x:56,z:-601,r:198}}
const aligned=.004,patience=1700

export class Hands extends Pilot{
  state(){return this.driver.evaluate(()=>window.__tour.state())}
  // The mouse and the keys reach the city with the next frame, not before.
  frame(count=2){
    return this.driver.evaluate(count=>new Promise(done=>{
      const next=()=>count-->0?window.__tour.raf(next):done()
      next()
    }),count)
  }

  async face(yaw,pitch,ms=120){
    for(let round=0;round<9;round++){
      const now=await this.state()
      const errors=[wrap(yaw-now.yaw),pitch-now.pitch]
      if(Math.max(...errors.map(Math.abs))<aligned)return now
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
  async equip(slot){
    if((await this.state()).weapon===slot-1)return
    await this.press('Digit'+slot)
    await this.reach(s=>s.weapon===slot-1,1500,'Key '+slot+' did not change the tool')
  }
  // Like `until`, for the state of the city.
  async reach(test,ms,message){
    const end=Date.now()+ms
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
    const ask=typeof goal==='function'?goal:()=>goal,end=Date.now()+seconds*1000
    let best=Infinity,movedAt=Date.now(),state=await this.state(),arrived=false,at=await ask()
    const way=()=>heading({x:state.eye[0],y:0,z:state.eye[2]},[at[0],0,at[2]]).yaw
    if(at&&flat(state.eye,at)>near)await this.face(way(),pitch,90)
    for(const code of keys)await this.driver.keyDown(code)
    try{
      while(at&&Date.now()<end){
        state=await this.state()
        const left=flat(state.eye,at)
        if(left<=near||stop?.(state)){arrived=true;break}
        if(left<best-.15){best=left;movedAt=Date.now()}
        else if(Date.now()-movedAt>patience)break
        await this.lean(way()-state.yaw,pitch-state.pitch)
        if(typeof goal==='function')at=await ask()
      }
    }finally{for(const code of keys)await this.driver.keyUp(code)}
    return {state,arrived,left:at?flat(state.eye,at):null}
  }
  async walk(points,options){
    let step
    for(const [i,point] of points.entries()){
      step=await this.walkTo(point,options)
      if(!step.arrived)return {...step,index:i}
    }
    return {...step,index:points.length}
  }
  // One small correction of the view while the keys stay down.
  async lean(yaw,pitch,most=.5){
    const limit=v=>Math.max(-most,Math.min(most,v))
    const dx=Math.round(-limit(wrap(yaw))/.00208),dy=Math.round(-limit(pitch)/.00208)
    if(dx||dy)await this.driver.nudge(Math.max(-230,Math.min(230,dx)),Math.max(-200,Math.min(200,dy)))
    await pause(30)
  }

  // Travel by the map: open it, click on the spot, choose the height, confirm.
  // A click on the sign of a landmark selects the landmark, so then click a
  // little further away and walk the marker back with the arrow keys.
  async jumpTo(x,z,kind='street'){
    const [region,view]=Object.entries(views).find(([,v])=>Math.abs(x-v.x)<v.r-4&&Math.abs(z-v.z)<v.r-4)??[]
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
  async reappear(kind){
    await this.click('[data-landing="'+kind+'"]')
    await this.click('#jump')
    await this.until(h=>!h.map,1500,'Reappear did not close the map')
    return this.capture({street:0,roof:-.18,air:-.32}[kind])
  }
}
