import {Body} from '../../src/game/automotive-body.js'
import {recess} from '../../src/game/automotive-skin.js'
import {specs} from '../../src/game/automotive-specs.js'
import {Mesh,cut,sheet,sweep,rounded,dense,steps,mix,smooth,disc2,box2} from '../../src/game/automotive-mesh.js'
import {drawings} from './cars-drawings.mjs'
import {Panel,section,offset,around,rolled,span,parted} from './cars-tools.mjs'

// The pressed panels below the glass, from the drawings of the game but on a
// far finer grid: crisp feature lines, real gaps with rolled edges, thick
// rims around every opening. The silhouette is the one of the plain model.
const ROWS=[0,1.4,2.9,3.86,4,4.14,4.9,6,7,7.58,7.87,8,8.14,8.9,9.9,11,12]
const GAP=.005,ROLL=.003,WIDE=GAP+2*ROLL
const TAIL=.55
const uv=(a,v,p)=>[p[2]*.2+.5,p[1]]
// A pressing with a crisp upper edge that runs out softly below it.
const scoop=(d,reach)=>d<=0?0:(1-Math.exp(-d/.011))*Math.exp(-((d/reach)**2))

// Softens the inner corners of an open line.
export function bendy(path,r,n=4){
  return path.flatMap((p,i)=>{
    if(!i||i===path.length-1)return [p]
    const reach=q=>{
      const l=Math.hypot(q[0]-p[0],q[1]-p[1]),d=Math.min(r,l*.45)/l
      return [mix(p[0],q[0],d),mix(p[1],q[1],d)]
    }
    const a=reach(path[i-1]),b=reach(path[i+1])
    return steps(0,1,n).map(t=>{
      const s=1-t
      return [s*s*a[0]+2*s*t*p[0]+t*t*b[0],s*s*a[1]+2*s*t*p[1]+t*t*b[1]]
    })
  })
}
// Pieces that cross the centreline are kept on the right; the mirror image
// brings the other half.
export function halved(mesh){
  const out=new Mesh()
  for(let i=0;i<mesh.v.length;i+=3){
    const tri=mesh.v.slice(i,i+3)
    if(tri.every(v=>v[0]<=1e-5))continue
    out.tri(...tri.map(v=>v[0]<0?[0,...v.slice(1)]:v))
  }
  return out
}

