import {clamp} from './game/common.js'
import {NORTH} from './game/world.js'
import {quarters} from './game/navigation.js'
import {TINT,collectMarks} from './hud-marks.js'
import {bridgeGap,closed,goal,rect,road,stateColor,symbol,tintOf} from './map-marks.js'
import {OFFSHORE,bridges,crossingState,giant} from './map-layers.js'
import {usable} from './map-places.js'
import {WIDE,inView,views} from './map-view.js'

// Names, symbols and the scale, in pixels of the page. What can be clicked is
// left in `chart.markers` as {x,y,w,h} with a place, a region or a bridge.
// Where the name of a district stands on the overview: on its northern streets,
// those of the two old islands in the water beside them.
const banners=quarters.map(q=>{
  if(q.id==='north')return {region:q.id,name:q.name,x:NORTH.left-150,z:-601}
  if(q.id==='central')return {region:q.id,name:q.name,x:-205,z:-268}
  const v=views[q.id],outward=Math.abs(v.x)>400?Math.sign(v.x)*30:0
  return {region:q.id,name:q.name,x:v.x+outward,z:v.z+(q.id==='hills'?20:-8)}
})

function chip(pen,name,x,y,w,h,tint){
  const {c}=pen
  rect(c,x,y,w,h,'#051522eb')
  rect(c,x-w/2+1,y,2,h,tint)
  c.fillStyle=tint
  c.fillText(name,x+1,y,w-8)
}

function districts(pen,view){
  const {c,size,font,sx,sy,markers}=pen
  for(const {region,name,x,z} of banners){
    if(!inView(view,x,z))continue
    const text=name.toUpperCase(),w=Math.min(size*.27,c.measureText(text).width+15)
    const marker={region,x:clamp(sx(x),w*.5+3,size-w*.5-3),y:sy(z),w,h:font+9}
    chip(pen,text,marker.x,marker.y,w,marker.h,'#d7f0fa')
    markers.push(marker)
  }
}

function crossingNames(pen,view,wide,arena){
  const {c,size,font,sx,sy,markers}=pen,compact=size<455
  for(const b of bridges(arena)){
    if(!wide&&view.k!==b.k)continue
    const a=views['bridge'+b.k],state=crossingState(b)
    if(!a||!inView(view,a.x,a.z))continue
    const name=wide?(compact?a.name.split(' ')[0]:a.name.replace(' Bridge','')):a.name+' · '+state
    const w=Math.min(c.measureText(name).width+15,size*(wide?.217:.65)),h=font+8
    let x=sx(a.x),y=sy(a.z)
    if(b.k%2===0)x+=(w*.5+(wide?11:21))*(wide?1:-1)
    else y-=h*.5+(wide?11:24)
    x=clamp(x,w*.5+5,size-w*.5-5)
    chip(pen,name,x,y,w,h,stateColor[state])
    markers.push({bridge:b.k,x,y,w,h})
  }
}

// Symbols of the places. From far away the list of the districts would cover
// them, so there it is only vehicles, petrol and the landmarks of the islands.
function places(pen,chart,view,wide,full){
  const {c,size,sx,sy,radius,markers,driven}=pen,visible=[]
  for(const place of chart.places){
    if(place.ride&&(!usable(place.ride)||driven&&place.ride.obj===driven))continue
    if(wide&&place.area&&place!==chart.selected)continue
    // Ships lie just outside the square. Their marks stay on its edge.
    const pinned=full&&chart.region==='overview'&&place.ride,reach=radius+4
    if(!inView(view,place.x,place.z,pinned?OFFSHORE:0))continue
    const x=pinned?clamp(sx(place.x),reach,size-reach):sx(place.x),y=pinned?clamp(sy(place.z),reach,size-reach):sy(place.z)
    symbol(c,place,x,y,radius)
    if(!full)continue
    const marker={x,y,w:2*radius+6,h:2*radius+6,place}
    markers.push(marker)
    if(!wide&&view.k==null)visible.push({...marker,name:place.name,tint:tintOf(place)})
  }
  return visible
}

