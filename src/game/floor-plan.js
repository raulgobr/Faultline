// The rooms, corridors, stairs and doors inside a tower as plain geometry.
// Nothing here touches physics or the scene. One tower always gets the same
// plan, from its size and its address.
//
//   const plan=floorPlan(b)
//   plan.door      the main entrance {p,dir,width,height,side,i,j}
//   plan.doors     every entrance that opens onto a street, the main one first
//   plan.core      the stairwell, wall face to wall face {i,j,x,z,w,d,...}
//   plan.storeys   number of storeys when the tower was built
//   plan.pillars   columns that stand free in the rooms {x,z,w}
//   plan.rooms(f)  rooms of storey f, wall face to wall face
//                  {x0,x1,z0,z1,use,doors:[{p,dir,width,open}],windows:[side]}
//   plan.walls(f)  partitions of storey f {x0,x1,z0,z1,y0,y1,i,j}
//
// The floor of storey f lies at b.base+f*H and its ceiling CLEAR above that.
// `p` of a door is the middle of its threshold, `dir` points out of the room
// (out of the building for an entrance). A side is a quarter turn: 0 faces
// +z, 1 +x, 2 -z, 3 -x, so rot(0,side*Math.PI/2) turns a wall's outside there.
import {vec,seeded,H,PITCH} from './common.js'
import {worksFloor} from './floor-works.js'

export const CLEAR=H-.27, WALL=.12, DOOR=2.2
const BAY=5.2, FACADE=.36, half=WALL/2
// Corridors between the middles of their walls, and the stairwell likewise.
const AISLE=2.06, WELL=2.84
// The door of the stairs stands in line with the flight that leads up.
const LEADS=.715
const plans=new WeakMap()

// Rooms are first drawn on a sheet with the short side of the tower along s
// and the long side along l. They tile the floor. A wall stands wherever two
// of them meet, unless a join leaves it open.
class Sheet{
  constructor(ns,nl,door){
    this.ns=ns;this.nl=nl;this.door=door
    this.S=ns*BAY/2-FACADE
    this.L=nl*BAY/2-FACADE
    this.cells=[]
    this.joins=[]
    this.pillars=[]
    this.rise=1               // the flights begin at the end of the well with the lower l
    if(ns>2&&nl>2)for(const s of new Set([1,ns-2]))for(const l of new Set([1,nl-2]))
      this.pillars.push([(s+.5-ns/2)*BAY,(l+.5-nl/2)*BAY])
  }
  room(use,s0,s1,l0,l1){
    const cell={use,s0,s1,l0,l1}
    this.cells.push(cell)
    return cell
  }
  // A width of zero leaves the whole boundary open.
  join(a,b,width=.98,at){this.joins.push({a,b,width,at})}
}

// Where two rectangles touch: across which axis, at what line, from, to.
export function border(a,b){
  const near=.01
  for(const [x0,x1,z0,z1,axis] of [['s0','s1','l0','l1','s'],['l0','l1','s0','s1','l']]){
    const line=Math.abs(a[x1]-b[x0])<near?a[x1]:Math.abs(a[x0]-b[x1])<near?a[x0]:null
    if(line===null)continue
    const from=Math.max(a[z0],b[z0]),to=Math.min(a[z1],b[z1])
    if(to-from>near)return {axis,line,from,to}
  }
  return null
}

