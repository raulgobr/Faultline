import {ID,TAU,UP,clamp,quat,vec} from './common.js'
import {GATES,DECK as UPSTAIRS} from './areas/concourse-plan.js'
import {FLOOR,toWorld} from './ramp-plan.js'
import {blame} from './score.js'

// A passenger bridge for the solver: floors, walls and roofs that one can walk through
// and that stop a shot. It hangs at its pier. Without the floor of the pier, or after a
// hard blow, it comes down in five pieces.
const SEEN=130,LOSE=170             // metres to the player at which it has a body
const MASS=26,STRENGTH=150          // tonnes, and how much it takes
const BOLT=9.65,KNOCK=5            // metres of the blast that does 100, and what 1 m/s does
const WALL=.14,HIGH=2.55,SLAB=.24
const PARTS=[['house',6,[2.9,7.1,2.9]],['inner',5,null],['outer',6,null],['bogie',4,[3.9,1.9,1.5]],['cab',5,[3.6,3.2,3.8]]]
const tilt=quat(),back=quat(),spot={},X=vec(1)
const turned=(yaw,pitch=0)=>quat().setFromAxisAngle(UP,yaw).multiply(tilt.setFromAxisAngle(X,pitch))

// Boxes around the floor of the round house, in the frame of the stand.
export function hullsOf({at,cab,long,yaw}){
  const list=[],drop=UPSTAIRS-cab.y,pitch=Math.atan2(drop,long),c=Math.cos(pitch)
  const add=(x,y,z,w,h,l,a=0,b=0)=>list.push({p:vec(x-at.x,y-UPSTAIRS,z-at.z),q:turned(a,b),s:vec(w,h,l)})
  const to=Math.atan2(0,Math.sign(at.wall-at.z)||1),gap=Math.abs(at.wall-at.z)
  add(at.x,UPSTAIRS-SLAB/2,at.z,3.7,SLAB,3.7);add(at.x,UPSTAIRS+HIGH+.1,at.z,3.8,.2,3.8)
  add(at.x,UPSTAIRS/2-.3,at.z,1.3,UPSTAIRS-.6,1.3)
  // Round it goes, but not where one comes in and goes out.
  for(let i=0;i<10;i++){
    const a=i/10*TAU,free=b=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))>.72
    if(free(to)&&free(yaw))add(at.x+Math.sin(a)*1.85,UPSTAIRS+HIGH/2,at.z+Math.cos(a)*1.85,1.2,HIGH,WALL,a)
  }
  add(at.x,UPSTAIRS-SLAB/2,(at.z+at.wall)/2,2.6,SLAB,gap)
  for(const s of [-1,1])add(at.x+s*1.3,UPSTAIRS+HIGH/2,(at.z+at.wall)/2+Math.sign(at.wall-at.z)*.8,WALL,HIGH,Math.max(.4,gap-1.6))
  // Both tunnels in one.
  const from=1.3,size=(long-.6-from)/c,m=(from+long-.6)/2,mid=(side,y)=>[at.x+Math.sin(yaw)*m+Math.cos(yaw)*side,UPSTAIRS-drop*m/long+y,at.z+Math.cos(yaw)*m-Math.sin(yaw)*side]
  add(...mid(0,-SLAB/2),2.7,SLAB,size,yaw,pitch);add(...mid(0,HIGH),2.8,.2,size,yaw,pitch)
  for(const s of [-1,1])add(...mid(s*1.3,HIGH/2),WALL,HIGH,size,yaw,pitch)
  const end=(x,z)=>[cab.x+Math.cos(cab.turn)*x+Math.sin(cab.turn)*z,cab.z-Math.sin(cab.turn)*x+Math.cos(cab.turn)*z]
  const [cx,cz]=end(0,.2)
  add(cx,cab.y-SLAB/2,cz,3.5,SLAB,3.4,cab.turn);add(cx,cab.y+HIGH+.1,cz,3.6,.2,3.6,cab.turn)
  const d=long*.68,bx=at.x+Math.sin(yaw)*d,bz=at.z+Math.cos(yaw)*d
  add(bx,1,bz,3.7,1.7,1.4,yaw)
  for(const s of [-1,1])add(bx+s*1.6*Math.cos(yaw),(1.8+UPSTAIRS-drop*d/long)/2,bz-s*1.6*Math.sin(yaw),.3,UPSTAIRS-drop*d/long-2,.3,yaw)
  return list
}

