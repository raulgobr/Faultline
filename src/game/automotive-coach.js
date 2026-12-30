import {TAU} from './common.js'
import {Body,lampBox} from './automotive-body.js'
import {recess} from './automotive-skin.js'
import {Mesh,merge,sweep,strip,bar,round,block,pod,lathe,sheet,vertex,steps,dense,smooth} from './automotive-mesh.js'
import {specs} from './automotive-specs.js'

// Fits the panels from Body with everything that makes them read as a car:
// shut lines, seals, lamps, grille bars, mirrors, wipers and running gear.

function lamps(body,name){
  const {spec,skin}=body,L=skin.length,front=name==='head'
  const {at}=spec.openings[front?'head':'lens']
  const x=at.map(p=>p[0]),lo=Math.min(...x),hi=Math.max(...x)
  // Edges of the lamp opening as heights over its length.
  const edge=(a,top)=>{
    let best=top?-Infinity:Infinity
    at.forEach((p,i)=>{
      const q=at[(i+1)%at.length]
      if((p[0]-a)*(q[0]-a)>0||p[0]===q[0])return
      const y=p[1]+(q[1]-p[1])*(a-p[0])/(q[0]-p[0])
      best=top?Math.max(best,y):Math.min(best,y)
    })
    return best
  }
  const run=(from,to,share,lift)=>steps(from,to,5).map(a=>{
    const y=edge(a,false)+(edge(a,true)-edge(a,false))*share
    return skin.on(front?a:L-a,y,lift)
  })
  const w=hi-lo
  if(front){
    // A daytime running strip along the lower lip and two deep-set lenses.
    const glow=sweep(run(lo+.05*w,hi-.05*w,.17,-.012),bar(.017,.008),{caps:true})
    const lens=[.3,.56].map(t=>{
      const [p]=run(lo+t*w,lo+t*w+.001,.6,-.034)
      return lathe([[.031,0],[.024,.011],[0,.014]],10).turned(0,-Math.PI/2).moved(p[0],p[1],p[2])
    })
    return lampBox(merge(glow,...lens))
  }
  return lampBox(merge(
    sweep(run(lo+.05*w,hi-.06*w,.8,.001),bar(.018,.004),{caps:true}),
    sweep(run(lo+.05*w,lo+.72*w,.24,.001),bar(.026,.004),{caps:true}),
    sweep(steps(.24,.8,3).map(t=>skin.on(L-(lo+.06*w),edge(lo+.06*w,false)+(edge(lo+.06*w,true)-edge(lo+.06*w,false))*t,.001)),bar(.016,.004))
  ))
}

const mirrorSize=body=>body.spec.mirrorSize||[.19,.13,.12]
function mirrors(body,lod){
  const [x,y,z]=body.spec.mirror,[w,h,d]=mirrorSize(body)
  if(lod)return block([x,y,z],[w,h*.9,d*.8],.02)
  return merge(pod([x,y,z],[w,h,d],.5,12,5),
    sweep([[x-.05,y-.045,z+.005],[x-.13,y-.075,z-.01]].map(p=>vertex(p,[0,0,1])),round(.02,6)))
}

// Everything painted black that has to bend with the body around it.
function black(body,part,lod){
  const out=part.cladding?[part.cladding]:[]
  const depth={head:.05,grille:.045,intake:.07,vent:.045,plate:.018,valance:.02}
  for(const name of Object.keys(depth))if(part[name]){
    out.push(lod?part[name]:recess(part[name],depth[name]))
  }
  out.push(part.cowl.raised(-.01))
  if(part.gaps)out.push(part.gaps)
  return merge(...out)
}
// Engine bay and the panel behind the bumper, seen once those are gone. The
// bay is a tub, or a torn-off bonnet would open a view right through the car.
function engine({spec,skin}){
  const front=skin.point(0,5)[2]+.2,{y,z}=spec.hubs[0],back=z+.62,x=.7,low=y+.12
  const lip=[skin.point(0,skin.top)[1]-.05,skin.point(skin.find(['z',z]),skin.top)[1]-.06]
  const corners=[[-x,front,lip[0]],[-x,back,lip[1]],[x,back,lip[1]],[x,front,lip[0]]],tub=new Mesh()
  corners.forEach((a,i)=>{
    const b=corners[(i+1)%4],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=[(b[1]-a[1])/l,0,(a[0]-b[0])/l]
    tub.quad(...[[b[0],low,b[1]],[a[0],low,a[1]],[a[0],a[2],a[1]],[b[0],b[2],b[1]]].map(p=>vertex(p,n)))
  })
  tub.quad(...corners.map(([a,b])=>vertex([a,low,b],[0,1,0])))
  return merge(tub,block([0,y+.13,front],[1.24,.4,.05],.01),block([.05,y+.25,z-.1],[.62,.2,.56],.05),
    block([-.46,y+.26,z+.1],[.24,.2,.3],.02),block([.5,y+.23,z-.16],[.2,.16,.34],.05))
}

