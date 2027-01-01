import {TAU,cssColor} from './game/common.js'
import {LINES,lineOf} from './game/districts-list.js'
import {TINT} from './hud-marks.js'

// Everything small that the map draws on top of the city: places, vehicles,
// units and broken bridges. The legend uses the same code, see map-legend.js, so
// it always shows what is really on the map.
export const color={player:'#65ecff',target:'#ffaf32',fire:'#ff872c',enemy:'#ff515c',rescue:'#64e8b3',
  park:'#8ae2a6',hospital:'#ff9c99',housing:'#afc8ff',market:'#ffd283',civic:'#c6abff',petrol:'#e6f04f',ride:'#65ecff',
  stop:'#ffe27a',train:'#ffd23b',anchor:'#8fcdf0',crane:'#ffbe7a',box:'#ffbe7a',drop:'#ffbe7a',works:'#ffbe7a',bolt:'#ffe66b',plane:'#b5d8ff',
  pad:'#b5d8ff',star:'#c4d08c',mast:'#c4d08c',gate:'#f0a98a',wheel:'#ffa3d7',spire:'#dfe6ea',flag:'#dfe6ea',
  strip:'#b5d8ff',boarding:'#b5d8ff',summit:'#f1f6f9',cableway:'#ffb7a1',lake:'#86cdf3',dam:'#a9c6d8',sawmill:'#e0ae70',farm:'#ecc862',tent:'#8ae2a6',
  quarry:'#d6cdbb',opera:'#dcaeff',museum:'#c6abff',arena:'#ffbd9c',reactor:'#f7e352',lookout:'#c4d08c'}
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
  petrol(c,tint,pen=ink){
    rect(c,-1.4,0,5.4,8.6,pen);rect(c,-1.4,-2,3.2,2.2,tint)
    road(c,1.4,-1,2.4,0,1.2,pen);road(c,3.6,-3.2,0,6,1.3,pen)
  },
  tank(c){rect(c,-.6,1.9,9.6,3.6,ink);rect(c,-1.2,-1.1,5,2.9,ink);road(c,.6,-1.6,5,-.7,1.3,ink)},
  boat(c){shape(c,[[-5.4,.4],[5.6,.4],[3.4,4.4],[-3.8,4.4]],ink);rect(c,-1,-1.5,4.4,3.2,ink);road(c,.8,-2.4,0,-2.6,1.2,ink)},
  car(c,tint){
    rect(c,0,1,10.4,3,ink);shape(c,[[-3.6,-.2],[-2.2,-3.2],[2.2,-3.2],[3.9,-.2]],ink)
    for(const x of [-3,3])circle(c,x,2.9,1.55,ink,tint,.8)
  },
  helicopter(c){
    circle(c,-.8,.9,2.9,ink);rect(c,3.2,.5,5,1.3,ink);rect(c,5.6,-.6,1.3,3.2,ink)
    rect(c,-.8,-3.4,10.6,1.3,ink);rect(c,-.8,-2.4,1.2,2,ink);rect(c,-1,4.6,6.4,1.1,ink)
  },
  jet(c){shape(c,[[0,-6.2],[1.2,-1.6],[5.4,2],[5.4,3.4],[1.2,2.4],[2.6,5.2],[-2.6,5.2],[-1.2,2.4],[-5.4,3.4],[-5.4,2],[-1.2,-1.6]],ink)},
  stop(c,tint){
    rect(c,0,-.6,7.2,8,ink);rect(c,0,-1.9,5,2.6,tint)
    for(const x of [-2,2])circle(c,x,1.8,.85,tint)
    for(const s of [-1,1])road(c,s*2,3.4,s*1.7,2,1.3,ink)
  },
  anchor(c){
    circle(c,0,-3.8,1.4,null,ink,1.3);rect(c,0,.9,1.5,7.6,ink);rect(c,0,-1.1,5,1.3,ink)
    c.beginPath();c.arc(0,.6,4.1,.15,Math.PI-.15);c.lineWidth=1.6;c.strokeStyle=ink;c.stroke()
  },
  crane(c){rect(c,-1.6,.6,1.9,9.4,ink);road(c,-5,-3.4,10.4,0,1.6,ink);road(c,3.4,-3.4,0,4.6,1,ink);rect(c,3.4,2.1,2.6,2.2,ink);rect(c,-1.6,5,5,1.2,ink)},
  box(c,tint){rect(c,0,.4,10,6.6,ink);for(const x of [-2.6,0,2.6])rect(c,x,.4,.9,4.4,tint)},
  drop(c,tint,pen=ink){shape(c,[[0,-5.6],[2.9,-.8],[-2.9,-.8]],pen);circle(c,0,1.4,3.6,pen)},
  works(c){shape(c,[[-5.2,4.4],[-5.2,-.6],[-2,1.2],[-2,-.8],[1.2,1],[1.2,-4.8],[3.8,-4.8],[4.4,4.4]],ink)},
  bolt(c,tint,pen=ink){shape(c,[[1.6,-6],[-3.8,1],[-.5,1],[-1.6,6],[3.8,-1.2],[.6,-1.2]],pen)},
  plane(c){shape(c,[[0,-6],[1.1,-2],[5.8,1.4],[5.8,2.8],[1.1,1.2],[.9,3.8],[2.4,5.4],[-2.4,5.4],[-.9,3.8],[-1.1,1.2],[-5.8,2.8],[-5.8,1.4],[-1.1,-2]],ink)},
  pad(c){for(const x of [-2.7,2.7])rect(c,x,0,1.8,9,ink);rect(c,0,0,5,1.8,ink)},
  star(c){
    shape(c,Array.from({length:10},(_,i)=>{
      const a=i*Math.PI/5-Math.PI/2,r=i%2?2.5:5.8
      return [Math.cos(a)*r,Math.sin(a)*r]
    }),ink)
  },
  mast(c){
    road(c,0,-1.6,-2.6,6.6,1.3,ink);road(c,0,-1.6,2.6,6.6,1.3,ink);circle(c,0,-2.4,1.5,ink)
    for(const s of [-1,1]){c.beginPath();c.arc(0,-2.4,4.4,s>0?-.8:Math.PI-.8,s>0?.8:Math.PI+.8);c.lineWidth=1.2;c.strokeStyle=ink;c.stroke()}
  },
  gate(c){rect(c,0,-3.6,11,1.7,ink);rect(c,0,-.8,8.4,1.3,ink);for(const x of [-2.9,2.9])rect(c,x,1,1.7,8.4,ink)},
  wheel(c){
    circle(c,0,-.8,4.4,null,ink,1.4)
    for(let i=0;i<3;i++)road(c,-4.4*Math.cos(i*1.047),-.8-4.4*Math.sin(i*1.047),8.8*Math.cos(i*1.047),8.8*Math.sin(i*1.047),.8,ink)
    road(c,0,-.8,-2.8,6.2,1.2,ink);road(c,0,-.8,2.8,6.2,1.2,ink)
  },
  spire(c){shape(c,[[0,-6],[2.4,-1.8],[-2.4,-1.8]],ink);rect(c,0,1.4,3.6,6.8,ink);rect(c,0,4.6,6.4,1.4,ink)},
  flag(c){rect(c,-2.8,.4,1.5,10,ink);shape(c,[[-2.4,-4.6],[4.6,-2.4],[-2.4,.2]],ink)},
  // The larger world: the airport, the country and the new town.
  strip(c,tint){shape(c,[[-2,-5.8],[2,-5.8],[4.8,5.6],[-4.8,5.6]],ink);for(const [y,h] of [[-3.6,2],[-.2,2.4],[3.5,2.8]])rect(c,0,y,1.1,h,tint)},
  boarding(c){c.save();c.translate(-1.2,0);c.rotate(Math.PI/2);c.scale(.8,.8);glyphs.plane(c);c.restore();rect(c,5.2,0,1.5,10,ink)},
  summit(c,tint){shape(c,[[-1,-5.6],[1.6,-1.6],[2.9,-3],[6.2,4.6],[-6.2,4.6]],ink);shape(c,[[-1,-3.9],[.5,-1.5],[-.6,-.7],[-1.5,-1.6],[-2.4,-1]],tint)},
  cableway(c,tint){road(c,-6,-3.3,12,-2,1.3,ink);road(c,0,-4.3,0,3.6,1.3,ink);rect(c,0,2.1,8,5.8,ink);for(const x of [-2,2])rect(c,x,1.3,2.6,2.2,tint)},
  lake(c){for(const y of [-3.4,.2,3.8])for(let i=0;i<4;i++)road(c,-6+i*3,y+(i%2?-.9:.9),3,i%2?1.8:-1.8,1.6,ink)},
  dam(c,tint){shape(c,[[-6,-3.4],[6,-3.4],[4,4.8],[-4,4.8]],ink);for(const x of [-2.2,0,2.2])rect(c,x,1.4,.9,4.4,tint);rect(c,0,-5.1,11,1.2,ink)},
  sawmill(c,tint){
    shape(c,Array.from({length:20},(_,i)=>{const a=i*Math.PI/10,r=i%2?4.3:6;return [Math.cos(a+(i%2?.2:0))*r,Math.sin(a+(i%2?.2:0))*r]}),ink)
    circle(c,0,0,1.5,tint)
  },
  farm(c,tint){shape(c,[[-5.2,4.8],[-5.2,-1.2],[-3,-4.4],[0,-5.8],[3,-4.4],[5.2,-1.2],[5.2,4.8]],ink);rect(c,0,2,4.4,5.2,tint);for(const s of [-1,1])road(c,-2.2,2+s*2.6,4.4,-s*5.2,1,ink)},
  tent(c,tint){shape(c,[[0,-5.4],[6,4.6],[-6,4.6]],ink);shape(c,[[0,-1],[2,4.6],[-2,4.6]],tint)},
  quarry(c){
    road(c,-4.2,5,7.6,-8.4,1.7,ink)
    c.beginPath();c.arc(-1.6,2.4,7.6,-1.6,-.05);c.lineWidth=2;c.strokeStyle=ink;c.stroke()
  },
  opera(c){rect(c,0,-4.8,11.4,1.8,ink);for(const s of [-1,1])shape(c,[[s*5.6,-4],[s*.5,-4],[s*2.6,-.4],[s*3.8,4.9],[s*5.6,4.9]],ink)},
  museum(c){shape(c,[[0,-6.2],[6,-2.7],[-6,-2.7]],ink);for(const x of [-3.9,-1.3,1.3,3.9])rect(c,x,.6,1.4,4.8,ink);rect(c,0,4.2,11.4,1.6,ink)},
  arena(c){c.save();c.scale(1,.66);circle(c,0,0,5.7,null,ink,2.2);c.restore();rect(c,0,0,4.4,2.2,ink)},
  reactor(c,tint){
    for(let i=0;i<3;i++){const a=-Math.PI/2+i*Math.PI*2/3+Math.PI/3;c.beginPath();c.moveTo(0,0);c.arc(0,0,6.2,a-.53,a+.53);c.closePath();c.fillStyle=ink;c.fill()}
    circle(c,0,0,1.7,ink,tint,1.3)
  },
  lookout(c,tint){for(const s of [-1,1])road(c,s*1.6,-.6,s*2,5.8,1.2,ink);road(c,-2.8,3.2,5.6,0,1,ink);rect(c,0,-1.8,6.4,3.6,ink);rect(c,0,-1.8,4,1.4,tint);shape(c,[[0,-6.4],[4.4,-3.4],[-4.4,-3.4]],ink)}
}
const rides={tank:'tank',apc:'tank',boat:'boat',helicopter:'helicopter',jet:'jet',fighter:'jet'}
// The words that the builders of the districts use for their places, by the
// picture that stands for them. Anything else gets a flag.
const pictures=new Map(Object.entries({
  anchor:'jetty pier dock quay harbor harbour ferry berth marina slip slipway boat port ship wharf waterfront boardwalk',crane:'crane gantry',
  box:'container warehouse depot store cargo freight stack',drop:'fuel tank oil gas refuel',
  works:'works refinery factory plant industry kiln mill column flare chimney scrap brewery',
  bolt:'power substation turbine transformer dynamo electric switchyard cooling',
  plane:'runway airstrip airport hangar apron terminal plane aircraft flying jet arrivals international',pad:'helipad heliport',
  star:'headquarters barracks fort bunker battery armory army guard base military magazine range police parade obstacle motor post barrier',
  mast:'mast radar antenna radio beacon signal',gate:'gate arch temple shrine pagoda',
  wheel:'wheel ferris ride fair carousel coaster amusement arcade attraction heron plummet',flag:'bowl stadium jump rink',
  spire:'tower lighthouse light clock watertower church chapel monument steeple statue',
  market:'market shop stall food restaurant mall cafe canteen bakery diner supermarket general lane galleria',housing:'housing house home villa hotel suburb homes chalet lodge cabin',
  civic:'civic school library hall theatre theater bank cinema courthouse court customs exchange',hospital:'hospital clinic rescue',
  park:'park garden beach playground pitch golf square plaza wood forest',stop:'stop train tram bus seat',car:'lorry truck parking carpark',
  strip:'taxiway',summit:'summit peak observatory',cableway:'cableway gondola lift',lake:'lake reservoir pond waterfall brook',dam:'dam weir',
  sawmill:'sawmill timber lumber log',farm:'farm barn silo dairy greenhouse grain ranch paddock pasture henyard stable orchard',tent:'camp campsite tent',
  quarry:'quarry crusher gravel cement blasting explosives',opera:'opera',museum:'museum gallery',arena:'arena velodrome',
  reactor:'reactor nuclear dome',lookout:'lookout ranger watch'
}).flatMap(([picture,list])=>list.split(' ').map(kind=>[kind,picture])))
function lookUp(words){
  for(const word of words.toLowerCase().split(/[^a-z]+/)){
    const picture=pictures.get(word)??pictures.get(word.replace(/s$/,''))
    if(picture)return picture
  }
  return null
}
// Kinds that say nothing about the look of a place. Its name says more.
const VAGUE=new Set(['place','landmark','crowd','yard',''])
// A gate of the airport is no gate of a temple.
const airport=new Set(['airport','concourse'])
export function pictureOf(kind='',name='',area=''){
  if(kind==='gate'&&airport.has(area))return 'boarding'
  if(glyphs[kind]&&!rides[kind])return kind
  const own=VAGUE.has(kind)?null:lookUp(kind)
  return own??lookUp(name)??(kind==='landmark'?'spire':'flag')
}

