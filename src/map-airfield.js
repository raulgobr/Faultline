import {FIELD,FIELD_EAST,FIELD_WEST,SOUTH} from './game/world.js'
import {APRONS,HOLD,LANES,REMOTE,RUNWAYS,SERVICE,SIZES,STANDS} from './game/airfield-plan.js'

// The large airport from above, after the common plan: runways with their
// numbers, taxiways with a yellow line, and a place for every parked plane. A
// lane goes over the seams of the land, so each piece paints what lies on it.
const GRASS='#2d5a47',APRON='#46565f',TAXI='#26343f',SERVED='#34434d',RUNWAY='#0c141c',WHITE='#dfe8ea',YELLOW='#d8ab45'
const home=new Set([SOUTH,FIELD,FIELD_EAST,FIELD_WEST])
// The meadow inside the ring road, see layField() in areas/airfield-ground.js.
const MEADOW=[-1000.5,1000.5,623.5,1448.5]

// A box from edge to edge, cut to the land and the piece that is painted.
function slab(c,clip,x0,x1,z0,z1,tint){
  const a=Math.max(x0,clip.left),b=Math.min(x1,clip.right),d=Math.max(z0,clip.top),e=Math.min(z1,clip.bottom)
  if(b<=a||e<=d)return
  c.fillStyle=tint
  c.fillRect(a,d,b-a,e-d)
}
const along=(c,clip,{axis,at,from,to},low,high,tint)=>axis?slab(c,clip,from,to,at+low,at+high,tint):slab(c,clip,at+low,at+high,from,to,tint)

function runway(c,clip,{z,x0,x1,wide,names},scale){
  const half=wide*.5,line=Math.max(.9,.7/scale)
  slab(c,clip,x0-60,x1+60,z-half-7,z+half+7,TAXI)
  slab(c,clip,x0,x1,z-half,z+half,RUNWAY)
  for(const s of [-1,1])slab(c,clip,x0,x1,z+s*(half-1.6)-line*.5,z+s*(half-1.6)+line*.5,WHITE)
  // From far away each bar of the middle line is longer.
  const bar=Math.max(30,9/scale)
  for(let x=x0+110;x<x1-90;x+=bar*2)slab(c,clip,x,Math.min(x+bar,x1-90),z-line*.7,z+line*.7,WHITE)
  for(const [end,dir,name] of [[x0,1,names[0]],[x1,-1,names[1]]]){
    if(scale>.55)for(let k=-5;k<=5;k++)if(k)slab(c,clip,Math.min(end+dir*8,end+dir*38),Math.max(end+dir*8,end+dir*38),z+k*3.4-1,z+k*3.4+1,WHITE)
    if(end+dir*66<clip.left-30||end+dir*66>clip.right+30)continue
    // Large enough to be read from far away.
    const size=Math.max(18,Math.min(30,15/scale))
    c.save()
    c.translate(end+dir*(scale>.55?64:46),z)
    c.rotate(dir*Math.PI/2)
    c.font='700 '+size+'px Console, monospace'
    c.textAlign='center';c.textBaseline='middle'
    c.fillStyle=WHITE
    c.fillText(name,0,0)
    c.restore()
  }
}
// A stand: concrete as large as the plane that fits, with the line it follows.
function stand(c,clip,{x,z,yaw,size},scale){
  const [long,span]=SIZES[size],across=Math.abs(Math.sin(yaw))>.5,w=across?long:span,d=across?span:long
  if(x-w*.5>clip.right||x+w*.5<clip.left||z-d*.5>clip.bottom||z+d*.5<clip.top)return
  slab(c,clip,x-w*.5,x+w*.5,z-d*.5,z+d*.5,'#55666e')
  const t=Math.max(.5,.8/scale)
  if(across){
    slab(c,clip,x-w*.5,x+w*.5,z-t*.5,z+t*.5,YELLOW)
    slab(c,clip,x-t*.5,x+t*.5,z-7,z+7,YELLOW)
  }else{
    slab(c,clip,x-t*.5,x+t*.5,z-d*.5,z+d*.5,YELLOW)
    slab(c,clip,x-7,x+7,z-t*.5,z+t*.5,YELLOW)
  }
}

export function paintAirfield(c,land,box,scale){
  if(!home.has(land))return
  const clip={left:Math.max(land.left,box.left),right:Math.min(land.right,box.right),top:Math.max(land.top,box.top),bottom:Math.min(land.bottom,box.bottom)}
  if(clip.right<=clip.left||clip.bottom<=clip.top)return
  slab(c,clip,...MEADOW,GRASS)
  for(const a of APRONS)slab(c,clip,a.x0,a.x1,a.z0,a.z1,APRON)
  for(const a of SERVICE)along(c,clip,a,-a.wide*.5,a.wide*.5,SERVED)
  for(const a of LANES)along(c,clip,a,-a.wide*.5-4,a.wide*.5+4,TAXI)
  for(const a of [...STANDS,...REMOTE])stand(c,clip,a,scale)
  const thin=Math.max(.6,.8/scale)
  for(const a of LANES)along(c,clip,a,-thin*.5,thin*.5,YELLOW)
  for(const r of RUNWAYS){
    runway(c,clip,r,scale)
    if(scale<=.55)continue
    // Where everybody waits for the runway.
    for(const a of LANES)if(!a.axis&&a.from<=r.z&&a.to>=r.z)for(const s of [-1,1])for(const t of [0,2.4])
      slab(c,clip,a.at-a.wide*.5,a.at+a.wide*.5,r.z+s*(HOLD+t)-.5,r.z+s*(HOLD+t)+.5,YELLOW)
  }
}
