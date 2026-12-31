import {MAT as M,PITCH,clamp,part,rot} from './common.js'
import {Batch} from './batches.js'
import {onLand} from './world.js'

// Cracks that an earthquake opens in the streets. A crack is a jagged line of
// short lengths: a dark gap, and beside it here and there a lifted slab of
// asphalt, so that one side of the road stands a hand's breadth higher. They
// stay for the rest of the run, and cost nothing once they are drawn.
const KERB=7.5                     // metres from the middle of a street
const ROAD=.034,WALK=.252          // just above the paint, and above the paving
const MOST=9                       // cracks in one city, the oldest one closes
const GAP=0x050404,TAR=0x3b3c40,PAVED=0x8f8a80
const across=v=>v-Math.round(v/PITCH)*PITCH
export const inStreet=(x,z)=>Math.abs(across(x))<KERB||Math.abs(across(z))<KERB
const heightOf=(x,z)=>inStreet(x,z)?ROAD:WALK

// Points of a broken line that keeps its general direction.
function wander(random,x,z,turn,length,out=[]){
  let way=turn,left=length
  out.push([x,z])
  while(left>0){
    const step=.4+random()*.8
    way=turn+(way-turn)*.3+(random()-.5)*2
    x+=Math.sin(way)*step
    z+=Math.cos(way)*step
    left-=step
    out.push([x,z])
  }
  return out
}

export class Cracks{
  constructor(arena){
    this.arena=arena
    this.list=[]
    this.revision=0
    this.shown=-1
    this.scene=null
  }
  // From a place on the road along the street, with a few side branches.
  // Returns the crack, or null where there is no road to break.
  open(x,z,turn,length,width){
    const {arena}=this,random=()=>arena.random()
    const trunk=wander(random,x,z,turn,length),lines=[trunk]
    for(let i=2;i<trunk.length-1;i++)if(random()<.1){
      lines.push(wander(random,...trunk[i],turn+(random()<.5?-1:1)*(.6+random()*.7),2+random()*5))
    }
    const crack={x,z,lines,parts:[],pieces:[],grown:0,width}
    lines.forEach((line,n)=>this.build(crack,line,n?width*.45:width,random))
    if(crack.pieces.length<4)return null
    this.list.push(crack)
    if(this.list.length>MOST)this.list.shift()
    this.revision++
    return crack
  }
  build(crack,line,width,random){
    for(let i=1;i<line.length;i++){
      const [x0,z0]=line[i-1],[x1,z1]=line[i],x=(x0+x1)*.5,z=(z0+z1)*.5
      if(!this.solid(x,z))continue
      const along=i/line.length,wide=Math.max(.05,width*Math.sin(Math.PI*clamp(along,.08,.92))*(.45+1.1*random()))
      const length=Math.hypot(x1-x0,z1-z0),yaw=Math.atan2(x1-x0,z1-z0),y=heightOf(x,z),q=rot(0,yaw)
      const from=Math.hypot(x-crack.x,z-crack.z)
      crack.pieces.push({from,part:part(x,y,z,wide*1.2,.012,length*1.25+wide*.4,GAP,M.WALL,q,random()<.5?'slabA':'slabB')})
      if(wide<.13||random()>.3)continue
      // The lip of the higher side leans down towards the sound road.
      const side=random()<.5?-1:1,reach=.7+random()*.9,rise=.05+random()*.09,tilt=Math.atan2(rise,reach)
      const off=side*(wide*.5+reach*.5),cx=x+Math.cos(yaw)*off,cz=z-Math.sin(yaw)*off
      if(heightOf(cx,cz)!==y||!this.solid(cx,cz))continue
      crack.pieces.push({from:from+.6,part:part(cx,y+rise*.5-.035,cz,reach,.07,length*1.3,y===ROAD?TAR:PAVED,
        y===ROAD?M.ROAD:M.CONCRETE,rot(0,yaw).multiply(rot(0,0,-side*tilt)),random()<.5?'slabA':'slabB')})
    }
  }
  // Open ground without a building, a pit or water.
  solid(x,z){
    const {arena}=this
    if(!onLand(x,z,1))return false
    if(Math.abs(arena.streetHeight({x,z}))>.05)return false
    for(const b of arena.city.towers)if(b.rows.length&&Math.abs(x-b.x)<b.w*.5+.4&&Math.abs(z-b.z)<b.d*.5+.4)return false
    return true
  }
  // The gap runs outwards at a few metres a second.
  step(dt){
    for(const crack of this.list){
      if(crack.grown===Infinity)continue
      crack.grown+=dt*(4+crack.width*18)
      let rest=0
      for(const piece of crack.pieces)if(piece.part){
        if(piece.from>crack.grown){rest++;continue}
        crack.parts.push(piece.part)
        piece.part=null
        this.revision++
      }
      if(!rest){crack.grown=Infinity;crack.pieces.length=0}
    }
  }
  draw(scene){
    if(this.shown===this.revision&&this.scene===scene)return
    this.scene=scene
    this.shown=this.revision
    const batch=new Batch()
    for(const crack of this.list)batch.parts(crack.parts)
    scene.world.put(this,batch)
  }
}
