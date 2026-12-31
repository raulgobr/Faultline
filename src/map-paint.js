import {PITCH,TAU,clamp} from './game/common.js'
import {AREAS,CENTRAL,DAMS,LANDS,LINKS,NORTH,OUTER_ROADS,WORLD,landAt,mainGrid,northGrid} from './game/world.js'
import {quarters} from './game/navigation.js'
import {circle,rect,road} from './map-marks.js'
import {fill,settle,sortParts,sortSteel,stands} from './map-outlines.js'

// Everything of the map that stands still, seen from above: water, lands,
// streets, parks, buildings, steel, craters and rubble. It is painted into the
// pictures of map-sheets.js in world coordinates, x to the right and z down,
// and only what touches the given box. `scale` is pixels a metre: from far away
// small things are left out.
export const SEA='#0d2939'
const FINE=1.1            // pixels a metre from which small things are drawn
const EDGE=12             // metres around a land in which it still draws something
const street='#101d2a',kerb='#526575',line='#45525d',shade='#162531'

export const damaged=t=>t.top<t.startHeight-.5||t.rows.some(row=>row.scar>0||row.pitted)
const meets=(b,x,z,w,d)=>x+w*.5>b.left&&x-w*.5<b.right&&z+d*.5>b.top&&z-d*.5<b.bottom

// Sorts the things of a city by the land they are on, once. `raw` waits to be
// worked on, see settle().
export function survey(arena){
  const {city}=arena,plots=new Map(LANDS.map(land=>[land,{towers:[],trees:[],parks:[],ground:[],goods:[],steel:[],raw:[]}]))
  const at=p=>plots.get(landAt(p.x,p.z))
  for(const t of city.towers)at(t)?.towers.push(t)
  for(const p of city.parks??[])at(p)?.parks.push({x:p.x,z:p.z,w:39,d:39,court:courtAt(city,p)})
  for(const a of city.landmarks??[])if(a.kind==='park')at(a)?.parks.push({x:a.x,z:a.z,w:a.w||37,d:a.d||37,lawn:true})
  for(const a of city.props??[])if(a.kind==='tree')at(a.p)?.trees.push(a.p)
  sortParts(city,plots)
  sortSteel(city.structures??[],arena.structures?.list??[],plots)
  return {city,arena,plots}
}
const courtAt=(city,p)=>!!city.landmarks?.find(a=>a.x===p.x&&a.z===p.z)?.name.endsWith('Courts')

export function paintWorld(c,model,box,scale,only=null){
  if(!only)backdrop(c,box,scale)
  for(const land of LANDS){
    if(only&&land!==only||land.left-EDGE>box.right||land.right+EDGE<box.left||land.top-EDGE>box.bottom||land.bottom+EDGE<box.top)continue
    paintLand(c,model,land,box,scale)
  }
}

// Water with the lattice of the streets, and behind the outer walls the land
// that nobody gets to, with the roads that lead there.
const BEYOND=260
export function backdrop(c,box,scale){
  const w=box.right-box.left,h=box.bottom-box.top
  rect(c,box.left+w*.5,box.top+h*.5,w,h,SEA)
  for(const l of LANDS)for(const [x,z,wide,deep] of [
    l.left===WORLD.left&&[l.left-BEYOND*.5,(l.top+l.bottom)*.5,BEYOND,l.bottom-l.top],
    l.right===WORLD.right&&[l.right+BEYOND*.5,(l.top+l.bottom)*.5,BEYOND,l.bottom-l.top],
    l.top===WORLD.top&&[(l.left+l.right)*.5,l.top-BEYOND*.5,l.right-l.left,BEYOND],
    l.bottom===WORLD.bottom&&[(l.left+l.right)*.5,l.bottom+BEYOND*.5,l.right-l.left,BEYOND]
  ].filter(Boolean))if(meets(box,x,z,wide,deep))rect(c,x,z,wide,deep,'#17303d')
  const step=scale<1?PITCH*2:PITCH,thin=.75/scale
  for(let i=Math.ceil(box.left/step);i*step<box.right;i++)road(c,i*step,box.top,0,h,thin,'#294c606e')
  for(let i=Math.ceil(box.top/step);i*step<box.bottom;i++)road(c,box.left,i*step,w,0,thin,'#294c606e')
  for(const r of OUTER_ROADS)tunnel(c,r,box)
}
// The mouth of the tunnel is a pale bar across the road, the rest of it dark.
function tunnel(c,{left,right,top,bottom},box){
  const x=(left+right)*.5,z=(top+bottom)*.5,along=right-left>bottom-top,long=along?right-left:bottom-top
  if(!meets(box,x,z,right-left,bottom-top))return
  rect(c,x,z,along?long:21,along?21:long,'#0f222d')
  rect(c,x,z,along?long:13,along?13:long,street)
  const [mx,mz]=[x<WORLD.left?WORLD.left-4:x>WORLD.right?WORLD.right+4:x,z<WORLD.top?WORLD.top-4:z>WORLD.bottom?WORLD.bottom+4:z]
  rect(c,mx,mz,along?7:23,along?23:7,'#8a9ba3')
  rect(c,mx,mz,along?7.2:14,along?14:7.2,'#050b10')
}

