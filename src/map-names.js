import {clamp} from './game/common.js'
import {crossings} from './game/navigation.js'
import {TINT,collectMarks} from './hud-marks.js'
import {DOWN,stateOf,tintOfState} from './map-districts.js'
import {drawHeart,heartsOf,settleHearts,wordsOf} from './map-hearts.js'
import {nameplates} from './map-layout.js'
import {bridgeGap,closed,goal,lamp,rect,road,stateColor,symbol,tintOf} from './map-marks.js'
import {OFFSHORE,bridges,crossingState,giant} from './map-layers.js'
import {usable} from './map-places.js'
import {WIDE,inView,pin,views} from './map-view.js'

// Names, symbols and the scale, in pixels of the page. What can be clicked is
// left in `chart.markers` as {x,y,w,h} with a place, a region or a bridge.
// Pixels below which a map has no room for whole names.
const COMPACT=600

const letters=size=>'650 '+size+'px Ubuntu, sans-serif'
// What a place does stands below its name, in two rows if it is long.
function rowsOf({c,size,font,small},text){
  c.font=letters(small)
  const long=c.measureText(text).width>size*.24,mid=text.length/2
  c.font=letters(font)
  if(!long)return [text]
  const cut=[...text.matchAll(/ /g)].map(a=>a.index).reduce((a,b)=>Math.abs(b-mid)<Math.abs(a-mid)?b:a)
  return [text.slice(0,cut),text.slice(cut+1)]
}
// How large the plate of a name is, with the rows below it.
function plateSize({c,font,small},name,rows=[]){
  const w=c.measureText(name).width
  if(!rows.length)return {w:w+13,h:font+7}
  c.font=letters(small)
  const most=Math.max(w,...rows.map(a=>c.measureText(a).width))
  c.font=letters(font)
  return {w:most+13,h:font+rows.length*(small+1)+9}
}
function chip(pen,name,x,y,w,h,tint,rows=[]){
  const {c,font,small}=pen,top=y-h*.5+font*.5+4
  rect(c,x,y,w,h,'#051522eb')
  rect(c,x-w/2+1,y,2,h,tint)
  c.fillStyle=tint
  c.fillText(name,x+1,rows.length?top:y,w-8)
  if(!rows.length)return
  c.font=letters(small)
  c.fillStyle='#c3d2de'
  rows.forEach((a,i)=>c.fillText(a,x+1,top+font*.5+small*.5+2+i*(small+1),w-8))
  c.font=letters(font)
}

