import {vec,TAU} from './game/common.js'

// Marks on places in the city: the goals of a mission, charges on a column, a train
// that has stopped. The systems of the arena name them with marks(add), see
// systems.js. They are drawn on the canvas of the targets, and the map shows the
// same ones.
export const TINT={info:'#8fe5fa',warn:'#ffb545',good:'#67dbc6',bad:'#ff6b57'}
const PLATE='#0b131fed',INK='#130d16df'
const MOST=4,EDGE=2       // marks with words in the picture, and at its edge
const BADGE=2,BADGES=15   // letters up to which a mark is a number on its spot, and how many of those
const CROSS=26             // half the width that a mark must not come into, see clear()
const RING=14              // radius of a ring around a spot to hit
const TURN=TAU/40,TURNS=5 // steps along the edge to get off a panel

const pool=[],found=[]
// With `ring` the mark is the spot itself, for whoever has to hit exactly there.
function add(p,text='',tone='info',ring=false){
  if(!p||!Number.isFinite(p.x+p.y+p.z))return
  const m=pool[found.length]??=({p:vec(),delta:vec(),text:'',tone:'',ring:false,dist:0,x:0,y:0})
  m.p.set(p.x,p.y,p.z)
  m.text=String(text)
  m.tone=tone in TINT?tone:'info'
  m.ring=ring
  found.push(m)
}
// Every mark of this moment as {p,text,tone,ring}. The list is good until the next call.
export function collectMarks(arena){
  found.length=0
  const systems=arena?.systems
  if(systems)for(let i=0;i<systems.length;i++)systems[i].marks?.(add)
  return found
}

// Asking for the width of a text is slow in Firefox, and most of them come again in
// the next picture. All go once the letters have another size.
const widths=new Map(),KEPT=300
let letters=0
function widthOf(c,text,k){
  if(k!==letters||widths.size>KEPT){
    widths.clear()
    letters=k
  }
  let width=widths.get(text)
  if(width===undefined)widths.set(text,width=c.measureText(text).width)
  return width
}
// There is room for few of them. What has to be hit comes first, then a danger, then the nearest.
const weight=m=>m.ring?0:m.tone==='bad'?1:2
const first=(a,b)=>weight(a)-weight(b)||a.dist-b.dist
const free=(box,boxes)=>!boxes.some(b=>box.left<b.right&&box.right>b.left&&box.top<b.bottom&&box.bottom>b.top)
export const rangeText=m=>m<1000?Math.round(m)+' m':(m/1000).toFixed(1)+' km'

