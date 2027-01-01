import {clamp} from './game/common.js'
import {crossings} from './game/navigation.js'
import {TINT,collectMarks} from './hud-marks.js'
import {nameplates} from './map-layout.js'
import {bridgeGap,closed,goal,rect,road,stateColor,symbol,tintOf} from './map-marks.js'
import {OFFSHORE,bridges,crossingState,giant} from './map-layers.js'
import {usable} from './map-places.js'
import {WIDE,inView,pin,views} from './map-view.js'

// Names, symbols and the scale, in pixels of the page. What can be clicked is
// left in `chart.markers` as {x,y,w,h} with a place, a region or a bridge.
// Pixels below which a map has no room for whole names.
const COMPACT=600

function chip(pen,name,x,y,w,h,tint){
  const {c}=pen
  rect(c,x,y,w,h,'#051522eb')
  rect(c,x-w/2+1,y,2,h,tint)
  c.fillStyle=tint
  c.fillText(name,x+1,y,w-8)
}

// The names of the districts, each with a line to its place if it had to move.
function districts(pen,view){
  const {c,size,font,sx,sy,markers}=pen,compact=size<COMPACT,half=size*.5
  const list=nameplates(size,size/(2*view.r),compact,text=>({w:Math.min(size*.27,c.measureText(text).width+13),h:font+(compact?6:8)}),
    crossings.map(a=>spanOf(a,size,view)))
  const shown=list.filter(a=>Math.abs(sx(a.x)+a.dx-half)<half+a.w*.5&&Math.abs(sy(a.z)+a.dy-half)<half+a.h*.5)
  for(const {x,z,dx,dy,w,h} of shown){
    const u=Math.abs(dx)-w*.5,v=Math.abs(dy)-h*.5
    if(u<4&&v<4)continue
    road(c,sx(x),sy(z),dx-Math.sign(dx)*Math.min(Math.abs(dx),w*.5),dy-Math.sign(dy)*Math.min(Math.abs(dy),h*.5),1.2,'#d7f0fa99')
    rect(c,sx(x),sy(z),4,4,'#d7f0fa')
  }
  for(const {region,text,x,z,dx,dy,w,h} of shown){
    const marker={region,x:sx(x)+dx,y:sy(z)+dy,w,h}
    chip(pen,text,marker.x,marker.y,w,h,'#d7f0fa')
    markers.push(marker)
  }
}

// From far away a bridge has no name and is only as large as it is.
const NAMED=900           // metres to each side from which there is room for more
function spanOf({k,x,z},size,view){
  const long=Math.max(16,150*size/(2*view.r))
  return {x,z,w:k%2?long:12,h:k%2?12:long}
}
function crossingNames(pen,view,wide,arena){
  const {c,size,font,sx,sy,markers}=pen,bare=wide&&(size<COMPACT||view.r>NAMED)
  for(const b of bridges(arena)){
    if(!wide&&view.k!==b.k)continue
    const a=views['bridge'+b.k],state=crossingState(b)
    if(!a||!inView(view,a.x,a.z))continue
    if(bare){
      const {w,h}=spanOf(a,size,view)
      markers.push({bridge:b.k,x:sx(a.x),y:sy(a.z),w,h})
      continue
    }
    const name=wide?a.name.replace(' Bridge',''):a.name+' · '+state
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
const DOT=2.6
function places(pen,chart,view,wide,full){
  const {c,size,sx,sy,radius,markers,driven}=pen,visible=[],far=wide&&view.r>NAMED
  for(const place of chart.places){
    if(place.ride&&(!usable(place.ride)||driven&&place.ride.obj===driven))continue
    if(wide&&place.area&&place!==chart.selected)continue
    // Ships lie just outside the square. Their marks stay on its edge.
    const pinned=full&&chart.region==='overview'&&place.ride,reach=radius+4
    if(!inView(view,place.x,place.z,pinned?OFFSHORE:0))continue
    const x=pinned?clamp(sx(place.x),reach,size-reach):sx(place.x),y=pinned?clamp(sy(place.z),reach,size-reach):sy(place.z)
    // In the old town they would cover each other: there a dot has to do.
    const small=far&&!place.wide&&!place.ride&&place.kind!=='petrol'&&place!==chart.selected,r=small?DOT:radius
    symbol(c,place,x,y,r)
    if(!full)continue
    const marker={x,y,w:2*r+6,h:2*r+6,place}
    markers.push(marker)
    if(place.wide||!wide&&view.k==null)visible.push({...marker,name:place.name,tint:tintOf(place)})
  }
  return visible
}

// What missions and other systems point at, the same marks as on the screen. On
// the radar they stay on the rim while they are outside. One or two letters are
// the number of a charge: those are only shown from nearby.
const NUMBER=2
function goals(pen,arena,view,wide,full){
  const {c,sx,sy,radius,markers}=pen,margin=(radius+4)*2*view.r/pen.size,named=[],boss=giant(arena)
  for(const {p,text,tone} of collectMarks(arena)){
    if(boss&&(p.x-boss.p.x)**2+(p.z-boss.p.z)**2<64)continue
    const number=text.length>0&&text.length<=NUMBER,at=pin(view,p,margin),{inside}=at
    if((full||number)&&!inView(view,p.x,p.z)||number&&wide)continue
    const x=sx(at.x),y=sy(at.z)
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
  const {c,size,font}=pen,units=view.r>1200?500:view.r>WIDE?200:view.r>210?50:25,width=px*units,x=13,y=size-12
  rect(c,x+width*.5,y-7,Math.max(46,width+10),27,'#051523be')
  road(c,x,y,width,0,1.5,'#adc6ce')
  for(const dx of [0,width])road(c,x+dx,y,0,-4,1.5,'#adc6ce')
  c.fillStyle='#cee1ea'
  c.font='600 '+Math.max(10,font-1)+'px Console, monospace'
  c.fillText(units+' m',x+width*.5,y-10)
}

export function annotate(c,chart,{arena,player},view,size,full){
  const px=size/(view.r*2),mid=size*.5,wide=full&&view.r>WIDE,{markers}=chart
  const radius=!full?5:wide?clamp(size*.009,4.7,7):clamp(size*.015,7,10),font=wide?clamp(size*.0158,10,14.5):clamp(size*.022,11,16)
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
// What is under a point of the picture: the symbol whose middle is closest, else
// the smallest name. A symbol on the name of a district can still be hit.
export function hit(markers,x,y){
  let best=null,least=Infinity
  for(const m of markers){
    if(Math.abs(x-m.x)>m.w*.5||Math.abs(y-m.y)>m.h*.5)continue
    const cost=m.place||m.goal?Math.hypot(x-m.x,y-m.y):1e4+m.w*m.h
    if(cost<least){least=cost;best=m}
  }
  return best
}
