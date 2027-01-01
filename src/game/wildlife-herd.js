import {MEASURES,pose,ROW,strideOf} from './wildlife-pose.js'
import {BONE,KINDS,NAMES} from './wildlife-kinds.js'

// The animals of one picture, packed for src/render/beasts.js: one row of bones
// each, sorted so that all of a kind at the same level of detail are one draw.
const FIRST=32,UNEVEN=38**2
// Metres up to which the close and the middle body are drawn, at low, medium and
// high detail, and the number of layers of the coat by distance.
const NEAR=[10,14,19],MIDDLE=[36,50,70],COATS=[[3.5,18],[7,12],[12,7]]
const HUGE=[1,1.15,.75,1,.55,.45,1.2,.8]      // by kind: small ones need less

export class Herd{
  constructor(){
    this.rows=new Float32Array(FIRST*ROW)
    this.count=this.used=0
    this.serial=0
    this.groups=[]
    this.lists=NAMES.flatMap(()=>[[],[],[]])
  }
  begin(detail){
    this.detail=detail
    for(const l of this.lists)l.length=0
  }
  // `d2` is the squared distance to the eye, `back` how many seconds before the
  // last step this picture is.
  add(a,d2,back=0){
    const far=HUGE[a.kind],level=d2<(NEAR[this.detail]*far)**2?0:d2<(MIDDLE[this.detail]*far)**2?1:2
    a.d2=d2
    a.back=back
    this.lists[a.kind*3+level].push(a)
  }
  finish(ground){
    const {lists,groups}=this
    this.serial++
    let count=0,used=0
    for(const l of lists)count+=l.length
    if(this.rows.length<count*ROW)this.rows=new Float32Array(Math.ceil(count/FIRST)*FIRST*ROW)
    this.count=count
    for(let i=0,row=0;i<lists.length;i++){
      const list=lists[i]
      if(!list.length)continue
      const g=groups[used]??={kind:0,level:0,from:0,count:0,layers:1}
      used++
      g.kind=Math.floor(i/3);g.level=i%3;g.from=row;g.count=list.length;g.layers=1
      let least=Infinity
      // From afar nobody sees whether a foot follows a hollow.
      for(const a of list){least=Math.min(least,a.d2);this.write(a,row++,a.d2<UNEVEN?ground:null)}
      if(g.level===0)g.layers=layersAt(Math.sqrt(least)/HUGE[g.kind],this.detail)
    }
    this.used=used
    return this
  }
  // Where it was `t` seconds ago, so that it moves evenly at any frame rate.
  between(a,t,rows,o,ground){
    const {x,y,z,phase}=a
    if(a.dead){a.x-=a.vx*t;a.y-=a.vy*t;a.z-=a.vz*t}
    else{
      const s=a.speed*t
      a.x+=Math.sin(a.yaw)*s
      a.z+=Math.cos(a.yaw)*s
      a.y=Math.abs(a.tilt)>.01?y-Math.sin(a.tilt)*s:y
      a.phase-=s/(strideOf(MEASURES[a.kind],a.speed)*a.size)
    }
    pose(a,rows,o,ground)
    a.x=x;a.y=y;a.z=z;a.phase=phase
  }
  write(a,row,ground){
    const {rows}=this,o=row*ROW,t=a.back
    if(t>0&&(a.speed>.02||a.dead&&!a.rests))this.between(a,t,rows,o,ground)
    else pose(a,rows,o,ground)
    rows[o+3]=a.kind
    rows[o+BONE.loin*8+3]=a.seed
    rows[o+BONE.chest*8+3]=a.shownIn===this.serial-1?a.row:-1
    rows[o+BONE.neck*8+3]=a.size
    rows[o+BONE.nape*8+3]=a.blink
    rows[o+BONE.head*8+3]=a.soot
    a.row=row
    a.shownIn=this.serial
  }
}
function layersAt(d,detail){
  if(!detail)return 1
  for(const [reach,n] of COATS)if(d<reach*(detail===2?1:.7))return n
  return 1
}
export const heightOf=kind=>KINDS[NAMES[kind]].tall