function seals(body,cabin){
  const {house,spec}=body,{v0,v1}=spec.house,out=[cabin.dark]
  for(const w of cabin.windows){
    const {path,closed}=house.frame(w.from,w.to,w.low??v0,w.high??v1,w.r??.045)
    out.push(sweep(path.map(([s,v])=>house.row(s,v)),strip(.026,.0025),{closed}))
  }
  if(spec.rails){
    const [x,z0,z1]=spec.rails,at=(z,lift)=>vertex([x-.02*smooth(.6,1,Math.abs(2*(z-z0)/(z1-z0)-1)),body.roof([house.find(['z',z])][0],0)[1]+lift,z],[0,1,0])
    const n=14,rail=steps(z0,z1,n).map((z,i)=>at(z,-.016+.045*Math.min(1,2.5*Math.sin(Math.PI*i/n))))
    out.push(sweep(rail,round(.016,6)))
  }
  // Wipers rest along the bottom of the screen.
  const on=(x,v,lift)=>house.row(house.find(['f',Math.abs(x)])*Math.sign(x||1),v,lift)
  for(const [x0,x1] of [[-.62,-.02],[.02,.6]]){
    out.push(sweep(steps(0,1,7).map(t=>on(x0+(x1-x0)*t,.075+.05*Math.sin(t*2.6),.012)),bar(.011,.014),{caps:true}))
    const base=x0+.38,arm=[on(base,-.03,.016),on(base-.02,.03,.026),on(x0+.3,.1,.026)]
    out.push(sweep(arm,round(.0075,5)))
  }
  return merge(...out)
}

function bright(body,cabin){
  const {skin,house,spec}=body,L=skin.length,o=spec.openings,out=[]
  // Grille bars follow the bow of the nose, inside a polished surround.
  const g=o.grille.at,ys=g.map(p=>p[1]),lo=Math.min(...ys),hi=Math.max(...ys),bars=spec.bars??5
  const widest=y=>Math.max(...g.map((p,i)=>{
    const q=g[(i+1)%g.length]
    return (p[1]-y)*(q[1]-y)<=0&&p[1]!==q[1]?p[0]+(q[0]-p[0])*(y-p[1])/(q[1]-p[1]):0
  }))
  for(let i=1;i<bars;i++){
    const y=lo+(hi-lo)*i/bars,x=widest(y)-.012
    out.push(sweep(steps(-x,x,8).map(a=>skin.on(a,y,-.02)),bar(.011,.012)))
  }
  out.push(sweep(body.loop(body.outline(o.grille,0,o.grille.r)),bar(.013,.006,-.002),{closed:true}))
  if(spec.sill!==false){
    const s0=house.find(['z',spec.belt?.[0]??-.8]),s1=house.find(['z',spec.belt?.[1]??1.34])
    out.push(sweep(steps(s0,s1,14).map(s=>house.row(s,.006)),bar(.012,.006)).both())
  }
  // Exhaust tips, mirror glass.
  if(spec.exhaust!==false){
    const [x,y]=spec.exhaust||[.45,.285],z=skin.point(L,4)[2]-.035
    out.push(sweep([[x,y,z-.2],[x,y,z-.012]].map(p=>vertex(p,[0,1,0])),
      [...round(.034,8),...round(.029,8).map(([a,b,c,d])=>[a,b,-c,-d]).reverse()]).both())
  }
  const [x,my,mz]=spec.mirror,[w,h,d]=mirrorSize(body)
  out.push(pod([x,my,mz+d*.45],[w*.8,h*.72,.02],.4,8,2).both())
  return merge(...out)
}

