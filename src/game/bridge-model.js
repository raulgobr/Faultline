import {EDGE,ID,MAT as M,UP,clamp,link,part,placed,quat,rot,vec} from './common.js'
import {deck,end,footing,pylons,span,tower} from './harbor.js'

const steel=0x465964,zinc=0x90999a,cement=0xc6c1b6,band=0x717e80
const asphalt=0x454a4e,stripe=0xdedbc8,oxide=0x754533
const width=deck[0],lane=width/4,half=deck[1]/2
const side=[-1,1]

// Model-space geometry and its collision boxes share a single unit pose.
// Only moving bodies rewrite world-space render parts.
export function updateBridgePose(u){
  if(u.parts.length!==u.local.length)u.parts=placed(u.local,u.p,u.q)
  else for(let i=0;i<u.local.length;i++){
    const a=u.local[i],t=u.parts[i]
    t.p.copy(a.p).applyQuaternion(u.q).add(u.p)
    t.q.copy(u.q).multiply(a.q)
  }
  for(const c of u.cells)c.p.copy(c.at).applyQuaternion(u.q).add(u.p)
  if(u.normal)u.normal.copy(UP).applyQuaternion(u.q)
}

export function unit(b,role,x,y,z,s,mass){
  const p=vec(b.road+x,y,-z).applyQuaternion(b.q)
  const u={kind:'bridge',role,bridge:b,p,q:b.q.clone(),s,rest:p.clone(),mass,
    radius:s.length()*.5+1,visible:true,standing:true,condition:1,local:[],parts:[],hulls:[],cells:[]}
  b.units.push(u)
  return u
}

const hull=(p,s,q=ID)=>({p,s,q})
const detail=a=>({...a,detail:true})
const patch=(at,s)=>({at,s,p:vec(),alive:true,health:1,marks:[]})
function form(u,items,boxes){
  u.local=items
  u.hulls=boxes
  u.parts=placed(items,u.p,u.q)
  updateBridgePose(u)
}

export function deckCell(u,local){
  const i=clamp(Math.floor((local.x+width*.5)/lane),0,3)
  return u.cells[2*i+(local.z<0?1:0)]
}

function tornEdge(items,c,dx,dz){
  const x=c.at.x+dx*c.s.x*.5,z=c.at.z+dz*c.s.z*.5
  const tint=c.at.x>0?0x766e60:0x9b9080
  for(const sign of side){
    const here=vec(x+dz*sign*.97,.4,z+dx*sign*.97)
    const to=here.clone().add(vec(dx*(.51+.16*sign),-.37+sign*.16,dz*(.47-.16*sign)))
    items.push(link(here,to,.082,oxide,M.METAL))
    items.push(part(here.x,.23,here.z,dx?.48:1.75,.79,dz?.58:1.65,tint,M.WALL,rot(sign*.19,0,-.11),'rock'))
  }
  items.push(detail(part(x,.62,z,dx?.24:lane,.18,dz?.24:c.s.z,0x35312d,M.WALL)))
}

// After all concrete has been punched out, steel temporarily hangs
// between the neighbouring expansion joints until the connection shears.
export function tornGirder(sign,length){
  return [
    part(0,0,0,.32,1.08,length,steel,M.METAL),
    part(0,.52,0,.83,.11,length,band,M.METAL),
    part(0,-.52,0,.83,.11,length,0x233541,M.METAL),
    part(0,.69,sign*length*.25,1.14,.6,1.82,0x7d7772,M.WALL,rot(sign*.18),'rock'),
    link(vec(0,.5),vec(-sign*.89,.84,-1.47),.076,oxide,M.METAL),
  ]
}