// What has become of a place, in one word. Nothing is wrong with it while that is empty.
export const lossOf=({tower,blocked,station,heart})=>tower?(tower.rows.length?'':'Lost'):blocked?.()?'Closed':
  station?.alive===false?'Destroyed':station?.dry?'Dry':heart?.dead?'Dead for this run':''
export const gone=place=>!!lossOf(place)
export function tintOf(place){
  if(gone(place))return lost
  const picture=place.heart?lineTint(place.heart.id):place.kind==='gate'?null:color[place.kind]
  return picture??color[pictureOf(place.kind,place.name,place.area)]??color.flag
}
// All labels use CSS pixels. Their hit areas use the same positions, even
// on a high-DPI phone or when the player opens a tighter view of a bridge.
export function symbol(c,place,x,y,r){
  const out=gone(place),tint=tintOf(place)
  // Square badges are yours to take, round ones are places.
  if(place.kind==='ride'){
    rect(c,x,y,2*r+1.6,2*r+1.6,ink)
    rect(c,x,y,2*r,2*r,tint)
  }else circle(c,x,y,r,tint,ink,1.6)
  if(r<4.2)return
  c.save();c.translate(x,y);c.scale(r/8,r/8)
  if(out)cross(c,3,2,ink)
  else glyphs[place.kind==='ride'?rides[place.ride?.kind]??'car':pictureOf(place.kind,place.name,place.area)](c,tint)
  c.restore()
}
// A goal of a mission or whatever else a system points at. `r` is its size.
export function goal(c,x,y,r,tone){
  const tint=TINT[tone]??TINT.info
  c.save();c.translate(x,y);c.scale(r/8,r/8)
  shape(c,[[0,-10],[10,0],[0,10],[-10,0]],ink)
  shape(c,[[0,-7.8],[7.8,0],[0,7.8],[-7.8,0]],tint)
  circle(c,0,0,2.6,ink)
  c.restore()
}

