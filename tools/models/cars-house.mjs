import {deck} from '../../src/game/automotive-skin.js'
import {Mesh,merge,sheet,sweep,cut,box2,steps,mix,smooth,vertex,unit,cross,round,rounded,block,dense} from '../../src/game/automotive-mesh.js'
import {Panel,section,offset,around,at,plus,minus,normal,span} from './cars-tools.mjs'
import {bendy,halved,uv} from './cars-body.mjs'

// Everything above the shoulder: pillars and roof, door frames with their
// gaps, rubber and trim around each pane, the glass with its printed border.
const ROWS=[-.14,.045,.3,.62,.945,1.06,1.26,1.46,1.7,2]
const OUT=.0125
const TRIM=[[.0135,-.003],[.0128,.0022],[.0108,.004],[.0046,.004],[.0031,.0022],[.0031,-.002]]
const LIP=[[.0034,.0013],[-.002,.0013],[-.0066,-.002],[-.011,-.009]]
const BONDED=[[.0132,-.003],[.0125,.0011],[.0045,.0013],[-.0015,-.0012],[-.0025,-.006]]

export class FineHouse{
  constructor(fine){
    Object.assign(this,{fine:fine.fine,spec:fine.spec,body:fine.body,house:fine.house})
    const {ring,roll}=this.spec.house,side=ring[Math.floor(ring.length*.4)]
    const s=this.house.find(side[0][0]==='z'?side[0]:['z',side[0][2]])
    this.high=span(this.house.point(s,0),this.house.point(s,1))
    this.turn=Math.hypot(roll.inset,roll.up)*1.08
    this.paint=[];this.seal=[];this.trim=[];this.gloss=[];this.dark=[];this.glass=[];this.plastic=[];this.pane=[]
  }
  // Height along the surface for a row, and back.
  up(v){return v<1?v*this.high:this.high+(v-1)*this.turn}
  row(b){return b<this.high?b/this.high:1+(b-this.high)/this.turn}
  z(z){return this.house.find(['z',z])}
  build(){
    const {house,spec}=this,S=house.length
    const us=house.columns(0,S,.26,.2)
    this.us=us
    const mesh=sheet(us,ROWS,(s,v)=>house.point(s,v),{flip:true,h:.003,k:.003,uv,ab:(s,v)=>[s,this.up(v)]})
    this.wall=new Panel(mesh,(s,b,lift=0)=>house.row(s,Math.min(1.995,this.row(b)),lift))
    this.windows()
    this.pillars()
    this.frames()
    this.pressings()
    this.belt()
    this.roof()
    this.paint.push(this.wall.snap(),halved(this.wall.edges))
    this.dark.push(halved(this.wall.dark))
    return this
  }
  windows(){
    const {house,spec,wall,body}=this,{v0,v1}=spec.house,S=house.length
    this.list=body.windows
    // Below the bonded panes the wall runs down into the drain: rubber.
    const last=this.list.at(-1),bare=[[-.3,this.list[0].to-.01],...(spec.cargo?[]:[[last.from+.01,S+.3]])]
    for(const [a,b] of bare)this.seal.push(wall.snap(wall.take(box2(a,b,this.up(-.2),this.up(v0)-OUT-.001))))
    for(const w of this.list){
      const low=w.low??v0,high=w.high??v1,{path,closed}=house.frame(w.from,w.to,low,high,w.r??.045,.17)
      const line=path.map(([s,v])=>[s,this.up(v)]),bonded=!closed||w.name==='gate'
      const beyond=w.from<=0?-.3:S+.3
      const outline=closed?line:w.from<=0?[...line,[beyond,this.up(high)],[beyond,this.up(low)]]:
        [...line,[beyond,this.up(low)],[beyond,this.up(high)]]
      wall.take(offset(outline,-OUT,true))
      const centre=at(wall.on(closed?(w.from+w.to)/2:w.from<=0?0:S,this.up((low+high)/2)))
      const rim=around(line.map(([s,b])=>wall.on(s,b)),centre),o={closed}
      if(bonded)this.seal.push(sweep(rim,section(BONDED),o))
      else{
        ;(this.fine.trim==='chrome'?this.trim:this.gloss).push(sweep(rim,section(TRIM),o))
        this.seal.push(sweep(rim,section(LIP),o))
      }
      this.glaze(w,low,high,bonded)
    }
  }
  // Bonded panes carry a printed black border, wider along the bottom.
  glaze(w,low,high,bonded){
    const {house}=this,S=house.length,e=.012
    const from=w.from>0?w.from-e:0,to=w.to<S-.01?w.to+e:S,n=Math.max(4,Math.ceil((to-from)/.2))
    const pane=sheet(steps(from,to,n),steps(low-.02,high+.02,4),(s,v)=>house.point(s,v),
      {flip:true,h:.003,k:.003,uv,ab:(s,v)=>[s,this.up(v)]}).raised(bonded?-.0045:-.008)
    if(!bonded){this.glass.push(pane);return}
    const edge=w.name==='gate'?.022:.034,inner=house.frame(w.from>0?w.from+edge:w.from,w.to<S-.01?w.to-edge:w.to,low+edge*1.2/this.high,high-edge/this.high,.035,.2)
    const line=inner.path.map(([s,v])=>[s,this.up(v)]),beyond=w.from<=0?-.3:S+.3,ends=[line[0][1],line.at(-1)[1]]
    const [clear,print]=cut(pane,inner.closed?line:[...line,[beyond,ends[1]],[beyond,ends[0]]])
    this.glass.push(clear)
    this.pane.push(print)
    // The black patch behind the inner mirror, with a rain sensor in it.
    if(w.name==='screen'){
      const b=this.up(high)-.03,[patch,rest]=cut(this.glass.pop(),[[-.3,b-.12],[.05,b-.12],[.085,b],[.085,b+.05],[-.3,b+.05]])
      this.glass.push(rest)
      this.pane.push(patch)
    }
  }
  // Between the panes of two doors runs a gloss black cover.
  pillars(){
    const {list,wall,spec}=this,{v0,v1}=spec.house
    list.forEach((w,i)=>{
      const last=list[i-1]
      if(!w.dark||!last)return
      const piece=wall.take(box2(last.to,w.from,this.up(v0)-.012,this.up(v1)+.012))
      this.gloss.push(wall.snap(piece).raised(.0012))
    })
    // The bar between the winding pane and the fixed quarter light.
    if(this.fine.quarter){
      const s=this.z(this.fine.quarter),bar=steps(this.up(v0)+.004,this.up(v1)-.004,6).map(b=>wall.on(s,b,-.007))
      this.gloss.push(sweep(bar,section([[.013,-.004],[.0115,.0028],[-.0115,.0028],[-.013,-.004]])))
    }
  }
  frames(){
    const {fine,wall}=this,o={step:.1}
    const run=(list,opt=o)=>{
      wall.gap(bendy(list,opt.bend??.05),opt)
    }
    const {from,to,top,split}=fine.frame,a=this.z(from),b=this.z(to),foot=this.up(-.12),high=this.up(top)
    run([[a,foot],[a,high],[b,high],[b,foot]])
    if(split!==undefined)run([[this.z(split),foot],[this.z(split),high]])
    if(fine.slide){
      const c=this.z(fine.slide.from),d=this.z(fine.slide.to),h=this.up(.985)
      run([[c,foot],[c,h],[d,h],[d,foot]],{step:.08,bend:.04})
    }
    this.rear()
  }
  // Tailgates close against the roof, van doors run up to the cant rail.
  rear(){
    const {fine,wall,house,spec}=this,S=house.length,foot=this.up(-.12)
    if(fine.gate){
      const s=house.find(['r',fine.gate.house]),h=this.up(fine.gate.top)
      wall.gap(bendy([[s,foot],[s,h],[S+.02,h]],.06),{step:.1})
    }
    if(spec.cargo){
      const s=house.find(['r',.8]),h=this.up(.985)
      wall.gap(bendy([[s,foot],[s,h],[S+.02,h]],.04),{step:.08})
      wall.gap([[S,foot],[S,h]],{step:.12})
    }
  }
  // The walls of a van are stamped where other versions have windows.
  pressings(){
    const {wall,fine}=this
    for(const [z0,z1,v0,v1] of fine.pressed||[]){
      const line=rounded(box2(this.z(z0),this.z(z1),this.up(v0),this.up(v1)),.07,3),patch=wall.hole(line,{r:.0075,depth:.008,step:.24})
      this.paint.push(wall.snap(patch).raised(-.0078))
    }
  }
  // The moulding on the shoulder below the side windows.
  belt(){
    const {wall,spec}=this
    if(spec.cargo)return
    const side=this.list.filter(w=>w.name!=='screen'&&w.name!=='back')
    const from=side[0].from-.02,to=side.at(-1).to+.02
    const line=dense([[from,this.up(-.004)],[to,this.up(-.004)]],.16,false).map(([s,b])=>wall.on(s,b,.001))
    const path=around(line,[0,0,0])
    this.seal.push(sweep(path,section([[-.017,-.004],[-.013,.005],[.012,.005],[.016,-.004]].reverse()),{caps:true}))
  }
  // The roof as a height field, for whatever stands on it.
  onRoof(x,z,lift=0){
    const {house}=this,f=(x,z)=>{
      let lo=0,hi=house.length
      for(let i=0;i<30;i++){const m=(lo+hi)/2;house.point(m,2)[2]<z?lo=m:hi=m}
      return this.top(lo,x/Math.max(1e-6,house.point(lo,2)[0]))
    }
    const d=.01,p=f(x,z),a=f(x+d,z),b=f(x-d,z),c=f(x,z+d),e=f(x,z-d)
    const n=unit(...cross(minus(c,e),minus(a,b)))
    return vertex(plus(p,n,lift),n)
  }
  roof(){
    const {house,spec,fine,us}=this,S=house.length,edge=s=>house.point(s,2),a=edge(0),b=edge(S)
    const crown=this.body.crown(spec.house.crown,[a[2],a[1]],[b[2],b[1]])
    this.top=deck(edge,crown,{power:spec.house.power??2.2})
    const press=fine.ribs?(s,q)=>{const p=this.top(s,q);return [p[0],p[1]+fine.ribs(p[0],p[2]),p[2]]}:this.top
    const rows=fine.ribs?steps(0,1,12):[0,.26,.5,.72,.88,1]
    let panel=sheet(us,rows,press,{up:true,uv,ab:(s,q,p)=>[p[2],p[0]]})
    if(fine.sunroof)panel=this.sunroof(panel)
    this.paint.push(panel)
    if(!fine.ditch)return
    // A rubber strip covers the seam between roof and side.
    const sides=this.list.filter(w=>w.name==='screen'||w.name==='back'),from=sides[0].to+.03,to=sides[1].from-.03
    const line=steps(from,to,18).map(s=>{const [x,,z]=edge(s);return this.onRoof(x*.935,z)})
    this.seal.push(sweep(around(line,[0,0,0]),section([[.0105,-.004],[.0085,.0022],[-.0085,.0022],[-.0105,-.004]]),{caps:true}))
  }
  sunroof(mesh){
    const [z0,z1,w]=this.fine.sunroof,roof=new Panel(mesh,(z,x,lift=0)=>this.onRoof(x,z,lift))
    const line=rounded([[z0,-w],[z1,-w],[z1,w],[z0,w]],.05,4)
    const pane=roof.hole(line,{r:.003,depth:.012})
    this.paint.push(halved(roof.edges))
    this.window=[roof.snap(pane).raised(-.004)]
    return roof.snap()
  }
}