// A continuous intact road has no internal collision edges. After a
// puncture the remaining carriageway is rebuilt from the live half-lanes.
export function buildDeck(u){
  const items=[],boxes=[],len=u.s.z
  // At a pier the cap replaces the deep beams. Only pavement and the
  // concrete topping fit above it, flush with the neighbouring road.
  const base=u.pylon?.footing
  const depth=base?u.rest.y+half-(base.rest.y+base.s.y*.5):deck[1]
  const slab=(x,z,w,d)=>{
    boxes.push(hull(vec(x,half-depth*.5,z),vec(w,depth,d)))
    items.push(part(x,half-(depth+.12)*.5,z,w,depth-.12,d,0x797b7c,M.CONCRETE))
    items.push(part(x,half-.06,z,w,.12,d,asphalt,M.WALL,ID,'box',18))
  }
  if(u.cells.every(c=>c.alive))slab(0,0,width,len)
  else for(let j=0;j<2;j++)for(let i=0;i<4;){
    const start=i
    while(i<4&&u.cells[2*i+j].alive)i++
    if(i>start)slab(((start+i)*.5-2)*lane,(.5-j)*len*.5,(i-start)*lane,len*.5)
    i++
  }
  u.passMask=0
  for(let i=0;i<4;i++){
    const sign=i<2?-1:1,edge=i===0||i===3
    const cells=u.cells.slice(i*2,i*2+2)
    const whole=cells.every(c=>c.alive)
    if(whole)u.passMask|=1<<i
    for(let j=0;j<2;j++){
      const c=cells[j]
      if(!c.alive)continue
      items.push(...c.marks)
      if(i&&!u.cells[2*i+j-2].alive)tornEdge(items,c,-1,0)
      if(i<3&&!u.cells[2*i+j+2].alive)tornEdge(items,c,1,0)
      if(!cells[1-j].alive)tornEdge(items,c,0,j?1:-1)
      if(whole&&j)continue
      const z=whole?0:c.at.z,d=whole?len:c.s.z
      if(!edge){
        items.push(part(.14*sign,half+.009,z,.08,.018,d,0xffca7c,M.MARK))
        items.push(part(3.59*sign,half+.012,Math.sign(z)*1.275,.16,.022,whole?5.1:2.55,stripe,M.MARK))
        continue
      }
      items.push(detail(part(6.91*sign,half+.008,z,.13,.017,d,stripe,M.MARK)))
      items.push(part(sign*7.4,1.05,z,.34,.86,d,0xa7a6a2,M.CONCRETE))
      items.push(part(sign*7.4,1.53,z,.43,.12,d,0x555f64,M.METAL))
      items.push(detail(part(sign*7.17,1.33,z,.112,.105,.23,0xffb343,M.MARK)))
      boxes.push(hull(vec(sign*7.4,1.14,z),vec(.39,.91,d)))
      if(base)continue
      items.push(part(sign*6.66,-1.11,z,.84,1.35,d,steel,M.METAL))
      items.push(detail(part(sign*6.66,-1.77,z,1.02,.105,d,0x233541,M.METAL)))
      boxes.push(hull(vec(sign*6.66,-1.11,z),vec(.84,1.35,d)))
    }
    if(whole&&edge&&!base){
      items.push(part(sign*6.66,-.99,0,1.13,1.18,.23,band,M.METAL))
      if(!u.pylon)items.push(part(sign*7.21,1.34,0,.54,.73,.96,steel,M.METAL))
    }
    if(cells[0].alive){
      items.push(detail(part((i-1.5)*lane,half+.007,len*.5-.045,lane,.018,.086,0x232629,M.METAL)))
    }
  }
  if(u.passMask===15&&!base)items.push(part(0,-.93,0,13.2,.6,.35,steel,M.METAL))
  if(!boxes.length&&!base)for(const sign of side){
    const center=vec(sign*6.66,-1.11,0)
    items.push(...placed(tornGirder(sign,len),center))
    boxes.push(hull(center,vec(.83,1.15,len)))
  }
  form(u,items,boxes)
}