function handles(body){
  const {spec,skin}=body
  return merge(...spec.handles.map(([z0,z1,y])=>{
    const path=dense([[skin.find(['z',z0]),y],[skin.find(['z',z1]),y]],.045,false).map(([a,h],i,all)=>{
      const t=i/(all.length-1)
      return skin.on(a,h,.004+.018*Math.min(1,8*t*(1-t)))
    })
    return sweep(path,bar(.022,.012),{caps:true})
  }))
}

// The rolled lip of each wheel opening, with the flange behind it and a dark
// liner that closes the view into the body.
const ARCH=18,FLANGE=[[0,-.03,-1,0],[0,0,-1,0]]
function arches(body){
  const {spec,skin}=body,paint=[],liner=[],low=spec.lip??.2
  for(const h of skin.hubs){
    const from=Math.asin(Math.max(-1,(low-h.y)/h.arch))
    const arc=steps(from,Math.PI-from,ARCH).map(t=>skin.on(h.a+h.arch*Math.cos(t),h.y+h.arch*Math.sin(t)))
    paint.push(sweep(arc,FLANGE))
    // Black mouldings take over the lip where a style has them.
    if(h.trim)liner.push(paint.pop())
    else paint.push(sweep(arc,bar(.012,.005,-.001)))
    const x=skin.on(h.a,h.y)[0]-.32,r=h.arch+.004,inner=vertex([x,h.y,h.z],[1,0,0])
    const roof=arc.map((p,i)=>{
      const t=from+(Math.PI-from*2)*i/ARCH,n=[0,-Math.sin(t),-Math.cos(t)]
      return [vertex([p[0]-.02,h.y+r*Math.sin(t),h.z+r*Math.cos(t)],n),vertex([x,h.y+r*Math.sin(t),h.z+r*Math.cos(t)],n)]
    })
    const mesh=new Mesh()
    for(let i=0;i<ARCH;i++){
      mesh.quad(roof[i][0],roof[i+1][0],roof[i+1][1],roof[i][1])
      mesh.tri(vertex(roof[i][1],[1,0,0]),vertex(roof[i+1][1],[1,0,0]),inner)
    }
    liner.push(mesh)
  }
  return {paint:merge(...paint),liner:merge(...liner)}
}

// Painted panels laid over the doors, for the vehicles that wear a livery.
function livery({spec,skin}){
  const {doors,low,high}=spec.livery
  return merge(...doors.map(([z0,z1])=>sheet(steps(skin.find(['z',z0]),skin.find(['z',z1]),6),steps(low,high,5),
    (a,y)=>skin.on(a,y,.003).slice(0,3),{flip:true}))).both()
}

// One closed mesh casts the shadow of the whole car, wheels included. It has
// the length and width of the shell's box, so a crash bends both alike.
function shadow(body){
  const {spec}=body,mesh=body.silhouette().both()
  for(const h of spec.hubs){
    const wheel=lathe([[0,-spec.tyre/2],[h.r,-spec.tyre/2],[h.r,-spec.tyre/2],[h.r,spec.tyre/2]].map(([r,y])=>[r*.98,y]),12)
    mesh.add(wheel.turned(2,Math.PI/2).moved(spec.track,h.y,h.z).both())
  }
  return mesh
}
function spoiler([w,y,z],n){
  const at=(x,t)=>[x,y-.02*(x/w)**2+.016*Math.sin(t),z-.06*(x/w)**3+.11*Math.cos(t)]
  const around=steps(0,TAU,n),wing=sheet(steps(0,w,5),around,at)
  const tip=around.slice(1).map(t=>vertex(at(w,t),[1,0,0]))
  for(let i=2;i<n;i++)wing.tri(tip[0],tip[i],tip[i-1])
  return wing
}