export class Solid{
  constructor(bridge,arena){
    const gate=GATES.find(g=>g.id===bridge.stand.id)
    // A charge on something with a `rail` asks for its `rakes`, see trail() in charges.js.
    Object.assign(this,{bridge,arena,body:null,health:STRENGTH,rakes:[],
      // The length of the pier that carries it.
      deck:arena.structures?.list.filter(s=>s.def?.name==='Pier '+gate.pier).map(s=>s.ids.get('deck'+gate.length)).find(Boolean)??null})
  }
  // Once in a while.
  watch(eye){
    const {bridge,arena}=this
    if(this.deck&&!this.deck.standing||this.health<=0){this.fall();return}
    const root=toWorld(bridge.stand,bridge.at.x,bridge.at.z,spot),d=Math.hypot(root.x-eye.x,root.z-eye.z)
    bridge.held=!!this.body&&this.holds(eye)
    if(this.body&&(d>LOSE||bridge.moving&&!bridge.held))this.leave()
    else if(!this.body&&d<SEEN&&!bridge.moving&&arena.physics?.attach){
      this.body={kind:'jetbridge',name:'Passenger bridge',p:vec(root.x,FLOOR+UPSTAIRS,root.z),q:bridge.heading.clone(),s:vec(4,3,bridge.long),hulls:hullsOf(bridge),mass:MASS,rail:this,active:false}
      arena.physics.attach(this.body,true)
    }
  }
  // Nobody pulls the floor away from under somebody who stands in it.
  holds({x,y,z}){
    const {bridge}=this,{cab}=bridge
    return y>FLOOR+cab.y-.5&&y<FLOOR+UPSTAIRS+3&&this.beside(x,z)<2.2
  }
  // Metres from the line between the round house and the door.
  beside(x,z){
    const {at,stand,tip}=this.bridge,root=toWorld(stand,at.x,at.z,spot),dx=tip.x-root.x,dz=tip.z-root.z
    const t=clamp(((x-root.x)*dx+(z-root.z)*dz)/(dx*dx+dz*dz),0,1)
    return Math.hypot(x-root.x-dx*t,z-root.z-dz*t)
  }
  leave(){
    if(this.body?.body)this.arena.physics.remove(this.body)
    this.body=null
  }
  // A car, a wreck or the beam has struck it, see kick() in arena.js.
  push(obj,impulse){this.harm(KNOCK*impulse.length()/MASS)}
  // From the middle of the tunnels, not from the round house alone.
  blast(p,radius){
    const d=Math.max(0,Math.hypot(this.beside(p.x,p.z),p.y-FLOOR-UPSTAIRS-1.2)-1.7)
    if(d<radius)this.harm(100*radius/BOLT*(1-d/radius)**1.4)
  }
  harm(amount){
    if(amount<2)return
    this.health-=amount
    this.unpaid=!!this.arena.unpaid
  }
  fall(){
    const {bridge,arena}=this,pieces=piecesOf(bridge),down=vec(0,-1)
    this.leave()
    bridge.broken=true
    for(const {p,q,s,mass,parts,hulls} of pieces)arena.addRubble({kind:'rubble',rubble:true,ride:true,active:true,p,q,s,mass,parts,hulls},arena.scatter(1.1).add(down),false)
    const {p}=pieces[2]
    arena.emit('steelBreak',p.clone(),7,UP,pieces[2])
    arena.emit('dust',p.clone(),8,UP)
    // For its pier somebody has been paid already.
    if(this.health<=0)blame(arena,this.unpaid,()=>arena.award(p,900,'structure'))
  }
}
// The pieces that it breaks into: what draw() of the bridge shows, sorted by piece.
function piecesOf(bridge){
  const list=[]
  let piece=null
  const into={
    // For the solver a piece ends where the next one begins: `hidden` metres of it are
    // inside of that one, and bodies that overlap would burst apart.
    next(p,q,size,hidden){
      const [,mass,own]=PARTS[list.length],s=vec(...(own??size))
      piece={p:p.clone(),q:q.clone(),s,mass,parts:[],hulls:[{p:vec(0,0,-hidden/2),q:ID,s:vec(s.x,s.y,s.z-hidden)}]}
      list.push(piece)
    },
    add(shape,p,s,q,color,mat){
      back.copy(piece.q).conjugate()
      piece.parts.push({p:p.clone().sub(piece.p).applyQuaternion(back),q:back.clone().multiply(q),s:s.clone(),color,mat,shape,param:0})
    }
  }
  bridge.parts(into,0)
  return list
}