// Streets as {axis,at,from,to,wide}: axis 0 runs along z at x=at.
const plans=new Map()
export function streetsOf(land){
  if(plans.has(land))return plans.get(land)
  const list=[],add=(axis,at,from,to,wide=14.4)=>list.push({axis,at,from,to,wide})
  if(land===CENTRAL||land===NORTH){
    const grid=land===NORTH?northGrid:mainGrid,stop=land===NORTH?grid.bottom*PITCH+7:land.bottom-1
    for(let i=grid.left;i<=grid.right;i++)add(0,i*PITCH,land.top+1,stop)
    for(let j=grid.top;j<=grid.bottom;j++)add(1,j*PITCH,land.left+1,land.right-1)
    if(land===NORTH)add(0,PITCH,stop,land.bottom-1)
  }else if(DAMS.includes(land)){
    const along=land.right-land.left>land.bottom-land.top
    if(along)add(1,(land.top+land.bottom)*.5,land.left-1,land.right+1)
    else add(0,(land.left+land.right)*.5,land.top-1,land.bottom+1)
  }else for(const a of AREAS)if(a.land===land){
    for(const [axis,n,from,to] of a.streets)add(axis,n*PITCH,from*PITCH-7.2,to*PITCH+7.2)
    for(const l of LINKS)if(l.area===a.id)add(l.axis,l.line*PITCH,l.low,l.high,l.wide-.6)
  }
  plans.set(land,list)
  return list
}
function streets(c,land,box,fine){
  const list=streetsOf(land).filter(s=>{
    const middle=(s.from+s.to)*.5,long=s.to-s.from
    return s.axis?meets(box,middle,s.at,long,s.wide+1):meets(box,s.at,middle,s.wide+1,long)
  })
  const lay=(s,extra,tint)=>{
    const middle=(s.from+s.to)*.5,long=s.to-s.from
    rect(c,s.axis?middle:s.at,s.axis?s.at:middle,s.axis?long:s.wide+extra,s.axis?s.wide+extra:long,tint)
  }
  for(const s of list)lay(s,.84,kerb)
  for(const s of list)lay(s,0,street)
  if(!fine)return
  c.setLineDash([2.4,2.4])
  for(const s of list)if(s.wide>10)for(const side of [-3,3])
    s.axis?road(c,s.from,s.at+side,s.to-s.from,0,.43,line):road(c,s.at+side,s.from,0,s.to-s.from,.43,line)
  c.setLineDash([])
}

function shore(c,land,fine){
  const x=(land.left+land.right)*.5,z=(land.top+land.bottom)*.5,w=land.right-land.left,d=land.bottom-land.top
  if(!DAMS.includes(land)){
    c.lineWidth=fine?.54:1.3;c.strokeStyle='#295268'
    for(const e of fine?[3,6,9]:[6])c.strokeRect(land.left-e,land.top-e,w+2*e,d+2*e)
  }
  rect(c,x,z,w+1,d+1,'#7696a2')
  rect(c,x,z,w-1,d-1,land===NORTH?'#364e5a':'#324656')
}
// The promenade of Northbank, on both sides of the road to the bridge.
function promenade(c,land){
  for(const [a,b] of [[land.left,PITCH-7.5],[PITCH+7.5,land.right]]){
    rect(c,(a+b)*.5,land.bottom-5,b-a,7,'#8e8067')
    road(c,a,land.bottom-10,b-a,0,2.1,'#577980')
  }
}
function park(c,land,{x,z,w,d,court,lawn}){
  if(lawn)return rect(c,x,z,w,d,'#27745883')
  rect(c,x,z,w,d,'#246154')
  if(court){
    const u=x+3
    rect(c,u,z,18,31,'#afc9c8')
    rect(c,u,z,16.9,30,'#335374')
    road(c,u-8,z,16,0,.62,'#afc9c8')
    circle(c,u,z,2,null,'#afc9c8',.52)
  }else if(land===NORTH){
    for(const s of [-1,1])rect(c,x+8*s,z,12,5,'#182f47')
  }else{
    road(c,x-18,z,36,0,2.25,'#4e7872')
    road(c,x,z-18,0,36,2.25,'#4e7872')
    circle(c,x,z,5,'#193d4a','#628d8c',.7)
  }
}

// Bake contours below roofs and rubble. The radius tracks the excavated area
// and the darker center grows with depth.
function basins(c,field,land,box){
  if(!field?.list?.length)return
  c.save()
  c.beginPath()
  c.rect(land.left,land.top,land.right-land.left,land.bottom-land.top)
  c.clip()
  for(const {x,z,radius:r,depth} of field.list){
    if(landAt(x,z)!==land||r<=0||!meets(box,x,z,2*r+3,2*r+3))continue
    const d=clamp(depth/12,.05,1)
    const tint=c.createRadialGradient(x-.05*r,z-.06*r,0,x,z,r)
    tint.addColorStop(0,'rgba(9,12,17,'+(.63+.36*d)+')')
    tint.addColorStop(.28+.35*d,'#281f21e3')
    tint.addColorStop(.91,'#936249d9')
    tint.addColorStop(1,'#674d43b8')
    circle(c,x,z,r,tint,'#d7ab80c4',clamp(r*.11,.62,1.24))
    c.beginPath()
    c.arc(x,z,r*.9,.02*TAU,.42*TAU)
    c.strokeStyle='#e1b787ad';c.lineWidth=.53;c.stroke()
  }
  c.restore()
}

