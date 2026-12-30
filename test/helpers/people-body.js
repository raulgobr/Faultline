import {REST} from '../../src/game/crowd-bones.js'
import {VERTEX,REACH} from '../../src/render/people-model.js'

// A plain smooth person in exactly the format of src/assets/people.bin, made
// of tubes along the rest pose. For tests, and for the GPU lab while there
// is no better model.
const {cos,sin,PI,max,min,hypot}=Math
const mix=(a,b,t)=>a+(b-a)*t
const smooth=t=>{t=max(0,min(1,t));return t*t*(3-2*t)}
const J=REST

// Sections: place, two half widths, weights. Values between are blended.
function chain(keys,steps){
  const out=[]
  for(let i=0;i<keys.length-1;i++)for(let k=0;k<steps;k++){
    const t=k/steps,a=keys[i],b=keys[i+1],s=smooth(t)
    const w=new Map()
    for(const [bone,v] of a.w)w.set(bone,(w.get(bone)??0)+v*(1-t))
    for(const [bone,v] of b.w)w.set(bone,(w.get(bone)??0)+v*t)
    out.push({c:a.c.map((v,n)=>mix(v,b.c[n],t)),rx:mix(a.rx,b.rx,s),rz:mix(a.rz,b.rz,s),w:[...w],finish:a.finish})
  }
  out.push({...keys.at(-1)})
  return out
}
class Mesh{
  constructor(){this.v=[];this.i=[]}
  add(p,w,finish,uv){this.v.push({p,w,finish,uv,n:[0,0,0]});return this.v.length-1}
  // Rings across an axis, closed at both ends. A new finish starts a new ring.
  tube(sections,sides,axis=[0,1,0],reach=1){
    const up=axis,front=axis[1]?[0,0,1]:[0,1,0],side=[up[1]*front[2]-up[2]*front[1],up[2]*front[0]-up[0]*front[2],up[0]*front[1]-up[1]*front[0]]
    const ring=(s,finish)=>Array.from({length:sides},(_,i)=>{
      const a=i/sides*2*PI,x=sin(a)*s.rx,z=cos(a)*s.rz
      return this.add(s.c.map((v,n)=>v+side[n]*x+front[n]*z),s.w,finish,[i/sides,max(0,min(1,s.c[1]/1.8))])
    })
    let last=null
    const cap=(rim,s,finish,top)=>{
      const c=this.add(s.c.map((v,n)=>v+up[n]*(top?1:-1)*min(s.rx,s.rz)*.4*reach),s.w,finish,[.5,.5])
      for(let i=0;i<sides;i++){const a=rim[i],b=rim[(i+1)%sides];top?this.i.push(a,b,c):this.i.push(b,a,c)}
    }
    sections.forEach((s,k)=>{
      const rim=ring(s,s.finish)
      if(!last)cap(rim,s,s.finish,false)
      else{
        for(let i=0;i<sides;i++){
          const a=last[i],b=last[(i+1)%sides],c=rim[i],d=rim[(i+1)%sides]
          this.i.push(a,b,c,c,b,d)
        }
      }
      last=rim
      const next=sections[k+1]
      if(next&&next.finish!==s.finish)last=ring({...s},next.finish)
      if(!next)cap(rim,s,s.finish,true)
    })
  }
  // Smooth normals over equal places.
  shade(){
    const at=new Map(),key=p=>p.map(v=>Math.round(v*4000)).join()
    for(let k=0;k<this.i.length;k+=3){
      const [a,b,c]=[0,1,2].map(j=>this.v[this.i[k+j]].p)
      const u=b.map((v,n)=>v-a[n]),v=c.map((w,n)=>w-a[n])
      const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
      for(const p of [a,b,c]){const s=at.get(key(p))??[0,0,0];at.set(key(p),s.map((w,j)=>w+n[j]))}
    }
    for(const v of this.v){const n=at.get(key(v.p)),l=hypot(...n)||1;v.n=n.map(x=>x/l)}
    return this
  }
}
const around=(bone,other,t)=>[[bone,t],[other,1-t]]
function person(steps,sides,woman){
  const m=new Mesh(),hip=J[0],k=woman?.94:1
  const at=(y,z=0)=>[0,y,z],w=(...pairs)=>pairs
  m.tube(chain([
    {c:at(.86,-.004),rx:.11,rz:.075,w:w([0,1]),finish:4},
    {c:at(.92,-.006),rx:.168,rz:.116,w:w([0,1]),finish:4},
    {c:at(1.0,-.004),rx:.158,rz:.112,w:w([0,.75],[1,.25]),finish:3},
    {c:at(1.09,0),rx:.142*k,rz:.1,w:w([0,.15],[1,.85]),finish:3},
    {c:at(1.18,.004),rx:.15*k,rz:.108,w:w([1,.4],[2,.6]),finish:3},
    {c:at(1.3,.006),rx:.168*k,rz:.118,w:w([2,1]),finish:3},
    {c:at(1.39,-.004),rx:.166*k,rz:.098,w:w([2,1]),finish:3},
    {c:at(1.44,-.01),rx:.11*k,rz:.074,w:w([2,1]),finish:3},
    {c:at(1.475,-.008),rx:.062,rz:.062,w:w([2,.5],[3,.5]),finish:1},
    {c:at(1.53,.0),rx:.055,rz:.058,w:w([3,.7],[4,.3]),finish:1},
    {c:at(1.57,.022),rx:.058,rz:.078,w:w([4,1]),finish:1},
    {c:at(1.62,.026),rx:.07,rz:.092,w:w([4,1]),finish:1},
    {c:at(1.68,.018),rx:.074,rz:.095,w:w([4,1]),finish:1},
    {c:at(1.73,.01),rx:.066,rz:.082,w:w([4,1]),finish:2},
    {c:at(1.765,.004),rx:.036,rz:.046,w:w([4,1]),finish:2}
  ],steps),sides)
  // Hair at the back of the head, eyes and nose in front.
  m.tube(chain([{c:[0,1.58,-.045],rx:.05,rz:.03,w:w([4,1]),finish:2},{c:[0,1.68,-.03],rx:.078,rz:.066,w:w([4,1]),finish:2},
    {c:[0,1.76,-.004],rx:.05,rz:.052,w:w([4,1]),finish:2}],steps),sides)
  for(const s of [1,-1]){
    m.tube([{c:[.029*s,1.672,.098],rx:.012,rz:.007,w:w([4,1]),finish:6},{c:[.029*s,1.672,.106],rx:.007,rz:.004,w:w([4,1]),finish:6}],max(5,sides>>1),[0,0,1],.4)
    const a=s>0?5:8,l=s>0?11:14,[sh,el,wr]=[J[a],J[a+1],J[a+2]],[hp,kn,an]=[J[l],J[l+1],J[l+2]]
    const to=(p,q,t)=>p.map((v,n)=>mix(v,q[n],t))
    m.tube(chain([
      {c:[.135*s,1.425,-.006],rx:.03,rz:.05,w:w([2,1]),finish:3},
      {c:to(sh,el,.06),rx:.055,rz:.062,w:around(a,2,.55),finish:3},
      {c:to(sh,el,.28),rx:.049,rz:.055,w:w([a,1]),finish:3},
      {c:to(sh,el,.8),rx:.042,rz:.045,w:w([a,1]),finish:3},
      {c:el,rx:.04,rz:.042,w:around(a,a+1,.5),finish:3},
      {c:to(el,wr,.25),rx:.04,rz:.042,w:w([a+1,1]),finish:3},
      {c:to(el,wr,.86),rx:.03,rz:.032,w:w([a+1,1]),finish:1},
      {c:wr,rx:.022,rz:.028,w:around(a+1,a+2,.5),finish:1},
      {c:[wr[0]-.004*s,wr[1]-.055,wr[2]+.012],rx:.018,rz:.042,w:w([a+2,1]),finish:1},
      {c:[wr[0]-.016*s,wr[1]-.145,wr[2]+.018],rx:.014,rz:.03,w:w([a+2,1]),finish:1}
    ].reverse(),steps),max(5,Math.round(sides*.62)))
    m.tube(chain([
      {c:[hp[0]*.9,hp[1]-.03,hp[2]],rx:.09,rz:.1,w:w([0,.6],[l,.4]),finish:4},
      {c:to(hp,kn,.22),rx:.088,rz:.092,w:w([l,1]),finish:4},
      {c:to(hp,kn,.85),rx:.062,rz:.066,w:w([l,1]),finish:4},
      {c:kn,rx:.057,rz:.062,w:around(l,l+1,.5),finish:4},
      {c:to(kn,an,.25),rx:.054,rz:.06,w:w([l+1,1]),finish:4},
      {c:to(kn,an,.9),rx:.05,rz:.054,w:w([l+1,1]),finish:4},
      {c:an,rx:.044,rz:.05,w:around(l+1,l+2,.4),finish:4}
    ].reverse(),steps),max(6,Math.round(sides*.75)))
    m.tube(chain([
      {c:[hp[0],.052,-.055],rx:.032,rz:.036,w:w([l+2,1]),finish:5},
      {c:[hp[0],.056,0],rx:.041,rz:.052,w:w([l+2,1]),finish:5},
      {c:[hp[0]+.004*s,.044,.09],rx:.044,rz:.04,w:w([l+2,1]),finish:5},
      {c:[hp[0]+.004*s,.036,.165],rx:.034,rz:.028,w:w([l+2,1]),finish:5}
    ],steps),max(6,Math.round(sides*.7)),[0,0,1],.7)
  }
  void hip
  return m.shade()
}
const levels=[[5,28],[3,13],[1,7]]
// The packed models: {json, data}, like the two files.
export function peopleBody({kinds=[['man','civilian','male'],['woman','civilian','female'],['officer','officer','male'],['soldier','soldier','male'],['firefighter','firefighter','male']]}={}){
  const chunks=[],json={models:[],textures:[]}
  let at=0
  const push=bytes=>{const from=at;chunks.push(bytes);at+=bytes.length;const pad=(4-at%4)%4;if(pad){chunks.push(new Uint8Array(pad));at+=pad}return from}
  for(const [name,role,sex] of kinds){
    const lods=levels.map(([steps,sides])=>{
      const {v,i}=person(steps,sides,sex==='female')
      const view=new DataView(new ArrayBuffer(v.length*VERTEX))
      v.forEach(({p,n,w,finish,uv},k)=>{
        const o=k*VERTEX
        p.forEach((x,j)=>view.setInt16(o+j*2,Math.round(x/REACH*32767),true))
        view.setInt16(o+6,finish,true)
        n.forEach((x,j)=>view.setInt8(o+8+j,Math.round(x*127)))
        uv.forEach((x,j)=>view.setUint16(o+12+j*2,Math.round(x*65535),true))
        const four=[...w].sort((a,b)=>b[1]-a[1]).slice(0,4),sum=four.reduce((s,[,t])=>s+t,0)
        let left=255
        four.forEach(([bone,t],j)=>{
          const share=j===four.length-1?left:Math.min(left,Math.round(t/sum*255))
          left-=share
          view.setUint8(o+16+j,bone)
          view.setUint8(o+20+j,share)
        })
      })
      const index=new Uint16Array(i)
      return {vertices:[push(new Uint8Array(view.buffer)),v.length],indices:[push(new Uint8Array(index.buffer)),i.length]}
    })
    json.models.push({name,role,sex,height:1.75,lods})
  }
  const data=new Uint8Array(at)
  let o=0
  for(const c of chunks){data.set(c,o);o+=c.length}
  return {json,data}
}