// The names of the districts, each with a line to its place if it had to move. Below a
// name stand its lamps, unless the map is too small for them. Only for the dots of the old
// town does no name make room, there are too many of them.
const BETWEEN=3            // pixels between two lamps
function districts(pen,view,hearts,marks,arena){
  const {c,size,font,sx,sy,markers,px,bulb}=pen,compact=size<COMPACT,half=size*.5,city=arena.districts
  const lamps=compact?{}:Object.fromEntries((city?.list??[]).map(({id,lines})=>[id,lines.length]))
  const measure=(text,n)=>{
    const w=c.measureText(text).width+13
    return n?{w:Math.max(w,n*(2*bulb+BETWEEN)+10),h:font+2*bulb+11}:{w:compact?Math.min(size*.27,w):w,h:font+(compact?6:8)}
  }
  const list=nameplates(size,px,compact,measure,
    [...crossings.map(a=>spanOf(a,size,view)),...hearts.map(({place,dx,dy,half})=>({x:place.x+dx/px,z:place.z+dy/px,w:2*half,h:2*half})),
      ...marks.filter(a=>a.r>DOT).map(({place:{x,z},half})=>({x,z,w:2*half,h:2*half}))],lamps)
  const shown=list.filter(a=>Math.abs(sx(a.x)+a.dx-half)<half+a.w*.5&&Math.abs(sy(a.z)+a.dy-half)<half+a.h*.5)
  for(const {x,z,dx,dy,w,h} of shown){
    const u=Math.abs(dx)-w*.5,v=Math.abs(dy)-h*.5
    if(u<4&&v<4)continue
    road(c,sx(x),sy(z),dx-Math.sign(dx)*Math.min(Math.abs(dx),w*.5),dy-Math.sign(dy)*Math.min(Math.abs(dy),h*.5),1.2,'#d7f0fa99')
    rect(c,sx(x),sy(z),4,4,'#d7f0fa')
  }
  for(const {region,text,x,z,dx,dy,w,h} of shown){
    const marker={region,x:sx(x)+dx,y:sy(z)+dy,w,h}
    banner(pen,text,city?.of(region),lamps[region]>0,marker)
    markers.push(marker)
  }
}
function banner({c,font,small,bulb},text,d,lit,{x,y,w,h}){
  const state=d&&stateOf(d),low=y+h*.5-bulb-3
  rect(c,x,y,w,h,'#051522eb')
  rect(c,x-w/2+1.5,y,3,h,state?tintOfState[state]:'#d7f0fa')
  c.fillStyle=state===DOWN?'#a9b7c1':'#e3f4fb'
  c.fillText(text,x+1.5,lit?y-h*.5+font*.5+4:y,w-9)
  if(!lit)return
  if(state!==DOWN)return d.lines.forEach((line,i)=>lamp(c,line,x+1.5+(i-(d.lines.length-1)/2)*(2*bulb+BETWEEN),low,bulb))
  c.font=letters(small)
  c.fillText('Down',x+1.5,low)
  c.font=letters(font)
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
// What is drawn at this zoom, also around the picture: {place,x,y,r,half} in pixels.
function marksOf(pen,chart,view,wide,full){
  const {size,sx,sy,radius,driven}=pen,list=[],far=wide&&view.r>NAMED,reach=radius+4
  for(const place of chart.places){
    if(place.heart||place.ride&&(!usable(place.ride)||driven&&place.ride.obj===driven))continue
    const chosen=place===chart.selected
    if(wide&&place.area&&!chosen)continue
    // Ships lie just outside the square. Their marks stay on its edge.
    const pinned=full&&chart.region==='overview'&&place.ride,shown=inView(view,place.x,place.z,pinned?OFFSHORE:0)
    if(!full&&!shown)continue
    const x=pinned?clamp(sx(place.x),reach,size-reach):sx(place.x),y=pinned?clamp(sy(place.z),reach,size-reach):sy(place.z)
    // In the old town they would cover each other: there a dot has to do.
    const r=far&&!place.wide&&!place.ride&&place.kind!=='petrol'&&!chosen?DOT:radius
    // Vehicles side by side are one mark from far away.
    if(wide&&place.ride&&!chosen&&list.some(m=>m.place.ride&&Math.abs(m.x-x)<2*r&&Math.abs(m.y-y)<2*r))continue
    list.push({place,x,y,r,half:r+1,shown})
  }
  return list
}
function places(pen,chart,view,wide,full,marks){
  const {c,markers}=pen,visible=[]
  for(const {place,x,y,r,shown} of marks)if(shown){
    symbol(c,place,x,y,r)
    if(!full)continue
    const marker={x,y,w:2*r+6,h:2*r+6,place}
    markers.push(marker)
    if(place.wide||!wide&&view.k==null)visible.push({...marker,name:place.name,tint:tintOf(place)})
  }
  return visible
}

// The three places that feed the hunt, each where no other mark is in its way. On the radar
// they just stand on their place.
function hearts({sx,sy,radius},arena,marks,full){
  const list=heartsOf(arena)
  if(!list.length||!full)return settleHearts(list,[],radius,sx,sy)
  const goals=collectMarks(arena).map(({p})=>({x:sx(p.x),y:sy(p.z),half:(radius+.6)*1.25}))
  return settleHearts(list,[...marks,...goals],radius,sx,sy)
}
function drawHearts(pen,view,wide,full,list){
  const {c,sx,sy,markers}=pen,named=[]
  for(const {place,dx,dy,r,half} of list)if(inView(view,place.x,place.z)){
    const x=sx(place.x)+dx,y=sy(place.z)+dy
    if(Math.hypot(dx,dy)>half)road(c,sx(place.x),sy(place.z),dx,dy,1.2,tintOf(place))
    drawHeart(c,place,x,y,r)
    if(!full)continue
    const marker={x,y,w:2*half+4,h:2*half+4,place}
    markers.push(marker)
    if(!wide)named.push({...marker,name:place.name,words:rowsOf(pen,wordsOf(place)),tint:tintOf(place)})
  }
  return named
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
// The plate of a heart is larger and tries the other two corners as well.
const around=[...shoulders,[.62,-1],[-.62,1]]
function labels(pen,chart,list){
  const {size,sx,sy,markers,eye}=pen,occupied=markers.slice()
  for(const p of [chart.target?.p,eye])if(p)occupied.push({x:sx(p.x),y:sy(p.z),w:30,h:30})
  for(const m of list){
    // One pixel more than what is asked for below, or its own symbol would be in the way.
    const {w,h}=plateSize(pen,m.name,m.words),gap=m.w*.5+2
    for(const [dx,dy] of m.words?around:shoulders){
      const x=m.x+dx*(w*.5+gap),y=m.y+dy*(h*.5+gap)
      if(x<w*.5+4||x>size-w*.5-4||y<h*.5+4||y>size-h*.5-4)continue
      if(occupied.some(o=>Math.abs(o.x-x)<(o.w+w)*.5+1&&Math.abs(o.y-y)<(o.h+h)*.5+1))continue
      chip(pen,m.name,x,y,w,h,m.tint,m.words)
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
  const pen={c,size,font,small:Math.max(10,font*.84),bulb:clamp(size*.0088,5.2,8),radius,markers,px,eye:player.eye,driven:player.craft?.obj,
    sx:x=>mid+(x-view.x)*px,sy:z=>mid+(z-view.z)*px}
  const ratio=c.canvas.width/size
  if(full)markers.length=0
  c.save()
  c.setTransform(ratio,0,0,ratio,0,0)
  c.textAlign='center';c.textBaseline='middle'
  c.font=letters(font)
  const marks=marksOf(pen,chart,view,wide,full),fed=hearts(pen,arena,marks,full)
  if(wide)districts(pen,view,fed,marks,arena)
  if(full&&(wide||view.k!=null))crossingNames(pen,view,wide,arena)
  const plain=places(pen,chart,view,wide,full,marks),named=[...drawHearts(pen,view,wide,full,fed),...plain]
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