// Towers of five and six bays: a stairwell in the middle with the service
// rooms beside it, a corridor around them and rooms along all four fronts.
function ring(sheet,ground,style,rng){
  const {ns,nl,S,L,door}=sheet
  const cs=(ns-4)*BAY/2,cl=(nl-4)*BAY/2,rs=cs+AISLE,rl=cl+AISLE
  const aisles=[
    sheet.room('corridor',-rs,rs,-rl,-cl),sheet.room('corridor',-rs,rs,cl,rl),
    sheet.room('corridor',-rs,-cs,-cl,cl),sheet.room('corridor',cs,rs,-cl,cl)
  ]
  for(const end of [0,1])for(const side of [2,3])sheet.join(aisles[end],aisles[side],0)
  const back=-cl+BAY
  const well=sheet.well=sheet.room('stairs',-cs,-cs+WELL,-cl,back)
  sheet.join(well,aisles[0],1.14,well.s0+LEADS)
  const closet=sheet.room('store',-cs+WELL,-cs+BAY,-cl,back)
  sheet.join(closet,aisles[0],.9)
  if(ns===6)sheet.join(sheet.room(ground?'store':style.inner,0,cs,-cl,back),aisles[3])
  if(nl===6)for(const s of [0,1])sheet.join(
    sheet.room('bath',s?0:-cs,s?cs:0,back,cl),aisles[2+s],.9)

  // Both ends run the full width and take the corners.
  const cuts=ns===5?[-S,-BAY/2,BAY/2,S]:[-S,-BAY,0,BAY,S]
  for(const end of [0,1])for(let n=0;n<cuts.length-1;n++){
    const from=cuts[n],to=cuts[n+1],corner=n===0||n===cuts.length-2
    const outer=end?L:-L,inner=end?rl:-rl
    const entrance=ground&&door.s>from&&door.s<to
    const box=[from,to,Math.min(outer,inner),Math.max(outer,inner)]
    if(entrance)sheet.join(sheet.room('lobby',...box),aisles[end],0)
    else if(ground)sheet.join(sheet.room(style.street(rng),...box),aisles[end],1.4)
    else if(corner&&style.home)cornerFlat(sheet,aisles[end],end,n?1:-1,rl)
    else if(style.home)studio(sheet,aisles[end],box,end)
    else sheet.join(sheet.room(corner?'office':style.middle(rng),...box),aisles[end])
  }
  // The two sides lie between them.
  const rows=nl===5?[-rl,rl]:[-rl,0,rl]
  for(const side of [0,1])for(let n=0;n<rows.length-1;n++){
    const box=[side?rs:-S,side?S:-rs,rows[n],rows[n+1]],aisle=aisles[2+side]
    const entrance=ground&&door.l>rows[n]&&door.l<rows[n+1]
    if(entrance)sheet.join(sheet.room('lobby',...box),aisle,0)
    else sheet.join(sheet.room(ground?style.street(rng):style.home?'flat':style.middle(rng),...box),aisle)
  }
}

// Living room on the corridor, bedroom at the corner, bath between the two.
function cornerFlat(sheet,aisle,end,s,rl){
  const {S,L}=sheet,e=end?1:-1,inner=S+FACADE-BAY,cut=L+FACADE-BAY
  const box=(a,b,c,d)=>[Math.min(s*a,s*b),Math.max(s*a,s*b),Math.min(e*c,e*d),Math.max(e*c,e*d)]
  const living=sheet.room('flat',...box(inner-BAY,inner,rl,L))
  const bed=sheet.room('flat',...box(inner,S,cut,L))
  const bath=sheet.room('bath',...box(inner,S,rl,cut))
  sheet.join(living,aisle)
  sheet.join(living,bed,.9)
  sheet.join(living,bath,.9)
}

// One room with a kitchen just inside its door.
function studio(sheet,aisle,[s0,s1,l0,l1],end){
  const line=(end?1:-1)*(sheet.L+FACADE-BAY)
  const kitchen=sheet.room('kitchen',s0,s1,end?l0:line,end?line:l1)
  const room=sheet.room('flat',s0,s1,end?line:l0,end?l1:line)
  sheet.join(kitchen,aisle)
  sheet.join(kitchen,room,1.6)
}