// The words with their middle at x and their foot at y, unless something is there.
function plate(c,m,x,y,k,boxes,limits){
  const range=rangeText(m.dist),name=widthOf(c,m.text,k),gap=m.text?9*k:0
  const width=Math.ceil(name+gap+widthOf(c,range,k)+13*k),height=20*k
  const left=Math.round(x-width*.5),top=Math.round(y-height)
  const box={left:left-3,top:top-3,right:left+width+3,bottom:top+height+3}
  if(box.left<limits.left||box.right>limits.right||box.top<limits.top||box.bottom>limits.bottom||!free(box,boxes))return false
  boxes.push(box)
  c.fillStyle=PLATE
  c.fillRect(left,top,width,height)
  c.fillStyle=TINT[m.tone]
  c.fillRect(left,top,2*k,height)
  c.fillText(range,left+7*k+name+gap,top+height*.53)
  c.fillStyle='#fff'
  c.fillText(m.text,left+7*k,top+height*.53)
  return true
}
function outlined(c,tint,width){
  c.lineWidth=width
  c.strokeStyle=INK
  c.stroke()
  c.fillStyle=tint
  c.fill()
}
// Points down at the place. Its tip leaves the place itself free to aim at.
function pin(c,m,k){
  c.beginPath()
  c.moveTo(m.x,m.y-5*k)
  c.lineTo(m.x-5*k,m.y-12*k)
  c.lineTo(m.x+5*k,m.y-12*k)
  c.closePath()
  outlined(c,TINT[m.tone],3*k)
}
function circle(c,m,k){
  c.beginPath()
  c.arc(m.x,m.y,RING*k,0,TAU)
  for(const [style,width] of [[INK,5*k],[TINT[m.tone],2.5*k]]){
    c.lineWidth=width
    c.strokeStyle=style
    c.stroke()
  }
}
function badge(c,m,k){
  const y=m.y-13*k
  c.beginPath()
  c.arc(m.x,y,9*k,0,TAU)
  c.fillStyle=PLATE
  c.fill()
  c.lineWidth=2*k
  c.strokeStyle=TINT[m.tone]
  c.stroke()
  c.fillStyle='#fff'
  c.fillText(m.text,m.x-widthOf(c,m.text,k)*.5,y+k)
}
function pointer(c,m,x,y,angle,k){
  const dx=Math.cos(angle),dy=Math.sin(angle)
  c.beginPath()
  c.moveTo(x+dx*9*k,y+dy*9*k)
  c.lineTo(x-dx*4*k-dy*7*k,y-dy*4*k+dx*7*k)
  c.lineTo(x-dx*4*k+dy*7*k,y-dy*4*k-dx*7*k)
  c.closePath()
  outlined(c,TINT[m.tone],3*k)
}
// At the edge of the picture, turned a little further if a panel is in the way.
function aside(c,m,angle,w,h,k,boxes,limits){
  for(let i=0;i<=2*TURNS;i++){
    const a=angle+(i%2?1:-1)*Math.ceil(i/2)*TURN
    const x=w*.5+Math.cos(a)*w*.41,y=h*.5+Math.sin(a)*h*.36
    const spot={left:x-11*k,right:x+11*k,top:y-11*k,bottom:y+11*k}
    if(!free(spot,boxes)||!plate(c,m,x,y-13*k,k,boxes,limits))continue
    boxes.push(spot)
    pointer(c,m,x,y,angle,k)
    return true
  }
  return false
}

// The crosshair stays free: right after the click a charge is exactly under it, and
// whoever aims at the goal of a mission has to see where. The mark moves above it.
function clear(m,w,h,k){
  if(Math.abs(m.x-w*.5)<CROSS*k&&m.y>h*.5-CROSS*k*.5&&m.y<h*.5+CROSS*k*1.5)m.y=h*.5-CROSS*k*.5
}

// `t` is the Targets with the axes of the camera and the boxes that are taken. `f`
// is the length of the lens in pixels, `k` the size of the HUD.
export function drawMarks(t,marks,eye,w,h,f,k){
  const {ctx:c,right,up,forward,boxes}=t,limits={left:3,top:4,right:w-3,bottom:h-4}
  let shown=0,edge=0,badges=0
  for(const m of marks)m.dist=m.delta.subVectors(m.p,eye).length()
  for(const m of marks.sort(first)){
    const dx=m.delta.dot(right),dy=-m.delta.dot(up),z=m.delta.dot(forward),small=m.text.length>0&&m.text.length<=BADGE
    m.x=w*.5+dx*f/z
    m.y=h*.5+dy*f/z
    if(z>.14&&m.x>6*k&&m.x<w-6*k&&m.y>30*k&&m.y<h-6*k){
      if(small?badges++>=BADGES:shown++>=MOST)continue
      if(!m.ring)clear(m,w,h,k)
      if(small)badge(c,m,k)
      else{
        if(m.ring)circle(c,m,k)
        else pin(c,m,k)
        plate(c,m,Math.min(Math.max(m.x,60*k),w-60*k),m.y-(m.ring?RING+12:15)*k,k,boxes,limits)
      }
    }else if(!small&&edge<EDGE&&aside(c,m,Math.atan2(dy+Math.max(0,-z)*.6,dx),w,h,k,boxes,limits))edge++
  }
}
