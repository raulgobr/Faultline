import {TAU} from './game/common.js'

// Everything small that the map draws on top of the city: places, vehicles,
// units and broken bridges. The legend uses the same code, so it always shows
// what is really on the map.
export const color={player:'#65ecff',target:'#ffaf32',fire:'#ff872c',enemy:'#ff515c',rescue:'#64e8b3',
  park:'#8ae2a6',hospital:'#ff9c99',housing:'#afc8ff',market:'#ffd283',civic:'#c6abff',petrol:'#e6f04f',ride:'#65ecff'}
export const stateColor={Open:'#67dbc6',Damaged:'#f5ad55',Closed:'#ff695e'}
export const lost='#aab0b1'
const ink='#071928'

export function circle(c,x,y,r,fill,line,width=1) {
  c.beginPath()
  c.arc(x,y,r,0,TAU)
  if(fill){c.fillStyle=fill;c.fill()}
  if(line){c.lineWidth=width;c.strokeStyle=line;c.stroke()}
}
export function rect(c,x,z,w,d,fill) {
  c.fillStyle=fill
  c.fillRect(x-w*.5,z-d*.5,w,d)
}
export function road(c,x,y,dx,dy,w,stroke){
  c.strokeStyle=stroke
  c.beginPath()
  c.moveTo(x,y)
  c.lineTo(x+dx,y+dy)
  c.lineWidth=w
  c.stroke()
}
function shape(c,points,fill){
  c.beginPath()
  points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
  c.closePath()
  c.fillStyle=fill
  c.fill()
}
function cross(c,r,w,tint){
  for(const s of [-1,1])road(c,-r,s*r,2*r,-2*s*r,w,tint)
}

// Pictures in a square of 16 units around the middle, dark on their badge.
const glyphs={
  hospital(c){rect(c,0,0,3.2,9.5,ink);rect(c,0,0,9.5,3.2,ink)},
  park(c){circle(c,0,-1.1,3.9,ink);rect(c,0,3,1.7,3.5,ink)},
  market(c){rect(c,0,1.5,8,5.6,ink);circle(c,0,-1.6,2.4,null,ink,1.4)},
  housing(c,tint){
    rect(c,0,1.5,6.6,5.5,ink)
    road(c,-4,-.3,4,-3.9,2,ink);road(c,0,-4.2,4,3.9,2,ink)
    rect(c,0,3,2,3,tint)
  },
  civic(c){
    rect(c,0,-3.7,9,1.5,ink);rect(c,0,3.7,9,1.5,ink)
    for(const dx of [-3,0,3])rect(c,dx,0,1.5,5,ink)
  },
  petrol(c,tint){
    rect(c,-1.4,0,5.4,8.6,ink);rect(c,-1.4,-2,3.2,2.2,tint)
    road(c,1.4,-1,2.4,0,1.2,ink);road(c,3.6,-3.2,0,6,1.3,ink)
  },
  tank(c){rect(c,-.6,1.9,9.6,3.6,ink);rect(c,-1.2,-1.1,5,2.9,ink);road(c,.6,-1.6,5,-.7,1.3,ink)},
  boat(c){shape(c,[[-5.4,.4],[5.6,.4],[3.4,4.4],[-3.8,4.4]],ink);rect(c,-1,-1.5,4.4,3.2,ink);road(c,.8,-2.4,0,-2.6,1.2,ink)},
  car(c,tint){
    rect(c,0,1,10.4,3,ink);shape(c,[[-3.6,-.2],[-2.2,-3.2],[2.2,-3.2],[3.9,-.2]],ink)
    for(const x of [-3,3])circle(c,x,2.9,1.55,ink,tint,.8)
  }
}
const rides={tank:'tank',apc:'tank',boat:'boat'}

export const gone=place=>place.tower?!place.tower.rows.length:place.station?.alive===false
// All labels use CSS pixels. Their hit areas use the same positions, even
// on a high-DPI phone or when the player opens a tighter view of a bridge.
export function symbol(c,place,x,y,r){
  const out=gone(place),tint=out?lost:color[place.kind]||'#fff'
  // Square badges are yours to take, round ones are places.
  if(place.kind==='ride'){
    rect(c,x,y,2*r+1.6,2*r+1.6,ink)
    rect(c,x,y,2*r,2*r,tint)
  }else circle(c,x,y,r,tint,ink,1.6)
  if(r<4.2)return
  c.save();c.translate(x,y);c.scale(r/8,r/8)
  if(out)cross(c,3,2,ink)
  else (glyphs[place.kind==='ride'?rides[place.ride?.kind]??'car':place.kind]??glyphs.civic)(c,tint)
  c.restore()
}