// Row houses are two or three bays deep. The stairs stand behind the middle
// column line, beside a passage that runs the length of the house, or at the
// outer wall where the house has no such line.
const passage=[.42,.42+AISLE+.06]
function terrace(sheet,ground,style,rng){
  const {ns,nl,S,L,door}=sheet,[p0,p1]=passage,back=p0-WELL
  // First and last bay line of the passage, the hall, the stairs.
  const line=n=>(n-nl/2)*BAY
  const aisle=sheet.room('corridor',p0,p1,line(1),line(nl-1))
  const street=()=>ground?style.street(rng):'flat'
  const wide=nl===4,outer=wide||ns===2,stair=wide?1:nl===5?2:3,hall=nl===5?1:2
  // Their door is at the other end in the houses of four bays.
  sheet.rise=wide?-1:1
  const s0=outer?-S-half:back
  const well=sheet.well=sheet.room('stairs',s0,s0+WELL,line(stair),line(stair+1))
  // The hall in front of the stairs is open to the passage.
  const landing=sheet.room(ground?'lobby':'corridor',outer?-S:back,p0,line(hall),line(hall+1))
  sheet.join(landing,aisle,0)
  sheet.join(well,landing,1.14,well.s0+LEADS)

  // Ends of the house. The street doors of its short fronts are on this side.
  for(const end of [0,1]){
    const l0=end?line(nl-1):-L,l1=end?L:line(1)
    sheet.join(sheet.room(ground?style.corner:end?'kitchen':'flat',p0,S,l0,l1),aisle,1.2)
  }
  for(let n=1;n<nl-1;n++){
    const entrance=ground&&door.l>line(n)&&door.l<line(n+1)
    const room=sheet.room(entrance?'lobby':n%2&&!ground?'kitchen':street(),p1,S,line(n),line(n+1))
    sheet.join(room,aisle,entrance?0:.98)
  }
  // The other side.
  const west=(use,s1,l0,l1)=>sheet.room(use,-S,s1,l0,l1)
  if(outer){
    const side=sheet.room(ground?'store':'kitchen',well.s1,p0,line(stair),line(stair+1))
    sheet.join(side,aisle)
    if(wide){
      sheet.join(west(street(),p0,-L,line(1)),side)
      sheet.join(west(street(),p0,line(3),L),landing)
      return
    }
  }else{
    const front=west(ground?'lobby':'flat',back,line(hall),line(hall+1))
    sheet.join(front,landing,ground?0:.98)
    const beside=west(ground?nl===5?'lobby':'store':'bath',back,line(stair),line(stair+1))
    sheet.join(beside,front,ground&&nl===5?0:.9)
  }
  sheet.join(west(street(),p0,-L,line(hall)),landing)
  for(const [n0,n1] of chunks(stair+1,nl))sheet.join(west(street(),p0,line(n0),n1===nl?L:line(n1)),aisle)
}

// Bays from..to cut into pieces of two, the last one up to three long.
function chunks(from,to){
  const out=[]
  for(let n=from;n<to;){
    const next=to-n<=3?to:n+2
    out.push([n,next])
    n=next
  }
  return out
}

// Small houses, two or three bays long. The stairs stand at the west wall
// behind the hall, and the rooms open into each other.
function cottage(sheet,ground,style,rng){
  const {ns,nl,S,L}=sheet,front=(nl/2-1)*BAY,back=front-BAY
  const west=-S-half+WELL,[c1,c2]=ns===2?[0,S]:[-BAY/2,BAY/2]
  const use=()=>ground?style.street(rng):style.home?'flat':style.middle(rng)
  sheet.rise=-1
  const well=sheet.well=sheet.room('stairs',-S-half,west,back,front)
  const hall=sheet.room(ground?'lobby':'corridor',-S,ground?c1:west,front,L)
  sheet.join(well,hall,1.14,well.s0+LEADS)
  // The front: one room beside the hall, two in a house of three bays.
  const first=sheet.room(use(),hall.s1,ground?S:c2,front,L)
  sheet.join(first,hall,ground?1.4:.98)
  if(!ground&&c2<S)sheet.join(sheet.room(use(),c2,S,front,L),first)
  // Beside the stairs, and behind them.
  const middle=sheet.room(ground?'store':'kitchen',west,c2,back,front)
  sheet.join(middle,ground?hall:first,.9)
  const beside=c2<S?sheet.room(use(),c2,S,back,front):null
  if(beside)sheet.join(beside,middle)
  if(nl<3)return
  sheet.join(sheet.room(use(),-S,c1,-L,back),middle,.9)
  sheet.join(sheet.room(use(),c1,c2,-L,back),middle)
  if(beside)sheet.join(sheet.room(use(),c2,S,-L,back),beside)
}

