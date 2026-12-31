import {PITCH,TAU,clamp} from './game/common.js'
import {arrow,blaze,bridgeGap,circle,closed,color,gone,landing as lander,legend,lost,rect,road,stateColor,symbol,unit} from './map-marks.js'
import {destination,blockName,crossings,crossingAt} from './game/navigation.js'
import {CENTRAL,NORTH,WORLD,WEST_PAD,EAST_PAD,landAt,onLand,mainGrid,northGrid} from './game/world.js'

const $=id=>document.getElementById(id)
const text=(el,v)=>{if(el.textContent!==v)el.textContent=v}
const meters=v=>Math.round(v)+' m'
const landing={air:'Air',street:'Street',roof:'Roof'}
const sea='#0d2939'
const OFFSHORE=120        // metres outside the square from which a ship is still marked
const views={
  overview:{x:0,z:(WORLD.top+WORLD.bottom)*.5,r:(WORLD.bottom-WORLD.top)*.5+23},
  central:{x:0,z:0,r:CENTRAL.right+21},
  north:{x:(NORTH.left+NORTH.right)*.5,z:(NORTH.top+NORTH.bottom)*.5,r:(NORTH.right-NORTH.left)*.5+18}
}
for(const a of crossings)views['bridge'+a.k]={...a,r:154}
const bridges=arena=>arena.bridges??arena.city.bridges??[]
const damaged=t=>t.top<t.startHeight-.5||t.rows.some(row=>row.scar>0||row.pitted)
const inView=(view,x,z,r=0)=>Math.abs(view.x-x)<=view.r+r&&Math.abs(view.z-z)<=view.r+r
const onMap=(chart,x,z)=>landAt(x,z)===chart.land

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