export class FineBody{
  constructor(name){
    this.name=name
    this.fine=drawings[name]
    this.spec=specs[name]
    this.body=new Body(this.spec)
    this.skin=this.body.skin
    this.house=this.body.house
    this.length=this.skin.length
    this.columns=new Map()
    this.press()
    this.paint=[];this.nose=[];this.tail=[];this.noseBack=[];this.tailBack=[];this.dark=[];this.plastic=[];this.metal=[]
  }
  z(z){return this.skin.find(['z',z])}
  // Wrap the drawing: feature lines push the panels in, never out, so the
  // car keeps its width.
  press(){
    const {skin,fine}=this,plain=skin.profile.bind(skin),section=skin.section
    let last=null
    skin.section=(a,out)=>{
      if(a===last)return skin.rows
      last=a
      return section(a,out)
    }
    skin.level=(a,y)=>{
      a=this.inside(a)
      let lo=0,hi=skin.top
      for(let i=0;i<24;i++){
        const m=(lo+hi)/2
        plain(a,m)[1]<y?lo=m:hi=m
      }
      return (lo+hi)/2
    }
    this.plain=plain
    skin.profile=(a,v)=>{
      const p=plain(a,v)
      return [p[0]+this.pressed(a,p[1]),p[1]]
    }
    this.upper=fine.line&&this.fader(fine.line)
    this.lower=fine.low&&this.fader(fine.low)
    if(fine.low){
      const [[z0,y0],[z1,y1]]=fine.low.at,a0=this.z(z0),a1=this.z(z1)
      this.lowLine=a=>mix(y0,y1,(a-a0)/(a1-a0))
    }
  }
  fader({from,to}){
    const [a,b,c,d]=[...from,...to].map(z=>this.z(z))
    return x=>smooth(a,b,x)*(1-smooth(c,d,x))
  }
  pressed(a,y){
    const {line,low}=this.fine
    let deep=0
    const k=this.upper?.(a)||0
    if(k>0)deep+=line.deep*k*scoop(this.shoulder(a)-y,line.reach)
    const j=this.lower?.(a)||0
    if(j>0)deep+=low.deep*j*scoop(y-this.lowLine(a),low.reach)
    return deep
  }
  inside(a){return a<0?-a:a>this.length?2*this.length-a:a}
  // Facts about one column of the grid, looked up many times in a row.
  shoulder(a){return this.column(a).y8}
  column(a){
    const key=Math.round(a*1e6)
    let c=this.columns.get(key)
    if(!c){
      c={y8:this.plain(a,8)[1],top:null,low:null}
      this.columns.set(key,c)
    }
    return c
  }
  // Where bonnet and boot lid need room, the shoulder ends a gap earlier.
  rim(a){
    const {spec,length:L}=this,end=this.end,k=1-smooth(end,end+.014,a)
    const boot=spec.deck?smooth(this.lid-.014,this.lid,a)*(1-smooth(L-TAIL-.014,L-TAIL,a)):0
    return Math.max(k,boot)
  }
  topRow(a){
    const c=this.column(a)
    if(c.top!==null)return c.top
    const {skin}=this,k=this.rim(a)
    if(k<=0)return c.top=skin.top
    const p=skin.point(a,skin.top)
    let lo=skin.top-1,hi=skin.top
    for(let i=0;i<22;i++){
      const m=(lo+hi)/2
      span(skin.point(a,m),p)>WIDE*k?lo=m:hi=m
    }
    return c.top=lo
  }
  // Rows of the grid follow the feature lines and the rim of the bonnet.
  row(a,t){
    a=this.inside(a)
    if(t>11)return mix(11,this.topRow(a),t-11)
    if(!this.lower||t<=3||t>=5.2)return t
    const c=this.column(a)
    if(c.low===null)c.low=mix(4,this.skin.level(a,this.lowLine(a)),smooth(0,.35,this.lower(a)))
    return t+(c.low-4)*(t<4?t-3:(5.2-t)/1.2)
  }
  // Cut everything into the side of the car. Other modules may add openings
  // of their own before close() takes the panels apart.
  open(){
    const {skin,spec,length:L}=this
    this.end=skin.find(spec.bonnet.to)+(spec.bonnet.bow||0)-.004
    this.lid=spec.deck?skin.find(spec.deck.gap):0
    const marks=[this.end,this.end+.014,...(spec.deck?[this.lid-.014,this.lid,L-TAIL-.014,L-TAIL]:[])]
    const us=[...skin.columns(.27,.2,.14).filter(a=>marks.every(m=>Math.abs(a-m)>.012)),...marks].sort((a,b)=>a-b)
    this.us=us
    const mesh=sheet(us,ROWS,(a,t)=>skin.point(a,this.row(a,t)),{flip:true,uv,ab:(a,t,p)=>[a,p[1]]})
    this.side=new Panel(mesh,(a,y,lift=0)=>skin.on(a,y,lift))
    this.arches()
    this.openings()
    this.shuts()
    return this
  }
  close(){
    this.cladding()
    this.covers()
    this.rims()
    return this
  }
  arches(){
    const {spec,skin,side}=this,low=spec.lip??.2
    for(const h of skin.hubs){
      const wide=h.trim?.046:.025,n=22
      side.take(disc2(h.a,h.y,h.arch+wide,40))
      const from=Math.asin(Math.max(-1,(low-h.y)/h.arch))
      const arc=steps(from,Math.PI-from,n).map(t=>skin.on(h.a+h.arch*Math.cos(t),h.y+h.arch*Math.sin(t)))
      const path=around(arc,skin.on(h.a,h.y))
      if(h.trim)this.plastic.push(sweep(path,section([[.048,-.004],[.045,.006],[.036,.0095],[.007,.0095],[0,.005],[-.004,-.006],[-.004,-.04]])))
      else this.paint.push(sweep(path,section([[.0262,-.0035],[.0225,.0034],[.0045,.0046],[0,.0022],[-.002,-.005],[-.002,-.036]])))
      h.path=path
    }
  }
  // Tail features are drawn from the centre of the tail.
  outline(points,r){
    const L=this.length,list=points.tail?points.at.map(([a,y])=>[L-a,y]).reverse():points.at
    return rounded(list,r,3)
  }
  inNose(points){
    if(points.tail)return false
    const [side,middle]=this.spec.nose,ys=points.at.map(p=>p[1]),xs=points.at.map(p=>Math.abs(p[0]))
    return Math.max(...ys)<side[2][1]||!!middle&&Math.max(...xs)<middle[1][0]
  }
  inTail(points){return !!points.tail&&Math.max(...points.at.map(p=>p[1]))<this.spec.tail[0][2][1]}
  openings(){
    const {spec,side}=this,deep={head:.085,grille:.05,intake:.075,vent:.05,lens:.075,plate:.018,valance:.022}
    for(const [name,points] of Object.entries(spec.openings)){
      const outline=this.outline(points,points.r),keep=side.edges
      side.edges=new Mesh()
      const inside=side.hole(outline,{r:name==='plate'?.006:.004,depth:Math.min(.016,deep[name])})
      ;(this.inNose(points)?this.nose:this.inTail(points)?this.tail:this.paint).push(halved(side.edges))
      side.edges=keep
      if(inside.v.length)this.plastic.push(this.floor(offset(outline,-.004,true),deep[name]))
    }
  }
  // The bottom of an opening is mostly hidden, so it needs no fine grid.
  floor(outline,deep){
    const {skin}=this
    this.rough??=new Panel(sheet(skin.columns(.3,.24,.3),[0,2,4,6,8,10,12],(a,v)=>skin.point(a,v),{flip:true,uv,ab:(a,v,p)=>[a,p[1]]}),this.side.on)
    const piece=cut(this.rough.paint,outline)[0]
    return recess(this.rough.snap(piece),deep)
  }
  // Doors, bumper covers, boot lid and fuel flap.
  shuts(){
    const {spec,fine,side,length:L}=this,o=spec.openings
    const path=list=>list.map(([z,y])=>[this.z(z),y])
    const cutOut=(whole,targets)=>{
      for(const line of this.clear(whole)){
        side.edges=new Mesh()
        side.gap(line,{sides:[]})
        for(const [s,target] of targets)target.push(halved(side.edge(this.fineLine(line),s*WIDE/2)))
      }
    }
    const doors=bendy(path(fine.doors.path),.035)
    cutOut(doors,[[-1,this.paint]])
    if(fine.doors.split!==undefined){
      const a=this.z(fine.doors.split),foot=Math.min(...fine.doors.path.map(p=>p[1])),top=1.2
      const front=doors.filter(p=>p[0]<a-.05),rear=doors.filter(p=>p[0]>a+.05)
      side.gap([[a,foot],[a,top]],{sides:[]})
      const one=[...front,...bendy([front.at(-1),[a,foot],[a,top]],.012).slice(1)]
      const two=[...bendy([[a,top],[a,foot],rear[0]],.012).slice(0,-1),...rear]
      this.paint.push(side.edge(this.fineLine(one),WIDE/2),side.edge(this.fineLine(two),WIDE/2))
    }else this.paint.push(side.edge(this.fineLine(doors),WIDE/2))
    if(fine.slide){
      cutOut(bendy(path(fine.slide.path),.03),[[-1,this.paint],[1,this.paint]])
      this.track(...fine.slide.rail)
    }
    // Bumper covers.
    const [cover,middle]=spec.nose,a1=cover[1][0],y1=cover[2][1],head=o.head.at
    cutOut(bendy([[a1,.12],[a1,y1],[head[3][0],y1]],.02),[[1,this.nose],[-1,this.paint]])
    if(middle)cutOut([[middle[1][0],y1-.02],[middle[1][0],this.skin.profile(middle[1][0],12)[1]+.02]],[[1,this.nose],[-1,this.paint]])
    const [tail]=spec.tail,b=L-tail[1][0],y=tail[2][1]
    cutOut(bendy([[b,.12],[b,y],[L+.02,y]],.02),[[-1,this.tail],[1,this.paint]])
    for(const l of spec.tailLines||[])cutOut(l.map(([a,h])=>[L-a,h]).reverse(),[[1,this.paint],[-1,this.paint]])
    this.flap()
    this.dark.push(halved(side.dark))
  }
  // The channel in the flank that the sliding door runs in.
  track(z0,z1,y){
    const {side}=this,a=this.z(z0),b=this.z(z1),line=rounded(box2(a,b,y-.016,y+.016),.012,3)
    side.edges=new Mesh()
    side.hole(line,{r:.003,depth:.012,step:.14})
    this.paint.push(side.edges)
    this.plastic.push(this.floor(offset(line,-.003,true),.024))
    this.metal.push(sweep(dense([[a+.02,y-.003],[b-.02,y-.003]],.2,false).map(([s,h])=>side.on(s,h,-.02)),section([[.006,-.004],[.005,.007],[-.005,.007],[-.006,-.004]])))
  }
  // A gap ends where it meets the opening of a lamp or a grille.
  clear(line){
    const holes=this.holes??=Object.values(this.spec.openings).map(o=>offset(this.outline(o,o.r),-.004,true))
    const inHole=p=>holes.some(h=>h.every((q,i)=>{const r=h[(i+1)%h.length];return (r[0]-q[0])*(p[1]-q[1])-(r[1]-q[1])*(p[0]-q[0])>0}))
    const fine=dense(line,.012,false),runs=[[]]
    for(const p of fine){
      if(!inHole(p))runs.at(-1).push(p)
      else if(runs.at(-1).length)runs.push([])
    }
    if(runs.length===1&&runs[0].length===fine.length)return [line]
    return runs.filter(r=>r.length>2).map(r=>r.filter((p,i)=>!i||i===r.length-1||i%4===0||line.includes(p)))
  }
  fineLine(line){
    const {skin}=this,out=[]
    line.forEach((p,i)=>{
      const q=line[i+1]
      if(!q){out.push(p);return}
      // Short steps where the car turns its corner, long ones along the doors.
      const l=Math.hypot(q[0]-p[0],q[1]-p[1]),flat=p[0]>1.5&&p[0]<this.length-1.4
      const n=Math.max(1,Math.ceil(l/(Math.abs(q[1]-p[1])>Math.abs(q[0]-p[0])?.1:flat?.3:.085)))
      for(let k=0;k<n;k++)out.push([mix(p[0],q[0],k/n),mix(p[1],q[1],k/n)])
    })
    return out
  }
  flap(){
    const {spec,side}=this
    if(!spec.flap)return
    const [z,y,r=.072]=spec.flap,a=this.z(z)
    const line=rounded(box2(a-r,a+r,y-r*.94,y+r*.94),r*.75,5)
    side.edges=new Mesh()
    side.gap(line,{w:.004,r:.0025,closed:true,step:.03})
    this.paint.push(side.edges)
  }
  // The black lower body of an SUV stands proud of the paint.
  cladding(){
    const {spec,side,length:L}=this
    if(!spec.skirt)return
    const y=spec.skirt,below=side.take(box2(-1,L+1,-1,y)),runs=[[]]
    this.plastic.push(side.snap(below).raised(.006))
    // Rims and gaps that were cut before it end at its upper edge as well.
    for(const panel of ['paint','nose','tail'])this[panel]=this[panel].map(mesh=>{
      const [low,rest]=parted(mesh,y)
      this.plastic.push(low.raised(.004))
      return rest
    })
    // Its upper edge, except across the wheels.
    const wheel=a=>this.skin.hubs.some(h=>Math.hypot(a-h.a,y-h.y)<h.arch+.03)
    for(const a of steps(0,L,90))if(!wheel(a))runs.at(-1).push(side.on(a,y))
    else if(runs.at(-1).length)runs.push([])
    for(const run of runs)if(run.length>1)this.plastic.push(sweep(run,section([[0,-.004],[0,.0045],[-.0025,.006],[-.012,.006]])))
  }
  covers(){
    const {spec,side,length:L}=this
    // A bumper that has come off shows its back, for which a rough one will do.
    const cover=(outline,skin,back)=>{
      skin.push(side.snap(side.take(outline)))
      let piece=cut(this.rough.paint,outline)[0]
      for(const h of this.skin.hubs)piece=cut(piece,disc2(h.a,h.y,h.arch+(h.trim||0)+.03,24))[1]
      piece=this.rough.snap(piece).raised(-.007).reversed()
      back.push(spec.skirt?parted(piece,spec.skirt)[1]:piece)
    }
    for(const outline of spec.nose)cover(outline,this.nose,this.noseBack)
    for(const outline of spec.tail)cover(outline.map(([a,y])=>[L-a,y]).reverse(),this.tail,this.tailBack)
    this.paint.push(side.snap())
  }
  // The rolled shoulder along bonnet and boot lid, with the drain below.
  rims(){
    const {skin,spec,us,length:L}=this
    const run=(from,to)=>{
      const as=us.filter(a=>a>=from-1e-6&&a<=to+1e-6)
      const edge=as.map(a=>skin.row(a,this.topRow(a))),toward=as.map(a=>skin.row(a,skin.top))
      this.paint.push(halved(rolled(edge,toward,{depth:.022})))
      this.dark.push(halved(sweep(as.map(a=>skin.row(a,skin.top-.06,-.016)),[[.035,0,0,1],[-.035,0,0,1]])))
    }
    run(0,this.end)
    if(spec.deck)run(this.lid,L-TAIL)
  }
}
export {uv,WIDE,GAP,ROLL,TAIL}