// Four bays, and long halls of any width: one corridor from end to end with
// rooms on both sides.
function spine(sheet,ground,style,rng){
  const {ns,nl,S,L,door}=sheet,line=n=>(n-nl/2)*BAY,e=AISLE/2
  const aisle=sheet.room('corridor',-e,e,-L,L)
  // The stairs keep to the outer wall where a bay line or a column would run
  // through their place beside the corridor, or a column through the landing.
  const apart=ns%2===1||nl===4||sheet.pillars.some(([s,l])=>l>line(3)&&l<line(4)&&s>-e-WELL-.5&&s<-e)
  const from=apart?-S-half:-e-WELL,to=from+WELL
  const well=sheet.well=sheet.room('stairs',from,to,line(3),line(4))
  const landing=sheet.room(ground?'lobby':'corridor',ground||apart?-S:from,-e,line(2),line(3))
  sheet.join(landing,aisle,0)
  sheet.join(well,landing,1.14,well.s0+LEADS)
  const beside=apart?sheet.room(ground?'store':'meeting',to,-e,line(3),line(4)):
    sheet.room(ground?'store':'meeting',-S,from,line(3),line(4))
  if(apart)sheet.join(beside,aisle)
  else if(ground)sheet.join(beside,landing)
  else{
    const middle=sheet.room('office',-S,from,line(2),line(3))
    sheet.join(middle,landing)
    sheet.join(beside,middle)
  }
  const use=()=>ground?style.street(rng):style.middle(rng)
  sheet.join(sheet.room(use(),-S,-e,-L,line(2)),aisle)
  for(const [n0,n1] of chunks(4,nl))sheet.join(sheet.room(use(),-S,-e,line(n0),n1===nl?L:line(n1)),aisle)
  for(let n=0;n<nl;n++){
    const l0=n?line(n):-L,l1=n===nl-1?L:line(n+1)
    const entrance=ground&&(n===0||n===nl-1||door.l>l0&&door.l<l1)
    sheet.join(sheet.room(entrance?'lobby':use(),e,S,l0,l1),aisle,entrance?0:.98)
  }
}

// What the rooms of a tower are for. Shops need shop windows: in a `plain`
// building people live or work on the ground floor too.
function character(b){
  const middle=['office','office','meeting','kitchen']
  const home=!!b.residential||b.use==='housing'||b.name==='HOTEL'
  const trade=!b.plain&&(b.residential||b.use||b.index%3===0)
  return {
    home,
    inner:home?'store':'meeting',
    corner:b.plain?home?'flat':'office':'shop',
    middle:rng=>middle[Math.floor(rng()*middle.length)],
    street:rng=>trade?'shop':b.plain&&home?'flat':rng()<.6?'office':'store'
  }
}

// Doors keep clear of columns and of the corners of the wall they are in.
function doorPlace(sheet,edge,width,at){
  const {axis,line,from,to}=edge,room=width/2+.14
  const middle=at??(from+to)/2
  const blocked=x=>sheet.pillars.some(([s,l])=>{
    const across=axis==='s'?s:l,along=axis==='s'?l:s
    return Math.abs(across-line)<1.15&&Math.abs(along-x)<.335+width/2+.3
  })
  for(let shift=0;shift<=(to-from)/2;shift+=.1)for(const x of [middle-shift,middle+shift]){
    if(x-room>=from&&x+room<=to&&!blocked(x))return x
  }
  return middle
}

// The street doors stand in the third bay of each front. A front that faces
// the other half of a pair of houses has only a gap before it. The builder of
// a row can name the sides with doors himself: `b.fronts`, a list of sides.
export function entrances(b){
  const list=[],toward=x=>{
    const off=x-(Math.floor(x/PITCH)+.5)*PITCH
    return Math.abs(off)>1?-Math.sign(off):0
  }
  const px=toward(b.x),pz=toward(b.z)
  const i=Math.min(2,b.nx-1),j=Math.min(2,b.nz-1)
  const x=b.x+(i+.5)*BAY-b.w/2,z=b.z+(j+.5)*BAY-b.d/2
  for(let side=0;side<4;side++){
    const alongX=side%2===0,sign=side<2?1:-1
    if(b.fronts?!b.fronts.includes(side):(alongX?pz:px)===sign)continue
    list.push({side,i:alongX?i:sign>0?b.nx-1:0,j:alongX?sign>0?b.nz-1:0:j,
      p:alongX?vec(x,b.base,b.z+sign*b.d/2):vec(b.x+sign*b.w/2,b.base,z),
      dir:alongX?vec(0,0,sign):vec(sign,0,0),width:1.8,height:2.6})
  }
  return list
}