// Bake contours into each island's cached chart below roofs and rubble.
// The radius tracks the excavated area and the darker center grows with depth.
function impactBasins(c,field,land){
  if(!field?.list?.length)return
  c.save()
  c.beginPath()
  c.rect(land.left,land.top,land.right-land.left,land.bottom-land.top)
  c.clip()
  for(const {x,z,radius:r,depth} of field.list){
    if(landAt(x,z)!==land||r<=0)continue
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

// Cache just the land. Together these two plates cost about the same as
// the old island texture. Destructible bridges update separately on top.
function plate(land,grid){
  const src=document.createElement('canvas'),pad=10
  const w=land.right-land.left+2*pad,h=land.bottom-land.top+2*pad
  src.width=w*2;src.height=h*2
  return {land,grid,src,w,h,left:land.left-pad,top:land.top-pad,ctx:src.getContext('2d')}
}

function baseMap(chart,city,piles,craters){
  const {land,grid,ctx:c,left,top,w,h}=chart
  const x=(land.left+land.right)*.5,z=(land.top+land.bottom)*.5
  c.setTransform(2,0,0,2,-left*2,-top*2)
  c.clearRect(left,top,w,h)
  c.lineWidth=.54;c.strokeStyle='#295268'
  for(const d of [3,6,9])c.strokeRect(land.left-d,land.top-d,w-20+2*d,h-20+2*d)
  rect(c,x,z,w-19,h-19,'#7696a2')
  rect(c,x,z,w-21,h-21,land===NORTH?'#364e5a':'#324656')
  const stop=land===NORTH?grid.bottom*PITCH+7:land.bottom-1
  const draw=(u,v,width,depth)=>{
    rect(c,u,v,width+.84,depth+.84,'#526575')
    rect(c,u,v,width,depth,'#101d2a')
  }
  for(let i=grid.left;i<=grid.right;i++)draw(i*PITCH,(land.top+stop)*.5,14.4,stop-land.top-2)
  for(let j=grid.top;j<=grid.bottom;j++)draw(x,j*PITCH,w-23,14.4)
  if(land===NORTH){
    draw(PITCH,(stop+land.bottom)*.5,14.4,land.bottom-stop+1)
    for(const [a,b] of [[land.left,PITCH-7.5],[PITCH+7.5,land.right]]){
      rect(c,(a+b)*.5,land.bottom-5,b-a,7,'#8e8067')
      road(c,a,land.bottom-10,b-a,0,2.1,'#577980')
    }
  }
  c.setLineDash([2.4,2.4])
  for(const sign of [-1,1]){
    for(let i=grid.left;i<=grid.right;i++)road(c,i*PITCH+sign*3,land.top,0,stop-land.top,.43,'#45525d')
    for(let j=grid.top;j<=grid.bottom;j++)road(c,land.left,j*PITCH+sign*3,w-20,0,.43,'#45525d')
  }
  c.setLineDash([])
  for(const p of city.parks||[]){
    if(!onMap(chart,p.x,p.z))continue
    rect(c,p.x,p.z,39,39,'#246154')
    if(land===NORTH){
      const place=city.landmarks?.find(a=>a.x===p.x&&a.z===p.z)
      if(place?.name.endsWith('Courts')){
        const x=p.x+3
        rect(c,x,p.z,18,31,'#afc9c8')
        rect(c,x,p.z,16.9,30,'#335374')
        road(c,x-8,p.z,16,0,.62,'#afc9c8')
        circle(c,x,p.z,2,null,'#afc9c8',.52)
      }else for(const s of [-1,1])rect(c,p.x+8*s,p.z,12,5,'#182f47')
      continue
    }
    road(c,p.x-18,p.z,36,0,2.25,'#4e7872')
    road(c,p.x,p.z-18,0,36,2.25,'#4e7872')
    circle(c,p.x,p.z,5,'#193d4a','#628d8c',.7)
  }
  for(const a of city.landmarks||[])if(a.kind==='park'&&onMap(chart,a.x,a.z))
    rect(c,a.x,a.z,a.w||37,a.d||37,'#27745883')
  for(const a of city.props||[])if(a.kind==='tree'&&onMap(chart,a.p.x,a.p.z))
    circle(c,a.p.x,a.p.z,1.9,'#28564a','#466e65',.4)
  if(land===CENTRAL)circle(c,28,84,7,'#1b475d','#7296a5',.81)
  for(const t of city.towers)if(!t.rows.length&&onMap(chart,t.x,t.z))rect(c,t.x,t.z,t.w,t.d,'#453938')
  impactBasins(c,craters,land)
  for(const t of city.towers){
    const {x,z,d,w}=t
    if(!t.rows.length||!onMap(chart,x,z))continue
    const shade=Math.round(clamp(66+.38*t.top,65,112))
    const roof=t.rows.at(-1),hurt=damaged(t)
    rect(c,x-1.6,z+1.6,w,d,'#162531')
    rect(c,x,z,w,d,hurt?'#aa805a':'#8095a2')
    rect(c,x,z,w-.95,d-.95,hurt?'#695348':'rgb('+shade+' '+(shade+21)+' '+(shade+32)+')')
    for(const a of t.crown)if(a.s.x>1.3&&a.s.z>1.3&&a.s.y>.8)
      rect(c,a.p.x,a.p.z,a.s.x,a.s.z,'#2c415295')
    if(hurt)for(const a of roof.tiles)if(!a.alive)rect(c,a.p.x,a.p.z,t.dx,t.dz,'#282630')
    if(t.landmark)circle(c,x,z,2,'#c7c7b9')
  }
  for(const heap of piles||[])if(onMap(chart,heap.p.x,heap.p.z))rubble(c,heap)
  c.textAlign='center'
  c.textBaseline='middle'
  c.font='600 5px Console, monospace'
  c.fillStyle='#bad0d7'
  for(let i=grid.left;i<grid.right;i++)c.fillText(String.fromCharCode(65+i-grid.left),(i+.5)*PITCH,land.top-6)
  for(let j=grid.top;j<grid.bottom;j++)c.fillText(String(j-grid.top+1),land.left-6,(j+.5)*PITCH)
  if(land===NORTH)c.fillText(String(grid.bottom-grid.top+1),land.left-6,(grid.bottom*PITCH+land.bottom)*.5)
}

export function crossingState(b){
  if(!b||!b.roadOpen||b.deck.some(u=>!u.standing))return 'Closed'
  if(b.units.some(u=>!u.standing||u.condition<.999||u.cells.some(c=>!c.alive||c.health<.999)))return 'Damaged'
  return 'Open'
}

function drawBridge(c,b,view,k){
  const alongX=b.k!==0
  const point=crossings.find(a=>a.k===b.k)
  if(!point||!inView(view,point.x,point.z,120))return
  // Fixed joint stations mark gaps even as severed panels drift or sink.
  // Cell positions, in contrast, follow the current pose of a standing deck.
  c.save()
  c.rotate(-b.k*Math.PI/2)
  for(const u of b.deck){
    const z=-(u.start+u.end)*.5,len=u.end-u.start
    if(!u.standing){
      rect(c,b.road,z,15,len,'#6a303557')
      for(const sign of [-1,1])road(c,b.road-5,z-sign*2.7,10,sign*5.4,Math.max(.82,k*.75),'#ff7662')
      continue
    }
    const broken=u.condition<.999||u.cells.some(a=>!a.alive||a.health<.999)
    const tint=broken?stateColor.Damaged:stateColor.Open
    rect(c,b.road,z,15,len+.11,tint)
    rect(c,b.road,z,12.7,len+.13,broken?'#684d36':'#18394a')
    rect(c,b.road,z,.7,len*.58,'#b0c7ca')
  }
  c.restore()
  for(const u of b.deck)if(u.standing)for(const a of u.cells){
    if(a.alive&&a.health>=.999)continue
    const w=alongX?a.s.z:a.s.x,d=alongX?a.s.x:a.s.z
    rect(c,a.p.x,a.p.z,w,d,a.alive?'#e6a14e':'#ff695f')
    if(!a.alive)rect(c,a.p.x,a.p.z,w-.82,d-.82,sea)
  }
  for(const pier of b.pylons)for(const post of pier.legs){
    const p=post.rest
    rect(c,p.x,p.z,4.2,4.2,'#041824')
    rect(c,p.x,p.z,3,3,!post.standing?stateColor.Closed:post.condition<.999?stateColor.Damaged:'#d9e8e8')
  }
}

function terrain(c,arena,view,k,plates){
  const {r,x,z}=view
  rect(c,x,z,2*r,2*r,sea)
  const step=r>300?PITCH*2:PITCH
  for(let i=Math.ceil((x-r)/step);i*step<x+r;i++)road(c,i*step,z-r,0,r*2,k*.64,'#294c606e')
  for(let i=Math.ceil((z-r)/step);i*step<z+r;i++)road(c,x-r,i*step,r*2,0,k*.64,'#294c606e')
  for(const {src,left,top,w,h} of plates){
    if(left>x+r||top>z+r||left+w<x-r||top+h<z-r)continue
    c.drawImage(src,left,top,w,h)
  }
  for(const pad of [WEST_PAD,EAST_PAD]){
    const x=(pad.left+pad.right)*.5,z=(pad.top+pad.bottom)*.5
    rect(c,x,z,pad.right-pad.left,pad.bottom-pad.top,'#7c98a7')
    rect(c,x,z,pad.right-pad.left-2,pad.bottom-pad.top-2,'#334958')
  }
  for(const b of bridges(arena))drawBridge(c,b,view,k)
}

function traffic(c,arena,view,k,clock){
  for(const car of arena.cars){
    if(car.wrecked||!inView(view,car.p.x,car.p.z))continue
    rect(c,car.p.x,car.p.z,car.axis?3.5:1.55,car.axis?1.55:3.5,'#a1b3c062')
  }
  for(const fall of arena.falling) {
    c.save()
    c.translate(fall.p.x,fall.p.z)
    c.rotate(Math.atan2(fall.dir.z,fall.dir.x))
    rect(c,0,0,Math.abs(Math.sin(fall.angle))*fall.s.y+Math.abs(Math.cos(fall.angle))*fall.s.x,fall.s.z,'#c5975fbd')
    c.restore()
  }
  for(const site of arena.fx?.fires||[])blaze(c,site.p.x,site.p.z,(2.8+Math.sin(clock*4)*.43)*k)
  // On their way to the south quay they are outside the square, like the ships there.
  const wide=view===views.overview,rim=view.r-10*k
  for(const o of arena.landings||[]){
    const {x,z}=o.p
    if(!inView(view,x,z,wide?OFFSHORE:20))continue
    if(wide)lander(c,o,k,clamp(x,view.x-rim,view.x+rim),clamp(z,view.z-rim,view.z+rim))
    else lander(c,o,k)
  }
  for(const u of arena.response?.units||[])if(!u.aboard)unit(c,u,k)
  for(const {p} of arena.response?.missiles||[])circle(c,p.x,p.z,k*2.6,'#fff2c2',color.enemy,k*1.2)
}

function locator(c,player,k){
  const {x,z}=player.eye
  c.save();c.translate(x,z);c.rotate(-player.yaw)
  const wedge=c.createRadialGradient(0,0,2*k,0,0,34*k)
  wedge.addColorStop(0,'#91eaff65');wedge.addColorStop(1,'#7ae8ff00')
  c.fillStyle=wedge;c.beginPath();c.moveTo(0,0);c.arc(0,0,34*k,-2.36,-.78);c.fill()
  arrow(c,k)
  c.restore()
}

// In the broad channel the local radar can contain nothing but open
// water. Point to a real shoreline, independent of the player's heading.
function coastBearing(c,view,k){
  if(onLand(view.x,view.z)||crossingAt(view.x,view.z,44))return
  let dx,dz,r=Infinity
  for(const land of [CENTRAL,NORTH,WEST_PAD,EAST_PAD]){
    const x=clamp(view.x,land.left,land.right)-view.x
    const z=clamp(view.z,land.top,land.bottom)-view.z
    const d=Math.hypot(x,z)
    if(d<r){dx=x;dz=z;r=d}
  }
  if(r<view.r-8)return
  c.save()
  c.translate(view.x,view.z)
  c.rotate(Math.atan2(dz,dx))
  const end=view.r*.79
  for(const side of [-1,1])road(c,end-5*k,side*6*k,5*k,-side*6*k,2.4*k,'#97d8d1')
  c.restore()
}

function sight(c,target,k,t){
  const {x,z}=target.p
  const rise=.7*Math.sin(t*5)
  circle(c,x,z,(10+rise)*k,'#ffb22b1e','#101c27',3.3*k)
  circle(c,x,z,(10+rise)*k,null,color.target,1.61*k)
  for(let i=0;i<4;i++){
    const dx=Math.cos(i*Math.PI/2),dz=Math.sin(i*Math.PI/2)
    road(c,x+dx*8*k,z+dz*8*k,7*dx*k,7*dz*k,1.6*k,color.target)
  }
}

const categories={hospital:'Hospital',market:'Supermarket',housing:'Housing',civic:'Civic',park:'Park',petrol:'Petrol station'}
// A vehicle that waits for the player. Its mark follows it, and goes when it is
// wrecked or when the player sits in it.
const usable=({obj})=>!obj||!obj.wrecked&&!obj.submerged&&!(obj.hp<=0)
const marks=new WeakMap()
function vehicle(a){
  if(!marks.has(a))marks.set(a,{kind:'ride',name:a.name,ride:a,get x(){return a.p.x},get z(){return a.p.z}})
  return marks.get(a)
}
const vehicles=arena=>(arena.garage??[]).filter(a=>a.p&&usable(a)).map(vehicle)
const stations=arena=>(arena.petrol??[]).map(s=>({kind:'petrol',name:s.name,x:s.p.x,z:s.p.z,station:s}))
function landmarks(city){
  const list=[...(city.landmarks||[]),{x:28,z:84,name:'Fountain Plaza',kind:'civic',approach:9}]
  for(const p of city.parks||[])if(landAt(p.x,p.z)===CENTRAL){
    const name=p.z>100?'South Quay Park':p.z<0?'Quay Gardens':'East Promenade'
    list.push({...p,name,kind:'park'})
  }
  return list
}

// Next to a vehicle and turned to it, close enough to get in. A ship at the quay
// is boarded from there, one out on the water from the air above its deck.
function beside({arena,x,z,selected}){
  const ashore=landAt(x,z),target=ashore?destination(arena,x,z,'street'):destination(arena,x,z,'air',4)
  if(!target)return null
  if(!ashore)target.reason='Above the deck'
  target.yaw=Math.atan2(target.p.x-selected.x,target.p.z-selected.z)
  return target
}

// Northbank's storefronts and medical entrances face south in the third
// bay. Pick the sidewalk outside that bay and turn the arriving player to
// face the doors. The live collision query can still reroute around debris.
function arrival(chart){
  const {arena,x,z,selected,mode,height}=chart
  const b=selected?.tower
  if(selected?.ride&&mode==='street')return beside(chart)
  if(!selected||mode!=='street')return destination(arena,b?.x??x,b?.z??z,mode,height)
  let tx=x,tz=z+(selected.approach||0),faceZ=z
  if(b?.rows.length){
    tx=b.x+(2.5-b.nx*.5)*b.dx
    faceZ=b.z+b.d*.5
    tz=faceZ+3.9
  }
  const target=destination(arena,tx,tz,mode,height)
  if(target?.mode==='street'){
    const dx=target.p.x-tx,dz=target.p.z-faceZ
    target.yaw=dx*dx+dz*dz>1?Math.atan2(dx,dz):0
  }
  return target
}

function annotations(c,chart,view,size,full){
  const px=size/(view.r*2),mid=size*.5
  const sx=x=>mid+(x-view.x)*px,sy=z=>mid+(z-view.z)*px
  const overview=view===views.overview,compact=size<455
  const radius=!full?5:overview?clamp(size*.009,4.7,7):clamp(size*.015,7,10)
  const font=clamp(size*.022,11,16)
  const markers=chart.markers
  if(full)markers.length=0
  c.save()
  const ratio=c.canvas.width/size
  c.setTransform(ratio,0,0,ratio,0,0)
  c.textAlign='center';c.textBaseline='middle'
  c.font='650 '+font+'px Ubuntu, sans-serif'
  const chip=(name,x,y,w,h,tint)=>{
    rect(c,x,y,w,h,'#051522eb')
    rect(c,x-w/2+1,y,2,h,tint)
    c.fillStyle=tint
    c.fillText(name,x+1,y,w-8)
  }
  if(full&&overview){
    for(const [region,name,x,z] of [['north','NORTHBANK',-321,-601],['central','BREAKWATER',-367,-136]]){
      const w=Math.min(size*(region==='north'?.30:.26),c.measureText(name).width+16)
      const marker={region,x:sx(x),y:sy(z),w,h:font+10}
      chip(name,marker.x,marker.y,w,marker.h,'#d7f0fa')
      markers.push(marker)
    }
  }
  if(full&&(overview||view.k!=null))for(const b of bridges(chart.arena)){
    if(!overview&&view.k!==b.k)continue
    const a=views['bridge'+b.k],state=crossingState(b)
    const name=overview?(compact?a.name.split(' ')[0]:a.name.replace(' Bridge','')):a.name+' · '+state
    const w=Math.min(c.measureText(name).width+15,size*(overview?.217:.65))
    const h=font+8
    let x=sx(a.x),y=sy(a.z)
    if(b.k===0)x-=w*.5+(overview?11:21)
    else y-=h*.5+(overview?11:24)
    x=clamp(x,w*.5+5,size-w*.5-5)
    chip(name,x,y,w,h,stateColor[state])
    markers.push({bridge:b.k,x,y,w,h})
  }
  const visible=[],driven=chart.player?.craft?.obj
  for(const place of chart.places){
    if(place.ride&&(!usable(place.ride)||driven&&place.ride.obj===driven))continue
    // Ships lie just outside the square. Their marks stay on its edge.
    const pinned=full&&overview&&place.ride,reach=radius+4
    if(!inView(view,place.x,place.z,pinned?OFFSHORE:0))continue
    const x=pinned?clamp(sx(place.x),reach,size-reach):sx(place.x),y=pinned?clamp(sy(place.z),reach,size-reach):sy(place.z)
    symbol(c,place,x,y,radius)
    if(!full)continue
    const marker={x,y,w:2*radius+6,h:2*radius+6,place}
    markers.push(marker)
    if(!overview&&view.k==null)visible.push(marker)
  }
  if(full&&overview)for(const b of bridges(chart.arena)){
    const gap=bridgeGap(b)
    if(gap)closed(c,sx(gap.x),sy(gap.z),radius+1)
  }
  // Prefer horizontal labels, then shoulder labels when two uses face
  // each other across a street. Never cover another landmark or landing.
  if(visible.length){
    const occupied=markers.slice()
    for(const p of [chart.target?.p,chart.player.eye])if(p)
      occupied.push({x:sx(p.x),y:sy(p.z),w:30,h:30})
    for(const m of visible){
      const name=m.place.name,w=c.measureText(name).width+13,h=font+7
      const gap=radius+4
      for(const [dx,dy] of [[1,0],[-1,0],[0,-1],[0,1],[.62,1],[-.62,-1]]){
        const x=m.x+dx*(w*.5+gap),y=m.y+dy*(h*.5+gap)
        if(x<w*.5+4||x>size-w*.5-4||y<h*.5+4||y>size-h*.5-4)continue
        if(occupied.some(o=>Math.abs(o.x-x)<(o.w+w)*.5+1&&Math.abs(o.y-y)<(o.h+h)*.5+1))continue
        chip(name,x,y,w,h,gone(m.place)?lost:color[m.place.kind]||'#fff')
        occupied.push({x,y,w,h})
        markers.push({x,y,w,h,place:m.place})
        break
      }
    }
  }
  if(full){
    const units=overview?100:view.k!=null?25:50
    const width=px*units
    const x=13,y=size-12
    rect(c,x+width*.5,y-7,Math.max(46,width+10),27,'#051523be')
    road(c,x,y,width,0,1.5,'#adc6ce')
    for(const dx of [0,width])road(c,x+dx,y,0,-4,1.5,'#adc6ce')
    c.fillStyle='#cee1ea'
    c.font='600 '+Math.max(10,font-1)+'px Console, monospace'
    c.fillText(units+' m',x+width*.5,y-10)
  }
  c.restore()
}

export class CityMap {
  constructor(callbacks){
    this.callbacks=callbacks
    this.arena=null
    this.mode='air'
    this.height=72
    this.region='overview'
    this.full=$('island').getContext('2d')
    this.mini=$('radar').getContext('2d')
    this.plates=[plate(CENTRAL,mainGrid),plate(NORTH,northGrid)]
    this.markers=[]
    this.places=[]
    this.next=0
    this.visible=false
    $('adjusted').setAttribute('role','status')
    for(const el of document.querySelectorAll('[data-mark]'))legend(el.getContext('2d'),el.dataset.mark)
    // The first click can zoom to a landmark or bridge. Reusing the
    // first pick keeps the second click in the original coordinate frame.
    $('island').onclick=e=>{
      if(!this.visible||e.button!==0||e.detail===2)return
      const r=e.currentTarget.getBoundingClientRect()
      this.pick((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)
    }
    $('island').ondblclick=e=>{
      if(!this.visible||e.button!==0)return
      e.preventDefault()
      this.go()
    }
    for(const el of document.querySelectorAll('[data-landing]')){
      el.onclick=()=>{this.manual=true;this.mode=el.dataset.landing;this.refresh()}
    }
    this.regions=document.querySelectorAll('[data-map-region]')
    for(const el of this.regions)el.onclick=()=>this.frame(el.dataset.mapRegion)
    this.links=document.querySelectorAll('[data-map-bridge]')
    for(const el of this.links)el.onclick=()=>this.frame('bridge'+el.dataset.mapBridge)
    $('map-place').onchange=e=>{
      const value=e.target.value
      if(value!=='')this.place(this.places[Number(value)])
    }
    $('map-alt').oninput=e=>{this.manual=true;this.height=Number(e.target.value);this.mode='air';this.refresh()}
    $('jump').onclick=()=>this.go()
    $('map-close').onclick=callbacks.close
    window.addEventListener('keydown',e=>{
      if(!this.visible||e.metaKey||e.altKey||e.ctrlKey)return
      if(e.key==='Tab'){
        const inputs=$('city-map').querySelectorAll('button:enabled,input:enabled,select,[tabindex="0"]')
        const first=inputs[0],last=inputs[inputs.length-1]
        if(e.shiftKey&&e.target===first)last.focus()
        else if(!e.shiftKey&&e.target===last)first.focus()
        else return
      }else if(e.code==='Escape'||e.code==='KeyM'&&e.target!==$('map-place')){
        if(!e.repeat)this.callbacks.close()
      }else if(e.target===$('map-place'))return
      else if(e.key==='Enter'&&!(e.target instanceof HTMLButtonElement))this.go()
      else if(e.key.startsWith('Arrow')&&e.target!==$('map-alt')){
        const step=e.shiftKey?10:1
        this.moveTo(this.x+(Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft'))*step,
          this.z+(Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp'))*step)
      }else return
      e.preventDefault();e.stopImmediatePropagation()
    },true)
  }
  // Vehicles come and go during a run, everything else stays where it is.
  prepare(arena){
    const {garage,petrol}=arena,same=this.savedArena===arena&&this.pumps===petrol
    if(same&&this.waiting===garage?.length&&this.latest===garage?.at(-1))return
    this.waiting=garage?.length;this.latest=garage?.at(-1);this.pumps=petrol
    if(!same)this.fixed=[...landmarks(arena.city),...stations(arena)]
    this.places=[...this.fixed,...vehicles(arena)]
    const menu=$('map-place')
    menu.replaceChildren(menu.options[0])
    for(const [label,fits,text] of [
      ['Vehicles to drive',p=>p.ride,p=>p.name+' · '+blockName(p.x,p.z).zone],
      ['Northbank',p=>!p.ride&&landAt(p.x,p.z)===NORTH,p=>p.name+' · '+categories[p.kind]],
      ['Breakwater',p=>!p.ride&&landAt(p.x,p.z)===CENTRAL,p=>p.name+' · '+categories[p.kind]]
    ]){
      const group=document.createElement('optgroup')
      group.label=label
      for(const [i,p] of this.places.entries()){
        if(!fits(p))continue
        const option=document.createElement('option')
        option.value=String(i)
        option.textContent=text(p)
        group.append(option)
      }
      if(group.children.length)menu.append(group)
    }
    if(this.selected)menu.value=String(this.places.indexOf(this.selected))
  }
  show(arena,player){
    this.visible=true
    this.arena=arena
    this.player=player
    this.region='overview'
    this.selected=null
    this.manual=false
    this.x=player.eye.x;this.z=player.eye.z
    this.next=0
    $('map-place').value=''
    $('city-map').hidden=false
    this.draw(arena,player,true)
    $('island').focus({preventScroll:true})
  }
  hide(){
    this.visible=false
    this.arena=this.player=this.target=this.selected=null
    this.markers.length=0
    this.next=0
    $('city-map').hidden=true
  }
  releaseRun(){
    this.hide()
    this.savedArena=this.latest=this.pumps=null
    this.places=[]
    this.fixed=[]
  }
  moveTo(x,z,place=null){
    this.x=clamp(x,WORLD.left+1.6,WORLD.right-1.6)
    this.z=clamp(z,WORLD.top+1.6,WORLD.bottom-1.6)
    this.selected=place
    $('map-place').value=place?String(this.places.indexOf(place)):''
    if(!inView(views[this.region],this.x,this.z))this.region='overview'
    this.refresh()
    this.markers.length=0
  }
  place(p){
    this.region=landAt(p.x,p.z)===NORTH?'north':'central'
    if(!this.manual)this.mode='street'
    this.moveTo(p.x,p.z,p)
  }
  frame(region){
    const view=views[region]
    this.region=region
    if(view.k!=null){
      if(!this.manual)this.mode='street'
      this.moveTo(view.x,view.z)
    }else if(region==='north'&&landAt(this.x,this.z)!==NORTH){
      if(!this.manual)this.mode='street'
      this.moveTo(56,-485)
    }else if(region==='central'&&landAt(this.x,this.z)!==CENTRAL){
      if(!this.manual)this.mode='street'
      this.moveTo(0,95)
    }else this.moveTo(this.x,this.z,this.selected)
  }
  pick(u,v){
    const hit=this.markers.find(m=>Math.abs(u*this.size-m.x)<=m.w*.5&&Math.abs(v*this.size-m.y)<=m.h*.5)
    if(hit?.place&&hit.place!==this.selected)return this.place(hit.place)
    if(hit?.region)return this.frame(hit.region)
    if(hit?.bridge!=null)return this.frame('bridge'+hit.bridge)
    const view=views[this.region]
    this.moveTo(view.x+(2*u-1)*view.r,view.z+(2*v-1)*view.r)
  }
  go(){
    const preview=this.target
    this.refresh()
    // Reconfirm the replacement landing if a roof, street or deck disappears
    // between our last preview and the press of the arrival button.
    if(preview&&this.target&&this.target.mode===preview.mode&&this.target.deck===preview.deck&&
        Math.abs((preview.craterDepth??0)-(this.target.craterDepth??0))<.08&&
        this.target.p.distanceToSquared(preview.p)<.04)this.callbacks.jump(this.target)
  }
  refresh(){
    if(!this.visible)return
    this.target=arrival(this)
    if(this.target){
      const crossing=crossingAt(this.x,this.z)
      const shore=landAt(this.x,this.z)
      const from=landAt(this.player.eye.x,this.player.eye.z)
      if(crossing?.k===1)this.target.yaw=from===WEST_PAD?-Math.PI/2:Math.PI/2
      else if(crossing?.k===3)this.target.yaw=from===EAST_PAD?Math.PI/2:-Math.PI/2
      else if(crossing)this.target.yaw=from===NORTH?Math.PI:0
      else if(shore===WEST_PAD||shore===EAST_PAD)this.target.yaw=shore===WEST_PAD?-Math.PI/2:Math.PI/2
      else if(this.x===56&&this.z===-485)this.target.yaw=0
    }
    for(const el of document.querySelectorAll('[data-landing]'))el.setAttribute('aria-pressed',String(el.dataset.landing===this.mode))
    for(const el of this.regions||[])el.setAttribute('aria-pressed',String(el.dataset.mapRegion===this.region))
    for(const el of this.links||[]){
      const k=Number(el.dataset.mapBridge)
      const state=crossingState(bridges(this.arena).find(a=>a.k===k))
      text(el.querySelector('b'),state)
      el.setAttribute('aria-pressed',String(this.region==='bridge'+k))
      el.style.setProperty('--status',stateColor[state])
    }
    $('map-alt').disabled=this.mode!=='air'
    $('altitude-row').classList.toggle('inactive',this.mode!=='air')
    const p=this.target?.p||{x:this.x,z:this.z,y:0}
    const {block,zone}=blockName(p.x,p.z)
    const landmark=this.selected
    const condition=landmark?.tower?(gone(landmark)?' · Lost':damaged(landmark.tower)?' · Damaged':''):
      landmark&&gone(landmark)?' · Destroyed':''
    text($('map-zone'),landmark?landmark.name+condition:block+'   /   '+zone)
    const distance=Math.hypot(p.x-this.player.eye.x,p.z-this.player.eye.z)
    const depth=this.target?.craterDepth
    const actual=depth?'Crater '+depth.toFixed(1)+' m deep':
      this.target?(this.target.deck?'Deck':landing[this.target.mode])+' at '+meters(p.y):'No landing'
    const fallback=!!this.target&&this.mode!==this.target.mode
    text($('map-coords'),[meters(distance)+' away',actual].join('   ·   '))
    text($('map-height'),this.mode==='air'?meters(this.height):'Auto')
    $('adjusted').classList.toggle('fallback',fallback)
    const below=this.target?.mode==='air'&&onLand(p.x,p.z)?this.arena.craters?.heightAt(p.x,p.z):null
    const exit=depth>1.5?'Hold '+(globalThis.matchMedia?.('(pointer:coarse)').matches?'Rise':'Space')+' to fly out':''
    const hint=below<-.12?'Crater floor '+(-below).toFixed(1)+' m below street':exit
    text($('adjusted'),!this.target?'Select another point':fallback?(this.target.reason||landing[this.mode]+' unavailable')+' · '+actual:
      this.target.adjusted?'Nearest clear landing · '+actual:hint)
    $('jump').disabled=!this.target
    this.next=0
  }
  draw(arena,player,force=false){
    const t=performance.now()/1000
    const terrainChanged=this.craterRevision!==arena.craters?.revision
    if(t<this.next&&!force&&!terrainChanged)return
    this.prepare(arena)
    if(this.visible&&(force||terrainChanged||t>=(this.nextProbe||0))){
      this.nextProbe=t+.4
      this.refresh()
    }
    this.next=t+(this.visible?.06:.095)
    const changed=this.ruinRevision!==arena.ruinRevision||this.revision!==arena.revision
    if(this.savedArena!==arena||terrainChanged||this.pileCount!==arena.ruins?.length||changed&&t>(this.nextBase||0)){
      for(const chart of this.plates)baseMap(chart,arena.city,arena.ruins,arena.craters)
      this.craterRevision=arena.craters?.revision
      this.ruinRevision=arena.ruinRevision
      this.pileCount=arena.ruins?.length
      this.savedArena=arena;this.revision=arena.revision;this.nextBase=t+.5
    }
    const full=this.visible,c=full?this.full:this.mini
    const view=full?views[this.region]:{x:player.eye.x,z:player.eye.z,r:67}
    const scale=c.canvas.width/(2*view.r)
    const size=full?(c.canvas.clientWidth||600):180
    const k=full?clamp(2*view.r/size,.68,3.6):.77
    c.setTransform(scale,0,0,scale,(view.r-view.x)*scale,(view.r-view.z)*scale)
    terrain(c,arena,view,k,this.plates)
    if(!full)coastBearing(c,view,k)
    traffic(c,arena,view,k,t)
    if(full)this.size=size
    annotations(c,this,view,size,full)
    locator(c,player,k)
    if(full){
      if(this.target)sight(c,this.target,k,t)
      const time=Math.ceil(arena.score.left)
      text($('map-clock'),arena.score.mode==='rush'?Math.floor(time/60)+':'+String(time%60).padStart(2,'0'):'Live')
    }
  }
}
