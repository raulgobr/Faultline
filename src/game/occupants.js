import {H, MAT, vec, seeded, clamp, TAU} from './common.js'
import {CrowdRig} from './crowd-model.js'
import {Sightlines} from './occlusion.js'
import {localStyles} from './crowd-folk.js'

// Each occupied storey has its own set of people. Only the bays visible to
// this camera need skeletons. A wall stamp prevents samples from a person
// on another floor or another building from appearing in the wrong glass.
const front=vec(), rel=vec()
const ranges=[61,84,108], limits=[148,263,390]
const smooth=x=>x*x*(3-2*x)
const sideOf=n=>n.z>.5?0:n.x>.5?1:n.z<-.5?2:3
export function roomStamp(b,f,side){
  return 2+(((b.roomBase??b.index*40)+f)*4+side)
}

// Is this pane one of the painted windows that people stand behind?
const painted=({mat})=>mat>=MAT.FACADE&&mat<MAT.ROOF
// Houses on the shores get their residents when the player comes this much
// closer than they can be seen from, or when something happens to the house.
const EARLY=45

export class Occupants{
  constructor(towers,wardrobe,score){
    this.towers=towers
    this.score=score
    this.wardrobe=wardrobe
    this.sight=new Sightlines()
    this.rig=new CrowdRig()
    this.walls=new WeakMap()
    this.styles=[]
    this.visible=[]
    this.spans=[]
    this.candidates=[]
    this.pose={p:vec(),face:vec(),role:'civilian',airborne:false,recover:0}
    // The view and time of the last build. `version` counts the builds.
    this.version=0
    this.last={time:-1,detail:-1,storeys:-1,near:false,eye:vec(),forward:vec()}
    this.open=[false,false,false,false]
    const rng=seeded(57219)
    for(let i=0;i<128;i++)this.styles.push(wardrobe('civilian',rng))
    this.addresses=[]
    this.count=0
    // Nobody is at home, a switch of the sandbox, see rules-town.js.
    this.vacant=false
    // The RGB555 buffer holds 14 address bits. Pack the original storeys
    // consecutively, keeping 15000 and above free for vehicle cabins.
    let levelBase=0
    for(const b of towers){
      b.roomBase=levelBase
      levelBase+=b.floorsAtStart??b.rows.length
      if(!Number.isInteger(b.index)||!b.rows.length)continue
      const entry={b,distance:0,levels:[],alarm:Infinity,attached:b.rows.length,rows:null}
      this.addresses.push(entry)
      this.walls.set(b,entry)
      if(b.area)this.number(entry)
      else this.furnish(entry,b.rows,this.styles)
    }
  }
  // The number of the room behind every pane. No two storeys of the world share
  // one, so nobody shows up in two windows. The renderer reads them once, long
  // before anybody moves in.
  number(entry){
    const {b}=entry
    entry.rows=b.rows.slice()
    for(const row of b.rows)for(const tile of row.tiles)if(tile.wall)for(const panel of tile.parts)
      if(painted(panel))this.address(b,row,tile,panel)
  }
  // Returns the side of the building that the pane is on.
  address(b,row,tile,panel){
    front.set(0,0,1).applyQuaternion(panel.q)
    const side=sideOf(front)
    // Both windows of a corner have a view of the same desks.
    // Preserve the actual side key for escape and hit testing.
    panel.room=panel.suite>=4096?roomStamp(b,row.f,tile.j===0?2:0):roomStamp(b,row.f,side)
    return side
  }
  // The record of a building, with everybody who lives or works there.
  house(b){
    const entry=this.walls.get(b)
    if(entry?.rows){
      const {rows}=entry
      entry.rows=null
      this.furnish(entry,rows,localStyles(this.wardrobe,b.area)??this.styles)
    }
    return entry
  }
  furnish(entry,rows,styles){
    const {b}=entry,rand=seeded(852823+b.index*562031)
    for(const row of rows){
      const level=[]
      entry.levels.push(level)
      for(const tile of row.tiles)if(tile.wall){
        if(tile.stations)tile.stations.length=0
        for(const panel of tile.parts)if(painted(panel))this.moveIn(b,row,tile,panel,level,rand,styles)
      }
    }
  }
  // The people behind one window.
  moveIn(b,row,tile,panel,level,rand,styles){
    const side=this.address(b,row,tile,panel),key=roomStamp(b,row.f,side)
    const bay={p:panel.p,side,key,glass:panel.room,tile,nx:Math.round(front.x),nz:Math.round(front.z),
      style:b.style,brick:!!b.residential&&row.f>0,lobby:row.f===0,people:[]}
    const previous=level.at(-1)
    if(panel.suite>=4096&&previous?.tile===tile){
      bay.adjacent={p:previous.p,nx:previous.nx,nz:previous.nz}
      previous.adjacent={p:bay.p,nx:bay.nx,nz:bay.nz}
    }
    level.push(bay)
    // Adjacent rooms share a pattern of activity, not a row of people
    // standing at identical distances on the glass line.
    const grouped=rand()<(b.residential?.35:row.f===0?.8:.67)
    const n=grouped?(rand()<.25?3:2):rand()<.16?0:1
    const pair=grouped&&rand()<.46
    const middle=(rand()-.5)*(n===1?2.94:n===2?1.27:.59)
    const spacing=pair?1.12+rand()*.36:1.55+rand()*.24
    for(let k=0;k<n;k++){
      const along=middle+(k-(n-1)*.5)*spacing
      const seated=row.f>0&&!pair&&!b.residential&&rand()<.39
      const walking=!seated&&!pair&&rand()<.43
      const facing=pair?(k?-1:1)*1.46:seated?Math.PI*.82*(rand()<.5?1:-1):TAU*rand()
      const person={along,depth:seated?1.21+rand()*.57:.71+rand()*1.84,
        seed:rand()*TAU,pace:.84+rand()*.5,
        style:styles[rand()*styles.length|0],facing,seated,walking,
        talking:pair,phone:!pair&&!seated&&!walking&&rand()<.56,away:false,status:'room'}
      if(seated)this.desk(bay,person)
      bay.people.push(person)
      this.count++
    }
  }
  desk(bay,person){
    const {p,nx,nz,tile}=bay,{along,depth}=person
    const at=vec(p.x+nz*along-nx*depth,p.y-H*.5+.013,p.z-nx*along-nz*depth)
    const station={p:at,yaw:bay.side*Math.PI*.5+person.facing,size:person.style.size}
    person.station=station
    bay.furnished=true
    tile.stations??=[]
    tile.stations.push(station)
  }
  alarm(b,time){
    const block=this.house(b)
    if(block)block.alarm=Math.min(block.alarm,time)
  }
  // Keep the original record when its street actor is recycled. A missing
  // floor alone never establishes a casualty or a successful evacuation.
  status(person,next){
    if(!person||person.status===next)return
    const change=Number(next==='displaced')-Number(person.status==='displaced')
    if(change&&this.score)this.score.displaced=(this.score.displaced??0)+change
    person.status=next
    person.away=true
  }
  detachRoom(b,bay,now){
    // Whoever had time to leave is out and not missing, see vacancy.js.
    const fate=this.score?.isEmpty?.(b)?'evacuated':'displaced'
    for(const person of bay.people){
      if(person.detached||person.status==='dead'||person.status==='evacuated')continue
      person.detached=true
      if(person.status==='active')continue
      const job=person.trip
      if(job){
        // A person who already reached the lobby can still use its
        // surviving doors. Everyone else on that lost route is unconfirmed.
        if(!job.hole&&b.rows.length&&now>=job.lobbyAt){
          job.inLobby=true
          this.status(person,'transit')
          continue
        }
        job.cancelled=true
        person.trip=null
      }
      this.status(person,fate)
    }
  }
  lostSupports(block,broken,now){
    const b=block.b
    // A tile owns its ceiling. Only a room directly ABOVE this missing
    // slab loses its floor. A breached wall alone can still shelter people.
    for(const t of broken){
      if(!t.wall||t.alive)continue
      const f=Math.floor((t.p.y-b.base)/H)
      if(f+1>=b.rows.length||b.rows[f]?.tiles[t.i*b.nz+t.j]!==t)continue
      for(const bay of block.levels[f+1]){
        if(bay.tile.i===t.i&&bay.tile.j===t.j)this.detachRoom(b,bay,now)
      }
    }
  }
  detach(b,now){
    const block=this.house(b)
    if(!block)return
    // Visit each lost storey once, without producing a second crowd.
    while(block.attached>b.rows.length){
      for(const bay of block.levels[--block.attached])this.detachRoom(b,bay,now)
    }
  }
  // Hold a place in the queue without making the model disappear from
  // the window. An upper-floor route includes two stair flights per level
  // plus the walk from the room and through the lobby.
  reserve(job,now){
    const {tower:b,place,hole,offset=0}=job
    if(!b.rows.length)return false
    const block=this.house(b)
    if(!block)return true
    this.alarm(b,now)
    const side=place==='x'?(job.side>0?1:3):(job.side>0?0:2)
    const count=b.rows.length
    const first=hole?job.floor:(block.reservations||0)%Math.min(6,count)
    for(let k=0;k<(hole?1:count);k++){
      const f=(first+k)%count
      const bays=block.levels[f]
      for(let pass=0;pass<(hole?1:2);pass++)for(const bay of bays){
        const tile=bay.tile
        if(hole?tile!==hole:(!tile.alive||!pass&&bay.side!==side))continue
        if(f>0&&!b.rows[f-1].tiles[tile.i*b.nz+tile.j]?.alive)continue
        const a=bay.people.find(a=>!a.away&&!a.trip&&
          (!hole||this.locate(a,bay,now,block.alarm,f).visibility>.56))
        if(!a)continue
        job.room=bay
        job.floor=f
        job.row=b.rows[f]
        job.resident=a
        job.style=a.style
        a.trip=job
        if(hole){
          job.leftAt=now
        }else{
          block.reservations=(block.reservations||0)+1
          const leave=block.alarm+.15+f*.14+a.seed*.44+(a.seated?.41:.1)+1.41
          job.leftAt=Math.max(now,leave)
          const lobby=(place==='x'?b.w:b.d)*.5+Math.abs(offset)
          const toCore=Math.max(0,Math.hypot(bay.p.x-b.x,bay.p.z-b.z)-a.depth-3.5)
          const walk=f?toCore+lobby:bay.side===side?1.4+Math.abs(a.along-offset):lobby+toCore
          job.at+=job.leftAt-now+(walk/3.78+f*2.85)/a.pace
          job.lobbyAt=job.at-(f?lobby:walk)/3.78/a.pace
        }
        return true
      }
    }
    return false
  }
  // Place the model in world space so it moves in parallax behind the
  // mullions. A disturbance propagates up the building, then the window
  // progressively empties as the occupants move toward the stair core.
  locate(a,bay,time,alarm,f){
    const p=this.pose
    const t=time*a.pace, w=t+a.seed
    const reaction=time-alarm-.15-f*.14-a.seed*.44
    const panic=reaction>0
    const run=clamp(reaction-(a.seated?.41:.1),0,3)
    const walk=a.walking?Math.sin(w*.69):0
    let along=a.along+walk*.94, depth=a.depth+(a.seated?0:.04*Math.sin(w*1.41))
    const yaw=bay.side*Math.PI*.5
    let heading=a.walking?Math.tanh(Math.cos(w*.69)*7)*1.57:a.seated?a.facing:a.facing+Math.sin(w*.92)*.135
    if(panic){
      const turn=smooth(clamp(reaction*2.7,0,1))
      heading+=(Math.PI*Math.sign(heading||1)-heading)*turn
      depth+=run*run*1.79
      along+=run*.29*Math.cos(a.seed)
      // Step past the desk on its open side before turning to the core.
      if(a.seated){
        const side=Math.sign(a.facing)
        const slide=smooth(clamp(run/.49,0,1))
        along-=side*.79*slide
        heading+=side*.94*Math.sin(Math.PI*clamp(run/.71,0,1))
      }
    }
    p.p.set(bay.p.x+bay.nz*along-bay.nx*depth,bay.p.y-H*.5+.013,bay.p.z-bay.nx*along-bay.nz*depth)
    p.face.set(Math.sin(heading+yaw),0,Math.cos(heading+yaw))
    p.phase=panic?run*run*5.4+a.seed:walk*8.46+w*.12
    p.speed=panic?Math.min(4.5,run*3.58):a.walking?Math.abs(Math.cos(w*.69))*.74*a.pace:0
    p.panic=panic?1:0
    p.style=a.style
    p.seated=a.seated?1-smooth(clamp(reaction*2.6,0,1)):0
    p.phone=a.phone&&!panic
    p.talking=a.talking&&!panic
    p.gesture=w
    p.visibility=1-smooth(clamp((run-.87)/.54,0,1))
    return p
  }
  // Compose the conversational pose only for the visible model. The same
  // locate() result is used to transfer a resident to the street simulation.
  expression(p,a,bay,time,lod,alarmAge){
    p.bodyYaw=p.gaze=p.nod=p.speech=0
    if(p.panic)return
    if(lod===2){p.speech=.49;return}
    const w=p.gesture
    if(a.walking&&Math.cos(w*.69)<0)p.phase=-p.phase
    if(!p.talking){
      p.gaze=Math.sin(w*.83)*(a.phone ? .038 : a.seated ? .08 : .18)
      p.nod=(a.seated ? .142 : a.phone ? .061 : 0)+.039*Math.sin(w*1.16)
      return
    }
    // Choose the closest visible conversational partner on the side the
    // resident faces. Their distance behind the glass varies by nearly 2 m.
    const group=bay.people
    let other=null, best=Infinity, slot=0
    for(let i=0;i<group.length;i++){
      const peer=group[i]
      if(peer===a){slot=i;continue}
      if(peer.away||alarmAge>peer.seed*.44)continue
      const side=peer.along-a.along
      if(side*a.facing>0&&Math.abs(side)<best){best=Math.abs(side);other=peer}
    }
    if(!other){p.talking=false;return}
    const x=other.along-a.along, z=a.depth-other.depth
    const dx=p.face.x*bay.nz-p.face.z*bay.nx, dz=p.face.x*bay.nx+p.face.z*bay.nz
    const yaw=Math.atan2(dz*x-dx*z,dx*x+dz*z)
    const beat=time*1.57+group[0].seed-slot*TAU/group.length
    p.speech=smooth(clamp(.49+.87*Math.sin(beat),0,1))
    p.bodyYaw=yaw*.64
    p.gaze=yaw*.36+.052*Math.sin(w*1.97)
    p.nod=(a.style.size-other.style.size)*1.46/best+(.031+.052*p.speech)*Math.sin(w*3.1)
  }
  // Behind glass a new pose in every other frame is enough, except for a
  // resident at arm's length. The margins of build() cover the small turn
  // of the camera in between. Nobody stays behind when a storey is gone.
  rests(view,detail,time,forward){
    const {last}=this
    let storeys=0
    for(const {b} of this.addresses)storeys+=b.rows.length
    if(!view.resetMotion&&!view.software&&!last.near&&last.detail===detail&&last.storeys===storeys&&
      time>=last.time&&time-last.time<.024&&
      last.forward.dot(forward)>.9994&&last.eye.distanceToSquared(view.eye)<.25)return true
    last.time=time
    last.detail=detail
    last.storeys=storeys
    last.near=false
    last.eye.copy(view.eye)
    last.forward.copy(forward)
    this.version++
    return false
  }
  build(view,detail,time,forward,right,up,horizontal,vertical){
    if(this.rests(view,detail,time,forward))return
    const {rig,candidates,visible,open}=this
    rig.begin()
    visible.length=candidates.length=0
    const eye=view.eye, reach=view.software?Math.min(ranges[detail],65):ranges[detail]
    this.sight.update(this.towers,eye)
    for(const item of this.addresses){
      const b=item.b
      if(!b.rows.length)continue
      const dx=Math.max(0,Math.abs(b.x-eye.x)-b.w*.5),dz=Math.max(0,Math.abs(b.z-eye.z)-b.d*.5)
      const dist=dx*dx+dz*dz+Math.max(0,eye.y-b.top)**2
      if(item.rows&&dist<(reach+EARLY)**2)this.house(b)
      if(dist>reach*reach)continue
      item.distance=dist
      candidates.push(item)
    }
    candidates.sort((a,b)=>a.distance-b.distance)
    const max=view.software?106:limits[detail]
    for(const item of candidates){
      const {b,levels,alarm}=item
      const x=b.x-eye.x,z=b.z-eye.z,size=Math.hypot(b.w,b.d)*.5+2
      open[0]=-z>b.d*.5-1
      open[1]=-x>b.w*.5-1
      open[2]=z>b.d*.5-1
      open[3]=x>b.w*.5-1
      for(let f=0;f<b.rows.length;f++){
        const empty=this.vacant||time-alarm>f*.14+5.25
        const dy=eye.y-b.base-f*H-1
        if(Math.abs(dy)>reach)continue
        // The whole storey first. Most of a tall building is out of view.
        rel.set(x,b.base+f*H+2-eye.y,z)
        const ahead=rel.dot(forward)+size
        if(ahead< -3||Math.abs(rel.dot(up))-size>ahead*vertical+4||Math.abs(rel.dot(right))-size>ahead*horizontal+4)continue
        const under=b.rows[f-1]?.tiles
        for(const bay of levels[f]){
          if(!open[bay.side]&&!bay.adjacent||!bay.tile.alive||empty&&!bay.furnished)continue
          if(under&&!under[bay.tile.i*b.nz+bay.tile.j].alive)continue
          rel.subVectors(bay.p,eye)
          const distance=rel.lengthSq()
          if(distance>reach*reach)continue
          const facing=-rel.x*bay.nx-rel.z*bay.nz
          if(facing<=.22||facing*facing<distance*.05){
            const other=bay.adjacent
            if(view.software||!other)continue
            const side=(eye.x-other.p.x)*other.nx+(eye.z-other.p.z)*other.nz
            if(side<=.22||side*side<distance*.05)continue
          }
          const d=rel.dot(forward)
          if(d< -3 || Math.abs(rel.dot(up))>d*vertical+4 ||
            Math.abs(rel.dot(right))>d*horizontal+4)continue
          if(this.sight.hidden(rel.x,rel.y,rel.z,3,2,3))continue
          const lod=view.software?(distance<64?1:2):distance<(3+detail*2)**2?0:distance<(9+detail*5)**2?1:2
          if(!lod)this.last.near=true
          const fade=1-smooth(clamp((Math.sqrt(distance)-reach*.77)/(reach*.23),0,1))
          for(const a of bay.people){
            const p=empty||a.away?null:this.locate(a,bay,time,alarm,f)
            if(a.station&&!a.station.released&&fade>.025){
              const slot=this.spans[visible.length]??={}
              slot.start=rig.count
              slot.bay=bay
              slot.station=a.station
              slot.visibility=fade
              rig.office(a.station,lod)
              // Share their room span until the actor starts fading on
              // the way to the stairs. The furniture never inherits that fade.
              const shared=p&&p.visibility>.999
              if(shared){
                this.expression(p,a,bay,time,lod,time-alarm-.15-f*.14)
                rig.draw(p,lod)
              }
              slot.end=rig.count
              visible.push(slot)
              if(visible.length>=max)return
              if(shared)continue
            }
            if(!p)continue
            p.visibility*=fade
            if(p.visibility<.025)continue
            const k=visible.length
            const entry=this.spans[k]??={start:0,end:0,bay:null,visibility:0}
            entry.start=rig.count
            entry.bay=bay
            entry.station=null
            entry.visibility=p.visibility
            this.expression(p,a,bay,time,lod,time-alarm-.15-f*.14)
            rig.draw(p,lod)
            entry.end=rig.count
            visible.push(entry)
            if(visible.length>=max)return
          }
        }
      }
    }
  }
}