function tower(c,t,fine){
  const {x,z,d,w}=t,tall=Math.round(clamp(66+.38*t.top,65,112)),roof=t.rows.at(-1),hurt=damaged(t)
  rect(c,x-1.6,z+1.6,w,d,shade)
  rect(c,x,z,w,d,hurt?'#aa805a':'#8095a2')
  rect(c,x,z,w-.95,d-.95,hurt?'#695348':'rgb('+tall+' '+(tall+21)+' '+(tall+32)+')')
  if(fine)for(const a of t.crown??[])if(a.s.x>1.3&&a.s.z>1.3&&a.s.y>.8)
    rect(c,a.p.x,a.p.z,a.s.x,a.s.z,'#2c415295')
  if(hurt)for(const a of roof.tiles)if(!a.alive)rect(c,a.p.x,a.p.z,t.dx,t.dz,'#282630')
  if(t.landmark)circle(c,x,z,2,'#c7c7b9')
}

function rubble(c,heap){
  const {p,s,steps}=heap
  rect(c,p.x,p.z,s.x,s.z,'#a09a91')
  rect(c,p.x,p.z,Math.max(.4,s.x-.82),Math.max(.4,s.z-.82),'#554f4e')
  if(!steps?.length)return
  const mid=steps[Math.floor(steps.length*.44)],top=steps.at(-1)
  rect(c,mid.p.x,mid.p.z,mid.s.x,mid.s.z,'#77716b')
  rect(c,top.p.x,top.p.z,top.s.x,top.s.z,'#938c80')
  const sign=heap.seed&1?1:-1
  road(c,p.x-s.x*.37,p.z+sign*s.z*.34,s.x*.22,-sign*s.z*.19,.73,'#b4ab9c')
  road(c,p.x+s.x*.08,p.z-sign*s.z*.35,s.x*.24,sign*s.z*.14,.81,'#3f4043')
}

// Letters and numbers of the blocks, outside the land at its north and west.
function letters(c,land){
  c.textAlign='center'
  c.textBaseline='middle'
  c.font='600 5px Console, monospace'
  c.fillStyle='#bad0d7'
  let first=true
  for(const {land:own,grid} of quarters){
    if(own!==land)continue
    if(first)for(let i=grid.left;i<grid.right;i++)c.fillText(String.fromCharCode(65+i-grid.left),(i+.5)*PITCH,land.top-6)
    for(let j=grid.top;j<grid.bottom;j++)c.fillText(String(j-grid.top+1),land.left-6,(j+.5)*PITCH)
    if(land===NORTH)c.fillText(String(grid.bottom-grid.top+1),land.left-6,(grid.bottom*PITCH+land.bottom)*.5)
    first=false
  }
}

function paintLand(c,{city,arena,plots},land,box,scale){
  const fine=scale>=FINE,plot=plots.get(land)
  settle(plot)
  shore(c,land,fine)
  streets(c,land,box,fine)
  if(land===NORTH)promenade(c,land)
  for(const a of plot.ground)if(a.size*scale>1.1&&meets(box,a.x,a.z,a.w,a.d))fill(c,a)
  for(const p of plot.parks)if(meets(box,p.x,p.z,p.w,p.d))park(c,land,p)
  // From far away a tree is a dot.
  if(fine)for(const p of plot.trees){if(meets(box,p.x,p.z,5,5))circle(c,p.x,p.z,1.9,'#28564a','#466e65',.4)}
  else for(const p of plot.trees)if(meets(box,p.x,p.z,5,5))rect(c,p.x,p.z,2.6,2.6,'#3a6b5c')
  if(land===CENTRAL)circle(c,28,84,7,'#1b475d','#7296a5',.81)
  for(const a of plot.goods)if(a.size*scale>1.1&&meets(box,a.x,a.z,a.w,a.d))fill(c,a)
  for(const t of plot.towers)if(!t.rows.length&&meets(box,t.x,t.z,t.w,t.d))rect(c,t.x,t.z,t.w,t.d,'#453938')
  basins(c,arena.craters,land,box)
  for(const {outlines,live} of plot.steel)for(const a of outlines)
    if(a.size*scale>.9&&meets(box,a.x,a.z,a.w,a.d)&&stands(live,a.member))fill(c,a)
  for(const t of plot.towers)if(t.rows.length&&meets(box,t.x,t.z,t.w+4,t.d+4))tower(c,t,fine)
  for(const heap of arena.ruins??[])
    if(landAt(heap.p.x,heap.p.z)===land&&meets(box,heap.p.x,heap.p.z,heap.s.x,heap.s.z))rubble(c,heap)
  if(fine)letters(c,land)
}