// What missions and other systems point at, the same marks as on the screen. On
// the radar they stay on the rim while they are outside. One or two letters are
// the number of a charge: those are only shown from nearby.
const NUMBER=2
function goals(pen,arena,view,wide,full){
  const {c,size,sx,sy,radius,markers}=pen,rim=radius+4,named=[],boss=giant(arena)
  for(const {p,text,tone} of collectMarks(arena)){
    if(boss&&(p.x-boss.p.x)**2+(p.z-boss.p.z)**2<64)continue
    const inside=inView(view,p.x,p.z),number=text.length>0&&text.length<=NUMBER
    if(!inside&&(full||number)||number&&wide)continue
    const x=clamp(sx(p.x),rim,size-rim),y=clamp(sy(p.z),rim,size-rim)
    goal(c,x,y,number?radius*.6:inside?radius+.6:radius*.8,tone)
    if(!full)continue
    const marker={x,y,w:2*radius+6,h:2*radius+6,goal:{x:p.x,z:p.z}}
    markers.push(marker)
    if(text)named.push({...marker,name:text,tint:TINT[tone]})
  }
  return named
}

// Prefer horizontal labels, then shoulder labels when two uses face each other
// across a street. Never cover another landmark or landing.
const shoulders=[[1,0],[-1,0],[0,-1],[0,1],[.62,1],[-.62,-1]]
function labels(pen,chart,list){
  const {c,size,font,sx,sy,radius,markers,eye}=pen,occupied=markers.slice(),h=font+7,gap=radius+4
  for(const p of [chart.target?.p,eye])if(p)occupied.push({x:sx(p.x),y:sy(p.z),w:30,h:30})
  for(const m of list){
    const w=c.measureText(m.name).width+13
    for(const [dx,dy] of shoulders){
      const x=m.x+dx*(w*.5+gap),y=m.y+dy*(h*.5+gap)
      if(x<w*.5+4||x>size-w*.5-4||y<h*.5+4||y>size-h*.5-4)continue
      if(occupied.some(o=>Math.abs(o.x-x)<(o.w+w)*.5+1&&Math.abs(o.y-y)<(o.h+h)*.5+1))continue
      chip(pen,m.name,x,y,w,h,m.tint)
      occupied.push({x,y,w,h})
      markers.push({x,y,w,h,place:m.place,goal:m.goal})
      break
    }
  }
}

function ruler(pen,view,px){
  const {c,size,font}=pen,units=view.r>WIDE?200:view.r>210?50:25,width=px*units,x=13,y=size-12
  rect(c,x+width*.5,y-7,Math.max(46,width+10),27,'#051523be')
  road(c,x,y,width,0,1.5,'#adc6ce')
  for(const dx of [0,width])road(c,x+dx,y,0,-4,1.5,'#adc6ce')
  c.fillStyle='#cee1ea'
  c.font='600 '+Math.max(10,font-1)+'px Console, monospace'
  c.fillText(units+' m',x+width*.5,y-10)
}

export function annotate(c,chart,{arena,player},view,size,full){
  const px=size/(view.r*2),mid=size*.5,wide=full&&view.r>WIDE,{markers}=chart
  const radius=!full?5:wide?clamp(size*.009,4.7,7):clamp(size*.015,7,10),font=clamp(size*.022,11,16)
  const pen={c,size,font,radius,markers,eye:player.eye,driven:player.craft?.obj,
    sx:x=>mid+(x-view.x)*px,sy:z=>mid+(z-view.z)*px}
  const ratio=c.canvas.width/size
  if(full)markers.length=0
  c.save()
  c.setTransform(ratio,0,0,ratio,0,0)
  c.textAlign='center';c.textBaseline='middle'
  c.font='650 '+font+'px Ubuntu, sans-serif'
  if(wide)districts(pen,view)
  if(full&&(wide||view.k!=null))crossingNames(pen,view,wide,arena)
  const named=places(pen,chart,view,wide,full)
  if(wide)for(const b of bridges(arena)){
    const gap=bridgeGap(b)
    if(gap)closed(c,pen.sx(gap.x),pen.sy(gap.z),radius+1)
  }
  const wanted=goals(pen,arena,view,wide,full)
  if(named.length||wanted.length)labels(pen,chart,[...wanted,...named])
  if(full)ruler(pen,view,px)
  c.restore()
}
// The smallest thing under a point of the picture, so that a symbol on the
// name of a district can still be hit.
export function hit(markers,x,y){
  let best=null
  for(const m of markers)if(Math.abs(x-m.x)<=m.w*.5&&Math.abs(y-m.y)<=m.h*.5&&(!best||m.w*m.h<best.w*best.h))best=m
  return best
}
