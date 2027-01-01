import {BROOKS} from './game/audio-country.js'
import {STATIONS,towersOf} from './game/cableway-line.js'
import {AXIS,RADIUS,SIDE,STEP,thick} from './game/reservoir-plan.js'
import {STREAMS,TRAILS} from './game/terrain-trails.js'
import {NATURE} from './game/world.js'
import {rect} from './map-marks.js'

// What runs through the open country as a line: brooks down to their mouths, footpaths,
// the wall of the dam, and the cable cars to the summit. Never thinner than can be seen.
const WATER='#4a9dbd',WALL='#dbe2dd',INK='#0b1b26',ROPE='#f4f6f2',PATH='#f0dfae'
const HOUSE=20                   // metres of a station
const NORTH=-590                 // everything of it lies north of here
const CLOSE=2.4                  // metres a pixel up to which streams and footpaths are shown
const WIDE=6                     // metres around a line in which it still draws something
const boxed=line=>{
  const xs=line.map(p=>p[0]),zs=line.map(p=>p[1])
  return {line,left:Math.min(...xs)-WIDE,right:Math.max(...xs)+WIDE,top:Math.min(...zs)-WIDE,bottom:Math.max(...zs)+WIDE}
}
const streams=STREAMS.map(boxed),paths=TRAILS.map(boxed)
const touches=(a,b)=>a.right>b.left&&a.left<b.right&&a.bottom>b.top&&a.top<b.bottom

// Water turns softly: a curve through the middles between the points.
function bend(c,points){
  const last=points.length-1
  c.beginPath()
  c.moveTo(...points[0])
  for(let i=1;i<last;i++){
    const [x,z]=points[i],[u,v]=points[i+1]
    c.quadraticCurveTo(x,z,(x+u)*.5,(z+v)*.5)
  }
  c.lineTo(...points[last])
}
function stroke(c,width,tint){
  c.lineWidth=width
  c.strokeStyle=tint
  c.stroke()
}
function square(c,{x,z,yaw},side,tint){
  c.save()
  c.translate(x,z)
  c.rotate(-yaw)
  rect(c,0,0,side,side,tint)
  c.restore()
}
// Streams and footpaths are narrow. They go on into the far mountains, the map does not.
function paintNarrow(c,box,px){
  const wide=Math.max(1.8,1.3*px)
  c.save()
  c.beginPath()
  c.rect(NATURE.left,NATURE.top,NATURE.right-NATURE.left,NATURE.bottom-NATURE.top)
  c.clip()
  for(const a of streams)if(touches(a,box)){
    bend(c,a.line)
    stroke(c,wide,WATER)
  }
  c.setLineDash([2.4*wide,2.2*wide])
  for(const a of paths)if(touches(a,box)){
    bend(c,a.line)
    stroke(c,wide,PATH)
  }
  c.restore()
}
export function paintLines(c,box,scale){
  if(box.top>NORTH||box.bottom<NATURE.top)return
  const px=1/scale
  c.lineCap=c.lineJoin='round'
  if(px<CLOSE)paintNarrow(c,box,px)
  for(const line of BROOKS){
    bend(c,line)
    stroke(c,Math.max(5,1.7*px),WATER)
  }
  c.beginPath()
  c.arc(AXIS.x,AXIS.z,RADIUS-thick(0)*.5,-Math.PI/2-(SIDE+.5)*STEP,-Math.PI/2+(SIDE+.5)*STEP)
  stroke(c,Math.max(8,2.4*px)+2*px,INK)
  stroke(c,Math.max(8,2.4*px),WALL)
  c.beginPath()
  STATIONS.forEach(({x,z},i)=>i?c.lineTo(x,z):c.moveTo(x,z))
  stroke(c,Math.max(1.2,1.2*px)+2*px,INK)
  stroke(c,Math.max(1.2,1.2*px),ROPE)
  for(const a of towersOf())square(c,a,Math.max(5,3.4*px),ROPE)
  for(const a of STATIONS){
    const side=Math.max(HOUSE,5*px)
    square(c,a,side+2*px,INK)
    square(c,a,side,ROPE)
  }
  c.lineCap='butt'
  c.lineJoin='miter'
}
