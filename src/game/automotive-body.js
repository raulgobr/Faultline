import {TAU} from './common.js'
import {merge,sheet,sweep,strip,cut,box2,disc2,rounded,dense,steps,spline,smooth} from './automotive-mesh.js'
import {Skin,House,deck} from './automotive-skin.js'

// Builds the meshes of one car at three levels of detail from its drawing in
// automotive-specs.js. Each result shares the box of the panel it follows:
// "black" and "lens" bend with the shell, "seals" are crushed with the cage.
const levels=[
  {step:.34,arch:.16,turn:.21,wall:.24,rows:[0,1,2,2.6,4,5.4,6.6,7.4,8,8,8.7,9.5,10.4,11.2,12],
    ring:30,arc:3,deck:[11,7],pane:[4,4],rail:[.35,.7],roof:5},
  {step:.8,turn:.45,wall:.7,rows:[0,2,5,8,8,9.5,11,12],ring:14,arc:1,deck:[5,3],pane:[2,2],rail:[.5],roof:3},
  {step:1.4,turn:.8,wall:1.6,rows:[.5,4,8,8,10,12],ring:8,arc:1,deck:[3,2],pane:[1,1],rail:[],roof:1}
]
const GAP=.009,SHUT=.009

// A straight shut line as a slim convex outline, a little long so that the
// next one overlaps it at the corner.
const slot=([a,b],[c,d],w=SHUT)=>{
  const l=Math.hypot(c-a,d-b)||1,x=(c-a)/l*w/2,y=(d-b)/l*w/2
  return [[a-x+y,b-y-x],[c+x+y,d+y-x],[c+x-y,d+y+x],[a-x-y,b-y+x]]
}