export function buildPier(u){
  const items=[],boxes=[]
  const alive=u.cells.filter(c=>c.alive)
  const top=alive.length?alive.at(-1).at.y+alive.at(-1).s.y*.5:-27
  if(top>-27){
    boxes.push(hull(vec(0,(top-27)*.5),vec(tower[0],top+27,tower[2])))
    items.push(part(0,(top-27)*.5,0,tower[0],top+27,tower[2],cement,M.CONCRETE))
    // A cut through the collar must trim its collider along with the core.
    const foot=-23.12-3.75*.5,height=Math.min(3.75,top-foot)
    if(height>.01){
      items.push(part(0,foot+height*.5,0,3.85,height,5.8,0x858782,M.CONCRETE))
      boxes.push(hull(vec(0,foot+height*.5),vec(3.85,height,5.8)))
    }
    for(const c of alive){
      items.push(...c.marks)
      const y=c.at.y+c.s.y*.5
      items.push(detail(part(0,y-.12,0,2.39,.14,3.64,0xa69e8c,M.WALL)))
    }
    for(const sign of side)items.push(detail(part(u.sign*1.18,(top-27)*.5,1.45*sign,
      .065,top+27,.126,band,M.METAL)))
    if(top===27){
      boxes.push(hull(vec(0,27.25),vec(2.74,.5,4.1)))
      boxes.push(hull(vec(0,27.75),vec(.64,.56,.64)))
      items.push(part(0,27.25,0,2.74,.5,4.1,band,M.METAL))
      items.push(part(0,27.75,0,.64,.56,.64,0xff4930,M.GLOW,ID,'drum'))
    }else{
      items.push(part(0,top-.12,0,2.37,.55,3.65,0x796c60,M.WALL,ID,'rock'))
      for(const sign of side)for(const edge of side)items.push(link(
        vec(sign*.77,top-.31,edge*1.14),vec(sign*.9,top+1.12+edge*.34,edge*1.47),.1,oxide,M.METAL))
    }
  }
  form(u,items,boxes)
}

function createPylon(b,z,deckUnit){
  const base=unit(b,'footing',0,-2.1,z,vec(...footing),510)
  const group={z,legs:[],braces:[],footing:base,deck:deckUnit}
  deckUnit.pylon=base.pylon=group
  b.pylons.push(group)
  form(base,[part(0,0,0,...footing,0x666969,M.CONCRETE),
    detail(part(0,.18,0,21.13,.53,9.12,0x414c4c,M.WALL))],[hull(vec(),base.s)])
  for(const sign of side){
    const u=unit(b,'pier',sign*8,24,z,vec(...tower),913)
    u.sign=sign
    u.pylon=group
    group.legs.push(u)
    const levels=[-3,3,9,16,23,30,35,40,45,51]
    for(let i=1;i<levels.length;i++){
      const low=levels[i-1],high=levels[i]
      u.cells.push(patch(vec(0,(low+high)*.5-24),vec(tower[0],high-low,tower[2])))
    }
    u.top=51
    buildPier(u)
  }
  for(const y of [6.2,41]){
    const u=unit(b,'brace',0,y,z,vec(16,y===41?2.4:1.35,3.55),y===41?110:74)
    u.pylon=group
    const items=[part(0,0,0,u.s.x,u.s.y,u.s.z,y===41?0xbeb9ad:0x98968e,M.CONCRETE)]
    const boxes=[hull(vec(),u.s)]
    for(const sign of side){
      items.push(detail(part(0,-u.s.y*.31,sign*1.78,15.95,.23,.09,band,M.METAL)))
      if(y===41){
        const brace=link(vec(8*sign,-7),vec(2.7*sign,-.5),.92,0xbdb7a9,M.CONCRETE,'box')
        items.push(brace)
        boxes.push(brace)
        u.radius=12
      }
    }
    group.braces.push(u)
    form(u,items,boxes)
  }
  for(const leg of group.legs)for(let l=0;l<7;l++)for(const dir of side){
    const anchor=z+dir*(l*7.5+8),y=31+l*3
    const d=b.deck.find(o=>anchor>=o.start&&anchor<o.end)
    const u=unit(b,'stay',0,0,z,vec(.28,1,.28),1)
    u.sign=leg.sign
    u.leg=leg
    u.deck=d
    u.top=vec(leg.sign*8+b.road,y,-z).applyQuaternion(b.q)
    u.anchor=vec(leg.sign*7.25,1.2,(d.start+d.end)*.5-anchor)
    d.stays[leg.sign<0?0:1]=u
    b.stays.push(u)
    u.local=[part(0,0,0,.28,1,.28,0xb8b5aa,M.METAL,ID,'rod')]
    for(const end of side){
      u.local.push(detail(part(0,0,0,.41,1.52,.41,steel,M.METAL,ID,'rod')))
      u.local.push(detail(part(0,0,0,.45,.16,.45,end>0?0xe09953:zinc,M.METAL,ID,'rod')))
    }
    u.hulls=[hull(vec(),u.s)]
    stretchStay(u)
    u.rest.copy(u.p)
  }
}

