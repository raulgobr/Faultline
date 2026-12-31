// Drives whatever the player sits in with W, A, S and D, by looking at where it
// points and where it should go. Works for tracks, wheels and rudders alike.
import {clockIn,slack} from './tour-slack.mjs'

const flat=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2])
// How far to the right the goal lies, and how far ahead, as shares of one.
export function bearing({p,forward:[fx,fz]},goal){
  const x=goal[0]-p[0],z=goal[2]-p[2],d=Math.hypot(x,z)||1
  return {side:(z*fx-x*fz)/d,ahead:(x*fx+z*fz)/d,left:d}
}

// The free way ahead in 24 directions, at the height of a bow and as wide as
// the vehicle. Runs in the page.
const freeWays=([height,half,reach])=>{
  const {arena,player}=__tour.run(),{obj}=player.craft,out=[]
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12,x=Math.sin(a),z=Math.cos(a)
    let free=reach
    for(const s of [-half,0,half]){
      const from=player.eye.clone().set(obj.p.x+z*s,obj.p.y+height,obj.p.z-x*s),dir=player.eye.clone().set(x,0,z)
      const hit=arena.physics.ray(from,dir,reach,obj,false)
      free=Math.min(free,hit?.dist??reach)
      // Tracks and tyres stay on land, hulls on the water.
      const wet=__tour.overWater(obj.p.x,obj.p.z)
      for(let d=6;d<free;d+=6)if(__tour.overWater(from.x+x*d,from.z+z*d)!==wet)free=d-6
    }
    out.push([x,z,free])
  }
  return out
}

export class Wheel{
  constructor(stage){
    this.stage=stage
    this.hands=stage.hands
    this.down=new Set()
    this.metres=0
    this.fastest=0
  }
  async keys(...wanted){
    const {driver}=this.hands
    for(const code of [...this.down])if(!wanted.includes(code)){this.down.delete(code);await driver.keyUp(code)}
    for(const code of wanted)if(!this.down.has(code)){this.down.add(code);await driver.keyDown(code)}
  }
  async craft(){
    const {craft}=await this.stage.state()
    if(!craft)return null
    if(this.last)this.metres+=flat(this.last,craft.p)
    this.last=craft.p
    this.fastest=Math.max(this.fastest,Math.abs(craft.speed??0))
    return craft
  }
  // Steer to a point. Ends there, when `stop` says so, after so many seconds, or
  // when nothing moves any more. Says which.
  async to(goal,{near=6,seconds=14,boost=false,stop,look=true,patience=3500}={}){
    const end=clockIn(seconds)
    let since=Date.now(),still=null,before=0
    try{
      for(;;){
        const craft=await this.craft()
        if(!craft)return 'out'
        if(stop?.(craft,this))return 'stopped'
        const {side,ahead,left}=bearing(craft,goal)
        if(left<near)return 'there'
        if(Date.now()>end)return 'late'
        still??=craft.p
        if(flat(still,craft.p)>1.2){still=craft.p;since=Date.now()}
        else if(Date.now()-since>patience*slack())return 'stuck'
        // The hull keeps turning for a moment after the key is up. Let go early.
        const lead=side+(side-before)*4
        before=side
        const turn=ahead<.1?(side<0?'KeyA':'KeyD'):lead>.07?'KeyD':lead<-.07?'KeyA':null
        const gas=ahead<-.3&&Math.abs(craft.speed)>4?[]:['KeyW']
        await this.keys(...gas,...(turn?[turn]:[]),...(boost?['ShiftLeft']:[]))
        if(look)await this.watch(craft)
        else await this.hands.frame(1)
      }
    }finally{await this.keys()}
  }
  // Back off from whatever is in the way.
  async back(seconds=1.4){
    await this.keys('KeyS')
    await this.stage.wait(seconds)
    await this.keys()
  }
  // Turn the view slowly the way the vehicle goes.
  async watch({forward:[x,z]}){
    const {yaw,pitch}=await this.stage.state()
    await this.hands.lean(Math.atan2(-x,-z)-yaw,-.12-pitch,.12)
  }
  // Drive about the city for so many metres, always where there is most room.
  async wander(metres,{seconds=20,boost=false,height=0,half=1.9,reach=90}={}){
    const end=clockIn(seconds),from=this.metres
    while(this.metres-from<metres&&Date.now()<end){
      const craft=await this.craft()
      if(!craft)break
      const ways=await this.stage.ask(freeWays,[height,half,reach]),[fx,fz]=craft.forward
      // Going on ahead is worth more than turning round.
      const best=ways.map(([x,z,free])=>({x,z,free,worth:free*(1+.35*(x*fx+z*fz))})).sort((a,b)=>b.worth-a.worth)[0]
      const far=Math.max(8,best.free-7),goal=[craft.p[0]+best.x*far,0,craft.p[2]+best.z*far]
      const how=await this.to(goal,{near:7,seconds:Math.min(9,(end-Date.now())/1000/slack()),boost,stop:(_,w)=>w.metres-from>=metres})
      if(how==='stuck')await this.back()
    }
    return Math.round(this.metres-from)
  }
}

// Stand beside a vehicle, look at it and get in with Z. Returns the craft.
export async function getIn(stage,where,arg){
  const {hands}=stage
  for(let round=0;round<3;round++){
    const thing=await stage.ask(where,arg)
    if(!thing)return null
    const {p,size,forward:[fx,fz]}=thing,out=(size?.[0]??2.5)*.5+1.6
    const {eye}=await stage.state()
    // Whichever side is nearer.
    const sides=[1,-1].map(s=>[p[0]-fz*s*out,0,p[2]+fx*s*out]).sort((a,b)=>flat(a,eye)-flat(b,eye))
    if(flat(eye,p)>out+2.6)await hands.walkTo(sides[0],{near:1.1,seconds:7,keys:flat(eye,p)>16?['ShiftLeft','KeyW']:['KeyW']})
    await hands.aim([p[0],p[1]+.3,p[2]],80).catch(()=>{})
    await hands.press('KeyZ')
    const state=await hands.reach(s=>s.craft,900,'').catch(()=>null)
    if(state)return state.craft
  }
  return null
}