export class Body{
  constructor(spec){
    this.spec=spec
    this.skin=new Skin(spec)
    this.house=new House(spec.house,this.skin)
  }
  // Tail features are measured from the centre of the tail.
  outline(points,lod,r=.02){
    const L=this.skin.length,back=points.tail
    const list=back?points.at.map(([a,y])=>[L-a,y]).reverse():points.at||points
    return rounded(list,r,levels[lod].arc)
  }
  // Sills, fenders, doors and both fascias, right half. The panels split
  // along real shut lines, and every opening becomes a piece of its own.
  half(lod){
    const {spec,skin}=this,q=levels[lod],L=skin.length
    const us=skin.columns(q.step,q.turn,q.arch)
    let rest=sheet(us,q.rows,(a,v)=>skin.point(a,v),{flip:true,ab:(a,v,p)=>[a,p[1]],
      uv:(a,v,p)=>[p[2]*.2+.5,p[1]]})
    const got={}
    const take=(name,outline)=>{
      const [inside,outside]=cut(rest,outline)
      rest=outside
      got[name]=got[name]?merge(got[name],inside):inside
    }
    for(const h of skin.hubs){
      take('arches',disc2(h.a,h.y,h.arch,q.ring))
      if(h.trim)take('cladding',disc2(h.a,h.y,h.arch+h.trim,q.ring))
    }
    if(spec.skirt)take('cladding',box2(-1,L+1,0,spec.skirt))
    if(lod<2){
      for(const [name,at] of Object.entries(spec.openings))take(name,this.outline(at,lod,at.r))
      if(!lod){
        // Shut lines are cut right through the paint, with one dark strip
        // below each, so they stay clean at any distance.
        const {quads,floors}=this.shuts()
        for(const quad of quads)take('gaps',quad)
        got.gaps=merge(...floors)
        for(const at of spec.nose)take('nose',at)
        for(const at of spec.tail)take('tail',at.map(([a,y])=>[L-a,y]).reverse())
      }
    }
    return {...got,shell:rest}
  }
  shuts(){
    const {spec,skin}=this,L=skin.length,o=spec.openings,quads=[],floors=[]
    const line=(points,w=SHUT)=>{
      points.slice(1).forEach((p,i)=>quads.push(slot(points[i],p,w)))
      floors.push(sweep(dense(points,.14,false).map(([a,y])=>skin.on(a,y,-.009)),strip(w+.07,0)))
    }
    const at=(z,y)=>[skin.find(['z',z]),y]
    for(const l of spec.lines)line(l.map(p=>at(...p)))
    for(const l of spec.tailLines||[])line(l.map(([a,y])=>[L-a,y]))
    for(const [z0,z1,y] of spec.handles)line([at(z0,y),at(z1,y)],.044)
    if(spec.flap){
      const [z,y,r=.072]=spec.flap,[a]=at(z,y)
      line(steps(0,1,16).map(t=>[a+r*Math.cos(t*TAU),y+r*.92*Math.sin(t*TAU)]),.006)
    }
    // Bumper covers.
    const [side,middle]=spec.nose,a1=side[1][0],y1=side[2][1],head=o.head.at
    line([[a1,.1],[a1,y1],[head[3][0],y1]])
    if(middle)line([[middle[1][0],y1],[middle[1][0],1.2]])
    const [tail]=spec.tail,b=L-tail[1][0],y=tail[2][1]
    line([[b,.1],[b,y],[L+.01,y]])
    // The gap around bonnet and boot is the very edge of the shoulder.
    const rim=(from,to)=>{
      const v=skin.top-.2,as=steps(from,to,Math.ceil((to-from)/.12))
      const edge=as.map(a=>[a,skin.profile(a,v)[1],skin.profile(a,skin.top)[1]+.02])
      edge.slice(1).forEach(([q,low,high],i)=>{
        const [p,l,h]=edge[i]
        quads.push([[p,l],[q,low],[q,high],[p,h]])
      })
      floors.push(sweep(as.map(a=>skin.row(a,skin.top-.1,-.012)),strip(.07,0)))
    }
    rim(0,skin.find(spec.bonnet.to)+.04)
    if(spec.deck)rim(skin.find(spec.deck.gap),L-1e-4)
    return {quads,floors}
  }
  crown(points,first,last){
    const all=[...(first?[first]:[]),...points,...(last?[last]:[])]
    const f=spline(all.map(p=>p[0]),all.map(p=>[p[1]])),out=[0]
    return z=>f(Math.max(all[0][0],Math.min(all.at(-1)[0],z)),out)[0]
  }
  // Bonnet and boot surfaces fill the space between the shoulder lines.
  panels(lod){
    const {spec,skin}=this,q=levels[lod],top=skin.top,L=skin.length
    const edge=a=>skin.point(a,top)
    const nose=edge(0),tail=edge(L),out={}
    const {to,centre,bow=0,ridge=0}=spec.bonnet,end=skin.find(to)
    const front=deck(edge,this.crown(centre,[nose[2],nose[1]]),{power:spec.bonnet.power,
      curve:a=>bow*smooth(end*.35,end,a),
      // Two shallow pressings run back from the lamps.
      shape:(m,z)=>ridge*(1-smooth(.5,.72,m))*smooth(nose[2]+.05,nose[2]+.5,z)})
    const qs=steps(0,1,q.deck[1]),along=skin.columns(q.step,q.turn,q.arch)
    // From further away there is no gap, so both edges share their corners.
    const within=(lo,hi)=>[lo,...along.filter(a=>a>lo+.01&&a<hi-.01),hi]
    const rows=lod?within(0,end):steps(0,end-GAP,q.deck[0])
    if(!lod)rows.splice(1,0,.04)
    const o={up:true,uv:(a,m,p)=>[p[2]*.2+.5,p[0]+.5]}
    out.bonnet=sheet(rows,qs,front,o)
    out.cowl=sheet(within(lod?end:end-.01,end+.42),qs,front,o)
    if(spec.deck){
      const crown=this.crown(spec.deck.centre,null,[tail[2],tail[1]])
      const back=deck(edge,crown,{power:spec.deck.power})
      const from=skin.find(spec.deck.from)
      out.boot=sheet(lod?within(from,L):steps(from,L,q.deck[0]),qs,back,o)
    }
    this.front=front
    return out
  }
  // A closed, slightly smaller outline of the whole car for the shadow maps.
  silhouette(){
    const {skin}=this,q=levels[1]
    const side=sheet(skin.columns(q.step,q.turn),[...new Set(q.rows)],(a,v)=>skin.point(a,v),{flip:true})
    const {bonnet,cowl,boot}=this.panels(1),{paint,glass}=this.cabin(1)
    return merge(side,bonnet,cowl,...(boot?[boot]:[]),paint,glass).raised(-.01)
  }
  get windows(){
    return this.spec.glass.map(g=>({...g,from:this.house.find(g.from),to:this.house.find(g.to)}))
  }
  // Pillars, cant rails and roof. Black pillars belong to the seals up close
  // and disappear behind one run of glass further away.
  cabin(lod){
    const {spec,house}=this,q=levels[lod],S=house.length,{v0,v1}=spec.house
    const f=(s,v)=>house.point(s,v),o={flip:true,h:.003,k:.003,uv:(s,v,p)=>[p[2]*.2+.5,p[1]]}
    const paint=[],glass=[],dark=[]
    const windows=this.windows
    const spans=[]
    let at=0
    for(const w of windows){
      if(w.from>at+1e-4)spans.push({from:at,to:w.from,dark:w.dark})
      spans.push({...w,window:true})
      at=w.to
    }
    if(at<S-1e-4)spans.push({from:at,to:S})
    const sill=v0,ring=[]
    for(const w of spans){
      const us=house.columns(w.from,w.to,q.wall,q.turn)
      ring.push(...us.slice(ring.length?1:0))
      const low=w.low??sill,high=w.high??v1
      if(w.window){
        const e=lod?0:.004
        const wide=[w.from-(w.from?e:0),...us.slice(1,-1),w.to+(w.to<S-.01?e:0)]
        glass.push(sheet(wide,steps(low-e*2,high+e*2,q.pane[1]),f,o).raised(-.006))
        if(low>sill)paint.push(sheet(us,steps(sill,low,2),f,o))
        if(high<v1)paint.push(sheet(us,steps(high,v1,2),f,o))
      }else{
        const m=sheet(us,steps(sill,v1,lod?q.pane[1]:5),f,o)
        ;(w.dark?lod?glass:dark:paint).push(w.dark?m.raised(-.003):m)
      }
    }
    // Doors that reach up into the walls of a van.
    let walls=merge(...paint)
    if(!lod)for(const l of spec.house.lines||[])for(let i=1;i<l.length;i++){
      const [a,b]=[l[i-1],l[i]].map(([s,v])=>[house.find(s),v*.8])
      const [line,rest]=cut(walls,slot(a,b).map(([s,y])=>[s,y/.8]))
      dark.push(line)
      walls=rest
    }
    paint.splice(0,paint.length,walls)
    // The header and cant rail run unbroken around the roof.
    paint.push(sheet(ring,[v1,...(lod?[]:[1]),...q.rail.map(t=>1+t),2],f,o))
    const edge=s=>house.point(s,2),a=edge(0),b=edge(S)
    const crown=this.crown(spec.house.crown,[a[2],a[1]],[b[2],b[1]])
    this.roof=deck(edge,crown,{power:spec.house.power??2.2})
    paint.push(sheet(ring,steps(0,1,q.roof),this.roof,{up:true,uv:o.uv}))
    // The gap below the glass, closed by a rubber seal. Vans have a welded seam.
    const foot=sheet(ring,[-.14,sill],f,o).raised(-.002)
    ;(spec.cargo?paint:lod?glass:dark).push(foot)
    return {paint:merge(...paint),glass:merge(...glass),dark:merge(...dark),windows,ring}
  }
  // Path of surface points along straight (a,y) segments.
  line(points,lift=0,step=.09){
    return dense(points,step,false).map(([a,y])=>this.skin.on(a,y,lift))
  }
  loop(outline,lift=0){
    return dense(outline,.06).map(([a,y])=>this.skin.on(a,y,lift))
  }
}

// Lamps are separate instances, so a corner impact can put out one side. The
// glowing parts sit in a box turned to face outwards; at a distance that same
// box, drawn as a plain bar, is the lamp.
export function lampBox(mesh){
  const c=mesh.bounds().p
  let x=0,z=0
  for(const v of mesh.v){x+=v[3];z+=v[5]}
  const yaw=Math.atan2(x,z)
  const local=mesh.moved(...c.map(v=>-v)).turned(1,-yaw)
  const {p,s}=local.bounds()
  const cos=Math.cos(yaw),sin=Math.sin(yaw)
  return {mesh:local.moved(...p.map(v=>-v)),yaw,s,
    p:[c[0]+p[0]*cos+p[2]*sin,c[1]+p[1],c[2]+p[2]*cos-p[0]*sin]}
}