// The five lines that the city hangs on, with the color and the sign that they have in the
// street and on the screen as well. `pen` draws the sign and `tint` is what lies behind it.
const signs={
  bolt:glyphs.bolt,drop:glyphs.drop,pump:glyphs.petrol,
  road(c,tint,pen=ink){
    shape(c,[[-2.5,-6],[2.5,-6],[6,6],[-6,6]],pen)
    for(const [y,h] of [[-4.1,1.9],[-.3,2.5],[4,3]])rect(c,0,y,1.5,h,tint)
  },
  dish(c,tint,pen=ink){
    c.beginPath();c.arc(1.75,-2.35,7.5,1.21,3.5);c.closePath();c.fillStyle=pen;c.fill()
    shape(c,[[-2.5,3.4],[-4.5,6.5],[1.2,6.5],[-.2,4.3]],pen)
    road(c,-.5,-.1,3.4,-3.4,1.2,pen);circle(c,3.6,-4.2,1.3,pen)
  }
}
const tints=Object.fromEntries(LINES.map(({id,color})=>[id,cssColor(color)]))
const signOf=id=>signs[lineOf(id)?.icon]??signs.bolt
export const lineTint=id=>tints[id]??color.enemy
const through=(c,r,w)=>{for(const [wide,tint] of [[2*w,ink],[w,'#eef3f5']])road(c,-r,-r,2*r,2*r,wide,tint)}
// The lamp of one line in one district: lit while it works, empty when it is cut, and
// struck through from the left above when it is dead, since the bolt runs the other way.
const EMPTY='#0b1a28'
export function lamp(c,{id,state},x,y,r){
  const tint=state==='dead'?lost:lineTint(id),isLit=state==='on'
  c.save();c.translate(x,y);c.scale(r/8,r/8)
  circle(c,0,0,7.2,isLit?tint:EMPTY,tint,1.5)
  c.save();c.scale(.7,.7)
  signOf(id)(c,isLit?tint:EMPTY,isLit?ink:tint)
  c.restore()
  if(state==='dead')through(c,5.6,1.5)
  c.restore()
}
// A heart of a line, in its color. The ring around it empties with what is destroyed there,
// and a dead one is struck through. `r` is the disc.
export function heart(c,{id,share,dead},x,y,r){
  const tint=dead?lost:lineTint(id)
  c.save();c.translate(x,y);c.scale(r/8,r/8)
  circle(c,0,0,12,ink)
  circle(c,0,0,7.6,tint)
  c.save();c.scale(.9,.9);signOf(id)(c,tint);c.restore()
  circle(c,0,0,10,null,tint+'40',1.7)
  if(dead)through(c,8,2)
  else{c.beginPath();c.arc(0,0,10,-TAU/4,TAU*(.75-share));c.lineWidth=1.9;c.strokeStyle='#f4fbff';c.stroke()}
  c.restore()
}
// A van that is going to repair a line, or is at it.
export function van(c,line,x,y,r){
  const tint=lineTint(line?.id??line)
  c.save();c.translate(x,y);c.scale(r/8,r/8)
  rect(c,0,.3,18,13.4,ink)
  rect(c,-2.4,-1,10.2,7,tint)
  shape(c,[[3.4,-2.8],[5.4,-2.8],[7.5,.2],[7.5,2.5],[3.4,2.5]],tint)
  for(const at of [-4,4.2])circle(c,at,3.2,1.9,tint,ink,1.3)
  c.restore()
}
// The machine of the seventh star: larger than everything else that hunts you.
export function walker(c,x,z,k,t=0){
  circle(c,x,z,(15+Math.sin(t*3)*1.6)*k,'#ff2d3a2e',color.enemy,1.5*k)
  c.save();c.translate(x,z);c.scale(k,k)
  circle(c,0,0,10,color.enemy,ink,1.8)
  c.scale(1.12,1.12)
  shape(c,[[-3.9,-.6],[-2.6,-4.6],[2.6,-4.6],[3.9,-.6]],ink)
  for(const [u,v,w] of [[-3,-4.4,6.2],[0,0,6.4],[3,4.4,6.2]])road(c,u,-.8,v-u,w,1.7,ink)
  rect(c,0,-2.7,3.4,1.1,color.enemy)
  c.restore()
}
export function tornado(c,x,z,k,t=0){
  c.save();c.translate(x,z);c.scale(k,k)
  circle(c,0,0,15,'#0b1621a8')
  for(let i=0;i<3;i++){
    c.beginPath()
    const from=-t*(4-i)+i*2
    c.arc(0,0,4+i*4.4,from,from+4.1)
    c.lineWidth=2.4;c.strokeStyle=['#ffffff','#cfdbe2','#9fb2bd'][i];c.stroke()
  }
  c.restore()
}
// Cars of a train from above, `turn` is the way they head.
export function carriage(c,x,z,turn,long,k){
  const size=Math.max(1,3.4*k/3)
  c.save();c.translate(x,z);c.rotate(turn)
  rect(c,0,0,long+1.2*k,3*size+1.4*k,ink)
  rect(c,0,0,long,3*size,color.train)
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
// Half an airliner with its nose to the north, one unit long and wide.
const HULL=[[0,-.5],[.036,-.44],[.044,-.15],[.5,.13],[.5,.2],[.044,.1],[.03,.37],[.17,.45],[.17,.5],[0,.46]]
export function airliner(c,x,z,turn,long,span,fill,line,width){
  c.save()
  c.translate(x,z)
  c.rotate(turn)
  c.scale(span,long)
  c.beginPath()
  c.moveTo(...HULL[0])
  for(let i=1;i<HULL.length;i++)c.lineTo(HULL[i][0],HULL[i][1])
  for(let i=HULL.length-2;i>0;i--)c.lineTo(-HULL[i][0],HULL[i][1])
  c.closePath()
  c.fillStyle=fill
  c.fill()
  c.restore()
  if(!line)return
  c.strokeStyle=line
  c.lineWidth=width
  c.stroke()
}
// How far something is turned to the right from north, on the map.
export const headingOf=({x,y,z,w})=>Math.atan2(-2*(x*z+w*y),1-2*(x*x+y*y))
export function blaze(c,x,z,r){
  circle(c,x,z,r*2.8,'#ff630d3d')
  circle(c,x,z,r,color.fire)
}