export function stretchStay(u){
  const foot=u.anchor.clone().applyQuaternion(u.deck.q).add(u.deck.p)
  u.p.copy(u.top).lerp(foot,.5)
  const axis=foot.sub(u.top)
  const len=axis.length()
  u.s.y=u.local[0].s.y=len
  u.q.setFromUnitVectors(UP,axis.normalize())
  u.radius=len*.5+.4
  for(let i=1;i<=4;i++)u.local[i].p.y=(i<=2?-1:1)*(len*.5-(i%2?.76:1.53))
  updateBridgePose(u)
}

const surfacePoint=vec(),probe=vec(),inversePose=quat()
function height(b,x,d){
  const i=clamp(Math.floor(d*b.deck.length/span),0,b.deck.length-1)
  const u=b.deck[i]
  const panel=d+EDGE<u.start?b.deck[i-1]:d+EDGE>u.end?b.deck[i+1]:u
  if(!panel?.standing||Math.abs(x)>width*.5)return null
  const point=surfacePoint.set(x,0,-d).applyQuaternion(b.q).add(b.origin).sub(panel.p)
  const y=(half-point.dot(panel.normal))/panel.normal.y
  point.y+=y
  point.applyQuaternion(inversePose.copy(panel.q).invert())
  if(Math.abs(point.x)>7.18||Math.abs(point.z)>panel.s.z*.5+.11||!deckCell(panel,point).alive)return null
  if(Math.abs(point.x)>6.075&&Math.abs(point.z)<2.9&&panel.pylon?.legs[point.x<0?0:1].standing)return null
  return y
}

export function createBridge(k,road){
  const q=rot(0,k*Math.PI/2),origin=vec(road,0,-EDGE).applyQuaternion(q)
  const b={kind:'bridge',k,road,q,origin,units:[],deck:[],pylons:[],stays:[],roadOpen:true,revision:0,
    moving:new Set(),loose:new Set(),drops:new Set(),tip:new Set()}
  const inverse=q.clone().invert()
  b.surfaceAt=(p,r=0)=>{
    const pt=probe.set(p.x,0,p.z).sub(origin).applyQuaternion(inverse)
    const x=pt.x,d=-pt.z
    if(d<-.001||d>span+.001)return null
    const y=height(b,x,clamp(d,0,span))
    if(y===null||r<=0)return y
    for(const sign of side){
      if(height(b,x+sign*r,clamp(d,0,span))===null||height(b,x,clamp(d+sign*r,0,span))===null)return null
    }
    return y
  }
  // Place each deck joint halfway between nearby stay sockets. Each fan
  // supports seven separate panels on either side of the pier table.
  const stations=[]
  for(const z of pylons){
    stations.push(z)
    for(const sign of side)for(let i=0;i<7;i++)stations.push(z+sign*(8+7.5*i))
  }
  stations.sort((x,y)=>x-y)
  for(const [i,z] of stations.entries()){
    const start=i?(stations[i-1]+z)*.5:EDGE
    const stop=i===stations.length-1?end:(z+stations[i+1])*.5
    const d=stop-start
    const u=unit(b,'deck',0,-.58,(start+stop)*.5,vec(width,deck[1],d),d*18)
    Object.assign(u,{start,end:stop,index:i,stays:[],normal:UP.clone(),sag:0,roll:0,rate:0})
    for(let n=0;n<4;n++)for(let j=0;j<2;j++){
      u.cells.push(patch(vec((n-1.5)*lane,0,(.5-j)*d*.5),vec(lane,deck[1],d*.5)))
    }
    b.deck.push(u)
  }
  for(const z of pylons)createPylon(b,z,b.deck[stations.indexOf(z)])
  for(const u of b.deck)buildDeck(u)
  return b
}
