// The animals of the woods, one body each in three levels: <kind>+ near, <kind>
// in the middle and <kind>-far. They are bent by src/render/beasts.js, so their
// corners carry three bones and their shares where others have a texture
// coordinate, see packed().
import {FINISH as F} from '../../src/game/finishes.js'
import {BONES,KINDS,NAMES} from '../../src/game/wildlife-kinds.js'
import {TABLES} from './animals-tables.mjs'
import {bodyOf} from './animals-bodies.mjs'
import {detailsOf} from './animals-details.mjs'
import {grow,lines,weigher} from './animals-sculpt.mjs'

const COUNTS=[7600,1900,420]
const bits=new DataView(new ArrayBuffer(4))
// The number whose half float has exactly these sixteen bits.
function fromHalf(h){
  const s=h&0x8000?-1:1,e=h>>>10&31,m=h&1023
  if(e===31)throw Error('Not a number for a half float')
  return s*(e?2**(e-15)*(1+m/1024):2**-14*(m/1024))
}
// Two times sixteen bits: three bones of five bits, then the shares of the second
// in 1/510 and of the third in 1/381. The first has the rest.
export function packed(list){
  const [[a],[b=0,v=0]=[],[c=0,w=0]=[]]=list
  return [fromHalf(a|b<<5|c<<10),fromHalf(Math.min(255,Math.round(v*510))|Math.min(123,Math.round(w*381))<<8)]
}
const twin=BONES.map((name,i)=>name.endsWith('R')?BONES.indexOf(name.slice(0,-1)+'L'):i)
const mirror=bone=>twin[bone]

function gridOf(kind){
  const {joints:j,tall:s}=KINDS[kind],t=TABLES[kind],u=s*.0062,high=Math.max(j.blade[1],j.head[1],...t.trunk.map(r=>r[1]))+.14*s,wide=Math.max(...t.trunk.map(r=>r[3]),j.shoulder[2]+t.fore[2][1]*1.25,j.elbow[2]+t.fore[4][1]*1.3,j.hip[2]+t.rear[0][1]*1.2,j.knee[2]+t.rear[2][1]*1.2)+.05*s
  const back=Math.min(j.tailTip[0],j.hock[0],t.trunk[0][0])-.10*s,front=j.nose[0]+.06*s,face=t.eye*.30
  const X=lines(-wide,wide,u*1.9,[[-j.hip[2]-.07*s,j.hip[2]+.07*s,u*.95],[-j.eye[2]*1.7,j.eye[2]*1.7,Math.min(face*1.15,u)]])
  const Y=lines(-.02*s,high,u*2.1,[[-.02*s,.16*s,u*.9],[.16*s,j.elbow[1],u*1.5],[j.nose[1]-.06*s,high,Math.min(face,u)]])
  const Z=lines(-front,-back,u*1.9,[[-front,-j.head[0]+.02*s,Math.min(face,u)],[-j.toe[0]-.05*s,-j.elbow[0]+.05*s,u],[-j.knee[0],-j.hock[0]+.05*s,u]])
  return [X,Y,Z]
}
export default function*(){
  const only=process.env.ANIMAL?.split(',')
  for(const kind of NAMES){
    if(only&&!only.includes(kind))continue
    const {joints:j,tall:s}=KINDS[kind],body=bodyOf(kind),weigh=weigher(body,.022*s,mirror),t=TABLES[kind]
    // Face and feet keep more triangles than a flank.
    const face=-j.head[0]-.02*s,care=(x,y,z)=>z<face?(z<-j.eye[0]+t.eye*2.2?26:14):y<.12*s?7:y<.42*s?2.4:1
    const skins=grow(body,{grid:gridOf(kind),counts:COUNTS,care,fine:.0035*s})
    for(const [level,{p,n,f}] of skins.entries()){
      const parts=[],skin=[]
      const share=[]
      for(let i=0;i<p.length;i+=3)share.push(packed(weigh(p[i],p[i+1],p[i+2])))
      for(const i of f)skin.push([p[i*3],p[i*3+1],p[i*3+2],n[i*3],n[i*3+1],n[i*3+2],...share[i]])
      parts.push([F.FUR,{v:skin}])
      for(const [finish,bone,list] of detailsOf(kind,level)){const uv=packed([[bone,1]]);parts.push([finish,{v:list.map(c=>[...c,...uv])}])}
      yield {name:'animal-'+kind+['+','','-far'][level],box:{p:[0,0,0],s:[1,1,1]},parts,shade:level<2?{reach:.32*s,strength:.85}:false}
    }
  }
}