// Pieces that share a box are bent and crushed as one: trim and lamps with
// the shell, seals with the pillars.
const follows={Black:'Shell',Lens:'Shell',Bright:'Shell',Seals:'Cage'}
const pieceOf=key=>key.replace(/Far$|Low$|Torn$/,'')
function frames(spec,meshes){
  const boxes={}
  for(const [key,mesh] of Object.entries(meshes)){
    const piece=pieceOf(key),owner=follows[piece]||piece,{p,s}=mesh.bounds(),old=boxes[owner]
    const lo=p.map((x,k)=>Math.min(x-s[k]/2,old?old.lo[k]:Infinity)),hi=p.map((x,k)=>Math.max(x+s[k]/2,old?old.hi[k]:-Infinity))
    boxes[owner]={lo,hi}
  }
  // Paint gets its road dirt by height, and a van is one body down to the sill.
  if(spec.cargo)boxes.Cage.lo[1]=.28
  for(const [key,{lo,hi}] of Object.entries(boxes))boxes[key]={p:lo.map((x,k)=>(x+hi[k])/2),s:lo.map((x,k)=>hi[k]-x)}
  for(const [piece,owner] of Object.entries(follows))boxes[piece]=boxes[owner]
  const {p,s}=boxes.Shell,cast=boxes.Cast
  boxes.Cast={p:[0,cast.p[1],p[2]],s:[s[0],cast.s[1],s[2]]}
  return boxes
}
function level(body,lod){
  const {spec}=body,suffix=['','Far','Low'][lod],near=!lod
  const half=body.half(lod),panel=body.panels(lod),cabin=body.cabin(lod)
  const shell=[half.shell],trim=[],cage=[cabin.paint],out={}
  const put=(piece,mesh)=>{out[piece+suffix]=mesh}
  if(panel.boot)shell.push(panel.boot)
  if(near){
    const {paint,liner}=arches(body)
    shell.push(paint,handles(body))
    trim.push(liner)
    put('Seals',seals(body,cabin).both())
    put('Bright',bright(body,cabin))
    if(spec.livery)put('Livery',livery(body))
    // A panel that comes off shows its back as well.
    for(const [piece,mesh] of [['Bonnet',panel.bonnet],['Nose',half.nose],['Tail',half.tail]]){
      put(piece,mesh.both())
      put(piece+'Torn',merge(mesh,mesh.raised(-.012).reversed()).both())
    }
  }else{
    shell.push(panel.bonnet)
    // The space around a distant wheel is just a shallow dark dish.
    ;(lod===1?trim:shell).push(recess(half.arches,.06))
  }
  if(lod<2){
    put('Black',merge(...trim,black(body,{...half,cowl:panel.cowl},lod)).both().add(...(near?[engine(body)]:[])))
    put('Lens',half.lens.both())
    cage.push(mirrors(body,lod))
    if(spec.spoiler)cage.push(spoiler(spec.spoiler,near?12:8))
  }
  put('Shell',merge(...shell).both())
  put('Cage',merge(...cage).both())
  put('Glass',cabin.glass.both())
  return out
}
function assemble(name){
  const spec=specs[name],body=new Body(spec)
  const meshes={...level(body,0),...level(body,1),...level(body,2),Cast:shadow(body)}
  const boxes=frames(spec,meshes),shapes={},lamp={}
  for(const [key,mesh] of Object.entries(meshes))shapes[name+key]=mesh.pack(boxes[pieceOf(key)])
  for(const [piece,kind] of [['Head','head'],['Stop','lens']]){
    const {mesh,...frame}=lamps(body,kind)
    lamp[piece]=frame
    for(const [side,made] of [['R',mesh],['L',mesh.mirrored()]])shapes[name+piece+side]=made.pack()
  }
  // The part lists need the frames and the drawing, not the surfaces.
  return {name,spec,body,shapes,boxes,lamp}
}
// The same style is asked for by the renderer and by every part list.
const cache=new Map()
export function coach(name){
  let made=cache.get(name)
  if(!made)cache.set(name,made=assemble(name))
  return made
}
