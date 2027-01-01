import {windOf} from './game/gifts.js'
import {circle} from './map-marks.js'

// What the map knows of the wind. Pinewood gives an arrow in its upper corner, Goldfield the
// way that the smoke of every fire takes, in the woods and in the town, see gifts.js.
const CALM=.4                     // m/s below which smoke stands over its fire
const AHEAD=45,LEAST=60,MOST=420  // metres of smoke for each metre a second, and its bounds
const OPENS=.24                   // metres that it gets wider on each of them
const ASIDE=30,BELOW=92,DISC=17   // pixels from the right and from the top, under the sign for north

// The columns of smoke over the town come from smoke-sight.js, those over the woods from
// wildfire-plumes.js.
function* columns({crowd,wildfire}){
  for(const {x,z,r} of crowd?.smoke?.plumes??[])yield {x,z,r:Math.max(6,r||0)}
  for(const {p} of wildfire?.plumes?.list??[])yield {x:p.x,z:p.z,r:16}
}
function streak(c,{x,z,r},wind,length){
  const ux=wind.x/wind.strength,uz=wind.z/wind.strength,wide=r+length*OPENS
  c.beginPath()
  c.moveTo(x-uz*r,z+ux*r)
  c.lineTo(x+ux*length-uz*wide,z+uz*length+ux*wide)
  c.lineTo(x+ux*length+uz*wide,z+uz*length-ux*wide)
  c.lineTo(x+uz*r,z-ux*r)
  c.closePath()
  c.fill()
}
function arrow(c,view,k,wind){
  c.save()
  c.translate(view.x+view.r-ASIDE*k,view.z-view.r+BELOW*k)
  c.scale(k,k)
  circle(c,0,0,DISC,'#08131ecc','#dff6ff59',1.2)
  c.rotate(Math.atan2(wind.z,wind.x))
  c.fillStyle='#e9f7ff'
  c.beginPath()
  for(const [x,y] of [[11,0],[2,-6],[2,-1.8],[-10,-1.8],[-10,1.8],[2,1.8],[2,6]])c.lineTo(x,y)
  c.closePath()
  c.fill()
  c.restore()
}
export function drawWind(c,arena,view,k){
  const wind=windOf(arena)
  if(!wind||!(wind.strength>CALM))return
  if(arena.gifts?.has('goldfield')){
    c.fillStyle='#c5ccd333'
    const length=Math.min(MOST,Math.max(LEAST,wind.strength*AHEAD))
    for(const column of columns(arena))for(const share of [1,.55])streak(c,column,wind,length*share)
  }
  if(arena.gifts?.has('pinewood'))arrow(c,view,k,wind)
}