class FloorPlan{
  constructor(b){
    this.b=b
    this.storeys=b.floorsAtStart??b.levels
    this.random=seeded(b.index*7349+613)
    const {nx,nz}=b,turn=nx===nz?b.index%2===1:nx>nz
    const small=Math.min(nx,nz)
    // Only the round plan may be mirrored, the others follow the doors.
    this.turn=turn
    const large=Math.max(nx,nz),round=small>4&&large<7
    this.flip=round&&b.index%4>1?-1:1
    this.doors=entrances(b)
    const front=turn?(this.flip>0?3:1):(this.flip>0?2:0)
    let main=this.doors.findIndex(d=>round?d.side===front:small>3?d.side%2===0:turn?d.side%2===0:d.side%2===1)
    // The hall of a small house lies on its west side, that is at -s.
    if(large<4)main=Math.max(main,this.doors.findIndex(d=>d.side===(turn?2:3)))
    if(main>0)this.doors.unshift(...this.doors.splice(main,1))
    this.door=this.doors[0]
    this.style=character(b)
    this.sheets=[this.draw(true),this.draw(false),this.draw(false),this.draw(false)]
    this.pillars=this.sheets[0].pillars.map(([s,l])=>({...this.world(s,l),w:.67}))
    this.core=this.stairwell(this.sheets[0].well)
    this.cache=[]
    this.partitions=[]
  }
  draw(ground){
    const {b,turn,flip}=this
    const ns=turn?b.nz:b.nx,nl=turn?b.nx:b.nz,at=n=>(Math.min(2,n-1)+.5-n/2)*BAY
    const sheet=new Sheet(ns,nl,{s:at(ns),l:at(nl)*flip})
    const layout=ns>3?nl>6||ns===4?spine:ring:nl<4?cottage:terrace
    if(b.works)worksFloor(sheet,ground,this.style,{BAY,WELL,LEADS,half,use:'works'})
    else layout(sheet,ground,this.style,this.random)
    for(const join of sheet.joins){
      join.edge=border(join.a,join.b)
      join.at=join.width?doorPlace(sheet,join.edge,join.width,join.at):(join.edge.from+join.edge.to)/2
    }
    return sheet
  }
  world(s,l){
    const {b,turn,flip}=this
    return turn?{x:b.x+l*flip,z:b.z+s}:{x:b.x+s,z:b.z+l*flip}
  }
  rect(s0,s1,l0,l1){
    const a=this.world(s0,l0),c=this.world(s1,l1)
    return {x0:Math.min(a.x,c.x),x1:Math.max(a.x,c.x),z0:Math.min(a.z,c.z),z1:Math.max(a.z,c.z)}
  }
  // Which way a step along s or l goes in the world.
  heading(axis,sign){
    const along=axis==='l'?sign*this.flip:sign
    return (axis==='l')===this.turn?vec(along,0,0):vec(0,0,along)
  }
  // Wall face to wall face. Cells end on the inner face of the front.
  clear(sheet,{s0,s1,l0,l1}){
    const {S,L}=sheet
    return this.rect(s0<=-S+.01?-S:s0+half,s1>=S-.01?S:s1-half,l0<=-L+.01?-L:l0+half,l1>=L-.01?L:l1-half)
  }
  stairwell(cell){
    const {b}=this,{x0,x1,z0,z1}=this.clear(this.sheets[0],cell)
    const x=(x0+x1)/2,z=(z0+z1)/2
    return {i:Math.floor((x-b.x+b.w/2)/BAY),j:Math.floor((z-b.z+b.d/2)/BAY),x,z,w:x1-x0,d:z1-z0,
      // The flights run along `along`. The door is at the end it comes from.
      along:this.heading('l',this.sheets[0].rise),across:this.heading('s',1)}
  }
  sheet(f){return this.sheets[f?1+(f*5+this.b.index)%3:0]}
  rooms(f){
    if(this.cache[f])return this.cache[f]
    const sheet=this.sheet(f),y=this.b.base+f*H,rooms=new Map()
    for(const cell of sheet.cells)if(cell!==sheet.well){
      const box=this.clear(sheet,cell),{b}=this,near=FACADE+.02
      const windows=[b.z+b.d/2-box.z1<near,b.x+b.w/2-box.x1<near,box.z0-b.z+b.d/2<near,box.x0-b.x+b.w/2<near]
        .flatMap((on,side)=>on?[side]:[])
      rooms.set(cell,{...box,use:cell.use,doors:[],windows})
    }
    for(const {a,b,width,at,edge} of sheet.joins)for(const cell of [a,b]){
      const {axis,line,from,to}=edge,p=axis==='s'?this.world(line,at):this.world(at,line)
      const out=axis==='s'?Math.abs(cell.s1-line)<.01:Math.abs(cell.l1-line)<.01
      rooms.get(cell)?.doors.push({p:vec(p.x,y,p.z),dir:this.heading(axis,out?1:-1),
        width:width||to-from-WALL,open:!width})
    }
    if(!f)for(const d of this.doors)for(const room of rooms.values()){
      const x=d.p.x-d.dir.x*.6,z=d.p.z-d.dir.z*.6
      if(x>room.x0&&x<room.x1&&z>room.z0&&z<room.z1)room.doors.push({p:d.p,dir:d.dir,width:d.width,open:false,street:true})
    }
    return this.cache[f]=[...rooms.values()]
  }
  // Every place where two rooms meet, less the doors, cut at the bay lines.
  // A piece belongs to one bay and falls with it.
  walls(f){
    if(this.partitions[f])return this.partitions[f]
    const sheet=this.sheet(f),out=[],{cells}=sheet
    for(let m=0;m<cells.length;m++)for(let n=m+1;n<cells.length;n++){
      const edge=border(cells[m],cells[n])
      if(!edge)continue
      const join=sheet.joins.find(j=>j.a===cells[m]&&j.b===cells[n]||j.a===cells[n]&&j.b===cells[m])
      if(join&&!join.width)continue
      const gap=join&&[join.at-join.width/2,join.at+join.width/2]
      if(!gap)this.raise(out,edge,edge.from,edge.to,0,CLEAR)
      else{
        this.raise(out,edge,edge.from,gap[0],0,CLEAR)
        this.raise(out,edge,gap[1],edge.to,0,CLEAR)
        this.raise(out,edge,gap[0],gap[1],DOOR,CLEAR)
      }
    }
    return this.partitions[f]=out
  }
  raise(out,{axis,line},from,to,y0,y1){
    if(to-from<.01)return
    const {b}=this,n=axis==='s'?this.sheets[0].nl:this.sheets[0].ns
    // Wall ends run into the walls they meet.
    const cuts=[from]
    for(let k=1;k<n;k++){
      const x=(k-n/2)*BAY
      if(x>from+.02&&x<to-.02)cuts.push(x)
    }
    cuts.push(to)
    for(let k=0;k<cuts.length-1;k++){
      const a=cuts[k],c=cuts[k+1]
      const box=axis==='s'?this.rect(line-half,line+half,a,c):this.rect(a,c,line-half,line+half)
      const x=(box.x0+box.x1)/2-b.x+b.w/2,z=(box.z0+box.z1)/2-b.z+b.d/2
      out.push({...box,y0,y1,i:Math.min(b.nx-1,Math.max(0,Math.floor(x/BAY-1e-4))),
        j:Math.min(b.nz-1,Math.max(0,Math.floor(z/BAY-1e-4)))})
    }
  }
}

export function floorPlan(b){
  let plan=plans.get(b)
  if(!plan)plans.set(b,plan=new FloorPlan(b))
  return plan
}