// Units of the response. `k` metres are one pixel. Triangles are the army.
const army=new Set(['tank','apc','truck'])
export function unit(c,u,k){
  if(u.hp<=0)return
  const {x,z}=u.p,tint=u.kind==='engine'||u.kind==='ambulance'?color.rescue:color.enemy
  circle(c,x,z,k*6.6,null,tint+'67',k*.77)
  c.save();c.translate(x,z);c.scale(k,k)
  if(u.kind==='helicopter'){
    road(c,-5,0,10,0,1.68,tint)
    road(c,0,-5,0,10,1.68,tint)
    circle(c,0,0,2.7,'#20141d',tint,1.4)
  }else if(u.kind==='fighter'){
    c.rotate(Math.atan2(u.v.x,-u.v.z))
    shape(c,[[0,-8],[6,6],[0,3],[-6,6]],tint)
  }else if(u.kind==='ambulance'){
    for(const [w,fill] of [[4.2,'#15141c'],[2.9,tint]]){rect(c,0,0,w,w+6,fill);rect(c,0,0,w+6,w,fill)}
  }else if(army.has(u.kind)){
    shape(c,[[0,-6.9],[6.6,4.7],[-6.6,4.7]],'#15141c')
    shape(c,[[0,-5],[4.9,3.7],[-4.9,3.7]],tint)
  }else{
    c.rotate(Math.PI/4)
    rect(c,0,0,6.6,6.6,'#15141c')
    rect(c,0,0,5.3,5.3,tint)
  }
  c.restore()
}

// A landing craft in its true size, but never smaller than a mark. Its ramp is
// at the front, which is +x of the vessel. It stands for the vehicles on its deck.
const LENGTH=26
export function landing(c,o,k,atX=o.p.x,atZ=o.p.z){
  if(o.hp<=0||o.gone)return
  const {x,y,z,w}=o.q,scale=Math.max(1,17*k/LENGTH)
  c.save();c.translate(atX,atZ)
  c.rotate(Math.atan2(2*(x*z-w*y),1-2*(y*y+z*z)))
  c.scale(scale,scale)
  shape(c,[[-14.4,-6],[8.6,-6],[14.4,-4],[14.4,4],[8.6,6],[-14.4,6]],'#15141c')
  shape(c,[[-13,-4.7],[8.2,-4.7],[13,-3],[13,3],[8.2,4.7],[-13,4.7]],color.enemy)
  rect(c,1.6,0,14,4.6,'#4a1520')
  c.restore()
}

// Where the road of a bridge ends, or null as long as it is whole.
export function bridgeGap(b){
  if(b.roadOpen&&b.deck.every(u=>u.standing))return null
  const u=b.deck.find(u=>!u.standing)??b.deck[b.deck.length>>1]
  const turn=-b.k*Math.PI/2,along=-(u.start+u.end)*.5
  return {x:b.road*Math.cos(turn)-along*Math.sin(turn),z:b.road*Math.sin(turn)+along*Math.cos(turn)}
}
export function closed(c,x,y,r){
  circle(c,x,y,r,stateColor.Closed,ink,1.6)
  c.save();c.translate(x,y);c.scale(r/8,r/8)
  cross(c,3.2,2.6,ink)
  c.restore()
}

export function arrow(c,k){
  c.beginPath();c.moveTo(0,-7*k);c.lineTo(5*k,5*k);c.lineTo(0,3*k);c.lineTo(-5*k,5*k);c.closePath()
  c.fillStyle=color.player;c.strokeStyle='#03171f';c.lineWidth=1.42*k;c.stroke();c.fill()
}
export function blaze(c,x,z,r){
  circle(c,x,z,r*2.8,'#ff630d3d')
  circle(c,x,z,r,color.fire)
}

const here={x:0,y:0,z:0},level={x:0,y:0,z:0,w:1}
const samples={
  you:c=>arrow(c,1),
  police:c=>unit(c,{kind:'patrol',p:here},1),
  army:c=>unit(c,{kind:'tank',p:here},1),
  crew:c=>unit(c,{kind:'engine',p:here},1),
  ambulance:c=>unit(c,{kind:'ambulance',p:here},1),
  fire:c=>blaze(c,0,0,2.9),
  petrol:c=>symbol(c,{kind:'petrol'},0,0,7.6),
  ride:c=>symbol(c,{kind:'ride',ride:{kind:'tank'}},0,0,7),
  boat:c=>landing(c,{p:here,q:level},.6),
  bridge:c=>closed(c,0,0,7.2)
}
// One entry of the legend, on a canvas of 20 by 20 units.
export function legend(c,name){
  c.save()
  const size=(c.canvas?.width||40)/20
  c.scale(size,size);c.translate(10,10)
  if(name==='boat')c.scale(.62,.62)
  samples[name]?.(c)
  c.restore()
}
